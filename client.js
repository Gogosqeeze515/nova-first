import {models} from './worker/models.js'
import {createClient} from '@supabase/supabase-js'

const $=selector=>document.querySelector(selector)
const all=selector=>[...document.querySelectorAll(selector)]
const icons={
 check:'m5 12 4 4L19 6',
 chat:'M21 11.5a9 9 0 0 1-13 8L3 21l1.5-5A9 9 0 1 1 21 11.5Z',
 diagonal:'M5 19 19 5M6 5h13v13', up:'M12 20V4m-7 7 7-7 7 7',right:'M4 12h16m-7-7 7 7-7 7',
 left:'M20 12H4m7-7-7 7 7 7',down:'m6 9 6 6 6-6',x:'M5 5l14 14M5 19 19 5',
 code:'m7 6-6 6 6 6m10-12 6 6-6 6M14 4l-4 16',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
 mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1m-7 8v4',
 bulb:'M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9ZM10 21h4',
 pen:'m3 21 1-5L17 3a2.8 2.8 0 0 1 4 4L8 20Zm12-16 4 4',
 user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0',
 chart:'M4 20v-8m8 8V4m8 16V9',plus:'M12 5v14M5 12h14'
}
function icon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 24 24')
 svg.setAttribute('aria-hidden','true')
 svg.innerHTML='<path d="'+icons[name]+'" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/>'
 return svg
}
all('[data-icon]').forEach(el=>el.replaceWith(icon(el.dataset.icon)))
function el(tag,text=''){const node=document.createElement(tag);node.textContent=text;return node}
const landing=$('#landing'), workspace=$('#workspace'), ask=$('#ask textarea'), message=$('#send textarea')
const account=$('#account'), usage=$('#usage'), source=$('#source'), filename=$('#filename')
const modes={chat:'Chat',search:'Web search',code:'Code'}
const prompts={chat:'Ask Reepd anything…',search:'Search the web or enter an address…',code:'Describe what you want to build…'}
const fmt=n=>Number(n).toLocaleString()
let mode='chat',client,user,pending,registering=false,history=[],request,toastTimer,privateMode=false,plan='free',planUsed=0,planLimit=100000,availableModels=['reepd/free']
const preview=!!window.REEPD_PREVIEW
const tierRank={free:0,plus:1,pro:2}
const api=window.REEPD_API.replace(/\/$/,'')
let model=models[0],effort='low',guestChoice=false,threadId=''
const threads=$('#threads')
const bars=all('.model-bar')
for(const bar of bars){
 const picker=el('button'), menu=el('div')
 picker.className='model-picker'
 picker.type='button'
 picker.append(el('span'),icon('down'))
 menu.id=bar.closest('form').id+'-models'
 menu.className='model-menu'
 menu.popover='auto'
 menu.setAttribute('role','menu')
 menu.setAttribute('aria-label','AI model')
 picker.popoverTargetElement=menu
 picker.setAttribute('aria-haspopup','menu')
 picker.setAttribute('aria-controls',menu.id)
 for(const item of models){
   const option=el('button',item.name)
   option.type='button'
   option.setAttribute('role','menuitemradio')
   option.tabIndex=-1
   option.dataset.id=item.id
   if(item.paid)option.append(el('small','Paid API · owner approval required'))
   else if(item.plan!=='free')option.append(el('small',item.plan.toUpperCase()+' subscription'))
   if(item.levels)option.append(el('small','Effort'))
   option.append(icon('check'))
   option.onclick=()=>{
     if(tierRank[item.plan]>tierRank[plan])return toast('This model requires the '+item.plan.toUpperCase()+' subscription.')
     model=item
     menu.hidePopover()
     syncChoice(true)
     picker.focus({preventScroll:true})
   }
   menu.append(option)
 }
 function place(){
   if(!menu.matches(':popover-open'))return
   const box=picker.getBoundingClientRect()
   const below=innerHeight-box.bottom
   const up=below<menu.scrollHeight+22 && box.top>below
   menu.style.maxHeight=Math.max(0,(up?box.top:below)-20)+'px'
   menu.style.left=Math.max(8,Math.min(box.left,innerWidth-menu.offsetWidth-8))+'px'
   menu.style.top=(up?box.top-menu.offsetHeight-8:box.bottom+8)+'px'
 }
 menu.ontoggle=()=>{
   if(!menu.matches(':popover-open'))return
   place()
   menu.querySelector('[aria-checked=true]').focus({preventScroll:true})
 }
 window.addEventListener('resize',place)
 window.addEventListener('scroll',place)
 picker.onkeydown=e=>{
   if(['ArrowDown','ArrowUp'].includes(e.key)){
     e.preventDefault()
     menu.showPopover()
   }
 }
 menu.onkeydown=e=>{
   if(e.key==='Tab'){menu.hidePopover();picker.focus({preventScroll:true});return}
   const options=[...menu.children],i=options.indexOf(e.target)
   const next={ArrowDown:(i+1)%options.length,ArrowUp:(i+options.length-1)%options.length,Home:0,End:options.length-1}[e.key]
   if(typeof next==='number'){e.preventDefault();options[next].focus()}
 }
 const label=el('label','Effort'), slider=el('input')
 slider.type='range'
 slider.min=0
 slider.setAttribute('aria-label','Reasoning effort')
 label.append(slider,el('output'))
 bar.append(picker,menu,label,el('small',preview?'Preview · '+plan.toUpperCase():plan.toUpperCase()+' · '+fmt(Math.max(0,planLimit-planUsed))+' tokens left'))
 slider.oninput=()=>{effort=model.levels[slider.value];syncChoice(true)}
}
function syncChoice(changed=false){
 for(const bar of bars){
   bar.hidden=mode==='search'
   const picker=bar.querySelector('.model-picker')
   picker.firstChild.textContent=model.name
   picker.setAttribute('aria-label','AI model, '+model.name)
   bar.querySelector(':scope > small').textContent=(preview?'Preview · ':'')+plan.toUpperCase()+' · '+fmt(Math.max(0,planLimit-planUsed))+' tokens left'
   for(const option of bar.querySelectorAll('[data-id]')) {
     const item=models.find(m=>m.id===option.dataset.id)
     const entitled=tierRank[item.plan]<=tierRank[plan]
     const ready=availableModels.includes(item.id)
     option.disabled=!entitled || !ready
     let note=option.querySelector('small')
     if(item.paid){if(!note){note=el('small');option.prepend(note)}note.textContent=ready?'Paid API model':'Disabled until owner enables paid models'}
     else if(!ready){if(!note){note=el('small');option.prepend(note)}note.textContent='Not enabled on server'}
     else if(note && item.plan!=='free')note.textContent=item.plan.toUpperCase()+' subscription'
     option.setAttribute('aria-disabled',String(option.disabled))
     option.setAttribute('aria-checked',String(option.dataset.id===model.id))
   }
   const slider=bar.querySelector('input')
   bar.querySelector('label').hidden=!model.levels
   if(model.levels){
     slider.max=model.levels.length-1
     slider.value=model.levels.indexOf(effort)
     slider.style.setProperty('--fill',100*slider.value/slider.max+'%')
     slider.setAttribute('aria-valuetext',effort)
     bar.querySelector('output').textContent=effort
   }
 }
 if(changed){
   if(user)save(listKey('choice'),{id:model.id,effort})
   else guestChoice=true
 }
}
function loadAccount(){
 const pref=user?read(listKey('choice'),{}):{}
 if(!guestChoice){
   model=models.find(m=>m.id===pref.id)||models[0]
   effort=models.some(m=>m.levels?.includes(pref.effort))?pref.effort:'low'
 }
 syncChoice(guestChoice)
 guestChoice=false
 openThread(user?read(listKey('active'),''):'')
}
function threadList(){
 const list=user?read(listKey('threads')):[]
 return Array.isArray(list)?list:[]
}
function showThreads(){
 threads.replaceChildren(new Option('Chat history',''))
 for(const {id,title} of threadList())threads.add(new Option(title,id))
 threads.value=threadId
 threads.options[0].disabled=true
}
function openThread(id){
 const saved=id&&threadList().some(t=>t.id===id)?read(listKey('chat-'+id)):[]
 history=Array.isArray(saved)?saved:[]
 threadId=history.length?id:''
 $('#feed').replaceChildren()
 for(const item of history){
   const node=turn(item.role,item.content,item.name)
   if(item.role==='assistant')renderReply(node,item.content,item.line)
 }
 $('#empty').hidden=mode!=='chat'||!!history.length
 showThreads()
}
function storeThread(){
 threadId ||= crypto.randomUUID()
 const other=threadList().filter(t=>t.id!==threadId)
 const title=history[0].content.slice(0,60)
 if(save(listKey('chat-'+threadId),history)&&save(listKey('threads'),[{id:threadId,title},...other])){
   save(listKey('active'),threadId)
   showThreads()
 }
}
threads.onchange=()=>{
 if(request){threads.value=threadId;return}
 openThread(threads.value)
 save(listKey('active'),threadId)
 message.value=''
 message.focus()
 scrollEnd()
}
syncChoice()

