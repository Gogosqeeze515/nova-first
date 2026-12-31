# Reepd API

The Worker gateway authenticates verified Supabase users, enforces plan allowances, calls the selected AI provider, and records token usage. The GitHub Pages preview is not live model inference.

| Route | Access | Behavior |
| --- | --- | --- |
| POST /chat | Verified Supabase bearer | Chat completion from selected model |
| POST /code | Verified Supabase bearer | Edit or explain a single file |
| POST /search | Public | Tavily results |
| POST /account | Verified Supabase bearer | Plan, token allowance, and configured model IDs |
| POST /preview | Verified bearer, local server only | Per-account in-memory preview totals |

## Model providers

Reepd Auto is the default and uses Cloudflare Workers AI through the `AI` binding in `wrangler.toml`:

- `@cf/zai-org/glm-4.7-flash` — default Reepd Auto model.

Gemma is not in the current catalogue. Optional direct provider integrations are:

- OpenAI: `gpt-6.3-astra`
- Anthropic: `claude-opus-5-6` and `claude-sonnet-5-6`
- NVIDIA NIM: `nvidia/nemotron-3.5-lightning-30b-a3b` and `nvidia/nemotron-3.5-super-vl-120b-a12b`

The paid-provider models are hidden unless the matching server-side API key is configured and `ENABLE_PAID_MODELS=true`. Provider usage may incur charges; the app does not describe these integrations as free. The project owner should manage provider credentials and billing. Do not silently route a request to a different paid provider.

Workers AI has an included daily allocation on eligible plans; usage is subject to model availability, account limits, and Cloudflare pricing. Do not describe it as unlimited free inference.

## Runtime configuration

Configure a LIMITER rate-limit binding, APP_ORIGINS, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and server-only secrets SUPABASE_SECRET_KEY and TAVILY_API_KEY. The default Cloudflare model does not require OPENROUTER_API_KEY. Optional provider secrets are OPENAI_API_KEY, ANTHROPIC_API_KEY, and NVIDIA_API_KEY. A production deployment must not include preview or localUsage bindings. Point REEPD_API at the Worker only after verifying authentication, usage recording, model routes, and provider failures.

The gateway reads token counts from the provider response. It does not fabricate counts when usage is missing. The local test suite mocks provider responses; it does not prove that live provider credentials or deployment are configured.
