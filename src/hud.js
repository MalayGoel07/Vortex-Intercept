import './hud.css';
export function createHud(root){
  root.innerHTML=`<i class="cine top"></i><i class="cine bot"></i><i class="slash"></i><div class="card"><b class="car"></b><span>Storm inbound</span></div><i class="edge"></i>
<div class="banner" role="status"></div><div class="fps"></div>
<section class="storm">
<div><div class="big"><b class="wind">0</b><small>km/h wind</small></div><div class="ef">${'<i></i>'.repeat(6)}</div><div class="sub"><b class="rating">Calm</b><span class="dist"></span></div></div></section>
<section class="drive"><button class="lamp" tabindex="-1"><kbd>L</kbd><span></span></button> <div class="chip"><kbd>X</kbd><span></span></div><div class="big"><b class="speed">0</b><small>km/h</small></div><div class="tach"><i></i></div><div class="car"></div></section>
<div class="hints"><kbd>WASD</kbd>Drive<kbd>Space</kbd>Brake<kbd>L</kbd>Lights<kbd>T</kbd>Tornado<kbd>N</kbd>Time<kbd>R</kbd>Reset</div>`;
  const $=s=>root.querySelector(s),cars=root.querySelectorAll('.car'),seg=root.querySelectorAll('.ef i');
  const set=(s,v)=>{const e=$(s);if(e.textContent!==v)e.textContent=v;};
  const lamp=$('.lamp');lamp.onmousedown=e=>e.preventDefault();lamp.onclick=()=>{lamp.blur();dispatchEvent(new KeyboardEvent('keydown',{code:'KeyL'}));};
  let wait=0,fps=60,stage='',timer;
  return{update(dt,d){if(dt)fps+=(1/dt-fps)*.05;if((wait-=dt)>0)return;wait=.066;set('.lamp span',d.lights?' Lights on':' Lights off');lamp.classList.toggle('on',d.lights);
    const name='Dominator '+(3-d.car);cars.forEach(e=>{if(e.textContent!==name)e.textContent=name;});
    set('.speed',''+Math.round(d.speed*3.6));$('.tach i').style.clipPath=`inset(0 ${100-Math.min(100,d.speed/45*100)}% 0 0)`;
    set('.wind',''+Math.round(d.wind*3.6));set('.rating',d.ef||(d.wind>15?'Gale':'Calm'));
    const lv=d.ef?+d.ef[2]+1:0;seg.forEach((e,i)=>e.classList.toggle('on',i<lv));
    set('.dist',d.dist<1000?Math.round(d.dist)+' m':(d.dist/1000).toFixed(1)+' km');
    const p=d.deploy,busy=p>0&&!(d.anchored&&d.deploying),pc=Math.round(p*100);
    set('.chip span',!p?(d.speed<3?'Anchor':'Stop to anchor'):!busy?'Anchored':!d.deploying?'Retracting':p<.35?'Lowering skirts '+pc+'%':'Drilling spikes '+pc+'%');
    const chip=$('.chip');chip.className='chip'+(p&&!busy?' on':p||d.speed<3?' ready':'');chip.style.background=busy?`linear-gradient(90deg,#ff9d1c99 ${pc}%,#000a ${pc}%)`:'';
    root.classList.toggle('danger',lv>=3);root.classList.toggle('idle',d.idle);set('.fps',Math.round(fps)+' fps');
    if(d.playing&&d.stage!==stage){stage=d.stage;const e=$('.banner');e.textContent=stage;e.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>e.classList.remove('show'),3500);}}};
}