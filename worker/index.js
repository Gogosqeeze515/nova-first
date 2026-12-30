import {models} from './models.js'
const defaults = ['http://localhost:8787','http://127.0.0.1:8787','https://gogosqeeze515.github.io']

async function readBody(request) {
  const reader = request.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder()
  let size = 0, text = ''
  for (;;) {
    const {done,value} = await reader.read()
    if (done) break
    size += value.length
    if (size > 200000) {
      await reader.cancel()
      return null
    }
    text += decoder.decode(value,{stream:true})
  }
  return JSON.parse(text + decoder.decode())
}

function promptFor(feature, body) {
  if (feature === 'code') {
    const {task,code='',filename='index.html',kind} = body
    if (typeof task !== 'string' || !task.trim() || task.length>5000 ||
        typeof code !== 'string' || code.length>24000 || typeof filename !== 'string') return
    const action = kind === 'explain' ? 'Explain the file and identify likely bugs.' :
      'Return only the complete revised file without commentary or Markdown fences. Preserve unrelated changes.'
    return [
      {role:'system', content:'You are Reepd Code by Odd. Keep responses age-appropriate. Never claim to run code. '+action},
      {role:'user', content:JSON.stringify({task,filename:filename.slice(0,120),code})}
    ]
  }
  if (!Array.isArray(body.messages)) return
  const messages = body.messages.slice(-11).map(m=>({
    role:m?.role==='assistant'?'assistant':'user',
    content:typeof m?.content==='string'?m.content.trim().slice(0,6000):''
  }))
  if (!messages.at(-1)?.content || messages.at(-1).role!=='user') return
  return [{role:'system',content:'You are Reepd AI, an assistant by Odd. Be clear, accurate and age-appropriate. Acknowledge uncertainty. Never claim access to tools or data you do not have.'},...messages]
}

