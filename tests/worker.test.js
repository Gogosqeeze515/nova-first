import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../worker/index.js'
import {previewEnv} from '../preview.js'

const url='https://fixture.supabase.co',key='sb_publishable_fixture'
const body={messages:[{role:'user',content:'Hello'}],task:'Write code',user_id:'fake',input_tokens:2000}
function call(env,path='chat',token='test',data=body){
 const headers=token?{Authorization:'Bearer '+token}:{}
 return worker.fetch(new Request('https://local.test/'+path,{method:'POST',headers,body:JSON.stringify(data)}),env)
}
function setup(t){
 const rows=[],anthropicCalls=[]
 const env={SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,SUPABASE_SECRET_KEY:'sb_secret_test',
   REEPD_INFERENCE_URL:'https://native.reepd.test',REEPD_FREE_MODEL_ID:'reepd-core-v1',OPENROUTER_API_KEY:'test-openrouter-key',ANTHROPIC_API_KEY:'test-anthropic-key'}
 const run=t.mock.fn(async()=>Response.json({choices:[{message:{content:'hello'}}],usage:{prompt_tokens:7,completion_tokens:4}}))
 t.mock.method(globalThis,'fetch',async(address,options)=>{
   if(address==='https://api.anthropic.com/v1/messages'){anthropicCalls.push(options);return Response.json({content:[{type:'text',text:'hello'}],usage:{input_tokens:7,output_tokens:4}})}
   if(address==='https://native.reepd.test/v1/chat/completions' || address==='https://openrouter.ai/api/v1/chat/completions')return run(options)
   if(address===url+'/auth/v1/user'){
     const token=options.headers.authorization.split(' ')[1]
     if(token==='invalid')return Response.json({},{status:401})
     return Response.json({id:token,email_confirmed_at:'2026-01-01',is_anonymous:token==='guest',app_metadata:token==='temporary'?{ban_until:new Date(Date.now()+86400000).toISOString()}:token==='permanent'?{ban_permanent:true}:token==='expired'?{ban_until:'2000-01-01T00:00:00.000Z'}:{}})
   }
   if(String(address).includes('/rest/v1/reepd_subscriptions'))return Response.json([])
   if(String(address).includes('/rest/v1/reepd_usage') && options.method!=='POST')return Response.json([])
   assert.equal(address,url+'/rest/v1/reepd_usage')
   assert.equal(options.headers.apikey,env.SUPABASE_SECRET_KEY)
   rows.push(JSON.parse(options.body))
   return new Response(null,{status:201})
 })
 return {env,rows,run,anthropicCalls}
}
test('guest, invalid and anonymous identities cannot reach chat or code',async t=>{
 const {env,run}=setup(t)
 for(const path of ['chat','code'])for(const token of ['', 'invalid','guest']){
   assert.equal((await call(env,path,token)).status,401)
 }
 assert.equal(run.mock.callCount(),0)
})
test('verified identity and model token counts override client input',async t=>{
 const {env,rows}=setup(t)
 for(const feature of ['chat','code']){
   const res=await call(env,feature)
   assert.equal(res.status,200)
   assert.deepEqual((await res.json()).usage,{input:7,output:4})
   const row=rows.at(-1)
   assert.equal(row.user_id,'test')
   assert.equal(row.feature,feature)
   assert.equal(row.input_tokens,7)
   assert.equal(row.output_tokens,4)
   assert.equal('messages' in row,false)
 }
 assert.notEqual(rows[0].id,rows[1].id)
})
test('missing usage and malformed messages fail without fabricated counts',async t=>{
 const {env,rows,run}=setup(t)
 run.mock.mockImplementation(async()=>Response.json({response:'Hello'}))
 assert.equal((await call(env)).status,502)
 assert.equal((await call(env,'chat','test',{})).status,400)
 assert.equal(rows.length,0)
})
test('failed usage writes retry with the same ID',async t=>{
 const {env}=setup(t)
 const original=globalThis.fetch, ids=[]
 t.mock.method(globalThis,'fetch',async(address,options)=>{
   if(!address.endsWith('/reepd_usage') || options.method!=='POST')return original(address,options)
   ids.push(JSON.parse(options.body).id)
   return new Response(null,{status:503})
 })
 assert.equal((await call(env)).status,503)
 assert.equal(ids.length,2)
 assert.equal(ids[0],ids[1])
})
test('preview verifies accounts and uses only an explicitly labelled local simulation',async t=>{
 const {rows}=setup(t)
 const env=previewEnv({url,key})
 assert.equal((await call(env,'preview','invalid')).status,401)
 assert.equal((await call(env,'chat','one')).status,200)
 assert.deepEqual(await (await call(env,'preview','one')).json(),{chat:50,code:0})
 assert.deepEqual(await (await call(env,'preview','two')).json(),{chat:0,code:0})
 assert.equal(rows.length,0)
})
test('untrusted origins rejected, preflight allows bearer headers',async t=>{
 const {env}=setup(t)
 for(const [origin,status] of [['https://other.example',403],['http://localhost:8787',204]]){
   const res=await worker.fetch(new Request('https://local.test/chat',{method:'OPTIONS',headers:{origin}}),env)
   assert.equal(res.status,status)
   if(status===204)assert.match(res.headers.get('Access-Control-Allow-Headers'),/Authorization/)
 }
})
test('free provider models route to OpenRouter and premium models remain subscription-gated',async t=>{
 const {env,run,rows}=setup(t)
 const free='reepd/free'
 for(const model of ['unknown:free'])
   assert.equal((await call(env,'chat','one',{...body,model})).status,400)
 assert.equal((await call(env,'chat','one',{...body,model:'reepd/pro'})).status,400)
 assert.equal(run.mock.callCount(),0)
 assert.equal((await call(env,'chat','one',{...body,model:free})).status,200)
 const data=JSON.parse(run.mock.calls[0].arguments[0].body)
 assert.equal(data.model,'openrouter/free')
 assert.equal(rows[0].model,free)
})
test('all five supported models route to their exact upstream model IDs',async t=>{
 const {env,run,anthropicCalls}=setup(t)
 const expected=[
  ['reepd/free','openrouter/free'],
  ['reepd/gpt','openai/gpt-6.1-terra'],
  ['reepd/claude-sonnet','claude-sonnet-5-6'],
  ['reepd/claude-opus','claude-opus-5-6'],
  ['reepd/nemotron','nvidia/nemotron-3.5-super-vl:free'],
  ['reepd/glm','z-ai/glm-5.3-20260816:free']
 ]
 for(const [id,upstream] of expected){
  const response=await call(env,'chat','one',{...body,model:id})
  assert.equal(response.status,200,id)
  if(id==='reepd/claude-sonnet'||id==='reepd/claude-opus'){
   const sent=JSON.parse(anthropicCalls.at(-1).body)
   assert.equal(sent.model,upstream,id)
   assert.equal(anthropicCalls.at(-1).headers['x-api-key'],'test-anthropic-key')
  }else{
   const sent=JSON.parse(run.mock.calls.at(-1).arguments[0].body)
   assert.equal(sent.model,upstream,id)
  }
 }
})

