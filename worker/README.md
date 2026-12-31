# Reepd API

The Worker gateway authenticates verified Supabase users, enforces plan allowances, calls the selected AI provider, and records token usage. The GitHub Pages preview is not live model inference.

| Route | Access | Behavior |
| --- | --- | --- |
| POST /chat | Verified Supabase bearer | Chat completion from selected model |
| POST /code | Verified Supabase bearer | Edit or explain a single file |
| POST /search | Public | Tavily results |
| POST /account | Verified Supabase bearer | Plan, token allowance, and configured model IDs |
| POST /preview | Verified bearer, local server only | Per-account in-memory preview totals |

## Multi-provider models

The catalogue is in `models.js`. OpenRouter-backed entries include the automatic `openrouter/free` router and explicit model IDs. Set `OPENROUTER_API_KEY` as a Worker secret. The account route only advertises OpenRouter models when that secret exists.

OpenAI GPT-6.1 Sol, Claude Sonnet 5.6, and Claude Opus 5.6 use their verified OpenRouter model IDs through the same OpenRouter key. These are paid endpoints, so they are hidden and rejected by default. The project owner must explicitly set `ENABLE_PAID_MODELS=true` on the Worker after approving billing. Free Nemotron and GLM entries remain available with the existing OpenRouter key.

The automatic router can choose an eligible free model. Explicit model selections are sent to their configured model ID. Provider availability and rate limits can change. Failed requests return an error; the gateway never silently changes to a paid model.

The native Reepd Core route is separate. It requires `REEPD_INFERENCE_URL` and `REEPD_FREE_MODEL_ID` after the LoRA adapter has actually been trained, stored, and served.

## Runtime configuration

Configure a LIMITER rate-limit binding, APP_ORIGINS, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and server-only secrets OPENROUTER_API_KEY, SUPABASE_SECRET_KEY, and TAVILY_API_KEY. For native Reepd Core inference, configure the model URL and model ID as well. A production deployment must not include preview or localUsage bindings. Point REEPD_API at the Worker only after verifying authentication, usage recording, all model routes, and provider failures.

The gateway reads token counts from the provider response. It does not fabricate counts when usage is missing. The local test suite mocks provider responses; it does not prove that live provider credentials or deployment are configured.
