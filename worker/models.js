// Provider model catalogue. IDs are the exact identifiers accepted by each upstream API.
export const plans = {
  free: { name: 'Free', monthlyTokens: 100000 },
  plus: { name: 'Plus', monthlyTokens: 2000000 },
  pro: { name: 'Pro', monthlyTokens: 10000000 }
}
const limits = { chat: 8192, code: 12288 }
const openrouter = (id, name, modelId, maxOutputTokens = limits) => ({
  id, name, plan: 'free', provider: 'openrouter', modelId, maxOutputTokens
})
const anthropic = (id, name, modelId, maxOutputTokens = limits) => ({
  id, name, plan: 'free', provider: 'anthropic', modelId, maxOutputTokens
})
export const models = [
  openrouter('reepd/free', 'Reepd Auto', 'openrouter/free'),
  openrouter('reepd/gpt', 'OpenAI · GPT-6.1 Terra', 'openai/gpt-6.1-terra'),
  anthropic('reepd/claude-sonnet', 'Anthropic · Claude Sonnet 5.6', 'claude-sonnet-5-6'),
  anthropic('reepd/claude-opus', 'Anthropic · Claude Opus 5.6', 'claude-opus-5-6'),
  openrouter('reepd/nemotron', 'NVIDIA · Nemotron 3.5 Super VL', 'nvidia/nemotron-3.5-super-vl:free'),
  openrouter('reepd/glm', 'Z.ai · GLM 5.3', 'z-ai/glm-5.3-20260816:free')
]
export const planRank = { free: 0, plus: 1, pro: 2 }
