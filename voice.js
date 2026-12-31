(()=>{
 'use strict';
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 const synth=window.speechSynthesis;
 const $=s=>document.querySelector(s);
 const landing=$('#landing'),workspace=$('#workspace'),landingForm=$('#ask'),workForm=$('#send'),feed=$('#feed'),account=$('#account');
 if(!landingForm||!workForm||!feed)return;
 const css=document.createElement('style');
 css.textContent=`
 #reepd-live[hidden]{display:none!important}
 #reepd-live{position:fixed;z-index:80;bottom:max(12px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(440px,calc(100% - 24px));background:color-mix(in srgb,var(--theme-base,#11151d) 94%,#fff 6%);color:#f0f4f8;border:1px solid var(--line,#64788a);border-radius:20px;padding:16px;box-sizing:border-box;font:inherit;max-height:calc(100dvh - 28px);overflow:auto;box-shadow:0 12px 36px #0008}
 #reepd-live header{display:flex;align-items:center;justify-content:space-between;position:static;background:none;padding:0;border:0}
 #reepd-live button,#reepd-live a{font:inherit;border:1px solid #687987;background:#202b36;color:#fff;border-radius:10px;padding:10px 13px;text-decoration:none;cursor:pointer;min-height:42px}
 #reepd-live button:disabled{opacity:.45;cursor:default}
 #reepd-live .live-orb{margin:14px auto 8px;width:54px;height:54px;border:1px solid #83d8e8;border-radius:50%;display:grid;place-items:center;background:#15323e;font-size:21px}
 #reepd-live[data-state="listening"] .live-orb{box-shadow:0 0 0 6px #83d8e833}
 #reepd-live[data-state="speaking"] .live-orb{box-shadow:0 0 0 6px #a8e8b233}
 #reepd-live-status{text-align:center;color:#bce7ef;margin:8px 0;font-weight:600}
 #reepd-live-transcript{max-height:100px;overflow:auto;white-space:pre-wrap;word-break:break-word;margin:8px 0;font-size:14px}
 #reepd-live .live-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
 #reepd-live-device[hidden]{display:none!important}
 #reepd-live-device{display:block;text-align:center;margin-top:10px}
 #reepd-live-form{display:flex;gap:8px;align-items:center;margin-top:12px}
 #reepd-live-form input{font-size:16px;min-width:0;flex:1;background:#0004;border:1px solid var(--line,#687987);border-radius:10px;padding:10px;color:white}
 #reepd-live-form[hidden]{display:none!important}
 #reepd-live small{display:block;margin-top:10px;color:#b6c1cc;font-size:12px}
 `;
 document.head.append(css);
 const panel=document.createElement('section');
 panel.id='reepd-live';panel.hidden=true;panel.setAttribute('role','region');panel.setAttribute('aria-label','REEPD voice conversation');
 panel.innerHTML='<header><strong>REEPD Voice</strong><button type="button" id="reepd-live-close" aria-label="Close voice mode">Close</button></header><div class="live-orb" aria-hidden="true">◉</div><p id="reepd-live-status" role="status">Ready</p><p id="reepd-live-transcript"></p><div class="live-actions"><button type="button" id="reepd-live-start">Start conversation</button><button type="button" id="reepd-live-interrupt" disabled>Interrupt</button><button type="button" id="reepd-live-replay" disabled>Play reply</button></div><a id="reepd-live-device" hidden>Run iPhone shortcut</a><form id="reepd-live-form"><input id="reepd-live-dictation" type="text" aria-label="Voice mode message" placeholder="Type or use keyboard dictation" maxlength="6000" autocomplete="off"><button type="submit">Send</button></form><small>REEPD is pronounced “reaped”. The keyboard microphone is a fallback if browser voice access is unavailable.</small>';
 document.body.append(panel);
 const status=$('#reepd-live-status'),transcript=$('#reepd-live-transcript'),start=$('#reepd-live-start'),interrupt=$('#reepd-live-interrupt'),device=$('#reepd-live-device');
 const mic=$('#voice');if(mic){mic.onclick=null;mic.hidden=false;mic.title='Voice conversation';mic.setAttribute('aria-label','Voice conversation')}
 const workMic=document.createElement('button');workMic.type='button';workMic.id='voice-send';workMic.className='voice-control';workMic.title='Voice conversation';workMic.setAttribute('aria-label','Voice conversation');workMic.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1m-7 8v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
 const row=workForm.querySelector('.row');row?.insertBefore(workMic,row.querySelector('.submit'));
 const fallback=$('#reepd-live-form'),dictation=$('#reepd-live-dictation'),replay=$('#reepd-live-replay');
 let running=false,epoch=0,recognition=null,utterance=null,timer=0,watchdog=0,state='ready',misses=0,manual=false,lastReply='';
 const banned=()=>document.body.classList.contains('account-banned')||Boolean($('#ban-screen')&&!$('#ban-screen').hidden);
 const busy=()=>Boolean(workForm.querySelector('.submit')?.disabled);
 function render(next,label){state=next;panel.dataset.state=next;status.textContent=label;start.textContent=running?'Stop conversation':'Start microphone';fallback.querySelector('button').disabled=next==='thinking';replay.disabled=!lastReply||!synth||!window.SpeechSynthesisUtterance||next==='thinking'||next==='speaking';interrupt.disabled=!(running&&next==='speaking');for(const b of [mic,workMic])if(b){b.classList.toggle('listening',next==='listening');b.setAttribute('aria-pressed',String(running))}}
 function cancelAudio(){clearTimeout(watchdog);const old=recognition;recognition=null;if(old)try{old.abort()}catch{};if(utterance){utterance=null;try{synth.cancel()}catch{}}}
 function stop(label='Voice stopped'){running=false;manual=false;epoch++;clearTimeout(timer);cancelAudio();device.hidden=true;device.removeAttribute('href');render('ready',label)}
 function later(fn,ms=250){clearTimeout(timer);timer=setTimeout(fn,ms)}
 function show(){if(banned())return;panel.hidden=false;if(!running)render('ready','Ready to listen')}
 function close(){stop();panel.hidden=true}
 function resume(id){
   if(!running||id!==epoch)return;
   if(manual){stop('Ready · send another message or start the microphone');return}
   later(()=>listen(id),350);
 }
 function speak(text,id){
   if(!running||id!==epoch)return;
   transcript.textContent=text;lastReply=text;
   if(!synth||!window.SpeechSynthesisUtterance){stop('Spoken audio unavailable; read the reply above.');return}
   let speechText=text.replace(/```[\s\S]*?```/g,' Code is displayed in the chat. ').replace(/[*#_]/g,'').replace(/\breepd\b/gi,'reaped').slice(0,4000);
   if(!speechText.trim()){resume(id);return}
   const u=new SpeechSynthesisUtterance(speechText);utterance=u;u.lang=navigator.language||'en-US';u.rate=1.02;
   render('speaking','Speaking · tap Interrupt to speak');
   u.onend=()=>{if(utterance!==u||id!==epoch)return;clearTimeout(watchdog);utterance=null;resume(id)};
   u.onerror=()=>{if(utterance!==u||id!==epoch)return;clearTimeout(watchdog);utterance=null;stop('Audio playback unavailable; you can read the reply or tap Play reply to retry.')};
   watchdog=setTimeout(()=>{if(utterance===u&&running&&id===epoch)stop('Audio playback did not complete. Read the reply above.')},Math.max(15000,speechText.length*140));
   try{synth.speak(u)}catch{stop('Could not play the reply. Tap Start microphone to resume.')}
 }
 function normalized(text){return text.toLowerCase().trim().replace(/[.!?]+$/,'').replace(/\s+/g,' ')}
 function localAction(text,id){
   const cmd=normalized(text);
   if(['stop voice','stop conversation','end conversation','exit voice','close voice'].includes(cmd)){stop();return true}
   if(['what time is it','what is the time','tell me the time'].includes(cmd)){speak('It is '+new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}),id);return true}
   if(['what is the date','what day is it','what is today’s date','what is today\'s date'].includes(cmd)){speak(new Date().toLocaleDateString([], {weekday:'long',month:'long',day:'numeric',year:'numeric'}),id);return true}
   const routes={'open chat':'chat','start chat':'chat','open search':'search','open web search':'search','open code':'code','open code editor':'code'};
   if(routes[cmd]){close();document.querySelector('[data-open="'+routes[cmd]+'"]')?.click();return true}
   if(['go home','return home'].includes(cmd)){close();$('[data-home]')?.click();return true}
   if(['exit reepd','close reepd','exit app','close app'].includes(cmd)){stop('Close this page using your browser.');return true}
   const shortcuts={
    'turn on the flashlight':'REEPD Flashlight On','turn flashlight on':'REEPD Flashlight On','flashlight on':'REEPD Flashlight On',
    'turn off the flashlight':'REEPD Flashlight Off','turn flashlight off':'REEPD Flashlight Off','flashlight off':'REEPD Flashlight Off',
    'open calculator':'REEPD Calculator','open the calculator':'REEPD Calculator','open clock':'REEPD Clock','open the clock':'REEPD Clock'
   };
   let name=shortcuts[cmd],input=null;
   const match=cmd.match(/^(?:set|start)(?: a)? timer(?: for)? (\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty) minutes?$/);
   if(match){const words={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,fifteen:15,twenty:20,thirty:30};const value=Number(match[1])||words[match[1]];if(value>=1&&value<=120){name='REEPD Timer';input=String(value)}}
   if(!name)return false;
   if(!(/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)){speak('This command requires the matching shortcut on an iPhone or iPad.',id);return true}
   stop('Confirm iPhone action');transcript.textContent=name+(input?' · '+input+' minutes':'')+' — create the matching shortcut in Apple Shortcuts first.';
   device.href='shortcuts://run-shortcut?name='+encodeURIComponent(name)+(input?'&input=text&text='+encodeURIComponent(input):'');
   device.textContent='Run '+name.replace('REEPD ','');device.hidden=false;return true
 }
 function send(text,id){
   if(!running||id!==epoch)return;
   if(banned()){close();return}
   if(localAction(text,id))return;
   if(busy()){stop('Chat is still working. Tap Start after it finishes.');return}
   render('thinking','Thinking…');transcript.textContent=text;
   const previous=new Set(feed.querySelectorAll('.turn.assistant'));
   const began=Date.now();let sawBusy=false;
   function submit(form){
     if(!running||epoch!==id)return;
     const input=form.querySelector('textarea');if(!input){stop('Chat input unavailable');return}
     input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));form.requestSubmit();input.blur();
     later(watch,150);
   }
   function watch(){
     if(!running||id!==epoch)return;
     if(account?.open){stop('Sign in to use voice, then tap Start again.');return}
     sawBusy||=busy();
     const reply=[...feed.querySelectorAll('.turn.assistant')].filter(el=>!previous.has(el)).pop();
     if(reply&&!busy()){
       const body=reply.querySelector('div');const usage=body?.querySelector('.usage-line');
       if(usage){const copy=body.cloneNode(true);copy.querySelector('.usage-line')?.remove();copy.querySelectorAll('pre').forEach(pre=>{pre.textContent=' Code is displayed in chat. '});speak(copy.textContent,id);return}
       stop('Chat did not return an answer. Check the message in chat.');return;
     }
     if(!busy()&&!reply&&(sawBusy||Date.now()-began>5000)){stop('Chat could not start. Check the chat and try again.');return}
     if(Date.now()-began>95000){stop('No response yet. Check chat, then restart voice.');return}
     later(watch,200);
   }
   if(!landing.hidden){
     const chat=$('[data-mode="chat"]');chat?.click();landingForm.querySelector('textarea')?.blur();submit(landingForm);
   }else if(!workspace.hidden&&!feed.hidden){submit(workForm)}
   else{$('.toolbar [data-open="chat"]')?.click();const wait=()=>{if(!running||id!==epoch)return;if(account?.open){stop('Sign in to use voice, then tap Start again.');return}if(!workspace.hidden&&!feed.hidden){submit(workForm);return}if(Date.now()-began>5000){stop('Could not enter chat');return}later(wait,150)};later(wait,150)}
 }
 function listen(id){
   if(!running||id!==epoch||document.hidden||recognition)return;
   if(banned()){close();return}
   if(account?.open){stop('Sign in to use voice, then tap Start again.');return}
   if(!Speech||!window.isSecureContext){stop('Browser microphone unavailable. Use keyboard dictation or try Safari.');return}
   let r;try{r=new Speech()}catch{stop('Speech recognition unavailable');return}
   recognition=r;let final='',failure='';
   r.lang=navigator.language||'en-US';r.continuous=false;r.interimResults=true;r.maxAlternatives=1;
   render('listening','Listening…');transcript.textContent='';
   r.onresult=e=>{if(recognition!==r||id!==epoch)return;let finals=[],partials=[];for(let i=0;i<e.results.length;i++){const part=e.results[i][0]?.transcript||'';if(e.results[i].isFinal)finals.push(part);else partials.push(part)}final=finals.join(' ');transcript.textContent=(final+' '+partials.join(' ')).trim()};
   r.onerror=e=>{if(recognition!==r||id!==epoch)return;failure=e.error||'unknown';if(failure!=='no-speech'){stop(failure==='not-allowed'||failure==='service-not-allowed'?'Microphone needs permission. Tap Start microphone or use keyboard dictation.':'Microphone stopped: '+failure+'. Keyboard dictation is available.')}};
   r.onend=()=>{
     if(recognition!==r||id!==epoch)return;clearTimeout(watchdog);recognition=null;
     if(failure&&failure!=='no-speech'){stop(failure==='not-allowed'||failure==='service-not-allowed'?'Microphone permission required. Tap Start to allow it.':'Microphone stopped: '+failure);return}
     if(final.trim()){misses=0;send(final.trim(),id);return}
     if(++misses>=3){stop('No speech detected. Tap Start to resume.');return}
     later(()=>listen(id),500)
   };
   watchdog=setTimeout(()=>{if(recognition===r&&id===epoch)stop('Microphone timed out. Tap Start or use keyboard dictation.')},25000);
   try{r.start()}catch{recognition=null;stop('Tap Start microphone or use keyboard dictation.')}
 }
 function begin(){if(banned()){close();return}show();if(running)return;if(busy()){render('ready','Wait for the current chat reply.');return}device.hidden=true;device.removeAttribute('href');misses=0;manual=false;running=true;const id=++epoch;listen(id)}
 start.addEventListener('click',()=>running?stop():begin());
 replay.addEventListener('click',()=>{if(!lastReply||busy()||banned())return;const text=lastReply;stop();manual=true;running=true;speak(text,++epoch)});
 fallback.addEventListener('submit',event=>{event.preventDefault();const text=dictation.value.trim();if(!text||busy()||banned())return;stop();manual=true;running=true;const id=++epoch;dictation.value='';dictation.blur();send(text,id)});
 dictation.addEventListener('focus',()=>{if(running&&state!=='thinking')stop('Type or use keyboard dictation, then Send.')});
 interrupt.addEventListener('click',()=>{if(!running||state!=='speaking')return;cancelAudio();listen(epoch)});
 $('#reepd-live-close').addEventListener('click',close);
 for(const b of [mic,workMic])b?.addEventListener('click',()=>panel.hidden?begin(true):close());
 document.addEventListener('focusin',e=>{if(running&&e.target.matches('#ask textarea,#send textarea'))e.target.blur()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)stop()});
 window.addEventListener('pagehide',()=>stop());
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)close()});
 const banScreen=$('#ban-screen');if(banScreen)new MutationObserver(()=>{if(banned())close()}).observe(banScreen,{attributes:true,attributeFilter:['hidden']});
 if(new URLSearchParams(location.search).get('voice')==='1'){show();begin()}
})();
