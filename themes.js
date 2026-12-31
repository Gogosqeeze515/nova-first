(()=>{
 const picker=document.getElementById('theme-select'),atmosphere=document.getElementById('scene-atmosphere');
 if(!picker||!atmosphere)return;
 const version='daycycle-20261231-r1';
 const themes={
  midnight:{label:'Midnight',base:'#07070d',day:'midnight-day.webp',night:'../night.webp',dayEffect:'midnight-dawn',nightEffect:'none'},
  ocean:{label:'Ocean',base:'#031522',day:'ocean-day.webp',night:'ocean-night.webp',dayEffect:'ocean-current',nightEffect:'ocean-glow'},
  forest:{label:'Forest',base:'#07140d',day:'forest-day.webp',night:'forest-night.webp',dayEffect:'forest-mist',nightEffect:'forest-fireflies'},
  sunset:{label:'Sunset',base:'#21131a',day:'sunset-day.webp',night:'sunset-night.webp',twilight:'sunset-twilight.webp',dayEffect:'sunset-clouds',nightEffect:'sunset-shimmer'},
  dreamcore:{label:'Dreamcore',base:'#201b39',day:'dreamcore-day.webp',night:'dreamcore-night.webp',dayEffect:'dreamcore-mist',nightEffect:'dreamcore-mist'}
 };
 const valid=value=>Object.prototype.hasOwnProperty.call(themes,value);
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 let current='midnight',shownPhase='night',shownPath='night.webp?v='+version,requested='midnight',revision=0,loadTimer=0,loading=false;
 function daypart(date=new Date()){
  const h=date.getHours()+date.getMinutes()/60;
  return h<5||h>=20?'night':h<8?'dawn':h<17?'day':'dusk';
 }
 function scene(theme,phase){
  const t=themes[theme],twilight=phase==='dawn'||phase==='dusk';
  const asset=(twilight&&t.twilight)?t.twilight:(phase==='day'||phase==='dawn')?t.day:t.night;
  const path=(asset.startsWith('../')?asset.slice(3):'backgrounds/'+asset)+'?v='+version;
  return {path,effect:theme==='sunset'&&twilight?t.dayEffect:phase==='night'||phase==='dusk'?t.nightEffect:t.dayEffect};
 }
 function paintAtmosphere(effect,phase){
  atmosphere.dataset.effect=effect;
  atmosphere.replaceChildren();
  if(reduced.matches)return;
  const count=effect==='forest-fireflies'&&phase==='night'?12:effect==='ocean-glow'&&phase==='night'?10:effect==='dreamcore-mist'&&phase==='night'?7:0;
  for(let i=0;i<count;i++){
   const particle=document.createElement('span');particle.className='scene-particle';
   const vars={x:(5+Math.random()*90).toFixed(1)+'%',y:(65+Math.random()*30).toFixed(1)+'%',size:(1.4+Math.random()*1.7).toFixed(1)+'px',duration:(6+Math.random()*9).toFixed(1)+'s',delay:(-Math.random()*12).toFixed(1)+'s',dx:(-24+Math.random()*48).toFixed(1)+'px',dy:(-8-Math.random()*27).toFixed(1)+'px'};
   for(const [key,value] of Object.entries(vars))particle.style.setProperty('--'+key,value);
   atmosphere.append(particle);
  }
 }
 function apply(theme,phase,visual,persist){
  const changed=current!==theme;
  current=theme;shownPhase=phase;shownPath=visual.path;
  document.body.dataset.theme=theme;document.body.dataset.daypart=phase;
  document.body.style.setProperty('--theme-wallpaper','url("'+visual.path+'")');
  picker.value=theme;
  paintAtmosphere(visual.effect,phase);
  if(changed||!document.body.dataset.themeReady){
   document.body.dataset.themeReady='true';
   document.querySelectorAll('img[data-theme-logo]').forEach(img=>img.setAttribute('src',theme==='midnight'?'reepd-icon.svg':'reepd-icon-'+theme+'.svg'));
   document.querySelector('meta[name="theme-color"]')?.setAttribute('content',themes[theme].base);
   document.dispatchEvent(new CustomEvent('reepd-theme-applied',{detail:{theme}}));
  }
  if(persist)try{localStorage.setItem('reepd-theme',theme)}catch{}
 }
 function feedback(message){const toast=document.getElementById('toast');if(!toast)return;toast.textContent=message;toast.hidden=false;setTimeout(()=>{if(toast.textContent===message)toast.hidden=true},3000)}
 function load(theme,phase,persist=false){
  if(!valid(theme))return;
  requested=theme;
  const visual=scene(theme,phase),id=++revision;clearTimeout(loadTimer);
  picker.value=theme;loading=true;picker.setAttribute('aria-busy','true');
  let settled=false;
  const finish=ok=>{
   if(settled||id!==revision)return;
   settled=true;clearTimeout(loadTimer);loading=false;picker.removeAttribute('aria-busy');
   if(!ok){requested=current;picker.value=current;feedback('Could not load '+themes[theme].label+' scenery. Keeping the current background.');return;}
   apply(theme,phase,visual,persist);
   if(daypart()!==phase)refresh();
  };
  if(visual.path===shownPath){finish(true);return;}
  const img=new Image();img.onload=()=>finish(true);img.onerror=()=>finish(false);img.src=visual.path;
  if(!settled)loadTimer=setTimeout(()=>finish(false),8000);
 }
 function refresh(){
  const phase=daypart();
  if(!loading&&(phase!==shownPhase||requested!==current))load(requested,phase);
 }
 let saved='midnight';try{saved=localStorage.getItem('reepd-theme')||'midnight'}catch{}
 const urlTheme=new URLSearchParams(location.search).get('theme');
 // The initial fallback is the original Midnight wallpaper until the selected asset has loaded.
 load(valid(urlTheme)?urlTheme:valid(saved)?saved:'midnight',daypart());
 picker.addEventListener('change',()=>load(picker.value,daypart(),true));
 window.setInterval(()=>{if(!document.hidden)refresh()},30000);
 document.addEventListener('visibilitychange',()=>{document.body.classList.toggle('scene-paused',document.hidden);if(!document.hidden)refresh()});
 reduced.addEventListener?.('change',()=>paintAtmosphere(scene(current,shownPhase).effect,shownPhase));
})();

