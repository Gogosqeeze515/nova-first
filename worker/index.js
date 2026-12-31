import {models,plans,planRank} from './models.js'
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

async function accountState(env,userId,email='') {
  if(['lpcusr@gmail.com','graysonfragale@gmail.com'].includes(String(email).toLowerCase()))
    return {plan:'pro',used:0};
  if(env.preview || env.localUsage) {
    const state=(env.preview || env.localUsage).read(userId)
    return {plan:'free',used:Number(state.chat||0)+Number(state.code||0)}
  }
  const key=env.SUPABASE_SECRET_KEY
  if(!key)return {plan:'free',used:0}
  const headers={apikey:key}
  if(key.startsWith('eyJ'))headers.Authorization='Bearer '+key
  const start=new Date()
  start.setUTCDate(1);start.setUTCHours(0,0,0,0)
  const [subResponse,usageResponse]=await Promise.all([
    fetch(env.SUPABASE_URL+'/rest/v1/reepd_subscriptions?user_id=eq.'+encodeURIComponent(userId)+'&select=plan,status,current_period_end&limit=1',{headers,signal:AbortSignal.timeout(6000)}),
    fetch(env.SUPABASE_URL+'/rest/v1/reepd_usage?user_id=eq.'+encodeURIComponent(userId)+'&created_at=gte.'+encodeURIComponent(start.toISOString())+'&select=input_tokens,output_tokens',{headers,signal:AbortSignal.timeout(6000)})
  ])
  if(!usageResponse.ok || (!subResponse.ok && subResponse.status!==404))throw Error('Account usage lookup failed')
  const [subs,rows]=await Promise.all([subResponse.ok?subResponse.json():[],usageResponse.json()])
  const sub=subs[0]
  const active=sub?.status==='active' && (!sub.current_period_end || Date.parse(sub.current_period_end)>Date.now())
  const plan=active && plans[sub.plan]?sub.plan:'free'
  const used=rows.reduce((sum,row)=>sum+Number(row.input_tokens||0)+Number(row.output_tokens||0),0)
  return {plan,used}
}

