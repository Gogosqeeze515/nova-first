// Reepd's model catalogue. Reepd-hosted models take precedence when configured.
export const plans = {
  free: { name: 'Free', monthlyTokens: 100000 },
  plus: { name: 'Plus', monthlyTokens: 2000000 },
  pro: { name: 'Pro', monthlyTokens: 10000000 }
}
export const models = [
  { id: 'reepd/free', name: 'Reepd Free · Standard', plan: 'free', provider: 'self-hosted', env: 'REEPD_FREE_MODEL_ID', fallbackId: 'google/gemma-4-31b-it:free' },
  { id: 'reepd/plus', name: 'Reepd Plus · Advanced', plan: 'plus', provider: 'self-hosted', env: 'REEPD_PLUS_MODEL_ID' },
  { id: 'reepd/pro', name: 'Reepd Pro · Max', plan: 'pro', provider: 'self-hosted', env: 'REEPD_PRO_MODEL_ID' }
]
export const planRank = { free: 0, plus: 1, pro: 2 }
