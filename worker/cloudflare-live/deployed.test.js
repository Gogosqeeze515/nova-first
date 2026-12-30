import test from 'node:test'
import assert from 'node:assert/strict'
import worker from './deployed.js'
const auth='Bearer valid.signed.token'
const base='https://test.supabase.co'
function call(env,path,token,body={},origin='https://gogosqeeze515.github.io'){
 const headers={Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'fixture-'+path}
 if(token)headers.Authorization=token
 return worker.fetch(new Request('https://worker.test'+path,{method:'POST',headers,body:JSON.stringify(body)}),env)
}
test('deployment authenticates Supabase user, counts real inference, rejects unauthorized access',async t=>{
 const rows=[]
 const model=t.mock.fn(async()=>({response:'56',usage:{prompt_tokens:12,completion_tokens:2}}))
 const env={SUPABASE_URL:base,SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture',REEPD_USAGE_PROOF:'fixture-proof',AI:{run:model}}
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(url.endsWith('/auth/v1/user')){
   if(options.headers.authorization!==auth)return Response.json({}, {status:401})
   return Response.json({id:'fixture-user',email_confirmed_at:'2026-12-30',is_anonymous:false})
  }
  assert.equal(url,base+'/functions/v1/reepd-worker-usage')
  assert.equal(options.headers.Authorization,auth)
  assert.equal(options.headers['x-reepd-worker'],'fixture-proof')
  const b=JSON.parse(options.body)
  if(b.op==='state')return Response.json({plan:'free',used:rows.reduce((s,r)=>s+r.input_tokens+r.output_tokens,0)})
  if(b.op==='record'){rows.push(b.row);return Response.json({ok:true})}
  if(b.op==='users')return Response.json({error:'Owner access required.'},{status:403})
  throw Error('Unexpected operation')
 })
 assert.equal((await call(env,'/chat',undefined)).status,401)
 assert.equal((await call(env,'/chat','Bearer fake.bad.token')).status,401)
 assert.equal((await call(env,'/admin/users',auth)).status,403)
 assert.equal((await call(env,'/auth/register',undefined)).status,410)
 assert.equal((await call(env,'/auth/setup',undefined)).status,410)
 assert.equal((await call(env,'/chat',auth,{messages:[{role:'user',content:'7 times 8?'}],model:'reepd/pro'})).status,403)
 const res=await call(env,'/chat',auth,{messages:[{role:'user',content:'7 times 8?'}],model:'reepd/free'})
 assert.equal(res.status,200)
 assert.deepEqual(await res.json(),{answer:'56',model:'reepd/free',simulated:false,usage:{input:12,output:2}})
 assert.equal(model.mock.callCount(),1)
 assert.equal(rows.length,1)
 const account=await call(env,'/account',auth)
 assert.equal((await account.json()).used,14)
 assert.equal((await call(env,'/account',auth,{},'https://untrusted.example')).status,403)
})