/* Theme-specific AI typography, with an optional saved manual override. */
(()=>{
 const fonts={system:'-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif',arial:'Arial,Helvetica,sans-serif',georgia:'Georgia,"Times New Roman",serif',verdana:'Verdana,Geneva,sans-serif',mono:'ui-monospace,SFMono-Regular,Consolas,monospace'};
 const themeNames={midnight:'Space Grotesk',ocean:'DM Sans',forest:'Lora',sunset:'Montserrat',dreamcore:'Nunito'};
 const choices=[['theme','Theme default'],['system','System'],['arial','Arial'],['georgia','Georgia'],['verdana','Verdana'],['mono','Monospace']];
 let saved='theme';
 try{saved=localStorage.getItem('reepd-font-mode-v2')||'theme'}catch{}
 const themeLabel=()=> 'Theme · '+(themeNames[document.body.dataset.theme]||themeNames.midnight);
 function apply(value){
  const selected=value==='theme'||Object.hasOwn(fonts,value)?value:'theme';
  if(selected==='theme'){document.documentElement.style.removeProperty('--font-family');document.documentElement.style.removeProperty('--ai-font-override')}
  else{document.documentElement.style.setProperty('--font-family',fonts[selected]);document.documentElement.style.setProperty('--ai-font-override',fonts[selected])}
  try{localStorage.setItem('reepd-font-mode-v2',selected)}catch{}
  document.querySelectorAll('[data-font-picker],#font-select').forEach(p=>{p.value=selected;const opt=p.querySelector('option[value="theme"]');if(opt)opt.textContent=themeLabel()});
 }
 function populate(select){
  select.setAttribute('aria-label','Choose font');select.dataset.fontPicker='true';select.replaceChildren();
  for(const [value,name] of choices){const option=document.createElement('option');option.value=value;option.textContent=value==='theme'?themeLabel():name;select.append(option)}
  select.addEventListener('change',()=>apply(select.value))
 }
 const headerPicker=document.getElementById('font-select');if(headerPicker)populate(headerPicker);
 for(const bar of document.querySelectorAll('.model-bar')){
  const label=document.createElement('label');label.className='font-tab';const caption=document.createElement('span');caption.textContent='Font';const select=document.createElement('select');populate(select);label.append(caption,select);bar.append(label)
 }
 document.addEventListener('reepd-theme-applied',()=>{let mode='theme';try{mode=localStorage.getItem('reepd-font-mode-v2')||'theme'}catch{}apply(mode)});
 apply(saved)
})();

/* One independent 1% chance each visible Midnight second. */
(()=>{
 const meteors=Array.from(document.querySelectorAll('.meteor-field .meteor'));
 if(!meteors.length)return;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const landing=document.getElementById('landing');
 const clear=()=>meteors.forEach(m=>m.classList.remove('is-shooting'));
 const active=()=>!document.hidden&&!reduced.matches&&document.body.dataset.theme==='midnight'&&document.body.dataset.daypart==='night'&&landing&&!landing.hidden;
 for(const meteor of meteors){
  meteor.addEventListener('animationend',()=>meteor.classList.remove('is-shooting'));
  meteor.addEventListener('animationcancel',()=>meteor.classList.remove('is-shooting'));
 }
 document.addEventListener('reepd-theme-applied',clear);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
 reduced.addEventListener?.('change',clear);
 window.setInterval(()=>{
  if(!active()){clear();return}
  if(Math.random()>=0.01)return;
  const available=meteors.filter(m=>!m.classList.contains('is-shooting'));
  if(available.length)available[Math.floor(Math.random()*available.length)].classList.add('is-shooting');
 },1000);
})();
