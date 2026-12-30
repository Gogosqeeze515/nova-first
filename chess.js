import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.4.0/dist/esm/chess.js';
(()=>{
const ChessCtor=Chess;
const board=document.querySelector('#board'),status=document.querySelector('#status'),movesBox=document.querySelector('#moves'),level=document.querySelector('#level');
if(!ChessCtor){status.textContent='Chess engine could not load. Check your connection and refresh.';return;}
let game=new ChessCtor(),selected=null,history=[],busy=false;
const glyph={w:{k:'♔',q:'♕',r:'♖',b:'♗',n:'♘',p:'♙'},b:{k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'}};
const value={p:100,n:320,b:335,r:500,q:900,k:20000};
function render(){
 board.replaceChildren();const legal=selected?game.moves({square:selected,verbose:true}):[];
 for(let r=0;r<8;r++)for(let f=0;f<8;f++){
  const sq='abcdefgh'[f]+(8-r),piece=game.get(sq),btn=document.createElement('button');
  btn.className='square '+((r+f)%2?'dark':'light')+(selected===sq?' selected':'');
  if(legal.some(m=>m.to===sq))btn.classList.add(piece?'capture':'target');
  btn.setAttribute('aria-label',sq+(piece?' '+piece.color+' '+piece.type:''));btn.dataset.square=sq;
  if(piece){const span=document.createElement('span');span.className='piece';span.textContent=glyph[piece.color][piece.type];btn.append(span);}
  btn.addEventListener('click',()=>tap(sq));board.append(btn);
 }
 const historyMoves=game.history();movesBox.textContent=historyMoves.length?historyMoves.map((m,i)=>(i%2===0?(Math.floor(i/2)+1)+'. ':'')+m).join('  '):'No moves yet.';
 status.textContent=game.isCheckmate()?'Checkmate — '+(game.turn()==='w'?'Black':'White')+' wins.':game.isDraw()?'Draw game.':game.isCheck()?'Check! '+(game.turn()==='w'?'White':'Black')+' to move.':busy?'Bot is thinking…':game.turn()==='w'?'Your move — White.':'Bot to move — Black.';
}
function tap(sq){
 if(busy||game.isGameOver()||game.turn()!=='w')return;
 const piece=game.get(sq);
 if(selected){
  const move=game.moves({square:selected,verbose:true}).find(m=>m.to===sq);
  if(move){const options={from:selected,to:sq};if(move.flags.includes('p'))options.promotion='q';game.move(options);selected=null;render();if(!game.isGameOver())setTimeout(botMove,180);return;}
 }
 selected=piece&&piece.color==='w'?sq:null;render();
}
function score(g){if(g.isCheckmate())return g.turn()==='w'?-99999:99999;let s=0;for(let r=0;r<8;r++)for(let f=0;f<8;f++){const p=g.get('abcdefgh'[f]+(8-r));if(p)s+=(p.color==='w'?1:-1)*value[p.type];}return s;}
function search(g,depth,alpha,beta,maximizing){
 if(depth===0||g.isGameOver())return score(g);
 const ms=g.moves({verbose:true});ms.sort((a,b)=>(b.captured?value[b.captured]:0)-(a.captured?value[a.captured]:0));
 if(maximizing){let best=-Infinity;for(const m of ms){g.move(m);best=Math.max(best,search(g,depth-1,alpha,beta,false));g.undo();alpha=Math.max(alpha,best);if(beta<=alpha)break;}return best;}
 let best=Infinity;for(const m of ms){g.move(m);best=Math.min(best,search(g,depth-1,alpha,beta,true));g.undo();beta=Math.min(beta,best);if(beta<=alpha)break;}return best;
}
function botMove(){
 if(game.isGameOver())return;busy=true;render();
 setTimeout(()=>{
  const ms=game.moves({verbose:true}),lvl=Number(level.value);let chosen;
  if(lvl===1)chosen=ms[Math.floor(Math.random()*ms.length)];
  else if(lvl===2){const ranked=ms.map(m=>({m,s:(m.captured?value[m.captured]:0)+(m.promotion?value[m.promotion]:0)+Math.random()*90})).sort((a,b)=>b.s-a.s);chosen=ranked[0].m;}
  else {let best=-Infinity,candidates=[];const depth=lvl===3?1:2;for(const m of ms){game.move(m);const s=search(game,depth-1,-Infinity,Infinity,true);game.undo();const adjusted=-s+(Math.random()* (lvl===3?28:8));if(adjusted>best){best=adjusted;candidates=[m];}else if(adjusted===best)candidates.push(m);}chosen=candidates[Math.floor(Math.random()*candidates.length)];}
  if(chosen)game.move({from:chosen.from,to:chosen.to,promotion:chosen.promotion||'q'});busy=false;render();
 },100);
}
document.querySelector('#undo').onclick=()=>{if(busy)return;game.undo();if(game.turn()==='b')game.undo();selected=null;render();};
document.querySelector('#restart').onclick=()=>{game.reset();selected=null;busy=false;render();};
level.addEventListener('change',()=>{});
render();
})();