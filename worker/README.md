# NOVA Search Worker setup

This folder contains the server-side search proxy for NOVA. The Tavily API key must stay in Cloudflare Worker Secrets; never put it in `index.html`, GitHub, or a message.

## What is already in the repository

- `worker/index.js`: Cloudflare Worker endpoint. It accepts `POST /search`, calls Tavily, and returns a small set of safe-to-render result fields.
- `index.html`: NOVA's result-card UI and frontend request code. Search currently falls back to Google until the Worker URL is configured.

## Deployment checklist

An adult account holder should complete any provider account setup and review the provider's terms and billing.

1. Create/choose a Tavily account and obtain an API key. Do not paste the key into GitHub or ChatGPT.
2. In Cloudflare Dashboard, open **Workers & Pages** and create a Worker (a basic Hello World Worker is fine).
3. Open the Worker editor, replace its sample code with the complete contents of this repository's `worker/index.js`, then deploy.
4. In that Worker, open **Settings → Variables and Secrets**. Add a variable of type **Secret** named `TAVILY_API_KEY`, paste the Tavily key into the secret value field, and save/deploy. Do not use a plain text variable.
5. Copy the Worker URL. The endpoint NOVA needs is that URL followed by `/search`, for example `https://your-worker.your-subdomain.workers.dev/search`.
6. In `index.html`, find `const NOVA_SEARCH_ENDPOINT='';` and put the endpoint URL between the quotes. Commit the change to GitHub.
7. Open the GitHub Pages site and test a normal search. Results should appear in NOVA's result panel.

## Security notes

- Never commit the Tavily API key.
- The Worker only accepts requests from the NOVA GitHub Pages origin (and localhost for development).
- The Worker limits query length and result count, enables Tavily safe search, and returns only title, URL, and short text snippets.
- A free allowance, if available, is subject to the provider's current terms and usage limits. Search calls may incur charges if the allowance is exceeded.
