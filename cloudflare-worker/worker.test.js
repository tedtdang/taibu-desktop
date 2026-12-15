import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { DEFAULT_FALLBACK_MODELS, DEFAULT_GEMINI_FALLBACK_MODELS } from "./worker.js";

const ORIGIN = "https://tedtdang.github.io";
const env = { OPENROUTER_API_KEY: "or-key", GEMINI_API_KEY: "gm-key" };

function chat(body, origin = ORIGIN) {
  return new Request("https://proxy.example/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(body),
  });
}

function mockUpstream(handler) {
  const calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, init) => {
      const body = init?.body ? JSON.parse(init.body) : undefined;
      calls.push({ url, auth: init?.headers?.Authorization, body });
      const [status, payload] = handler(url, body);
      return new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json" } });
    })
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe("taibu proxy worker", () => {
  it("routes gemini-* to Gemini with the Gemini key, minimal reasoning and no OpenRouter fields", async () => {
    const calls = mockUpstream(() => [200, { ok: true }]);
    const resp = await worker.fetch(chat({ model: "gemini-3.6-flash", messages: [], reasoning: { effort: "low" } }), env);
    expect(resp.status).toBe(200);
    expect(resp.headers.get("X-Taibu-Model")).toBe("gemini-3.6-flash");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain("generativelanguage.googleapis.com");
    expect(calls[0].auth).toBe("Bearer gm-key");
    expect(calls[0].body.reasoning_effort).toBe("minimal");
    expect(calls[0].body.reasoning).toBeUndefined();
    expect(calls[0].body.max_tokens).toBe(8192);
  });

  it.each([429, 503])("tries the other Gemini models, then OpenRouter free models, when Gemini returns %i", async (status) => {
    const calls = mockUpstream((url, body) =>
      url.includes("googleapis") ? [status, { error: "busy" }] : body.model === DEFAULT_FALLBACK_MODELS[0] ? [429, {}] : [200, { ok: true }]
    );
    const resp = await worker.fetch(chat({ model: "gemini-3.6-flash", messages: [] }), env);
    expect(resp.status).toBe(200);
    expect(resp.headers.get("X-Taibu-Model")).toBe(DEFAULT_FALLBACK_MODELS[1]);
    expect(calls.map((c) => c.body.model)).toEqual(["gemini-3.6-flash", ...DEFAULT_GEMINI_FALLBACK_MODELS, ...DEFAULT_FALLBACK_MODELS]);
    const firstOpenRouter = calls.find((c) => !c.url.includes("googleapis"));
    expect(firstOpenRouter.auth).toBe("Bearer or-key");
    expect(firstOpenRouter.body.max_tokens).toBe(2048);
  });

  it("serves from the next Gemini model when the first is overloaded", async () => {
    const calls = mockUpstream((url, body) => (body.model === "gemini-3.6-flash" ? [503, {}] : [200, { ok: true }]));
    const resp = await worker.fetch(chat({ model: "gemini-3.6-flash", messages: [] }), env);
    expect(resp.headers.get("X-Taibu-Model")).toBe("gemini-3.7-flash");
    expect(calls.every((c) => c.url.includes("googleapis"))).toBe(true);
  });

  it("retries with reasoning 'low' when a model rejects 'minimal', and remembers it", async () => {
    const calls = mockUpstream((url, body) =>
      body.model === "gemini-3.6-flash"
        ? [503, {}]
        : body.reasoning_effort === "minimal"
          ? [400, { error: { message: "Thinking level MINIMAL is not supported for this model." } }]
          : [200, { ok: true }]
    );
    const first = await worker.fetch(chat({ model: "gemini-3.6-flash", messages: [] }), env);
    expect(first.headers.get("X-Taibu-Model")).toBe("gemini-3.7-flash");
    expect(calls.map((c) => `${c.body.model}:${c.body.reasoning_effort}`)).toEqual([
      "gemini-3.6-flash:minimal",
      "gemini-3.7-flash:minimal",
      "gemini-3.7-flash:low",
    ]);
    calls.length = 0;
    await worker.fetch(chat({ model: "gemini-3.6-flash", messages: [] }), env);
    expect(calls.map((c) => `${c.body.model}:${c.body.reasoning_effort}`)).toEqual([
      "gemini-3.6-flash:minimal",
      "gemini-3.7-flash:low",
    ]);
  });

  it("falls back when Gemini is unreachable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        if (String(url).includes("googleapis")) throw new Error("network down");
        return new Response("{}", { status: 200 });
      })
    );
    const resp = await worker.fetch(chat({ model: "gemini-3.6-flash", messages: [] }), env);
    expect(resp.headers.get("X-Taibu-Model")).toBe(DEFAULT_FALLBACK_MODELS[0]);
  });

  it("GEMINI_FALLBACK_MODELS overrides the Gemini chain and drops non-gemini entries", async () => {
    const calls = mockUpstream((url) => (url.includes("googleapis") ? [503, {}] : [200, {}]));
    await worker.fetch(chat({ model: "gemini-3.6-flash", messages: [] }), { ...env, GEMINI_FALLBACK_MODELS: "gemini-3.5-flash, gpt-5" });
    expect(calls.filter((c) => c.url.includes("googleapis")).map((c) => c.body.model)).toEqual(["gemini-3.6-flash", "gemini-3.5-flash"]);
  });

  it("does not fall back on other client errors (400) from Gemini", async () => {
    const calls = mockUpstream(() => [400, { error: "bad request" }]);
    const resp = await worker.fetch(chat({ model: "gemini-3.6-flash", messages: [] }), env);
    expect(resp.status).toBe(400);
    expect(calls).toHaveLength(1);
  });

  it("keeps the :free-only rule; gemini needs the secret; paid models rejected", async () => {
    mockUpstream(() => [200, {}]);
    expect((await worker.fetch(chat({ model: "openai/gpt-5", messages: [] }), env)).status).toBe(403);
    expect((await worker.fetch(chat({ model: "gemini-3.6-flash", messages: [] }), { OPENROUTER_API_KEY: "x" })).status).toBe(403);
    const free = await worker.fetch(chat({ model: "google/gemma-4-31b-it:free", messages: [], max_tokens: 99999 }), env);
    expect(free.status).toBe(200);
  });

  it("rejects foreign origins and other paths", async () => {
    mockUpstream(() => [200, {}]);
    expect((await worker.fetch(chat({ model: "gemini-3.6-flash" }, "https://evil.example"), env)).status).toBe(403);
    const other = new Request("https://proxy.example/embeddings", { method: "POST", headers: { Origin: ORIGIN }, body: "{}" });
    expect((await worker.fetch(other, env)).status).toBe(403);
  });

  it("lists Gemini first in /models when the key is configured", async () => {
    mockUpstream(() => [200, { data: [{ id: "google/gemma-4-31b-it:free" }] }]);
    const resp = await worker.fetch(new Request("https://proxy.example/models", { headers: { Origin: ORIGIN } }), env);
    const data = await resp.json();
    expect(data.data.map((m) => m.id)).toEqual(["gemini-3.6-flash", "google/gemma-4-31b-it:free"]);
  });
});
