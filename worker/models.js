// Cloudflare Workers AI models. Usage is subject to Cloudflare's included daily allowance and limits.
export const plans = {
  free: { name: 'Free', monthlyTokens: 100000 },
  plus: { name: 'Plus', monthlyTokens: 2000000 },
  pro: { name: 'Pro', monthlyTokens: 10000000 }
}
const limits = { chat: 8192, code: 12288 }
const cloudflare = (id, name, modelId) => ({
  id, name, plan: 'free', provider: 'cloudflare', modelId, maxOutputTokens: limits
})
export const models = [
  cloudflare('reepd/free', 'Reepd Auto · GLM 4.7 Flash', '@cf/zai-org/glm-4.7-flash'),
  cloudflare('reepd/gemma', 'Google · Gemma 4 26B', '@cf/google/gemma-4-26b-a4b-it')
]
export const planRank = { free: 0, plus: 1, pro: 2 }
