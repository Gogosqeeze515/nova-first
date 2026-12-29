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

async function readBody(request) {
  try { return await request.json(); }
  catch { return null; }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = origin || "https://gogosqeeze515.github.io";
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return json({ error: "Origin not allowed." }, 403, "https://gogosqeeze515.github.io");
    }
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": allowedOrigin,
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin"
        }
      });
    }
    const url = new URL(request.url);
    if (request.method !== "POST") return json({ error: "Use POST." }, 405, allowedOrigin);
    const body = await readBody(request);
    if (!body) return json({ error: "Invalid JSON request." }, 400, allowedOrigin);

    if (url.pathname === "/chat") {
      const message = typeof body.message === "string" ? body.message.trim().slice(0, 6000) : "";
      if (message.length < 1) return json({ error: "Enter a message." }, 400, allowedOrigin);
      if (!env.AI) return json({ error: "NOVA AI is not configured." }, 503, allowedOrigin);
      try {
        const result = await env.AI.run("@cf/zai-org/glm-4.7-flash", {
          messages: [
            { role: "system", content: "You are NOVA, the AI assistant inside NOVA First by Odd Co. Be clear, accurate, calm, and helpful. Admit uncertainty. Do not claim access to the user's device, files, or accounts unless a tool explicitly provides it. Keep responses age-appropriate." },
            { role: "user", content: message }
          ],
          max_tokens: 900
        });
        const answer = typeof result === "string" ? result : (result?.response || result?.result || result?.choices?.[0]?.message?.content || "");
        if (!answer) return json({ error: "The AI model returned an empty response." }, 502, allowedOrigin);
        return json({ answer: String(answer), model: "@cf/zai-org/glm-4.7-flash" }, 200, allowedOrigin);
      } catch {
        return json({ error: "NOVA AI could not complete that request. Please try again." }, 502, allowedOrigin);
      }
    }

    if (url.pathname === "/search") {
      if (!env.TAVILY_API_KEY) {
        return json({ error: "Web search needs a Tavily API key configured as a Worker secret." }, 503, allowedOrigin);
      }
      const query = typeof body.query === "string" ? body.query.trim().slice(0, 240) : "";
      if (query.length < 2) return json({ error: "Enter a search query of at least 2 characters." }, 400, allowedOrigin);
      try {
        const upstream = await fetch("https://api.tavily.com/search", {
          method: "POST",
          headers: {
            "Authorization": "Bearer " + env.TAVILY_API_KEY,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            query, search_depth: "basic", topic: "general", max_results: 8,
            include_answer: false, safe_search: true, country: "united states", language: "en"
          })
        });
        if (!upstream.ok) return json({ error: "The search provider returned an error. Please try again shortly." }, 502, allowedOrigin);
        const data = await upstream.json();
        const results = Array.isArray(data.results) ? data.results.slice(0, 8).map(item => ({
          title: String(item.title || "Untitled result").slice(0, 180),
          url: String(item.url || ""),
          content: String(item.content || "").slice(0, 420),
          score: Number(item.score || 0)
        })).filter(item => /^https?:\/\//i.test(item.url)) : [];
        return json({ query, results, count: results.length }, 200, allowedOrigin);
      } catch {
        return json({ error: "NOVA could not reach the search provider. Check the connection and try again." }, 502, allowedOrigin);
      }
    }
    return json({ error: "Unknown NOVA endpoint." }, 404, allowedOrigin);
  }
};