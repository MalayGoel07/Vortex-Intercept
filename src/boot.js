const $=s=>document.querySelector(s),body=document.body;
let playing=false;
// Game keys are swallowed while the menu is up; arrows drive the menu instead.
addEventListener('keydown',e=>{if(playing)return;e.stopImmediatePropagation();
  if(!body.classList.contains('ready'))return;
  if(e.code==='ArrowLeft')$('#prev').click();
  if(e.code==='ArrowRight')$('#next').click();
  if(e.code==='ArrowUp'){e.preventDefault();$('#play').focus();}
  if(e.code==='ArrowDown'){e.preventDefault();$('#help').focus();}},true);
const progress=(p,label)=>{$('#fill').style.transform=`scaleX(${p})`;$('#status').textContent=label;$('#pct').textContent=Math.round(p*100)+'%';};
// Each step paints before the next heavy block of work starts.
window.boot=(p,label)=>{progress(p,label);return new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));};
window.boot.progress=progress;
try{
  await window.boot(.06,'Loading engine');
  await import('./main.js');
  body.classList.add('ready');$('#play').focus();
}catch(e){console.error(e);$('#status').textContent='The game failed to load. Open the console (F12) for the error, then reload.';}
let car=0;
const pick=d=>{car=(car+d+3)%3;window.game.vehicle(car);$('#name').textContent='Dominator '+(3-car);};
$('#prev').onclick=()=>pick(-1);$('#next').onclick=()=>pick(1);
$('#help').onclick=()=>{const k=$('#keys');k.hidden=!k.hidden;$('#help').setAttribute('aria-expanded',!k.hidden);};
$('#play').onclick=()=>{if(playing)return;playing=true;$('#play').blur();body.classList.add('playing');window.game.play();};
