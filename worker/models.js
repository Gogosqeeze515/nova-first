// Reepd model catalogue. Keep only the four verified free hosted models plus Reepd Auto.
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
  model('reepd/free', 'Reepd Auto · GLM 4.7 Flash', 'cloudflare', '@cf/zai-org/glm-4.7-flash'),
  model('nvidia/nemotron-super-vl', 'NVIDIA · Nemotron 3.5 Super VL', 'openrouter', 'nvidia/nemotron-3.5-super-vl:free'),
  model('particle/particle-1', 'Particle AI · Particle-1', 'openrouter', 'particle-ai/particle-1:free'),
  model('zai/glm-5.3', 'Z.ai · GLM 5.3', 'openrouter', 'z-ai/glm-5.3:free'),
  model('nvidia/nemotron-lightning', 'NVIDIA · Nemotron 3.5 Lightning', 'openrouter', 'nvidia/nemotron-3.5-lightning:free')
]
export const planRank = { free: 0, plus: 1, pro: 2 }
