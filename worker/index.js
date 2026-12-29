const ALLOWED_ORIGINS = new Set([
  "https://gogosqeeze515.github.io",
  "http://localhost:8787"
]);

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": origin || "https://gogosqeeze515.github.io",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return json({ error: "Origin not allowed." }, 403, "https://gogosqeeze515.github.io");
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin || "https://gogosqeeze515.github.io",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin"
        }
      });
    }

    const url = new URL(request.url);
    if (url.pathname !== "/search" || request.method !== "POST") {
      return json({ error: "Use POST /search." }, 404, origin);
    }
    if (!env.TAVILY_API_KEY) {
      return json({ error: "Search service is not configured yet." }, 503, origin);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Invalid JSON request." }, 400, origin);
    }

    const query = typeof body.query === "string" ? body.query.trim().slice(0, 240) : "";
    if (query.length < 2) {
      return json({ error: "Enter a search query of at least 2 characters." }, 400, origin);
    }

    try {
      const upstream = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + env.TAVILY_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          query,
          search_depth: "basic",
          topic: "general",
          max_results: 8,
          include_answer: false,
          safe_search: true,
          country: "united states",
          language: "en"
        })
      });

      if (!upstream.ok) {
        return json({ error: "The search provider returned an error. Please try again shortly." }, 502, origin);
      }

      const data = await upstream.json();
      const results = Array.isArray(data.results) ? data.results.slice(0, 8).map(item => ({
        title: String(item.title || "Untitled result").slice(0, 180),
        url: String(item.url || ""),
        content: String(item.content || "").slice(0, 420),
        score: Number(item.score || 0)
      })).filter(item => /^https?:\/\//i.test(item.url)) : [];

      return json({ query, results, count: results.length }, 200, origin);
    } catch {
      return json({ error: "NOVA could not reach the search provider. Check the connection and try again." }, 502, origin);
    }
  }
};
