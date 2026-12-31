# Reepd API

The Worker gateway authenticates verified Supabase users, enforces plan allowances, calls the selected AI provider, and records token usage. The GitHub Pages preview is not live model inference.

| Route | Access | Behavior |
| --- | --- | --- |
| POST /chat | Verified Supabase bearer | Chat completion from selected model |
| POST /code | Verified Supabase bearer | Edit or explain a single file |
| POST /search | Public | Tavily results |
| POST /account | Verified Supabase bearer | Plan, token allowance, and configured model IDs |
| POST /preview | Verified bearer, local server only | Per-account in-memory preview totals |

## Cloudflare Workers AI

The default catalogue uses Cloudflare Workers AI, so no separate OpenRouter API key is needed. The Worker requires the `AI` binding configured in `wrangler.toml`. The initial catalogue uses:

- `@cf/zai-org/glm-4.7-flash` — general chat and reasoning.
- `@cf/google/gemma-4-26b-a4b-it` — an additional general-purpose model.

Workers AI has an included daily allocation on eligible plans; usage is subject to model availability, account limits, and Cloudflare pricing. Do not describe it as unlimited free inference. If the included allocation is exhausted, requests may be limited or require an account-plan change. The app must not silently switch to a paid third-party provider.

## Runtime configuration

Configure a LIMITER rate-limit binding, APP_ORIGINS, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and server-only secrets SUPABASE_SECRET_KEY and TAVILY_API_KEY. No OPENROUTER_API_KEY is required for the default Cloudflare models. A production deployment must not include preview or localUsage bindings. Point REEPD_API at the Worker only after verifying authentication, usage recording, model routes, and provider failures.

The gateway reads token counts from the provider response. It does not fabricate counts when usage is missing. The local test suite mocks provider responses; it does not prove that live provider credentials or deployment are configured.
