# Reepd API

The local server uses a simulation from preview.js when OPENROUTER_API_KEY is absent. The standalone Worker entry in index.js does not import it. The existing hosted service has not been replaced.

| Route | Access | Behavior |
| --- | --- | --- |
| POST /chat | Verified Supabase bearer | Five recent exchanges plus the prompt |
| POST /code | Verified Supabase bearer | Edit or explain a single file |
| POST /search | Public | Tavily results |
| POST /preview | Verified bearer, local server only | Per-account in-memory totals |

## Runtime configuration for a future release

Use the cf CLI for this project. Configure a LIMITER rate-limit binding, APP_ORIGINS as comma-separated approved frontend origins, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY matching config.js, plus server-only secrets OPENROUTER_API_KEY, SUPABASE_SECRET_KEY and TAVILY_API_KEY. The Free model catalogue routes `reepd/free` to OpenRouter's `openrouter/free` router, which selects an eligible zero-price chat model across providers. Free-model availability and rate limits are controlled by OpenRouter and upstream providers; never add paid fallbacks. A new deployment must not include preview or localUsage bindings. Point REEPD_API at the updated Worker origin only after verification. Add the final frontend URL to the project's allowed Supabase email redirects.

Chat and Code accept a model ID and optional effort from worker/models.js. Deploy that module with the entry point. Omitted model IDs use the first free model. Paid IDs and unsupported effort settings are rejected.

The gateway verifies identity via Supabase Auth, rejects anonymous or unconfirmed users, and takes token counts from the model response. Real charges and recorded counts can diverge if the provider omits usage or if both database write attempts fail. The gateway reports those errors instead of inventing counts. Verify the live model response shape and all routes before release. The local test suite does not invoke a hosted AI model.

Retiring the previous public routes and migrating any previous owner controls are separate release tasks. Do not assume the new gateway controls requests made directly to an older service.