test('account endpoint returns free allowance and only entitled models',async t=>{
 const {env}=setup(t)
 const response=await call(env,'account','one',{})
 assert.equal(response.status,200)
 const data=await response.json()
 assert.equal(data.plan,'free')
 assert.equal(data.monthlyLimit,100000)
 assert.equal(data.used,0)
 assert.ok(data.models.includes('reepd/free'))
  assert.deepEqual(data.models,['reepd/free','reepd/gpt','reepd/claude-sonnet','reepd/claude-opus','reepd/nemotron','reepd/glm'])
  assert.ok(!data.models.includes('reepd/plus'))
  assert.ok(!data.models.includes('reepd/pro'))
})

test('temporary and permanent bans are enforced by the API before inference',async t=>{
 const {env,run,rows}=setup(t)
 for(const token of ['temporary','permanent'])for(const path of ['chat','code']){
   const response=await call(env,path,token)
   assert.equal(response.status,403)
   const data=await response.json()
   assert.equal(data.code,'ACCOUNT_BANNED')
   assert.equal(data.permanent,token==='permanent')
   if(token==='temporary')assert.ok(Date.parse(data.until)>Date.now())
   else assert.equal(data.until,null)
 }
 assert.equal(run.mock.callCount(),0)
 assert.equal(rows.length,0)
})
test('expired bans do not block a verified account',async t=>{
 const {env,run}=setup(t)
 const response=await call(env,'chat','expired')
 assert.equal(response.status,200)
 assert.equal(run.mock.callCount(),1)
})
