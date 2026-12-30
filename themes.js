(()=>{const picker=document.getElementById('theme-select');if(!picker)return;const themes=['midnight','ocean','forest','sunset','dreamcore'];function apply(value){const theme=themes.includes(value)?value:'midnight';document.body.dataset.theme=theme;picker.value=theme;document.querySelectorAll('img[data-theme-logo]').forEach(img=>img.setAttribute('src',theme==='midnight'?'reepd-icon.svg':'reepd-icon-'+theme+'.svg'));document.querySelector('meta[name="theme-color"]')?.setAttribute('content',({midnight:'#07070d',ocean:'#061522',forest:'#101b13',sunset:'#21131a',dreamcore:'#b99bd6'})[theme]);}let saved='midnight';try{saved=localStorage.getItem('reepd-theme')||'midnight'}catch{}apply(saved);picker.addEventListener('change',()=>{apply(picker.value);try{localStorage.setItem('reepd-theme',picker.value)}catch{}});})();

(()=>{const picker=document.getElementById('font-select');if(!picker)return;const fonts={system:'-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif',arial:'Arial,Helvetica,sans-serif',georgia:'Georgia,"Times New Roman",serif',verdana:'Verdana,Geneva,sans-serif',mono:'ui-monospace,SFMono-Regular,Consolas,monospace'};function apply(value){const font=fonts[value]?value:'system';document.documentElement.style.setProperty('--font-family',fonts[font]);picker.value=font;}let saved='system';try{saved=localStorage.getItem('reepd-font')||'system'}catch{}apply(saved);picker.addEventListener('change',()=>{apply(picker.value);try{localStorage.setItem('reepd-font',picker.value)}catch{}});})();


(()=>{const fonts={system:'-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif',arial:'Arial,Helvetica,sans-serif',georgia:'Georgia,"Times New Roman",serif',verdana:'Verdana,Geneva,sans-serif',mono:'ui-monospace,SFMono-Regular,Consolas,monospace'};const choices=[['system','System'],['arial','Arial'],['georgia','Georgia'],['verdana','Verdana'],['mono','Monospace']];let saved='system';try{saved=localStorage.getItem('reepd-font')||'system'}catch{}function apply(value){const font=fonts[value]?value:'system';document.documentElement.style.setProperty('--font-family',fonts[font]);try{localStorage.setItem('reepd-font',font)}catch{}document.querySelectorAll('[data-font-picker]').forEach(p=>p.value=font)}document.querySelectorAll('.model-bar').forEach(bar=>{const label=document.createElement('label');label.className='font-tab';label.innerHTML='<span>Font</span>';const select=document.createElement('select');select.setAttribute('aria-label','Choose font');select.dataset.fontPicker='true';choices.forEach(([value,name])=>{const option=document.createElement('option');option.value=value;option.textContent=name;select.append(option)});select.addEventListener('change',()=>apply(select.value));label.append(select);bar.append(label)});apply(saved)})();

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