async function search(env, query, reply) {
  const key = env.TAVILY_API_KEY || env.TAVILY_API_API
  if (!key) return reply({error:'Web search is not configured yet.'},503)
  if (typeof query !== 'string' || query.trim().length < 2) return reply({error:'Enter a longer search.'},400)
  const response = await fetch('https://api.tavily.com/search',{
    method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({query:query.slice(0,240),max_results:8,safe_search:true,include_answer:false}),
    signal:AbortSignal.timeout(15000)
  })
  if (!response.ok) return reply({error:'Search failed. Try again later.'},502)
  const {results} = await response.json()
  return reply({results:results.filter(r=>/^https?:\/\//i.test(r.url)).slice(0,8)
    .map(({title,url,content})=>({title,url,content:String(content).slice(0,420)}))})
}

async function record(env, row) {
  if(env.preview || env.localUsage)return (env.preview || env.localUsage).record(row)
  const key=env.SUPABASE_SECRET_KEY
  const headers={'Content-Type':'application/json',apikey:key,Prefer:'return=minimal'}
  if (key.startsWith('eyJ')) headers.Authorization='Bearer '+key
  // Retry with the same primary key if the network drops after the insert.
  for(let attempt=0;attempt<2;attempt++){
    const result=await fetch(env.SUPABASE_URL+'/rest/v1/reepd_usage',{
      method:'POST',headers,body:JSON.stringify(row),signal:AbortSignal.timeout(6000)
    }).catch(()=>null)
    if (result?.ok || (attempt && result?.status===409)) return true
    if (result && result.status<500) break
  }
  return false
}

export default {
  async fetch(request,env) {
    const origin=request.headers.get('Origin')
    const allowed=(env.APP_ORIGINS?.split(',').map(s=>s.trim()) || defaults)
    if(origin && !allowed.includes(origin)) return new Response(null,{status:403})
    const headers={
      'Cache-Control':'no-store','Vary':'Origin',
      'Access-Control-Allow-Origin':origin || allowed[0],
      'Access-Control-Allow-Methods':'POST, OPTIONS',
      'Access-Control-Allow-Headers':'Content-Type, Authorization'
    }
    const reply=(data,status=200)=>Response.json(data,{status,headers})
    if(request.method==='OPTIONS') return new Response(null,{status:204,headers})
    if(request.method!=='POST') return reply({error:'Use POST.'},405)
    const path=new URL(request.url).pathname
    if(!['/chat','/code','/search'].includes(path) && !((env.preview || env.localUsage) && path==='/preview')) return reply({error:'Unknown endpoint.'},404)
    const url=env.SUPABASE_URL, key=env.SUPABASE_PUBLISHABLE_KEY
    const configured=url && key && !key.startsWith('sb_secret_') && key!==env.SUPABASE_SECRET_KEY
    try {
      const ip=request.headers.get('CF-Connecting-IP') || 'local'
      if(env.LIMITER && !(await env.LIMITER.limit({key:ip})).success)
        return reply({error:'Wait a minute before trying again.'},429)
      if(path==='/search') return await search(env,(await readBody(request))?.query,reply)
      const authorization=request.headers.get('Authorization')
      const unauthorized=()=>reply({error:'Please sign in to continue.'},401)
      if(!/^Bearer [^\s]+$/i.test(authorization || '')) return unauthorized()
      if(!configured || (!env.preview && ((!env.localUsage && !env.SUPABASE_SECRET_KEY) || !env.OPENROUTER_API_KEY)))
        return reply({error:'The AI service is not configured yet.'},503)
      const auth=await fetch(url+'/auth/v1/user',{headers:{apikey:key,authorization},signal:AbortSignal.timeout(8000)})
      if(!auth.ok) return auth.status<500?unauthorized():reply({error:'Account service unavailable.'},503)
      const user=await auth.json()
      if(!user.id || user.is_anonymous || !user.email_confirmed_at) return unauthorized()
      if(path==='/preview')return reply((env.preview || env.localUsage).read(user.id))
      const body=await readBody(request).catch(()=>null)
      const feature=path.slice(1)
      const messages=body && promptFor(feature,body)
      if(!messages) return reply({error:'Check your message and file size.'},400)
      const model=body.model===undefined?(env.REEPD_INFERENCE_URL && env.REEPD_MODEL_ID ? 'reepd/core' : models[0].id):body.model
      const choice=models.find(item=>item.id===model)
      const selfHosted=model==='reepd/core'
      if(selfHosted && (!env.REEPD_INFERENCE_URL || !env.REEPD_MODEL_ID))return reply({error:'Reepd Core inference is not configured yet.'},503)
      if(!selfHosted && (!choice || !model.endsWith(':free')))return reply({error:'Choose an available model.'},400)
      const effort=body.effort===undefined?choice?.levels?.[0]:body.effort
      if(effort!==undefined && !choice.levels?.includes(effort))
        return reply({error:'Unsupported effort level.'},400)
      const params={messages,max_tokens:effort?8192:feature==='chat'?3000:6000}
      if(effort)params.reasoning={effort,exclude:true}
      let result
      if(selfHosted && !env.preview) {
        const endpoint=env.REEPD_INFERENCE_URL.replace(/\\/$/,'')+'/v1/chat/completions'
        const headers={'Content-Type':'application/json'}
        if(env.REEPD_INFERENCE_KEY)headers.Authorization='Bearer '+env.REEPD_INFERENCE_KEY
        const response=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({model:env.REEPD_MODEL_ID,...params}),signal:AbortSignal.timeout(75000)})
        result=await response.json().catch(()=>null)
        if(!response.ok || !result || result.error)return reply({error:'Reepd Core inference is unavailable. Check the model server.'},503)
      } else if(env.preview) result=await env.AI.run(model,params)
      else {
        const response=await fetch('https://openrouter.ai/api/v1/chat/completions',{
          method:'POST',headers:{Authorization:'Bearer '+env.OPENROUTER_API_KEY,'Content-Type':'application/json'},
          body:JSON.stringify({model,...params,provider:{max_price:{prompt:0,completion:0,request:0},require_parameters:true}}),
          signal:AbortSignal.timeout(75000)
        })
        result=await response.json().catch(()=>null)
        if(!response.ok || !result || result.error){
          if(response.status===429 || result?.error?.code===429)
            return reply({error:'Free request limit reached. Try again later.'},429)
          return reply({error:'This free model is unavailable. Try another model or check the server configuration.'},503)
        }
      }
      const usage=result?.usage ?? result?.result?.usage
      const input=usage?.prompt_tokens ?? usage?.input_tokens
      const output=usage?.completion_tokens ?? usage?.output_tokens
      if(![input,output].every(n=>Number.isSafeInteger(n)&&n>=0) || input+output===0)
        return reply({error:'The model did not report token usage. No estimate was added.'},502)
      const saved=await record(env,{id:crypto.randomUUID(),user_id:user.id,model,feature,
        input_tokens:input,output_tokens:output})
      if(!saved) return reply({error:'Could not save token usage. Check the usage service before retrying.'},503)
      const answer=result.response || result.choices?.[0]?.message?.content || result.result?.response
      if(typeof answer!=='string' || !answer.trim())
        return reply({error:'The model returned an empty response. Its token use was recorded.'},502)
      if(result.choices?.[0]?.finish_reason==='length' && feature==='code')return reply({error:'Response too long. Your file is unchanged.'},502)
      return reply({answer,model,simulated:!!env.preview,usage:{input,output}})
    } catch {
      return reply({error:'The service could not complete the request. Try again later.'},502)
    }
  }
}