function toast(text){
 $('#toast').textContent=text
 $('#toast').hidden=false
 clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>$('#toast').hidden=true,4500)
}
async function post(path,body,token,signal){
 if(location.protocol==='file:' && api.startsWith('/')) throw Error('Open the local server to connect to Reepd services.')
 const headers={'Content-Type':'application/json'}
 if(token) headers.Authorization='Bearer '+token
 let res
 try{
   res=await fetch(api+'/'+path,{method:'POST',headers,body:JSON.stringify(body),
     signal:signal||AbortSignal.timeout(12000),redirect:'error'})
 }catch{throw Error('Could not reach Reepd. Check your connection and try again.')}
 const data=await res.json().catch(()=>null)
 if(!res.ok || !data){
   const err=Error(res.status===429?'Capacity limit reached. Please wait before retrying.':data?.error||'The Reepd service is unavailable.')
   err.status=res.status
   throw err
 }
 return data
}
function changeUser(next){
 if(next?.id!==user?.id){
   if(user){usage.close();reset();home();ask.value=''}
   else if(next){$('#links').replaceChildren()}
   user=next
   plan='free';planUsed=0;planLimit=100000;availableModels=['reepd/free']
   loadAccount()
   if(user)refreshPlan()
   $('[data-signin]').hidden=$('[data-register]').hidden=!!user
   $('#profile').hidden=!user
   $('#profile span').textContent=(user?.user_metadata?.username||user?.email?.split('@')[0]||'Account')+(user?.app_metadata?.role==='owner'?' · Owner':'')
   $('#identity').textContent=user?[user.user_metadata?.username,user.app_metadata?.role==='owner'?'Owner':null,user.email].filter(Boolean).join(' · '):''
   $('#totals').replaceChildren()
 }
}
async function connect(){
 const {url,key}=window.REEPD_SUPABASE || {}
 if(!url||!key) return
 client=createClient(url,key)
 client.auth.onAuthStateChange((event,session)=>{
   if(event==='PASSWORD_RECOVERY') window.dispatchEvent(new Event('reepd-password-recovery'))
   if(event==='SIGNED_OUT' || session) changeUser(session?.user)
 })
 const {data}=await client.auth.getSession()
 changeUser(data.session?.user)
}
const ready=connect().catch(()=>{})
function authForm(create){
 registering=create
 $('#authTitle').textContent=create?'Create your account':'Welcome back'
 $('#authReason').textContent=pending?.mode==='usage'?'Sign in to see your token usage.':
    pending?'Sign in to use Reepd '+modes[pending.mode]+'. Your draft will stay here.':
    'Use your email to access chat, code, and token usage.'
 $('#authForm button').textContent=create?'Create account':'Sign in'
 $('#password').autocomplete=create?'new-password':'current-password'
 $('#password').minLength=create?8:1
 $('#password').placeholder=create?'At least 8 characters':'Your password'
 $('#password').value=''
 $('#switch').textContent=create?'Already registered? Sign in':'New to Reepd? Create an account'
 $('#forgotPassword').hidden=create
 $('#authNote').textContent=''
 ready.then(()=>{
   if(!client){
     $('#authNote').textContent='This preview isn’t connected to Supabase yet. Sign-in is unavailable.'
     all('#authForm input,#authForm button').forEach(b=>b.disabled=true)
   }
 })
}
function login(create=false,action=null){
 pending=action
 authForm(create)
 account.showModal()
 $('#email').focus()
}
$('[data-register]').onclick=()=>login(true)
$('[data-signin]').onclick=()=>login()
$('#switch').onclick=()=>authForm(!registering)
all('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
account.onclose=()=>{$('#password').value='';pending=null}
$('#authForm').onsubmit=async e=>{
 e.preventDefault()
 await ready
 if(!client)return
 const controls=all('#authForm button,#switch')
 controls.forEach(b=>b.disabled=true)
 $('#authNote').textContent='Please wait…'
 const creds={email:$('#email').value.trim(),password:$('#password').value}
 try{
   const {data,error}=registering?await client.auth.signUp({...creds,options:{emailRedirectTo:location.origin+location.pathname}}):
      await client.auth.signInWithPassword(creds)
   if(error)throw error
   if(!data.session){authForm(false);$('#authNote').textContent='Check your email to confirm your account, then sign in here.';return}
   changeUser(data.session.user)
   const action=account.open?pending:null
   account.close()
   if(action) enter(action.mode,action.text)
   else enter('chat')
 }catch(err){$('#authNote').textContent=err.message}
 finally{controls.forEach(b=>b.disabled=false)}
}
async function refreshPlan(){
 const owner=user?.id
 if(!owner || !client)return
 try{
   const {data:{session}}=await client.auth.getSession()
   if(!session || session.user.id!==owner)return
   const state=await post('account',{},session.access_token)
   if(user?.id!==owner)return
   plan=state.plan||'free'
   availableModels=Array.isArray(state.models)?state.models:['reepd/free']
   planUsed=Number(state.used)||0
   planLimit=Number(state.monthlyLimit)||100000
   if(tierRank[model.plan]>tierRank[plan] || !availableModels.includes(model.id))model=models[0]
   syncChoice()
 }catch{toast('Could not load your subscription and token allowance.')}
}
async function totals(){
 const owner=user?.id
 const box=$('#totals')
 box.textContent='Loading usage…'
 try{
   const {data,error}=await client.rpc('reepd_totals').single()
   if(user?.id!==owner)return
   if(error)throw error
   let simulation
   if(preview || window.REEPD_LOCAL_USAGE){
     const {data:{session}}=await client.auth.getSession()
     if(session?.user.id!==owner)return
     simulation=await post('preview',{},session.access_token).catch(()=>null)
     if(user?.id!==owner)return
   }
   box.replaceChildren(el('h2',fmt(Number(data.input)+Number(data.output))),el('p','Total tokens · all time'),el('p',plan.toUpperCase()+' plan · '+fmt(Math.max(0,planLimit-planUsed))+' of '+fmt(planLimit)+' monthly tokens remaining'))
   for(const [label,n] of [['Input',data.input],['Output',data.output],['Chat tokens',data.chat],['Code tokens',data.code],['Requests',data.requests]]){
     const row=el('div',label)
     row.className='stat'
     row.append(el('b',fmt(n)))
     box.append(row)
   }
   if(simulation){
     box.append(el('p',fmt(simulation.chat+simulation.code)+(preview?' simulated':' live')+' tokens this local server session. Excluded from totals.'))
   }
   box.append(el('h3','Plan allowances'))
   for(const [label,amount] of [['Free','100,000 tokens / month'],['Plus','2,000,000 tokens / month'],['Pro','10,000,000 tokens / month']]){
     const row=el('div',label);row.className='stat';row.append(el('b',amount));box.append(row)
   }
   box.append(el('p','Plus and Pro models are subscription-locked. Paid access activates only after a verified subscription is recorded. Billing checkout is not connected yet.'))
 }catch{if(user?.id===owner)box.textContent='Usage is unavailable. Refresh to try again.'}
}
$('#refresh').onclick=totals
all('[data-usage],#profile').forEach(b=>b.onclick=()=>enter('usage'))
$('#logout').onclick=async()=>{
 try{
   const {error}=await client.auth.signOut({scope:'local'})
   if(error)throw error
   changeUser(null)
 }catch{$('#totals').textContent='Could not sign out. Please try again.'}
}
function select(name){
 mode=name
 syncChoice()
 $('#choose').replaceChildren(icon(name==='search'?'globe':name),modes[name],icon('down'))
 ask.placeholder=message.placeholder=prompts[name]
 ask.maxLength=message.maxLength=name==='search'?240:name==='code'?5000:6000
 $('#modes').hidden=true
 $('#choose').setAttribute('aria-expanded','false')
}
$('#choose').onclick=()=>{
 $('#modes').hidden=!$('#modes').hidden
 $('#choose').setAttribute('aria-expanded',String(!$('#modes').hidden))
}
document.addEventListener('click',e=>{if(!e.target.closest('#choose,#modes')&&!$('#modes').hidden)select(mode)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#modes').hidden){select(mode);$('#choose').focus()}})
all('[data-mode]').forEach(b=>b.onclick=()=>{select(b.dataset.mode);ask.focus()})
const examples={
 brain:['chat','Help me brainstorm five original ideas for '],
 write:['chat','Help me write a first draft of '],
 code:['code','Build a working HTML page that '],
 search:['search','Find reliable sources about ']
}
all('[data-example]').forEach(b=>b.onclick=()=>{
 const [name,text]=examples[b.dataset.example]
 select(name);ask.value=text;ask.focus()
})
const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
if(Speech){
 const mic=$('#voice')
 mic.hidden=false
 mic.onclick=()=>{
   const speech=new Speech()
   speech.onresult=e=>{ask.value=e.results[0][0].transcript;ask.focus()}
   speech.onerror=()=>toast('Dictation unavailable. Check microphone access.')
   speech.onend=()=>mic.classList.remove('listening')
   speech.start();mic.classList.add('listening')
 }
}
function read(key,fallback=[]){
 try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
}
function save(key,value){
 try{localStorage.setItem(key,JSON.stringify(value));return true}
 catch{toast('Device storage is unavailable.');return false}
}
function reset(){
 document.body.classList.remove('reepd-responding')
 request?.abort();request=null
 $('#send .submit').disabled=false
 history=[];loadedFor=undefined;$('#feed').replaceChildren()
 message.value='';source.value='';filename.value='index.html'
 $('#codeNote').textContent='';$('#links').replaceChildren()
 closePreview()
}
function home(){
 if(request){toast('Wait for the current request to finish.');return}
 if(!workspace.hidden)ask.value=message.value
 landing.hidden=false;workspace.hidden=true;document.body.classList.remove('working')
 select('chat')
 window.scrollTo({top:0,behavior:'instant'})
}
all('[data-home]').forEach(b=>b.onclick=home)
$('#fresh').onclick=()=>{
 if(request)return
 openThread('');save(listKey('active'),'');message.value='';message.focus()
}
let loadedFor
async function enter(name,text=''){
 await ready
 if(name!=='search'&&!user)return login(false,{mode:name,text})
 if(name==='usage'){usage.showModal();totals();return}
 if(request)return toast('Wait for the current request to finish.')
 select(name)
 landing.hidden=true;workspace.hidden=false;document.body.classList.add('working')
 $('#browser').hidden=name!=='search'
 $('#editor').hidden=name!=='code'
 $('#feed').hidden=threads.hidden=$('#fresh').hidden=name!=='chat'
 all('.toolbar [data-open]').forEach(b=>b.classList.toggle('selected',b.dataset.open===name))
 if(name==='code'&&loadedFor!==user.id){
   const project=read('reepd-code-'+user.id,{})
   filename.value=project.filename||'index.html'
   source.value=project.code||''
   loadedFor=user.id
 }
 if(name!=='code')closePreview()
 $('#empty').hidden=name!=='chat'||history.length>0
 if(name==='search'&&!$('#links').children.length)showLinks('recent')
 $('#hint').textContent={chat:'Saved on this device · Recent messages go to the selected model',code:'Reepd Code · Save files on this device',search:'Search or open a URL in a new tab'}[name]
 if(preview && name!=='search')$('#hint').textContent='Simulated replies · '+(name==='chat'?'Chats saved on this device':'Local preview')
 ask.value='';message.value=text;message.focus()
 window.scrollTo({top:0,behavior:'instant'})
 if(text) run()
 else if(name==='chat'&&history.length)scrollEnd()
}
all('[data-open]').forEach(b=>b.onclick=()=>enter(b.dataset.open))
$('#ask').onsubmit=e=>{e.preventDefault();enter(mode,ask.value.trim())}
$('#send').onsubmit=e=>{e.preventDefault();run()}
for(const box of [ask,message])box.onkeydown=e=>{
 if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();box.form.requestSubmit()}
}
function turn(role,text,name){
 const node=el('article')
 node.className='turn '+role
 if(role==='assistant'){
   const head=el('strong',name||'Reepd AI')
   head.prepend($('.brand img').cloneNode())
   node.append(head)
 }
 const content=el('div',text)
 node.append(content)
 $('#feed').append(node)
 return content
}
function renderReply(node,answer,line){
 node.replaceChildren()
 answer.split(/\x60\x60\x60/).forEach((part,i)=>{
   if(i%2)node.append(el('pre',part.replace(/^[\w+-]*\n/,'')))
   else node.append(document.createTextNode(part))
 })
 if(line){const info=el('small',line);info.className='usage-line';node.append(info)}
}
async function run(kind='edit'){
 if(request)return
 const text=message.value.trim()||(kind==='explain'?'Explain this file.':'')
 if(!text){message.focus();return}
 if(text.length>message.maxLength)return toast('Shorten the prompt for this tool.')
 if(mode!=='search'&&!user)return login(false,{mode,text})
 const selected={model:model.id,effort:model.levels?effort:undefined}
 const name=model.name+(selected.effort?' · '+effort+' effort':'')
 const job=request=new AbortController()
 const timer=setTimeout(()=>job.abort(),90000)
 const status=$('#codeNote')
 const before=source.value
 let pendingReply
 $('#send .submit').disabled=true
 message.value=''
 ask.value=''
 document.activeElement?.blur()
 document.body.classList.add('reepd-responding')
 try{
   if(mode==='search'){await search(text,job.signal);return}
   const owner=user.id
   const {data}=await client.auth.getSession()
   if(request!==job || owner!==user?.id)return
   if(!data.session || data.session.user.id!==owner)throw Error('Please sign in again.')
   const entry={role:'user',content:text}
   if(mode==='chat'){
     $('#empty').hidden=true
     turn('user',text)
     pendingReply=turn('assistant','Thinking…',name)
     scrollEnd()
   }else status.textContent='Working on your file…'
   const body=mode==='chat'?{...selected,messages:[...history.slice(-10).map(({role,content})=>({role,content})),entry]}:{...selected,task:text,kind,code:before,filename:filename.value}
   const {answer,simulated,usage:counts={},model:actualModel}=await post(mode,body,data.session.access_token,job.signal)
   if(request!==job || owner!==user?.id)return
   if(typeof answer!=='string'||!answer.trim())throw Error('The model returned an empty response.')
   planUsed+=Number(counts.input||0)+Number(counts.output||0)
   syncChoice()
   const line=(simulated?'Simulated · ':'')+(typeof actualModel==='string'?'Model: '+actualModel+' · ':'')+fmt(counts.input||0)+' input · '+fmt(counts.output||0)+' output tokens'
   if(mode==='chat'){
     history.push(entry,{role:'assistant',content:answer,name,line})
     renderReply(pendingReply,answer,line)
     storeThread()
     scrollEnd()
   }else if(simulated||kind==='explain'||before!==source.value||answer.length>24000){
     status.textContent=line+'\n'+answer
   }else{
     closePreview()
     source.value=answer.replace(/^\x60{3}[\w+-]*\n|\n\x60{3}\s*$/g,'')
     status.textContent=line
   }
 }catch(e){
   if(request!==job)return
   const error=job.signal.aborted?'Request timed out. Check usage before retrying.':e.message
   if(pendingReply)pendingReply.textContent=error
   else if(mode==='code')status.textContent=error
   else toast(error)
   // Keep the composer empty after submission; failed prompts remain in the chat when rendered.
   if(e.status===401)login(false,{mode,text})
 }finally{
   clearTimeout(timer)
   if(request===job){request=null;$('#send .submit').disabled=false;document.body.classList.remove('reepd-responding')}
 }
}
function scrollEnd(){requestAnimationFrame(()=>window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}))}
function listKey(type){return 'reepd-'+type+'-'+(user?.id||'guest')}
function validURL(value){
 try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)?url.href:null}catch{return null}
}
function remember(type,url){
 const key=listKey(type)
 save(key,[url,...read(key).filter(x=>x!==url)].slice(0,100))
}
function showLinks(type,items){
 const links=$('#links')
 links.replaceChildren()
 const results=items||read(listKey(type)).map(url=>({url,title:url}))
 if(!results.length)links.append(el('p',items?'No results found.':'No '+type+' sites yet.'))
 for(const item of results){
   const url=validURL(item.url)
   if(!url)continue
   const row=el('div');row.className='result'
   const a=el('a',item.title||url)
   a.href=url;a.target='_blank';a.rel='noopener noreferrer'
   a.onclick=()=>{if(!privateMode)remember('recent',url)}
   const saveBtn=el('button',read(listKey('saved')).includes(url)?'Remove':'Save')
   saveBtn.onclick=()=>{
     const key=listKey('saved'),list=read(key)
     if(list.includes(url)){save(key,list.filter(u=>u!==url));saveBtn.textContent='Save'}
     else{remember('saved',url);saveBtn.textContent='Remove'}
     if(type==='saved')showLinks(type)
   }
   row.append(saveBtn,a)
   if(item.content)row.append(el('small',new URL(url).hostname),el('p',item.content))
   links.append(row)
 }
}
async function search(text,signal){
 const url=validURL(/^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(text)?'https://'+text:text)
 if(url){
   showLinks('result',[{url,title:url}])
   if(!privateMode)remember('recent',url)
   window.open(url,'_blank','noopener,noreferrer')
   return
 }
 $('#links').textContent='Searching…'
 try{
   let token=null
   if(user&&client){const {data}=await client.auth.getSession();if(data.session?.user.id===user.id)token=data.session.access_token}
   const {results}=await post('search',{query:text},token,signal)
   if(!signal.aborted)showLinks('result',results)
 }finally{if($('#links').textContent==='Searching…')$('#links').replaceChildren()}
}
$('#recent').onclick=()=>showLinks('recent')
$('#saved').onclick=()=>showLinks('saved')
$('#clear').onclick=()=>{save(listKey('recent'),[]);showLinks('recent')}
$('#private').onclick=()=>{
 privateMode=!privateMode
 $('#private').setAttribute('aria-pressed',String(privateMode))
 toast(privateMode?'Visited links won’t be added to Recent.':'Recent links are enabled.')
}
$('#save').onclick=()=>{
 if(save('reepd-code-'+user.id,{code:source.value,filename:filename.value}))toast('Saved on this device.')
}
$('#explain').onclick=()=>run('explain')
$('#copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(source.value);toast('Copied code.')}
 catch{source.select();toast('Copy the selected text using your keyboard.')}
}
$('#download').onclick=()=>{
 const a=el('a')
 a.href=URL.createObjectURL(new Blob([source.value],{type:'text/plain'}))
 a.download=filename.value||'reepd-code.txt';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function closePreview(){
 $('iframe').hidden=true
 $('iframe').srcdoc=''
 $('#preview').textContent='Preview HTML'
}
$('#preview').onclick=()=>{
 const frame=$('iframe')
 if(!frame.hidden)return closePreview()
 frame.hidden=false
 frame.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: blob:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'">'+source.value
 $('#preview').textContent='Close preview'
 frame.scrollIntoView({block:'center'})
}
