// Reepd's model catalogue. Premium inference is routed only to Reepd-hosted model servers.
export const plans = {
  free: { name: 'Free', monthlyTokens: 100000 },
  plus: { name: 'Plus', monthlyTokens: 2000000 },
  pro: { name: 'Pro', monthlyTokens: 10000000 }
}
export const models = [
  { id: 'google/gemma-4-31b-it:free', name: 'Reepd Free · Standard', plan: 'free', provider: 'openrouter' },
  { id: 'reepd/plus', name: 'Reepd Plus · Advanced', plan: 'plus', provider: 'self-hosted', env: 'REEPD_PLUS_MODEL_ID' },
  { id: 'reepd/pro', name: 'Reepd Pro · Max', plan: 'pro', provider: 'self-hosted', env: 'REEPD_PRO_MODEL_ID' }
]
export const planRank = { free: 0, plus: 1, pro: 2 }
