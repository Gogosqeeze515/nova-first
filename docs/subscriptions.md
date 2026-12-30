# Reepd subscriptions and model tiers

## Default allowances

These are initial product defaults, not prices:

| Plan | Monthly token allowance | Model access |
| --- | ---: | --- |
| Free | 100,000 | Reepd Free |
| Plus | 2,000,000 | Reepd Free + Reepd Plus |
| Pro | 10,000,000 | All three Reepd tiers |

Token usage counts both prompt and completion tokens. The monthly window resets at 00:00 UTC on the first day of each month. The gateway checks the allowance before each request and records provider-reported usage after completion. Per-response output ceilings also increase by tier: Free 3,072 chat / 6,144 code tokens; Plus 8,192 chat / 12,288 code tokens; Pro 16,384 chat / 24,576 code tokens.

## Model routing

- All three tiers route only to the Reepd-hosted inference server configured by `REEPD_INFERENCE_URL` and their corresponding `REEPD_*_MODEL_ID` variable.
- If a Reepd checkpoint is not configured, the gateway returns an unavailable error. It does not fall back to a third-party model.
- All Reepd-hosted tiers use the OpenAI-compatible `/v1/chat/completions` endpoint.

Configure these server-side secrets/variables on the Worker:

- `REEPD_INFERENCE_URL`
- `REEPD_FREE_MODEL_ID` (once a trained Reepd Free checkpoint is ready)
- `REEPD_PLUS_MODEL_ID`
- `REEPD_PRO_MODEL_ID`
- `REEPD_INFERENCE_KEY` (only if the inference server requires authentication)

Never put inference credentials in frontend configuration.

## Database and subscription activation

Apply migrations in order, including:

1. `202612300001_reepd_usage.sql`
2. `202612300002_reepd_subscriptions.sql`

The subscription table is deliberately inaccessible to browser clients. A trusted billing webhook or administrative backend must write an `active` subscription row for the correct user, plan, and billing period. The gateway checks that record server-side on every account/model request. Do not grant client-side write access to the table.

**Payment checkout and webhook processing are not connected yet.** No real subscription can be purchased or activated through the current UI. Connect a payment provider, verify webhook signatures server-side, and update this table only after a confirmed payment event before advertising paid plans for sale.

## Important implementation notes

- Current allowance values can be changed in `worker/models.js`.
- The current monthly check reads the usage ledger before inference. As with any check-then-write design, simultaneous requests can briefly race near the quota boundary; production billing should move quota reservation and usage settlement into an atomic database transaction.
- The independent Reepd Seed architecture in `foundation/` is not yet trained or deployed. The model workshop includes a MergeKit SLERP workflow and a local multi-teacher distillation/fine-tuning baseline. These workflows require compatible, legally usable local checkpoints and suitable compute; no merge or training run has occurred. Setting a model ID does not create model weights; it must point to a compatible, trained checkpoint served by the configured inference server.
