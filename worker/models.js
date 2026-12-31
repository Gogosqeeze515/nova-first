// Reepd model catalogue. Paid-provider models remain disabled until the project owner
// configures credentials and explicitly enables paid inference.
export const plans = {
  free: { name: 'Free', monthlyTokens: 100000 },
  plus: { name: 'Plus', monthlyTokens: 2000000 },
  pro: { name: 'Pro', monthlyTokens: 10000000 }
}
const limits = { chat: 8192, code: 12288 }
const model = (id, name, provider, modelId, options = {}) => ({
  id, name, provider, modelId, plan: options.plan || 'free',
  paid: options.paid === true, maxOutputTokens: limits
})
export const models = [
  model('reepd/auto', 'Reepd Auto · GLM 4.7 Flash', 'cloudflare', '@cf/zai-org/glm-4.7-flash'),
  model('nvidia/nemotron-lightning', 'NVIDIA · Nemotron 3.5 Lightning', 'nvidia', 'nvidia/nemotron-3.5-lightning-30b-a3b', {plan:'pro',paid:true}),
  model('nvidia/nemotron-super-vl', 'NVIDIA · Nemotron 3.5 Super VL', 'nvidia', 'nvidia/nemotron-3.5-super-vl-120b-a12b', {plan:'pro',paid:true}),
  model('openai/gpt-6.3-astra', 'OpenAI · GPT-6.3 Astra', 'openai', 'gpt-6.3-astra', {plan:'pro',paid:true}),
  model('anthropic/claude-opus-5.6', 'Anthropic · Claude Opus 5.6', 'anthropic', 'claude-opus-5-6', {plan:'pro',paid:true}),
  model('anthropic/claude-sonnet-5.6', 'Anthropic · Claude Sonnet 5.6', 'anthropic', 'claude-sonnet-5-6', {plan:'pro',paid:true})
]
export const planRank = { free: 0, plus: 1, pro: 2 }
