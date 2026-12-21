// Cloudflare Worker proxy (locked down: CORS allowlist, path allowlist, model allowlist, max_tokens cap)
// Secrets in Cloudflare Worker Settings:
//   OPENROUTER_API_KEY  (required)
//   GEMINI_API_KEY      (optional — enables "gemini-*" models)
// Optional plain-text variables:
//   GEMINI_FALLBACK_MODELS  comma-separated "gemini-*" models tried next (separate quota/capacity per model)
//   FALLBACK_MODELS         comma-separated OpenRouter ":free" models tried after every Gemini model failed
//   RATE_LIMIT_PER_10MIN    positive integer (default 20), or "0" to disable in-memory rate limiting
// Optional binding:
//   RATE_LIMITER            Cloudflare Workers Rate Limiting binding (configured via wrangler)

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

const DEFAULT_RATE_LIMIT = 20;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const DEFAULT_GEMINI_TIMEOUT_MS = 20000;
const DEFAULT_OPENROUTER_TIMEOUT_MS = 45000;

/**
 * Bộ đếm cửa sổ trượt trong bộ nhớ của isolate (cố gắng tối đa, không toàn cục).
 * Tự dọn các mục hết hạn để Map không phình mãi.
 */
export function createMemoryLimiter({
  limit = DEFAULT_RATE_LIMIT,
  windowMs = RATE_WINDOW_MS,
  now = () => Date.now(),
} = {}) {
  const hits = new Map();
  return {
    check(key) {
      if (limit <= 0) return { allowed: true, retryAfterSec: 0 };
      const t = now();
      const cutoff = t - windowMs;
      if (hits.size > 1000) {
        for (const [k, list] of hits.entries()) {
          if (list.length === 0 || list[list.length - 1] <= cutoff) {
            hits.delete(k);
          }
        }
      }
      const arr = (hits.get(key) || []).filter((ts) => ts > cutoff);
      if (arr.length >= limit) {
        hits.set(key, arr);
        const retryAfterSec = Math.max(1, Math.ceil((arr[0] + windowMs - t) / 1000));
        return { allowed: false, retryAfterSec };
      }
      arr.push(t);
      hits.set(key, arr);
      return { allowed: true, retryAfterSec: 0 };
    },
  };
}

const memoryLimiters = new Map();
function getMemoryLimiter(limit) {
  if (!memoryLimiters.has(limit)) {
    memoryLimiters.set(limit, createMemoryLimiter({ limit }));
  }
  return memoryLimiters.get(limit);
}

function parseRateLimit(env) {
  const raw = env?.RATE_LIMIT_PER_10MIN;
  if (raw === undefined || raw === null || raw === "") return DEFAULT_RATE_LIMIT;
  if (String(raw).trim() === "0") return 0;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_RATE_LIMIT;
}

const isGeminiModel = (m) => /^gemini-[\w.-]+$/.test(m);
const isFreeModel = (m) => m.endsWith(":free") || m === "openrouter/free";
const shouldFallBack = (status) => status === 429 || status >= 500;
const isDegraded = (status, text) =>
  (status === 400 || status === 404) &&
  /DEGRADED|temporarily rate-limited|overloaded|unavailable/i.test(text);

function parsePositiveInt(raw, fallback) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

async function fetchWithTimeout(url, init, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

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

async function callOpenRouter(env, pathAndQuery, method, body, timeoutMs) {
  const fetcher = timeoutMs ? (u, i) => fetchWithTimeout(u, i, timeoutMs) : fetch;
  return fetcher(OPENROUTER_BASE + pathAndQuery, {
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
  const timeoutMs = parsePositiveInt(env?.GEMINI_TIMEOUT_MS, DEFAULT_GEMINI_TIMEOUT_MS);
  return fetchWithTimeout(
    GEMINI_URL,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.GEMINI_API_KEY}` },
      body: JSON.stringify(body),
    },
    timeoutMs
  );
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

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (env?.RATE_LIMITER) {
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      if (!success) {
        return json(
          429,
          { error: "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút." },
          { ...corsHeaders, "Retry-After": "60" }
        );
      }
    } else {
      const limit = parseRateLimit(env);
      if (limit > 0) {
        const { allowed, retryAfterSec } = getMemoryLimiter(limit).check(ip);
        if (!allowed) {
          return json(
            429,
            { error: "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút." },
            { ...corsHeaders, "Retry-After": String(retryAfterSec) }
          );
        }
      }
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

    if (!gemini) {
      const body = JSON.stringify({
        ...parsed,
        model,
        max_tokens: Math.min(Number(parsed.max_tokens) || 2048, MAX_TOKENS_CAP),
      });
      const resp = await callOpenRouter(env, "/chat/completions", "POST", body);
      return withCors(resp, corsHeaders, model);
    }

    const orTimeoutMs = parsePositiveInt(env?.OPENROUTER_TIMEOUT_MS, DEFAULT_OPENROUTER_TIMEOUT_MS);
    for (const candidate of fallbackModels(env)) {
      const body = JSON.stringify({
        ...parsed,
        model: candidate,
        max_tokens: Math.min(Number(parsed.max_tokens) || 2048, MAX_TOKENS_CAP),
      });
      try {
        const resp = await callOpenRouter(env, "/chat/completions", "POST", body, orTimeoutMs);
        if (shouldFallBack(resp.status)) continue;
        if (resp.status === 400 || resp.status === 404) {
          const text = await resp.clone().text();
          if (isDegraded(resp.status, text)) continue;
        }
        return withCors(resp, corsHeaders, candidate);
      } catch {
        // network error or timeout → next candidate
      }
    }
    return json(
      503,
      { error: "Các model AI đang quá tải hoặc tạm ngưng. Vui lòng thử lại sau ít phút." },
      corsHeaders
    );
  },
};
