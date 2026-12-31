// Free Cloudflare Workers AI catalogue. No third-party provider key is required.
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
  cloudflare('reepd/qwen', 'Qwen · Qwen 3.8 27B', '@cf/qwen/qwen3.8-27b'),
  cloudflare('reepd/llama', 'Meta · Llama 3.3 70B', '@cf/meta/llama-3.3-70b-instruct-fp8-fast')
]
export const planRank = { free: 0, plus: 1, pro: 2 }
