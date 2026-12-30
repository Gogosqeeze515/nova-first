# Reepd AI by Odd

## [Open Reepd AI ↗](https://gogosqeeze515.github.io/nova-first/)

Open the website directly in your browser. No download or local setup is needed. The public preview includes the model selector and effort controls. Live replies require a hosted API.

## AI model providers

The selector includes Reepd Auto (OpenRouter free routing) and individually selectable free models from Google (Gemma 4), NVIDIA (Nemotron 3), Prime Intellect (INTELLECT-4), Recursive (Flint 1.1), Particle AI (Particle-1), and Z.ai (GLM 5.3). Provider IDs and availability are maintained in `worker/models.js`. Free routes can be rate-limited or temporarily unavailable; Reepd never silently falls back to paid inference.

Reepd Core has a separate LoRA fine-tuning pipeline in `training/`. It is not yet a trained or deployed model: a GPU run, held-out evaluation, model hosting, and inference configuration are still required.

## Local preview

Use Node 24. Run `npm ci`, `npm run build`, and `npm run dev`. Open [localhost:3000](http://localhost:3000). Opening the HTML file directly skips the local API and is unsuitable for email callbacks.

The introduction, prompt suggestions and search workspace are public. Supabase email sign-up and password sign-in use the Reepd AI project in US East. Confirm your email if prompted, then sign in from the original tab to resume a pending prompt. Chat and Code require verified accounts. Use the account button to see usage and sign out.

For live provider replies, configure `OPENROUTER_API_KEY` as a server-side Cloudflare Worker secret or in the ignored local `.env` for local development. Never put this key in `config.js`, browser JavaScript, or the public repository. Without the secret, live provider inference is unavailable. The GitHub Pages preview is not live model inference.

Live local usage is held in memory unless you also configure SUPABASE_SECRET_KEY for durable usage records. Without OPENROUTER_API_KEY the local server verifies real Supabase access tokens and returns **simulated** model responses. Preview counts are per account, held in memory until server restart, and excluded from real usage. The Code preview leaves your file unchanged. URL navigation works locally. Web results require a Tavily key in the local server's TAVILY_API_KEY environment variable.

## Data and access

- Completed exchanges are saved in browser local storage by account. New chat starts a separate thread. The history picker reopens earlier threads. Sign-out clears the screen but leaves the device copy. Anyone with local browser storage access can read it. Clearing site data removes it. Old tab-only messages cannot be recovered after closing or refreshing the old page. Live chat sends the latest five complete exchanges and the new prompt to OpenRouter and the selected model provider, with up to 6,000 characters per message. Code sends the current file and task. Explicitly saved files, saved links and recent URLs use device storage scoped by account or guest. Private search stops adding to Recent. It does not hide requests from a search provider.
- Earlier browser storage is left intact. The new app does not assign old shared data or previous account privileges to a Supabase user. The historical owner report describes the old backend.
- The project URL and publishable key live in config.js. Never include privileged keys in client files. The migration in supabase/migrations has been applied to Reepd AI. It stores model usage without prompts or answers and restricts reads to the account owner.
- The API contract and deployment considerations are in [worker/README.md](worker/README.md). No changes to the previous hosted app are required for preview.

## Checks

- `npm test` runs the gateway and database tests, including the usage migration in an isolated PostgreSQL engine.
- With the local server running, `node tests/browser.mjs` exercises Chromium at 320, 390 and 1440 pixels. Set PLAYWRIGHT_PATH to the Playwright package directory and CHROME_PATH to a Chromium executable when using a different machine. Browser fixtures simulate account and model responses. Set LIVE_AUTH_CHECK=1 to also check rejection of a random nonexistent login against the configured project.
- tests/isolation.sql checks account isolation inside a transaction and rolls back its temporary fixtures.
- Rebuild app.js from client.js after changes. The original background can be regenerated using Python, Pillow and NumPy with `python3 art/landscape.py`.
