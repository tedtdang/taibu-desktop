// Cloudflare Worker proxy for OpenRouter (locked down: CORS allowlist, path allowlist, :free-only, max_tokens cap)
// Secret required in Cloudflare Worker Settings: OPENROUTER_API_KEY

const ALLOWED_ORIGINS = new Set([
  "https://tedtdang.github.io",
  "http://localhost:1420",
  "http://localhost:4173",
  "http://127.0.0.1:1420",
  "tauri://localhost",
  "http://tauri.localhost",
]);

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://tedtdang.github.io";

    const corsHeaders = {
      "Access-Control-Allow-Origin": allowOrigin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      Vary: "Origin",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return new Response(JSON.stringify({ error: "Origin not allowed" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const url = new URL(request.url);
    const isModels = request.method === "GET" && url.pathname === "/models";
    const isChat = request.method === "POST" && url.pathname === "/chat/completions";

    if (!isModels && !isChat) {
      return new Response(JSON.stringify({ error: "Path or method not allowed" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let bodyText;
    if (isChat) {
      let parsed;
      try {
        parsed = await request.json();
      } catch {
        return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const model = typeof parsed.model === "string" ? parsed.model.trim() : "";
      if (!model.endsWith(":free") && model !== "openrouter/free") {
        return new Response(
          JSON.stringify({ error: "Shared proxy only allows :free models" }),
          {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }

      parsed.max_tokens = Math.min(Number(parsed.max_tokens) || 2048, 4096);
      bodyText = JSON.stringify(parsed);
    }

    const targetUrl = "https://openrouter.ai/api/v1" + url.pathname + url.search;
    const resp = await fetch(targetUrl, {
      method: request.method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "HTTP-Referer": "https://tedtdang.github.io/taibu-desktop/",
        "X-Title": "Taibu Desktop",
      },
      body: bodyText,
    });

    const outHeaders = new Headers(resp.headers);
    for (const [k, v] of Object.entries(corsHeaders)) {
      outHeaders.set(k, v);
    }

    return new Response(resp.body, {
      status: resp.status,
      headers: outHeaders,
    });
  },
};
