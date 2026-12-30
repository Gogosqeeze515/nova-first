# Reepd AI by Odd

## [Open Reepd AI ↗](https://gogosqeeze515.github.io/nova-first/)

Reepd's model selector now has a multi-provider catalogue: an automatic free router plus individually selectable free models from Google, NVIDIA, Prime Intellect, Recursive, Particle AI, and Z.ai.

## AI model providers

- **Reepd Auto** — OpenRouter's free router selects an eligible free chat model for each request.
- **Google** — Gemma 4 31B and Gemma 4 26B A4B.
- **NVIDIA** — Nemotron 3.5 Lightning, Nemotron 3.5 Super VL, and Nemotron 3 Ultra.
- **Prime Intellect** — INTELLECT-4.
- **Recursive** — Flint 1.1.
- **Particle AI** — Particle-1.
- **Z.ai** — GLM 5.3.
- **Reepd Core** — separate native-model fine-tuning pipeline in `training/`; it is not yet a trained or deployed model.

The provider list uses OpenRouter's free model IDs. Free capacity, rate limits, and availability can change. Every explicit provider choice stays on that provider/model ID; the automatic router chooses an eligible free model. Reepd does not silently fall back to paid inference.

## Runtime configuration

For live provider replies, configure `OPENROUTER_API_KEY` as a server-side Cloudflare Worker secret (or in the ignored local `.env` for local development). Never put this key in `config.js`, browser JavaScript, or the public repository. Without the secret, the live model gateway returns a configuration error; the GitHub Pages preview is not live model inference.

The native Reepd Core model requires a completed GPU training run, an approved model-storage location, an OpenAI-compatible inference server, and server-side `REEPD_INFERENCE_URL` plus `REEPD_FREE_MODEL_ID` configuration. Training source code does not mean weights have been produced.

## Local preview

Use Node 24. Run `npm ci`, `npm run build`, and `npm run dev`. Open [localhost:3000](http://localhost:3000). Opening the HTML file directly skips the local API and is unsuitable for email callbacks.

Chat and Code require verified accounts. Keep all provider credentials server-side. Free provider capacity may be rate-limited or temporarily unavailable; select another free model or retry later. No paid fallback is configured.

## Checks

- `npm test` runs the gateway and database tests.
- Rebuild `app.js` from `client.js` after source changes.
- See [worker/README.md](worker/README.md) for API deployment requirements and [training/README.md](training/README.md) for the Reepd Core experiment.
