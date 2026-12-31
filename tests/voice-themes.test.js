import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const voice=readFileSync(new URL('../voice.js',import.meta.url),'utf8');
const themes=readFileSync(new URL('../themes.js',import.meta.url),'utf8');
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
class E {
 constructor(){this.hidden=false;this.disabled=false;this.open=false;this.dataset={};this.attrs={};this.listeners={};this.nodes={};this.textContent='';this.value='';this.classList={toggle(){},contains(){return false}}}
 addEventListener(k,fn){(this.listeners[k]??=[]).push(fn)}
 fire(k,e={}){for(const fn of this.listeners[k]??[])fn({target:this,preventDefault(){},...e})}
 click(){this.onclick?.();this.fire('click')}
 setAttribute(k,v){this.attrs[k]=v}
 removeAttribute(k){delete this.attrs[k];delete this[k]}
 querySelector(s){return this.nodes[s]??null}
 querySelectorAll(s){return this.nodes[s]??[]}
 append(){} insertBefore(){} blur(){} dispatchEvent(){} remove(){}
 cloneNode(){const e=new E;e.textContent=this.textContent;return e}
}
function voiceFixture({query='?voice=1',supported=true,ios=true}={}){
 const elements={};const ids=['landing','workspace','ask','send','feed','account','voice','ban-screen','reepd-live-status','reepd-live-transcript','reepd-live-start','reepd-live-interrupt','reepd-live-replay','reepd-live-device','reepd-live-close','reepd-live-form','reepd-live-dictation'];
 for(const id of ids)elements['#'+id]=new E;
 const $=s=>elements[s]??null;
 $('#workspace').hidden=true;$('#ban-screen').hidden=true;$('#reepd-live-form').nodes.button=new E;
 for(const id of ['#ask','#send']){const e=$(id);e.nodes.textarea=new E;e.nodes['.submit']=new E;e.nodes['.row']=new E;e.nodes['.row'].nodes['.submit']=e.nodes['.submit']}
 const feed=$('#feed');feed.nodes['.turn.assistant']=[];
 const recognitions=[],utterances=[],timers=new Map,requests=[];let next=1,body;
 function submit(form){requests.push(form.nodes.textarea.value);$('#workspace').hidden=false;$('#landing').hidden=true;$('#send').nodes['.submit'].disabled=true;const reply=new E;body=new E;reply.nodes.div=body;body.textContent='Thinking';feed.nodes['.turn.assistant'].push(reply)}
 $('#ask').requestSubmit=()=>submit($('#ask'));$('#send').requestSubmit=()=>submit($('#send'));
 const document={head:new E,body:new E,hidden:false,querySelector:$,createElement:()=>new E,addEventListener(){}};
 class Recognition {constructor(){recognitions.push(this)}start(){this.started=true}abort(){this.aborted=true}say(value){const item=[{transcript:value}];item.isFinal=true;this.onresult({results:[item]});this.onend()}error(value){this.onerror({error:value})}}
 class Utterance{constructor(value){this.text=value}}
 const synth={cancelled:false,speak:u=>utterances.push(u),cancel(){this.cancelled=true}};
 const window={SpeechRecognition:supported?Recognition:undefined,speechSynthesis:synth,SpeechSynthesisUtterance:Utterance,isSecureContext:true,listeners:{},addEventListener(k,fn){this.listeners[k]=fn}};
 class Observer{constructor(fn){this.fn=fn}observe(){}}
 function advance(){const entry=[...timers].sort((a,b)=>a[1].ms-b[1].ms)[0];if(entry){timers.delete(entry[0]);entry[1].fn()}}
 vm.runInNewContext(voice,{document,window,navigator:{userAgent:ios?'iPhone':'Chrome',language:'en-US'},location:{search:query},SpeechSynthesisUtterance:Utterance,MutationObserver:Observer,URLSearchParams,Event:class{},setTimeout(fn,ms){const id=next++;timers.set(id,{fn,ms});return id},clearTimeout(id){timers.delete(id)},Date});
 return {$,window,recognitions,utterances,requests,synth,advance,reply(text){body.textContent=text;body.nodes['.usage-line']=new E;$('#send').nodes['.submit'].disabled=false;advance()}};
}
test('voice route opens microphone, uses regular chat, pronounces REEPD and resumes',()=>{
 const f=voiceFixture();assert.equal(f.recognitions.length,1);f.recognitions[0].say('Hello');assert.deepEqual(f.requests,['Hello']);f.reply('REEPD is ready.');assert.equal(f.utterances[0].text,'reaped is ready.');f.utterances[0].onend();f.advance();assert.equal(f.recognitions.length,2);
});
test('speaking can be interrupted and device actions require a user click',()=>{
 const f=voiceFixture();f.recognitions[0].say('what time is it');assert.equal(f.utterances.length,1);f.$('#reepd-live-interrupt').click();assert.ok(f.synth.cancelled);assert.equal(f.recognitions.length,2);f.recognitions[1].say('set timer for five minutes');assert.equal(f.$('#reepd-live-device').hidden,false);assert.match(f.$('#reepd-live-device').href,/name=REEPD%20Timer&input=text&text=5$/);assert.equal(f.requests.length,0);
});
test('permission denial stops immediately and keyboard dictation still sends',()=>{
 const f=voiceFixture();f.recognitions[0].error('not-allowed');assert.match(f.$('#reepd-live-status').textContent,/permission/i);f.$('#reepd-live-dictation').value='Typed fallback';f.$('#reepd-live-form').fire('submit');assert.deepEqual(f.requests,['Typed fallback']);f.reply('REEPD works.');assert.equal(f.utterances[0].text,'reaped works.');f.utterances[0].onend();assert.match(f.$('#reepd-live-status').textContent,/Ready/);assert.equal(f.recognitions.length,1);
});
test('unsupported speech API leaves an accessible dictation fallback',()=>{
 const f=voiceFixture({supported:false});assert.match(f.$('#reepd-live-status').textContent,/keyboard dictation/i);assert.equal(f.recognitions.length,0);f.$('#reepd-live-dictation').value='Hello';f.$('#reepd-live-form').fire('submit');assert.deepEqual(f.requests,['Hello']);
});
test('stop and pagehide clear active recognition',()=>{
 const f=voiceFixture();f.recognitions[0].say('stop voice');assert.equal(f.$('#reepd-live-start').textContent,'Start microphone');f.$('#reepd-live-start').click();assert.equal(f.recognitions.length,2);f.window.listeners.pagehide();assert.ok(f.recognitions[1].aborted);
});
test('audio failure permits microphone to start and offers explicit replay',()=>{
 const f=voiceFixture();f.recognitions[0].say('what time is it');f.utterances[0].onerror();assert.equal(f.$('#reepd-live-replay').disabled,false);f.$('#reepd-live-replay').click();assert.equal(f.utterances.length,2);f.utterances[1].onerror();f.$('#reepd-live-start').click();assert.equal(f.recognitions.length,2);
});
test('banned account cannot start voice',()=>{
 const f=voiceFixture({query:''});f.$('#ban-screen').hidden=false;f.$('#reepd-live-start').click();assert.equal(f.recognitions.length,0);
});
function themeFixture(query,saved='midnight',hour=22){
 const picker=new E,body=new E,atmosphere=new E,documentListeners={},loading=[],timers=new Map,intervals=[],mediaListeners=[];let next=0,clock=hour;
 const storage=new Map([['reepd-theme',saved]]);
 const style=()=>({values:{},removeProperty(k){delete this.values[k]},setProperty(k,v){this.values[k]=v}});
 body.dataset.theme='midnight';body.dataset.daypart='night';body.style=style();
 atmosphere.children=[];atmosphere.replaceChildren=()=>{atmosphere.children=[]};atmosphere.append=el=>atmosphere.children.push(el);
 const document={body,hidden:false,documentElement:{style:style()},getElementById:id=>id==='theme-select'?picker:id==='scene-atmosphere'?atmosphere:null,querySelectorAll:()=>[],querySelector:()=>null,createElement(){const e=new E;e.style=style();return e},addEventListener(k,fn){(documentListeners[k]??=[]).push(fn)},dispatchEvent(e){for(const f of documentListeners[e.type]??[])f(e)}};
 const media={matches:false,addEventListener(k,fn){mediaListeners.push(fn)}};
 class Image{constructor(){loading.push(this)}}
 class CustomEvent{constructor(type,opts){this.type=type;this.detail=opts.detail}}
 const LocalDate=class{getHours(){return clock}getMinutes(){return 0}};
 vm.runInNewContext(themes,{document,window:{matchMedia:()=>media,setInterval:fn=>intervals.push(fn)},Date:LocalDate,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},location:{search:query},URLSearchParams,Image,CustomEvent,setTimeout:(fn,ms)=>{timers.set(++next,{fn,ms});return next},clearTimeout:id=>timers.delete(id)});
 return {picker,body,atmosphere,loading,storage,choose(theme){picker.value=theme;picker.fire('change')},finish(){loading.at(-1)?.onload()},time(hour){clock=hour;intervals[0]()},reduce(value){media.matches=value;for(const listener of mediaListeners)listener()}};
}
test('all five theme links select the correct local-time artwork and each image exists',()=>{
 for(const [hour,phase] of [[6,'dawn'],[12,'day'],[18,'dusk'],[22,'night']]){
  for(const theme of ['midnight','ocean','forest','sunset','dreamcore']){
   const f=themeFixture('?theme='+theme,'forest',hour);f.finish();
   assert.equal(f.body.dataset.theme,theme);assert.equal(f.body.dataset.daypart,phase);
   const path=f.body.style.values['--theme-wallpaper'].match(/url\("([^"?]+)\?v=([^"]+)"\)/);
   assert.ok(path);assert.match(path[2],/^daycycle-/);
   const expected=theme==='midnight'&&['night','dusk'].includes(phase)?'night.webp':
    'backgrounds/'+theme+'-'+(theme==='sunset'&&['dawn','dusk'].includes(phase)?'twilight':['dawn','day'].includes(phase)?'day':'night')+'.webp';
   assert.equal(path[1],expected);
   assert.equal(readFileSync(new URL('../'+expected,import.meta.url)).subarray(8,12).toString(),'WEBP');
  }
 }
 const f=themeFixture('?theme=invalid','ocean');f.finish();assert.equal(f.body.dataset.theme,'ocean');
 assert.match(index,/id="scene-atmosphere"/);assert.doesNotMatch(index,/id="unified-night-themes"|id="reepd-scenic-wallpapers"/);
});
test('theme switch retains previous image until new image loads, then saves',()=>{
 const f=themeFixture('','midnight');f.choose('forest');assert.equal(f.body.dataset.theme,'midnight');assert.match(f.loading[0].src,/forest-night\.webp\?v=/);assert.equal(f.storage.get('reepd-theme'),'midnight');f.loading[0].onload();assert.equal(f.body.dataset.theme,'forest');assert.equal(f.storage.get('reepd-theme'),'forest');
});
test('rapid switching ignores stale image events and failed loads restore previous theme',()=>{
 const f=themeFixture('','midnight');f.choose('forest');f.choose('ocean');f.loading[0].onload();assert.equal(f.body.dataset.theme,'midnight');f.loading[1].onerror();assert.equal(f.picker.value,'midnight');f.choose('sunset');f.loading[2].onload();assert.equal(f.body.dataset.theme,'sunset');
});
test('local clock automatically changes forest from daylight to fireflies at night',()=>{
 const f=themeFixture('?theme=forest','midnight',12);f.finish();assert.equal(f.atmosphere.dataset.effect,'forest-mist');assert.equal(f.atmosphere.children.length,0);
 f.time(22);assert.equal(f.body.dataset.daypart,'day');f.finish();assert.equal(f.body.dataset.daypart,'night');assert.equal(f.atmosphere.dataset.effect,'forest-fireflies');assert.equal(f.atmosphere.children.length,12);
 f.reduce(true);assert.equal(f.atmosphere.children.length,0);f.reduce(false);assert.equal(f.atmosphere.children.length,12);
 f.time(6);f.finish();assert.equal(f.body.dataset.daypart,'dawn');assert.equal(f.atmosphere.children.length,0);
});

test('search sends only the current matching account session token',async()=>{
 const source=readFileSync(new URL('../client.js',import.meta.url),'utf8');
 const start=source.indexOf('async function search(text,signal){');
 const end=source.indexOf("\n$('#recent').onclick",start);
 const searchCode=source.slice(start,end);
 let user={id:'one'},session={user:{id:'one'},access_token:'fixture-token'},captured=[];
 const context={validURL:()=>null,$:()=>({textContent:''}),post:async(...args)=>{captured.push(args);return {results:[]}},showLinks(){},get user(){return user},client:{auth:{getSession:async()=>({data:{session}})}}};
 vm.runInNewContext(searchCode+'\nthis.call=search;',context);
 await context.call('photosynthesis',{aborted:false});assert.equal(captured[0][2],'fixture-token');
 session={user:{id:'other'},access_token:'must-not-send'};await context.call('photosynthesis',{aborted:false});assert.equal(captured[1][2],null);
 user=null;await context.call('photosynthesis',{aborted:false});assert.equal(captured[2][2],null);
 const bundle=readFileSync(new URL('../app.js',import.meta.url),'utf8');
 assert.doesNotThrow(()=>new vm.Script(bundle));
});
