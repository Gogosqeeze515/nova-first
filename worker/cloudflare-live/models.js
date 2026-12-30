// Reepd's model catalogue. Reepd-hosted models take precedence when configured.
export const plans = {
  free: { name: 'Free', monthlyTokens: 100000 },
  plus: { name: 'Plus', monthlyTokens: 2000000 },
  pro: { name: 'Pro', monthlyTokens: 10000000 }
}
export const models = [
  { id: 'reepd/free', name: 'Reepd Free · Standard', plan: 'free', provider: 'self-hosted', env: 'REEPD_FREE_MODEL_ID', fallbackId: 'google/gemma-4-31b-it:free', maxOutputTokens: { chat: 3072, code: 6144 } },
  { id: 'reepd/plus', name: 'Reepd Plus · Advanced', plan: 'plus', provider: 'self-hosted', env: 'REEPD_PLUS_MODEL_ID', maxOutputTokens: { chat: 8192, code: 12288 } },
  { id: 'reepd/pro', name: 'Reepd Pro · Max', plan: 'pro', provider: 'self-hosted', env: 'REEPD_PRO_MODEL_ID', maxOutputTokens: { chat: 16384, code: 24576 } }
]
export const planRank = { free: 0, plus: 1, pro: 2 }
