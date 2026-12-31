// Reepd's compact model catalogue: four dependable free chat models.
export const plans = {
  free: { name: 'Free', monthlyTokens: 100000 },
  plus: { name: 'Plus', monthlyTokens: 2000000 },
  pro: { name: 'Pro', monthlyTokens: 10000000 }
}
const limits = { chat: 4096, code: 8192 }
const free = (id, name, modelId) => ({
  id, name, plan: 'free', provider: 'openrouter', modelId,
  maxOutputTokens: limits
})
export const models = [
  free('reepd/free', 'Reepd Auto', 'openrouter/free'),
  free('reepd/nemotron-super', 'NVIDIA · Nemotron 3.5 Super VL', 'nvidia/nemotron-3.5-super-vl:free'),
  free('reepd/glm-5-3', 'Z.ai · GLM 5.3', 'z-ai/glm-5.3-20260816:free'),
  free('reepd/intellect-4', 'Prime Intellect · INTELLECT-4', 'prime-intellect/intellect-4:free')
]
export const planRank = { free: 0, plus: 1, pro: 2 }
