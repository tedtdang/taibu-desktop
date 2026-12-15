// Cloudflare Worker proxy (locked down: CORS allowlist, path allowlist, model allowlist, max_tokens cap)
// Secrets in Cloudflare Worker Settings:
//   OPENROUTER_API_KEY  (required)
//   GEMINI_API_KEY      (optional — enables "gemini-*" models)
// Optional plain-text variables:
//   GEMINI_FALLBACK_MODELS  comma-separated "gemini-*" models tried next (separate quota/capacity per model)
//   FALLBACK_MODELS         comma-separated OpenRouter ":free" models tried after every Gemini model failed

const ALLOWED_ORIGINS = new Set([
  "https://tedtdang.github.io",
  "http://localhost:1420",
  "http://localhost:4173",
  "http://127.0.0.1:1420",
  "tauri://localhost",
  "http://tauri.localhost",
]);

export const DEFAULT_GEMINI_MODEL = "gemini-3.6-flash";
export const DEFAULT_GEMINI_FALLBACK_MODELS = ["gemini-3.7-flash", "gemini-3.8-flash"];
export const DEFAULT_FALLBACK_MODELS = ["google/gemma-4-31b-it:free", "nvidia/nemotron-3-ultra-550b-a55b:free"];
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const OPENROUTER_BASE = "https://openrouter.ai/api/v1";
const MAX_TOKENS_CAP = 4096;
const GEMINI_MAX_TOKENS_CAP = 8192;

const isGeminiModel = (m) => /^gemini-[\w.-]+$/.test(m);
const isFreeModel = (m) => m.endsWith(":free") || m === "openrouter/free";
const shouldFallBack = (status) => status === 429 || status >= 500;

function json(status, body, corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function fallbackModels(env) {
  const list = (env.FALLBACK_MODELS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(isFreeModel);
  return list.length ? list : DEFAULT_FALLBACK_MODELS;
}

function geminiChain(env, requested) {
  const extra = (env.GEMINI_FALLBACK_MODELS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(isGeminiModel);
  return [requested, ...(extra.length ? extra : DEFAULT_GEMINI_FALLBACK_MODELS)].filter(
    (m, i, all) => all.indexOf(m) === i
  );
}

const lowReasoningModels = new Set();
const isThinkingLevelError = (status, text) => status === 400 && /thinking level|reasoning[_ ]effort/i.test(text);

async function callOpenRouter(env, pathAndQuery, method, body) {
  return fetch(OPENROUTER_BASE + pathAndQuery, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
      "HTTP-Referer": "https://tedtdang.github.io/taibu-desktop/",
      "X-Title": "Taibu Desktop",
    },
    body,
  });
}

async function postGemini(env, payload, model, effort) {
  const body = {
    ...payload,
    model,
    max_tokens: Math.min(Number(payload.max_tokens) || GEMINI_MAX_TOKENS_CAP, GEMINI_MAX_TOKENS_CAP),
    reasoning_effort: effort,
  };
  delete body.reasoning;
  return fetch(GEMINI_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.GEMINI_API_KEY}` },
    body: JSON.stringify(body),
  });
}

async function callGemini(env, payload, model) {
  const first = lowReasoningModels.has(model) ? "low" : "minimal";
  const resp = await postGemini(env, payload, model, first);
  if (first === "minimal" && resp.status === 400) {
    const text = await resp.clone().text();
    if (isThinkingLevelError(resp.status, text)) {
      lowReasoningModels.add(model);
      return postGemini(env, payload, model, "low");
    }
  }
  return resp;
}

function withCors(resp, corsHeaders, servedBy) {
  const outHeaders = new Headers(resp.headers);
  for (const [k, v] of Object.entries(corsHeaders)) outHeaders.set(k, v);
  if (servedBy) outHeaders.set("X-Taibu-Model", servedBy);
  return new Response(resp.body, { status: resp.status, headers: outHeaders });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://tedtdang.github.io";

    const corsHeaders = {
      "Access-Control-Allow-Origin": allowOrigin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Expose-Headers": "X-Taibu-Model",
      Vary: "Origin",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return json(403, { error: "Origin not allowed" }, corsHeaders);
    }

    const url = new URL(request.url);
    const isModels = request.method === "GET" && url.pathname === "/models";
    const isChat = request.method === "POST" && url.pathname === "/chat/completions";

    if (!isModels && !isChat) {
      return json(403, { error: "Path or method not allowed" }, corsHeaders);
    }

    if (isModels) {
      const resp = await callOpenRouter(env, url.pathname + url.search, "GET");
      if (!env.GEMINI_API_KEY || !resp.ok) return withCors(resp, corsHeaders);
      const data = await resp.json();
      data.data = [{ id: DEFAULT_GEMINI_MODEL, name: "Gemini Flash (mặc định)" }, ...(data.data || [])];
      return json(200, data, corsHeaders);
    }

    let parsed;
    try {
      parsed = await request.json();
    } catch {
      return json(400, { error: "Invalid JSON body" }, corsHeaders);
    }

    const model = typeof parsed.model === "string" ? parsed.model.trim() : "";
    const gemini = isGeminiModel(model) && Boolean(env.GEMINI_API_KEY);
    if (!gemini && !isFreeModel(model)) {
      return json(403, { error: "Shared proxy only allows :free models or the default Gemini model" }, corsHeaders);
    }

    if (gemini) {
      for (const candidate of geminiChain(env, model)) {
        try {
          const resp = await callGemini(env, parsed, candidate);
          if (!shouldFallBack(resp.status)) return withCors(resp, corsHeaders, candidate);
        } catch {
          // network error → next candidate
        }
      }
    }

    const candidates = gemini ? fallbackModels(env) : [model];
    let last;
    for (const candidate of candidates) {
      const body = JSON.stringify({
        ...parsed,
        model: candidate,
        max_tokens: Math.min(Number(parsed.max_tokens) || 2048, MAX_TOKENS_CAP),
      });
      last = await callOpenRouter(env, "/chat/completions", "POST", body);
      if (!gemini || !shouldFallBack(last.status)) return withCors(last, corsHeaders, candidate);
    }
    return withCors(last, corsHeaders, candidates.at(-1));
  },
};
