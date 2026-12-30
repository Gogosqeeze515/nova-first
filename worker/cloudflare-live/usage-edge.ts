const URL_ROOT=Deno.env.get('SUPABASE_URL')!;
const SERVICE=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const PUBLIC=Deno.env.get('SUPABASE_ANON_KEY')!;
const WORKER_HASH='REPLACE_WITH_SHA256_OF_WORKER_SECRET';
const response=(data:any,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
async function matches(value:string|null,expected:string){
 if(!value||value.length!==64)return false;
 const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(x=>x.toString(16).padStart(2,'0')).join('');
 let diff=0;for(let i=0;i<64;i++)diff|=actual.charCodeAt(i)^expected.charCodeAt(i);return diff===0;
}
async function admin(path:string,options:RequestInit={}){
 return fetch(URL_ROOT+path,{...options,headers:{apikey:SERVICE,Authorization:'Bearer '+SERVICE,'Content-Type':'application/json',...options.headers},signal:AbortSignal.timeout(8000)});
}
const role=(u:any)=>u.app_metadata?.role==='owner'?'owner':'user';
const banned=(u:any)=>!!u.banned_until && Date.parse(u.banned_until)>Date.now();
const view=(u:any)=>({id:u.id,username:String(u.user_metadata?.username||u.email?.split('@')[0]||'Account'),role:role(u),status:banned(u)?'banned':'active',created_at:u.created_at});
Deno.serve(async(req)=>{
 if(req.method!=='POST')return response({error:'Use POST.'},405);
 if(!URL_ROOT||!SERVICE||!PUBLIC)return response({error:'Service configuration unavailable.'},503);
 try{
  const body=await req.json();
  if(!await matches(req.headers.get('x-reepd-worker'),WORKER_HASH))return response({error:'Forbidden.'},403);
  const authorization=req.headers.get('Authorization')||'';
  if(!/^Bearer [^\s]+$/i.test(authorization))return response({error:'Sign in.'},401);
  const auth=await fetch(URL_ROOT+'/auth/v1/user',{headers:{apikey:PUBLIC,Authorization:authorization},signal:AbortSignal.timeout(8000)});
  if(!auth.ok)return response({error:'Account authentication failed.'},auth.status>=500?503:401);
  const verified=await auth.json();
  if(!verified.id||verified.is_anonymous||!verified.email_confirmed_at)return response({error:'Verified email required.'},401);
  const fresh=await admin('/auth/v1/admin/users/'+encodeURIComponent(verified.id));
  if(!fresh.ok)return response({error:'Account service unavailable.'},503);
  const u=await fresh.json();
  if(u.id!==verified.id||u.is_anonymous||!u.email_confirmed_at)return response({error:'Verified email required.'},401);
  if(banned(u))return response({error:'This account is banned.'},403);
  if(body.op==='identity')return response({user:view(u)});
  if(body.op==='state'){
   const month=new Date();month.setUTCDate(1);month.setUTCHours(0,0,0,0);
   const root='/rest/v1/reepd_usage?user_id=eq.'+encodeURIComponent(u.id)+'&created_at=gte.'+encodeURIComponent(month.toISOString())+'&select=id,input_tokens,output_tokens&order=id.asc';
   let used=0;
   for(let offset=0;;offset+=1000){
    const r=await admin(root+'&limit=1000&offset='+offset);if(!r.ok)return response({error:'Usage lookup failed.'},503);
    const rows=await r.json();for(const row of rows)used+=Number(row.input_tokens)+Number(row.output_tokens);
    if(rows.length<1000)break;
   }
   const subs=await admin('/rest/v1/reepd_subscriptions?user_id=eq.'+encodeURIComponent(u.id)+'&select=plan,status,current_period_end&limit=1');
   if(!subs.ok&&subs.status!==404)return response({error:'Subscription lookup failed.'},503);
   const sub=subs.ok?(await subs.json())[0]:null;
   const plan=sub?.status==='active'&&(!sub.current_period_end||Date.parse(sub.current_period_end)>Date.now())&&['free','plus','pro'].includes(sub.plan)?sub.plan:'free';
   return response({plan,used,user:view(u)});
  }
  if(body.op==='record'){
   const row=body.row||{};
   if(!/^[0-9a-f-]{36}$/i.test(row.id||'')||!['chat','code'].includes(row.feature)||!['reepd/free','reepd/plus','reepd/pro'].includes(row.model)||![row.input_tokens,row.output_tokens].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000)||row.input_tokens+row.output_tokens===0)return response({error:'Invalid usage record.'},400);
   const write=await admin('/rest/v1/reepd_usage',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({id:row.id,user_id:u.id,feature:row.feature,model:row.model,input_tokens:row.input_tokens,output_tokens:row.output_tokens})});
   if(write.ok)return response({ok:true});
   if(write.status===409){const check=await admin('/rest/v1/reepd_usage?id=eq.'+row.id+'&user_id=eq.'+u.id+'&select=id');if(check.ok&&(await check.json()).length===1)return response({ok:true});}
   return response({error:'Usage write failed.'},503);
  }
  if(['users','ban','unban'].includes(body.op)){
   if(role(u)!=='owner')return response({error:'Owner access required.'},403);
   if(body.op==='users'){
    const all=[];for(let page=1;;page++){const r=await admin('/auth/v1/admin/users?page='+page+'&per_page=100');if(!r.ok)return response({error:'Account list unavailable.'},503);const data=await r.json();const users=data.users||[];all.push(...users.map(view));if(users.length<100)break;}
    return response({users:all});
   }
   const id=String(body.user_id||'');if(!/^[0-9a-f-]{36}$/i.test(id)||id===u.id)return response({error:'Invalid target. Owners cannot ban themselves.'},400);
   const target=await admin('/auth/v1/admin/users/'+id);if(!target.ok)return response({error:'Account not found.'},404);
   if(role(await target.json())==='owner')return response({error:'Owner accounts cannot be banned.'},403);
   const changed=await admin('/auth/v1/admin/users/'+id,{method:'PUT',body:JSON.stringify({ban_duration:body.op==='ban'?'876000h':'none'})});
   return response(changed.ok?{ok:true}:{error:'Account update failed.'},changed.ok?200:503);
  }
  return response({error:'Unknown operation.'},404);
 }catch{return response({error:'Account service unavailable.'},503);}
});