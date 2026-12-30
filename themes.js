(()=>{const picker=document.getElementById('theme-select');if(!picker)return;const themes=['midnight','ocean','forest','sunset','dreamcore'];function apply(value){const theme=themes.includes(value)?value:'midnight';document.body.dataset.theme=theme;picker.value=theme;document.querySelectorAll('img[data-theme-logo]').forEach(img=>img.setAttribute('src',theme==='midnight'?'reepd-icon.svg':'reepd-icon-'+theme+'.svg'));document.querySelector('meta[name="theme-color"]')?.setAttribute('content',({midnight:'#07070d',ocean:'#061522',forest:'#101b13',sunset:'#21131a',dreamcore:'#b99bd6'})[theme]);}let saved='midnight';try{saved=localStorage.getItem('reepd-theme')||'midnight'}catch{}apply(saved);picker.addEventListener('change',()=>{apply(picker.value);try{localStorage.setItem('reepd-theme',picker.value)}catch{}});})();

/* Theme-specific AI typography, with an optional saved manual override. */
(()=>{
 const fonts={system:'-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif',arial:'Arial,Helvetica,sans-serif',georgia:'Georgia,"Times New Roman",serif',verdana:'Verdana,Geneva,sans-serif',mono:'ui-monospace,SFMono-Regular,Consolas,monospace'};
 const themeNames={midnight:'Space Grotesk',ocean:'DM Sans',forest:'Lora',sunset:'Montserrat',dreamcore:'Nunito'};
 const choices=[['theme','Theme default'],['system','System'],['arial','Arial'],['georgia','Georgia'],['verdana','Verdana'],['mono','Monospace']];
 let saved='theme';
 try{const old=localStorage.getItem('reepd-font');saved=localStorage.getItem('reepd-font-mode')||(old&&old!=='system'?old:'theme')}catch{}
 const themeLabel=()=> 'Theme · '+(themeNames[document.body.dataset.theme]||themeNames.midnight);
 function apply(value){
  const selected=value==='theme'||Object.hasOwn(fonts,value)?value:'theme';
  if(selected==='theme'){document.documentElement.style.removeProperty('--font-family');document.documentElement.style.removeProperty('--ai-font-override')}
  else{document.documentElement.style.setProperty('--font-family',fonts[selected]);document.documentElement.style.setProperty('--ai-font-override',fonts[selected])}
  try{localStorage.setItem('reepd-font-mode',selected)}catch{}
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
 document.getElementById('theme-select')?.addEventListener('change',()=>document.querySelectorAll('[data-font-picker] option[value="theme"]').forEach(opt=>opt.textContent=themeLabel()));
 apply(saved)
})();

/* One independent 1% chance each visible Midnight second. */
(()=>{
 const meteors=Array.from(document.querySelectorAll('.meteor-field .meteor'));
 if(!meteors.length)return;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const landing=document.getElementById('landing');
 const clear=()=>meteors.forEach(m=>m.classList.remove('is-shooting'));
 const active=()=>!document.hidden&&!reduced.matches&&document.body.dataset.theme==='midnight'&&landing&&!landing.hidden;
 for(const meteor of meteors){
  meteor.addEventListener('animationend',()=>meteor.classList.remove('is-shooting'));
  meteor.addEventListener('animationcancel',()=>meteor.classList.remove('is-shooting'));
 }
 document.getElementById('theme-select')?.addEventListener('change',clear);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
 reduced.addEventListener?.('change',clear);
 window.setInterval(()=>{
  if(!active()){clear();return}
  if(Math.random()>=0.01)return;
  const available=meteors.filter(m=>!m.classList.contains('is-shooting'));
  if(available.length)available[Math.floor(Math.random()*available.length)].classList.add('is-shooting');
 },1000);
})();
