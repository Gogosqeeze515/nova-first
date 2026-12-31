// Canonical model IDs. Paid endpoints remain hidden unless the project owner enables them.
export const plans = {
  free: { name: 'Free', monthlyTokens: 100000 },
  plus: { name: 'Plus', monthlyTokens: 2000000 },
  pro: { name: 'Pro', monthlyTokens: 10000000 }
}
const limits = { chat: 8192, code: 12288 }
const openrouter = (id, name, modelId, options = {}) => ({
  id, name, plan: 'free', provider: 'openrouter', modelId, maxOutputTokens: limits, ...options
})
export const models = [
  openrouter('reepd/free', 'Reepd Auto', 'openrouter/free'),
  openrouter('reepd/gpt', 'OpenAI · GPT-6.1 Sol', 'openai/gpt-6.1-sol', { paid: true }),
  openrouter('reepd/claude-sonnet', 'Anthropic · Claude Sonnet 5.6', 'anthropic/claude-sonnet-5.6', { paid: true }),
  openrouter('reepd/claude-opus', 'Anthropic · Claude Opus 5.6', 'anthropic/claude-opus-5.6', { paid: true }),
  openrouter('reepd/nemotron', 'NVIDIA · Nemotron 3.5 Super VL', 'nvidia/nemotron-3.5-super-vl:free'),
  openrouter('reepd/glm', 'Z.ai · GLM 5.3', 'z-ai/glm-5.3:free')
]
export const planRank = { free: 0, plus: 1, pro: 2 }