function activeBan(user) {
  const meta=user?.app_metadata || {}
  if(meta.ban_permanent===true || meta.ban_type==='permanent')
    return {permanent:true}
  const until=Date.parse(meta.ban_until || '')
  if(Number.isFinite(until) && until>Date.now())
    return {permanent:false,until:new Date(until).toISOString()}
  return null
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
    if(!['/chat','/code','/search','/account','/admin'].includes(path) && !((env.preview || env.localUsage) && path==='/preview')) return reply({error:'Unknown endpoint.'},404)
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
      if(!configured || (!env.preview && ((!env.localUsage && !env.SUPABASE_SECRET_KEY))))
        return reply({error:'The AI service is not configured yet.'},503)
      const auth=await fetch(url+'/auth/v1/user',{headers:{apikey:key,authorization},signal:AbortSignal.timeout(8000)})
      if(!auth.ok) return auth.status<500?unauthorized():reply({error:'Account service unavailable.'},503)
      const user=await auth.json()
      if(!user.id || user.is_anonymous || !user.email_confirmed_at) return unauthorized()
      const adminRole=String(user.email||'').toLowerCase()==='lpcusr@gmail.com'?'owner':String(user.email||'').toLowerCase()==='graysonfragale@gmail.com'?'co-owner':null
      if(path==='/admin') {
        if(!adminRole)return reply({error:'Admin access required.'},403)
        if(!env.SUPABASE_SECRET_KEY)return reply({error:'Admin service is not configured. Add the Supabase service-role secret to the Worker environment.'},503)
        const body=await readBody(request).catch(()=>null)
        const adminHeaders={apikey:env.SUPABASE_SECRET_KEY,Authorization:'Bearer '+env.SUPABASE_SECRET_KEY,'Content-Type':'application/json'}
        if(body?.action==='list') {
          const response=await fetch(url+'/auth/v1/admin/users?page=1&per_page=1000',{headers:adminHeaders,signal:AbortSignal.timeout(12000)})
          if(!response.ok)return reply({error:'Could not load registered accounts.'},502)
          const data=await response.json()
          return reply({role:adminRole,users:(data.users||[]).map(item=>({id:item.id,email:item.email||'',created_at:item.created_at,ban_permanent:item.app_metadata?.ban_permanent===true||item.app_metadata?.ban_type==='permanent',ban_until:item.app_metadata?.ban_until||null}))})
        }
        if(body?.action==='ban' && typeof body.userId==='string' && body.userId!==user.id && (body.permanent===true || Number.isFinite(body.durationMinutes)&&body.durationMinutes>=1&&body.durationMinutes<=525600)) {
          const lookup=await fetch(url+'/auth/v1/admin/users/'+encodeURIComponent(body.userId),{headers:adminHeaders,signal:AbortSignal.timeout(8000)})
          if(!lookup.ok)return reply({error:'Account not found.'},404)
          const target=await lookup.json()
          if(['lpcusr@gmail.com','graysonfragale@gmail.com'].includes(String(target.email||'').toLowerCase()))return reply({error:'Owner and co-owner accounts cannot be banned.'},403)
          const meta={...(target.app_metadata||{}),ban_permanent:body.permanent===true,ban_type:body.permanent===true?'permanent':'temporary',ban_until:body.permanent===true?null:new Date(Date.now()+body.durationMinutes*60000).toISOString()}
          const response=await fetch(url+'/auth/v1/admin/users/'+encodeURIComponent(body.userId),{method:'PUT',headers:adminHeaders,body:JSON.stringify({app_metadata:meta}),signal:AbortSignal.timeout(8000)})
          if(!response.ok)return reply({error:'Could not update the account ban.'},502)
          return reply({success:true})
        }
        return reply({error:'Invalid admin action.'},400)
      }
      const ban=activeBan(user)
      if(ban) return reply({error:ban.permanent?'This account is permanently banned.':'This account is temporarily banned.',
        code:'ACCOUNT_BANNED',permanent:ban.permanent,until:ban.until||null},403)
      if(path==='/preview')return reply((env.preview || env.localUsage).read(user.id))
      if(path==='/account') {
        const state=await accountState(env,user.id,user.email)
        const tier=plans[state.plan]
        const available=models.filter(item=>planRank[item.plan]<=planRank[state.plan] && (
          (env.preview && !item.paid) ||
          (item.provider==='cloudflare' && !!env.AI) ||
          (item.provider==='openai' && !!env.OPENAI_API_KEY && (!item.paid || env.ENABLE_PAID_MODELS==='true')) ||
          (item.provider==='anthropic' && !!env.ANTHROPIC_API_KEY && (!item.paid || env.ENABLE_PAID_MODELS==='true')) ||
          (item.provider==='nvidia' && !!env.NVIDIA_API_KEY && (!item.paid || env.ENABLE_PAID_MODELS==='true')) ||
          (item.provider==='openrouter' && !!env.OPENROUTER_API_KEY && (!item.paid || env.ENABLE_PAID_MODELS==='true')) ||
          (item.provider==='self-hosted' && env.REEPD_INFERENCE_URL && env[item.env])
        ))
        return reply({plan:state.plan,planName:tier.name,monthlyLimit:tier.monthlyTokens,
          used:state.used,remaining:Math.max(0,tier.monthlyTokens-state.used),
          models:available.map(item=>item.id)})
      }
      const body=await readBody(request).catch(()=>null)
      const feature=path.slice(1)
      const messages=body && promptFor(feature,body)
      if(!messages) return reply({error:'Check your message and file size.'},400)
      const model=body.model===undefined?models[0].id:body.model
      const choice=models.find(item=>item.id===model)
      if(!choice)return reply({error:'Choose an available model.'},400)
      const state=await accountState(env,user.id,user.email)
      if(planRank[state.plan]<planRank[choice.plan])
        return reply({error:'This model requires the '+plans[choice.plan].name+' subscription.'},403)
      if(choice.paid && env.ENABLE_PAID_MODELS!=='true')
        return reply({error:'This paid model is disabled by the project owner.'},403)
      if(state.used>=plans[state.plan].monthlyTokens)
        return reply({error:'Your monthly token allowance is used up. It resets at the start of next month.'},429)
      const ownModelReady=choice.provider==='self-hosted' && env.REEPD_INFERENCE_URL && env[choice.env]
      const cloudflareReady=choice.provider==='cloudflare' && !!env.AI
      const providerKeys={openai:env.OPENAI_API_KEY,anthropic:env.ANTHROPIC_API_KEY,nvidia:env.NVIDIA_API_KEY,openrouter:env.OPENROUTER_API_KEY}
      const directReady=['openai','anthropic','nvidia','openrouter'].includes(choice.provider) && !!providerKeys[choice.provider]
      if(choice.paid && (env.preview || env.ENABLE_PAID_MODELS!=='true'))return reply({error:'Paid-provider models are disabled by the project owner.'},403)
      if(!ownModelReady && !directReady && !cloudflareReady && !env.preview)return reply({error:'The selected AI model service is not configured.'},503)
      const params={messages,max_tokens:choice.maxOutputTokens[feature]}
      let result
      if(cloudflareReady && !env.preview) {
        result=await env.AI.run(choice.modelId,params)
      } else if(directReady && !env.preview) {
        let endpoint,headers={'Content-Type':'application/json'},payload
        if(choice.provider==='openai') {
          endpoint='https://api.openai.com/v1/chat/completions'
          headers.Authorization='Bearer '+env.OPENAI_API_KEY
          payload={model:choice.modelId,...params}
        } else if(choice.provider==='anthropic') {
          endpoint='https://api.anthropic.com/v1/messages'
          headers['x-api-key']=env.ANTHROPIC_API_KEY
          headers['anthropic-version']='2023-06-01'
          const system=messages.filter(m=>m.role==='system').map(m=>m.content).join('\n')
          payload={model:choice.modelId,max_tokens:params.max_tokens,messages:messages.filter(m=>m.role!=='system')}
          if(system)payload.system=system
        } else if(choice.provider==='nvidia') {
          endpoint='https://integrate.api.nvidia.com/v1/chat/completions'
          headers.Authorization='Bearer '+env.NVIDIA_API_KEY
          payload={model:choice.modelId,...params}
        } else {
          endpoint='https://openrouter.ai/api/v1/chat/completions'
          headers.Authorization='Bearer '+env.OPENROUTER_API_KEY
          headers['HTTP-Referer']='https://gogosqeeze515.github.io/nova-first/'
          headers['X-Title']='Reepd AI'
          payload={model:choice.modelId,...params}
        }
        const response=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(75000)})
        result=await response.json().catch(()=>null)
        if(!response.ok || !result || result.error)
          return reply({error:'The selected model is unavailable through its provider account. Check the provider key, model access and account limits.'},503)
      } else if(ownModelReady && !env.preview) {
        const inferenceBase=env.REEPD_INFERENCE_URL.endsWith('/')?env.REEPD_INFERENCE_URL.slice(0,-1):env.REEPD_INFERENCE_URL
        const endpoint=inferenceBase+'/v1/chat/completions'
        const headers={'Content-Type':'application/json'}
        if(env.REEPD_INFERENCE_KEY)headers.Authorization='Bearer '+env.REEPD_INFERENCE_KEY
        const response=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({model:env[choice.env],...params}),signal:AbortSignal.timeout(75000)})
        result=await response.json().catch(()=>null)
        if(!response.ok || !result || result.error)return reply({error:'Reepd inference is unavailable. Check the model server.'},503)
      } else if(env.preview) result=await env.AI.run('reepd-preview-simulation',params)
      const usage=result?.usage ?? result?.result?.usage
      const input=usage?.prompt_tokens ?? usage?.input_tokens
      const output=usage?.completion_tokens ?? usage?.output_tokens
      if(![input,output].every(n=>Number.isSafeInteger(n)&&n>=0) || input+output===0)
        return reply({error:'The model did not report token usage. No estimate was added.'},502)
      const saved=await record(env,{id:crypto.randomUUID(),user_id:user.id,model,feature,
        input_tokens:input,output_tokens:output})
      if(!saved) return reply({error:'Could not save token usage. Check the usage service before retrying.'},503)
      const answer=result.response || result.choices?.[0]?.message?.content ||
        (Array.isArray(result.content)?result.content.filter(block=>block.type==='text').map(block=>block.text).join('\\n'):null) ||
        result.result?.response
      if(typeof answer!=='string' || !answer.trim())
        return reply({error:'The model returned an empty response. Its token use was recorded.'},502)
      if(result.choices?.[0]?.finish_reason==='length' && feature==='code')return reply({error:'Response too long. Your file is unchanged.'},502)
      return reply({answer,model,simulated:!!env.preview,usage:{input,output}})
    } catch {
      return reply({error:'The service could not complete the request. Try again later.'},502)
    }
  }
}
