(()=>{
  const pattern=/(^|[^a-z0-9_])model([^a-z0-9_]|$)/i;
  let activated=false;
  function goBlack(){
    if(activated)return;
    activated=true;
    const screen=document.createElement('div');
    screen.id='model-blackout';
    screen.setAttribute('aria-label','Screen blackout');
    Object.assign(screen.style,{position:'fixed',inset:'0',zIndex:'2147483647',background:'#000',width:'100vw',height:'100vh'});
    document.body.append(screen);
    document.documentElement.style.background='#000';
    document.body.style.background='#000';
  }
  document.addEventListener('input',event=>{
    const el=event.target;
    if(!(el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement||el.isContentEditable))return;
    const value=el.isContentEditable?el.textContent:el.value;
    if(pattern.test(value||''))goBlack();
  },true);
})();
