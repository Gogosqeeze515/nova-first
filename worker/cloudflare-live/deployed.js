import modern from './index.js';
import legacy,{rateAllowed} from './legacy.js';
// Keep the old D1 session namespace separate from verified Supabase JWTs.
const allowed=new Set(['https://gogosqeeze515.github.io','http://localhost:8787']);
const isJwt=token=>/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/i.test(token||'');
const isLegacy=token=>/^Bearer [a-f0-9]{64}$/i.test(token||'');
const modernPaths=new Set(['/chat','/code','/search','/account']);
const bridgePaths={'/auth/me':'identity','/admin/users':'users','/admin/ban':'ban','/admin/unban':'unban'};
export default {async fetch(request,env){
 const path=new URL(request.url).pathname,auth=request.headers.get('Authorization')||'';
 const origin=request.headers.get('Origin')||'https://gogosqeeze515.github.io';
 const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Cache-Control':'no-store','Vary':'Origin'};
 const reply=(data,status=200)=>Response.json(data,{status,headers});
 if(!allowed.has(origin))return new Response(null,{status:403});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST')return reply({error:'Use POST.'},405);
 // New accounts must use Supabase; existing legacy logins remain intact.
 if(path==='/auth/register'||path==='/auth/setup')return reply({error:'Create new accounts through Reepd Supabase sign-up.'},410);
 if(bridgePaths[path] && isJwt(auth)){
  if(!rateAllowed(request))return reply({error:'Too many requests. Try again later.'},429);
  if(!env.REEPD_USAGE_PROOF)return reply({error:'Account service unavailable.'},503);
  try{
   const body=await request.json();
   const b={op:bridgePaths[path],user_id:body.user_id};
   const res=await fetch(env.SUPABASE_URL+'/functions/v1/reepd-worker-usage',{method:'POST',headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:auth,'x-reepd-worker':env.REEPD_USAGE_PROOF,'Content-Type':'application/json'},body:JSON.stringify(b),signal:AbortSignal.timeout(25000)});
   return reply(await res.json(),res.status);
  }catch{return reply({error:'Account service unavailable.'},503);}
 }
 if(modernPaths.has(path) && !(isLegacy(auth)&&path!=='/account')){
  if(!isJwt(auth))return reply({error:'Please sign in to continue.'},401);
  if(!rateAllowed(request))return reply({error:'Too many requests. Try again later.'},429);
  return modern.fetch(request,env);
 }
 return legacy.fetch(request,env);
}};
