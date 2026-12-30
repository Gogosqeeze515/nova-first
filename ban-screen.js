(()=>{
  const screen=document.getElementById('ban-screen');
  if(!screen)return;
  const title=document.getElementById('ban-title');
  const message=document.getElementById('ban-message');
  const expiry=document.getElementById('ban-expiry');
  const lock=document.querySelector('.ban-locks');
  const {url,key}=window.REEPD_SUPABASE||{};
  if(!url||!key)return;
  let client;
  const show=(user)=>{
    const meta=user?.app_metadata||{};
    const permanent=meta.ban_permanent===true||meta.ban_type==='permanent';
    const until=meta.ban_until?Date.parse(meta.ban_until):NaN;
    const active=permanent||(Number.isFinite(until)&&until>Date.now());
    screen.hidden=!active;
    if(!active){document.body.classList.remove('account-banned');return;}
    document.body.classList.add('account-banned');
    screen.classList.toggle('permanent',permanent);
    title.textContent=permanent?'You are permanently banned':'You are banned';
    message.textContent=permanent?'Your Reepd account has been permanently banned.':'Your Reepd account is temporarily suspended.';
    expiry.textContent=permanent?'This restriction does not expire.':'Ban ends: '+new Date(until).toLocaleString();
    lock.setAttribute('aria-label',permanent?'Three locks':'One lock');
  };
  import('https://esm.sh/@supabase/supabase-js@2.117.0').then(({createClient})=>{
    client=createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    client.auth.onAuthStateChange((_event,session)=>show(session?.user||null));
    return client.auth.getSession();
  }).then(({data})=>show(data.session?.user||null)).catch(()=>{});
})();
