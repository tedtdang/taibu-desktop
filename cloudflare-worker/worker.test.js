import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { createMemoryLimiter, DEFAULT_FALLBACK_MODELS, DEFAULT_GEMINI_FALLBACK_MODELS } from "./worker.js";

const ORIGIN = "https://tedtdang.github.io";
// Rate limiting is off in the shared env: the in-memory limiter is module-level, so requests
// without CF-Connecting-IP would otherwise share the "unknown" key across every test.
const env = { OPENROUTER_API_KEY: "or-key", GEMINI_API_KEY: "gm-key", RATE_LIMIT_PER_10MIN: "0" };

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

  it("createMemoryLimiter allows under limit, blocks over limit with Retry-After, isolates IPs, and resets after window", () => {
    let nowMs = 1_000_000;
    const limiter = createMemoryLimiter({ limit: 2, windowMs: 10_000, now: () => nowMs });

    expect(limiter.check("1.1.1.1").allowed).toBe(true);
    expect(limiter.check("1.1.1.1").allowed).toBe(true);
    const blocked = limiter.check("1.1.1.1");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(10);

    expect(limiter.check("2.2.2.2").allowed).toBe(true);

    nowMs += 10_001;
    expect(limiter.check("1.1.1.1").allowed).toBe(true);
  });

  it("returns 429 with Retry-After and CORS without calling upstream when memory limit exceeded", async () => {
    const calls = mockUpstream(() => [200, { ok: true }]);
    const limitedEnv = { ...env, RATE_LIMIT_PER_10MIN: "2" };
    const req = () =>
      new Request("https://proxy.example/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: ORIGIN, "CF-Connecting-IP": "10.0.0.1" },
        body: JSON.stringify({ model: "gemini-3.6-flash", messages: [] }),
      });

    expect((await worker.fetch(req(), limitedEnv)).status).toBe(200);
    expect((await worker.fetch(req(), limitedEnv)).status).toBe(200);
    const resp = await worker.fetch(req(), limitedEnv);
    expect(resp.status).toBe(429);
    expect(resp.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    expect(Number(resp.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(calls).toHaveLength(2);
  });

  it("disables memory rate limit when RATE_LIMIT_PER_10MIN is '0'", async () => {
    const calls = mockUpstream(() => [200, { ok: true }]);
    const noLimitEnv = { ...env, RATE_LIMIT_PER_10MIN: "0" };
    const req = () =>
      new Request("https://proxy.example/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: ORIGIN, "CF-Connecting-IP": "10.0.0.2" },
        body: JSON.stringify({ model: "gemini-3.6-flash", messages: [] }),
      });

    for (let i = 0; i < 5; i++) {
      expect((await worker.fetch(req(), noLimitEnv)).status).toBe(200);
    }
    expect(calls).toHaveLength(5);
  });

  it("uses env.RATE_LIMITER binding when present and returns 429 on success: false", async () => {
    const calls = mockUpstream(() => [200, { ok: true }]);
    const limitMock = vi.fn().mockResolvedValueOnce({ success: true }).mockResolvedValueOnce({ success: false });
    const boundEnv = { ...env, RATE_LIMITER: { limit: limitMock } };
    const req = () =>
      new Request("https://proxy.example/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: ORIGIN, "CF-Connecting-IP": "10.0.0.3" },
        body: JSON.stringify({ model: "gemini-3.6-flash", messages: [] }),
      });

    expect((await worker.fetch(req(), boundEnv)).status).toBe(200);
    const blocked = await worker.fetch(req(), boundEnv);
    expect(blocked.status).toBe(429);
    expect(limitMock).toHaveBeenCalledWith({ key: "10.0.0.3" });
    expect(calls).toHaveLength(1);
  });

  it("does not rate-limit OPTIONS or GET /models", async () => {
    mockUpstream(() => [200, { data: [] }]);
    const limitMock = vi.fn().mockResolvedValue({ success: false });
    const boundEnv = { ...env, RATE_LIMITER: { limit: limitMock } };

    const optResp = await worker.fetch(
      new Request("https://proxy.example/chat/completions", { method: "OPTIONS", headers: { Origin: ORIGIN } }),
      boundEnv
    );
    expect(optResp.status).toBe(200);

    const modelsResp = await worker.fetch(
      new Request("https://proxy.example/models", { headers: { Origin: ORIGIN } }),
      boundEnv
    );
    expect(modelsResp.status).toBe(200);
    expect(limitMock).not.toHaveBeenCalled();
  });

  it("falls back to next Gemini model when the first times out", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((_url, init) => {
        const body = JSON.parse(init.body);
        if (body.model === "gemini-3.6-flash") {
          return new Promise((_resolve, reject) => {
            init.signal.addEventListener("abort", () =>
              reject(new DOMException("Aborted", "AbortError"))
            );
          });
        }
        return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }));
      })
    );
    const resp = await worker.fetch(
      chat({ model: "gemini-3.6-flash", messages: [] }),
      { ...env, GEMINI_TIMEOUT_MS: "50" }
    );
    expect(resp.status).toBe(200);
    expect(resp.headers.get("X-Taibu-Model")).toBe("gemini-3.7-flash");
  });

  it("falls back from 400 DEGRADED on Gemma to Nemotron", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url, init) => {
        const body = JSON.parse(init.body);
        if (String(url).includes("googleapis")) {
          return new Promise((_resolve, reject) => {
            init.signal.addEventListener("abort", () =>
              reject(new DOMException("Aborted", "AbortError"))
            );
          });
        }
        if (body.model === DEFAULT_FALLBACK_MODELS[0]) {
          return Promise.resolve(
            new Response(
              JSON.stringify({ error: { message: "Provider returned error", code: 400, metadata: { raw: "DEGRADED function cannot be invoked" } } }),
              { status: 400 }
            )
          );
        }
        return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }));
      })
    );
    const resp = await worker.fetch(
      chat({ model: "gemini-3.6-flash", messages: [] }),
      { ...env, GEMINI_TIMEOUT_MS: "50" }
    );
    expect(resp.status).toBe(200);
    expect(resp.headers.get("X-Taibu-Model")).toBe(DEFAULT_FALLBACK_MODELS[1]);
  });

  it("returns friendly Vietnamese 503 without X-Taibu-Model when every model fails", async () => {
    mockUpstream((url) =>
      String(url).includes("googleapis")
        ? [429, { error: "quota" }]
        : [400, { error: { message: "DEGRADED function cannot be invoked" } }]
    );
    const resp = await worker.fetch(chat({ model: "gemini-3.6-flash", messages: [] }), env);
    expect(resp.status).toBe(503);
    expect(resp.headers.get("X-Taibu-Model")).toBeNull();
    const data = await resp.json();
    expect(data.error).toBe("Các model AI đang quá tải hoặc tạm ngưng. Vui lòng thử lại sau ít phút.");
  });

  it("does not abort an active stream body after headers arrive", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        const stream = new ReadableStream({
          start(controller) {
            setTimeout(() => {
              controller.enqueue(new TextEncoder().encode("data: hello\n\n"));
              controller.close();
            }, 100);
          },
        });
        return new Response(stream, { status: 200, headers: { "Content-Type": "text/event-stream" } });
      })
    );
    const resp = await worker.fetch(
      chat({ model: "gemini-3.6-flash", messages: [], stream: true }),
      { ...env, GEMINI_TIMEOUT_MS: "30" }
    );
    expect(resp.status).toBe(200);
    expect(await resp.text()).toBe("data: hello\n\n");
  });

  it("returns real 400 from Gemini without falling back", async () => {
    const calls = mockUpstream(() => [400, { error: { message: "Invalid argument: bad schema" } }]);
    const resp = await worker.fetch(chat({ model: "gemini-3.6-flash", messages: [] }), env);
    expect(resp.status).toBe(400);
    expect(calls).toHaveLength(1);
  });
});
