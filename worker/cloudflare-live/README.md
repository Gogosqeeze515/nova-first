# Live Cloudflare Supabase repair
This is the tested production snapshot for nova-first-api, Worker version 24 (3d95b8cb-a2ff-4ee6-b9f9-ca9083d32155) deployed 2026-12-30. It is kept separate from concurrent native-model changes on main.

Entry module: deployed.js, with index.js, models.js and legacy.js uploaded as ES modules. Existing Workers AI and Tavily bindings are retained. The live free model uses the pre-existing Cloudflare-hosted GPT-OSS / Qwen fallback when no OpenRouter credential is configured; it is not a self-trained Reepd model.

Bindings:
- AI (Workers AI), DB (existing D1 database), TAVILY_API_API (existing secret)
- SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY (public project values)
- REEPD_USAGE_PROOF (random 256-bit Worker secret, never commit)
- Supabase Edge Function reepd-worker-usage, deployed from usage-edge.ts with WORKER_HASH replaced by the SHA-256 hex digest of REEPD_USAGE_PROOF. The runtime-provided Supabase service role key must never be sent to clients. The Edge Function performs its own server-proof, live Auth user, account status, and ownership checks; its gateway JWT check is disabled to allow the function's explicit verification.

Existing D1 login/token and owner routes are retained, but old registration/setup endpoints return 410; new accounts use verified Supabase signup. The Supabase owner role is determined exclusively by refreshed app_metadata. Ordinary users cannot list or ban accounts; owner accounts cannot be banned. Supabase ban/unban uses the Auth admin account status. The historic D1 ban reason is not migrated and no existing accounts are moved. Chat/code preserve plan restrictions and require verified sessions; search remains authenticated like the previous production Worker. Usage records are restricted to the authenticated account and contain provider-reported counts only.

Run `node --test worker/cloudflare-live/deployed.test.js` to test the deployment wrapper. The production API was tested with a temporary confirmed account, real chat and code requests, actual usage counts, authenticated web search, rejection of forged and missing tokens, CORS restrictions, normal-user admin denial, and Pro model gating. The temporary account and its usage were removed and temporary QA provisioning logic was removed from the deployed Edge Function. No user account passwords or roles were changed.

The concurrent native-only model work on main was not modified. Do not replace it with this snapshot without reviewing that architectural choice.
