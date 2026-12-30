(()=>{
 'use strict';
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 const landingInput=document.querySelector('#ask textarea');
 const workspaceInput=document.querySelector('#send textarea');
 const landingForm=document.querySelector('#ask');
 const workspaceForm=document.querySelector('#send');
 const toast=message=>{
   const node=document.querySelector('#toast');
   if(node){node.textContent=message;node.hidden=false;clearTimeout(window.__reepdVoiceToast);window.__reepdVoiceToast=setTimeout(()=>node.hidden=true,4500)}
 };
 const mobile=()=>/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||matchMedia('(pointer:coarse)').matches;
 const makeMic=(id,label)=>{const b=document.createElement('button');b.type='button';b.id=id;b.className='voice-control';b.setAttribute('aria-label',label);b.title=label;b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1m-7 8v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';return b};
 let active=null;
 const micLanding=document.querySelector('#voice')||makeMic('voice','Start voice input');
 micLanding.hidden=false;
 micLanding.setAttribute('aria-pressed','false');
 if(!micLanding.isConnected){const row=landingForm?.querySelector('.row');row?.insertBefore(micLanding,row.querySelector('.submit'))}
 const micWorkspace=makeMic('voice-send','Start voice input');
 const workRow=workspaceForm?.querySelector('.row');
 if(workRow)workRow.insertBefore(micWorkspace,workRow.querySelector('.submit'));
 const controls=[micLanding,micWorkspace];
 function stop(){if(active){const old=active;active=null;try{old.stop()}catch{}}controls.forEach(b=>{b.classList.remove('listening');b.setAttribute('aria-pressed','false')})}
 function desktopCommand(text){
   const command=text.trim().toLowerCase().replace(/[.!?]+$/,'');
   const actions={
     'open chat':()=>document.querySelector('[data-open="chat"]')?.click(),
     'start chat':()=>document.querySelector('[data-open="chat"]')?.click(),
     'open search':()=>document.querySelector('[data-open="search"]')?.click(),
     'open web search':()=>document.querySelector('[data-open="search"]')?.click(),
     'open code':()=>document.querySelector('[data-open="code"]')?.click(),
     'open code editor':()=>document.querySelector('[data-open="code"]')?.click(),
     'go home':()=>document.querySelector('[data-home]')?.click(),
     'return home':()=>document.querySelector('[data-home]')?.click()
   };
   if(actions[command]){actions[command]();return true}
   if(['exit reepd','close reepd','exit app','close app'].includes(command)){toast('A browser page cannot close itself. Use your browser or window close control; a native desktop Reepd app would be required for this command.');return true}
   return false;
 }
 function listen(button,input,form){
   if(!Speech){toast('Voice recognition is not supported in this browser. Try a current version of Chrome or Edge.');return}
   if(active){stop();return}
   if(!window.isSecureContext){toast('Microphone access requires HTTPS or localhost.');return}
   let recognition;
   try{recognition=new Speech()}catch{toast('Could not start voice recognition.');return}
   active=recognition;
   recognition.lang=navigator.language||'en-US';
   recognition.continuous=false;
   recognition.interimResults=true;
   recognition.maxAlternatives=1;
   let finalText='';
   button.classList.add('listening');button.setAttribute('aria-pressed','true');
   recognition.onresult=event=>{
     let interim='';
     for(let i=event.resultIndex;i<event.results.length;i++){
       const part=event.results[i][0]?.transcript||'';
       if(event.results[i].isFinal)finalText+=part;
       else interim+=part;
     }
     input.value=(finalText||'')+(interim?' '+interim:'');
     input.dispatchEvent(new Event('input',{bubbles:true}));
   };
   recognition.onerror=event=>{
     const messages={not-allowed:'Microphone permission was denied. Allow microphone access in your browser settings.','service-not-allowed':'This browser blocked its speech service.','audio-capture':'No microphone was detected.','no-speech':'No speech was detected. Please try again.',network:'Speech recognition needs a working network connection.'};
     toast(messages[event.error]||'Voice recognition stopped: '+event.error);
   };
   recognition.onend=()=>{
     if(active===recognition)active=null;
     button.classList.remove('listening');button.setAttribute('aria-pressed','false');
     const text=input.value.trim();
     if(!text)return;
     if(!mobile()&&desktopCommand(text)){input.value='';return}
     if(mobile()){
       input.focus();
       form.requestSubmit();
     }else{
       input.focus();
       form.requestSubmit();
     }
   };
   try{recognition.start()}catch{stop();toast('Voice recognition could not start. Try again.')}
 }
 controls.forEach(button=>button.addEventListener('click',()=>{
   const isLanding=button===micLanding;
   listen(button,isLanding?landingInput:workspaceInput,isLanding?landingForm:workspaceForm);
 }));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 window.addEventListener('pagehide',stop);
})();
