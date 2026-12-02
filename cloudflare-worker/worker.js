// Cloudflare Worker proxy for OpenRouter (keeps OPENROUTER_API_KEY secret on server)
// Deploy: https://dash.cloudflare.com -> Workers & Pages -> Create Worker -> Paste this code
// Add Secret in Worker Settings -> Variables and Secrets: OPENROUTER_API_KEY = sk-or-v1-...

export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);
    const targetUrl = "https://openrouter.ai/api/v1" + url.pathname + url.search;

    const init = {
      method: request.method,
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${env.OPENROUTER_API_KEY}`,
        "HTTP-Referer": "https://tedtdang.github.io/taibu-desktop/",
        "X-Title": "Taibu Desktop",
      },
    };

    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = await request.text();
    }

    const resp = await fetch(targetUrl, init);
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
