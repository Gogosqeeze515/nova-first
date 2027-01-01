# Reepd API

The Worker gateway authenticates verified Supabase users, enforces plan allowances, calls the selected AI provider, and records token usage. The GitHub Pages preview is not live model inference.

| Route | Access | Behavior |
| --- | --- | --- |
| POST /chat | Verified Supabase bearer | Chat completion from selected model |
| POST /code | Verified Supabase bearer | Edit or explain a single file |
| POST /search | Public | Tavily results |
| POST /account | Verified Supabase bearer | Plan, token allowance, and configured model IDs |
| POST /preview | Verified bearer, local server only | Per-account in-memory preview totals |

## Model catalogue

Reepd exposes Reepd Auto and four selected hosted models with currently listed $0 OpenRouter variants:

- OpenAI GPT-OSS 120B — `openai/gpt-oss-120b:free`
- Meta Llama 3.3 70B Instruct — `meta-llama/llama-3.3-70b-instruct:free`
- NVIDIA Nemotron 3.5 Super VL — `nvidia/nemotron-3.5-super-vl:free`
- Z.ai GLM 5.3 — `z-ai/glm-5.3:free`

The four hosted models use the existing OpenRouter adapter. Configure the server-only `OPENROUTER_API_KEY` Worker secret. The `:free` variants have provider-side rate limits and availability can change; zero token pricing does not mean unlimited capacity or guaranteed uptime. The OpenRouter free account currently documents a 50-request/day and 20-request/minute cap for `:free` variants. The app must not silently fall back to a paid model.

GPT-OSS 120B is OpenAI's open-weight model, not the proprietary GPT-6/ChatGPT API model. Llama 3.3 70B is a Meta open-weight model. These are genuine models from their respective developers, but not paid proprietary model endpoints.

Reepd Auto uses Cloudflare Workers AI through the `AI` binding:

- `@cf/zai-org/glm-4.7-flash`

Workers AI has an included daily allocation on eligible plans; usage is subject to model availability, account limits, and Cloudflare pricing. Do not describe it as unlimited free inference.

## Runtime configuration

Configure a LIMITER rate-limit binding, APP_ORIGINS, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and server-only secrets SUPABASE_SECRET_KEY and TAVILY_API_KEY. Reepd Auto requires the Workers AI `AI` binding. The four hosted catalogue models require `OPENROUTER_API_KEY`. Do not put provider keys in frontend files or expose them to browsers.

The gateway reads token counts from the provider response. It does not fabricate counts when usage is missing. The local test suite mocks provider responses; it does not prove that live provider credentials or deployment are configured.
