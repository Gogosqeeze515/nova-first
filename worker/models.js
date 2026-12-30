// Reepd's model catalogue. All OpenRouter entries below are free variants.
// Provider availability and rate limits can change; never silently fall back to paid models.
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
  free('reepd/free', 'Reepd Auto · Multi-provider', 'openrouter/free'),
  free('reepd/gemma-4-31b', 'Google · Gemma 4 31B', 'google/gemma-4-31b-it:free'),
  free('reepd/gemma-4-26b', 'Google · Gemma 4 26B A4B', 'google/gemma-4-26b-a4b-it:free'),
  free('reepd/nemotron-lightning', 'NVIDIA · Nemotron 3.5 Lightning', 'nvidia/nemotron-3.5-lightning:free'),
  free('reepd/nemotron-super', 'NVIDIA · Nemotron 3.5 Super VL', 'nvidia/nemotron-3.5-super-vl:free'),
  free('reepd/nemotron-ultra', 'NVIDIA · Nemotron 3 Ultra', 'nvidia/nemotron-3-ultra-550b-a55b:free'),
  free('reepd/intellect-4', 'Prime Intellect · INTELLECT-4', 'prime-intellect/intellect-4:free'),
  free('reepd/flint-1-1', 'Recursive · Flint 1.1', 'recursive/flint-v1.1:free'),
  free('reepd/particle-1', 'Particle AI · Particle-1', 'particle-ai/particle-1:free'),
  free('reepd/glm-5-3', 'Z.ai · GLM 5.3', 'z-ai/glm-5.3:free'),
  { id: 'reepd/core', name: 'Reepd Core · Native', plan: 'free', provider: 'self-hosted', env: 'REEPD_FREE_MODEL_ID', maxOutputTokens: { chat: 3072, code: 6144 } },
  { id: 'reepd/plus', name: 'Reepd Plus · Advanced', plan: 'plus', provider: 'self-hosted', env: 'REEPD_PLUS_MODEL_ID', maxOutputTokens: { chat: 8192, code: 12288 } },
  { id: 'reepd/pro', name: 'Reepd Pro · Max', plan: 'pro', provider: 'self-hosted', env: 'REEPD_PRO_MODEL_ID', maxOutputTokens: { chat: 16384, code: 24576 } }
]
export const planRank = { free: 0, plus: 1, pro: 2 }
