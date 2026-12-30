(()=>{
 const $=s=>document.querySelector(s), panel=$('#admin-panel'), open=$('#admin-open');
 if(!panel||!open)return;
 const owners=new Map([['gogosqeeze515@gmail.com','OWNER'],['graysonfragale@gmail.com','CO-OWNER']]);
 const {url,key}=window.REEPD_SUPABASE||{};let client,session,users=[];
 const status=$('#admin-status');
 const note=t=>{status.textContent=t};
 async function init(){
  if(!url||!key)return;
  try{const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2.117.0');client=createClient(url,key);
   const sync=async s=>{session=s;const email=String(s?.user?.email||'').toLowerCase();const role=owners.get(email);open.hidden=!role;if(role)$('#admin-role').textContent=role+' · PRO ACCESS';};
   client.auth.onAuthStateChange((_e,s)=>sync(s));const {data}=await client.auth.getSession();await sync(data.session);
  }catch{}
 }
 async function api(body){if(!client)throw Error('Sign in to an admin account first.');const {data}=await client.auth.getSession();if(!data.session)throw Error('Your session expired. Sign in again.');const response=await fetch(window.REEPD_API.replace(/\\/$/,'')+'/admin',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify(body)});const result=await response.json().catch(()=>({}));if(!response.ok)throw Error(result.error||'Admin request failed.');return result;}
 function fill(){const select=$('#admin-target');select.replaceChildren(new Option('Choose an account',''));for(const u of users){if(!u.email||owners.has(u.email.toLowerCase()))continue;select.add(new Option(u.email,u.id));}}
 function draw(){const box=$('#admin-users');box.replaceChildren();for(const u of users){const row=document.createElement('div');row.className='admin-user';const email=document.createElement('strong');email.textContent=u.email||'(no email)';const tag=document.createElement('span');tag.textContent=owners.get(String(u.email||'').toLowerCase())|| (u.ban_permanent?'PERMANENT BAN':u.ban_until&&Date.parse(u.ban_until)>Date.now()?'TEMPORARY BAN':'ACCOUNT');row.append(email,tag);box.append(row);}fill();}
 async function refresh(){note('Loading registered accounts…');try{const result=await api({action:'list'});users=result.users||[];draw();note(users.length+' registered accounts loaded.');}catch(e){note(e.message);}}
 open.addEventListener('click',()=>{panel.showModal();refresh();});panel.querySelector('[data-admin-close]').onclick=()=>panel.close();
 $('#admin-refresh').onclick=refresh;
 for(const tab of panel.querySelectorAll('[data-admin-tab]'))tab.onclick=()=>{const name=tab.dataset.adminTab;$('#admin-accounts').hidden=name!=='accounts';$('#admin-moderation').hidden=name!=='moderation';for(const t of panel.querySelectorAll('[data-admin-tab]'))t.setAttribute('aria-pressed',String(t===tab));};
 async function ban(permanent){const id=$('#admin-target').value;if(!id)return note('Choose an account first.');if(permanent&&!confirm('Permanently ban this account?'))return;try{await api({action:'ban',userId:id,permanent,durationMinutes:permanent?undefined:Number($('#admin-duration').value)});note(permanent?'Permanent ban applied.':'Temporary ban applied.');await refresh();}catch(e){note(e.message);}}
 $('#admin-temp-ban').onclick=()=>ban(false);$('#admin-perma-ban').onclick=()=>ban(true);
 init();
})();