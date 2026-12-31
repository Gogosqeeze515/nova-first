// Free-tier Cloudflare Workers AI catalogue. No third-party API key is required.
export const plans = {
  free: { name: 'Free', monthlyTokens: 100000 },
  plus: { name: 'Plus', monthlyTokens: 2000000 },
  pro: { name: 'Pro', monthlyTokens: 10000000 }
}
const limits = { chat: 8192, code: 12288 }
const cloudflare = (id, name, modelId, options = {}) => ({
  id, name, plan: 'free', provider: 'cloudflare', modelId, maxOutputTokens: limits, ...options
})
export const models = [
  cloudflare('reepd/free', 'Reepd Auto · Gemma 4', '@cf/google/gemma-4-26b-a4b-it'),
  cloudflare('reepd/nemotron', 'NVIDIA · Nemotron 3 120B', '@cf/nvidia/nemotron-3-120b-a12b'),
  cloudflare('reepd/glm', 'Z.ai · GLM 4.7 Flash', '@cf/zai-org/glm-4.7-flash'),
  cloudflare('reepd/gpt-oss', 'OpenAI · GPT-OSS 120B', '@cf/openai/gpt-oss-120b'),
  cloudflare('reepd/llama', 'Meta · Llama 3.3 70B', '@cf/meta/llama-3.3-70b-instruct-fp8-fast'),
  cloudflare('reepd/qwen', 'Qwen · Qwen 3.8 27B', '@cf/qwen/qwen3.8-27b')
]
export const planRank = { free: 0, plus: 1, pro: 2 }
