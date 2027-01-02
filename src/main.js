import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {Sky} from 'three/addons/objects/Sky.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {createWorld,heightAt,roadX} from './world.js';
import {wind} from './trees.js';
import {createTornado} from './tornado.js';
import {createSupercell} from './supercell.js';
import {createRain} from './rain.js';
import {createGroundFx} from './groundfx.js';
import {createDestruction} from './destruct.js';
import {skyU,sunU,rainC,CLOUD,soakGround,atmosphereTint,envU,wetAt} from './weather.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {createAudio} from './audio.js';
import {createAnchorRig} from './anchor.js';
import {createHud} from './hud.js';
import {createWindPhysics} from './windphys.js';
import {createRoadside} from './roadside.js';
import {createDroplets} from './droplets.js';
import {roughen,grimeInv} from './grime.js';
import {buildDominator1} from './vehicles/DOM1.js';
import {buildDominator2} from './vehicles/DOM2.js';
import {buildDominator3} from './vehicles/DOM3.js';
const boot=window.boot??(async()=>{});
await boot(.15,'Starting physics');
await RAPIER.init();
await boot(.22,'Lighting the sky');
const renderer=new THREE.WebGLRenderer({powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.55;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.3,4000);
const sunDir=new THREE.Vector3().setFromSphericalCoords(1,THREE.MathUtils.degToRad(68),THREE.MathUtils.degToRad(130));
const sky=new Sky();sky.scale.setScalar(3000);Object.entries({turbidity:6,rayleigh:1.6,mieCoefficient:.004,mieDirectionalG:.85}).forEach(([k,v])=>sky.material.uniforms[k].value=v);
sky.material.uniforms.sunPosition.value.copy(sunDir);
const cloudTime={value:0},stormSky={value:0},stormDir=new THREE.Vector2(0,1);
Object.assign(sky.material.uniforms,{uSky:{value:skyU},uTint:{value:atmosphereTint},uNight:{value:0},uStorm:stormSky});
sky.material.fragmentShader='uniform float uStorm,uNight;uniform vec3 uTint;\n'+CLOUD+'\n'+sky.material.fragmentShader.replace('#include <tonemapping_fragment>',`vec3 cd=normalize(vWorldPosition-cameraPosition);
float stars=0.;for(int i=0;i<25;i++){float fi=float(i),sy=.08+.86*fract(sin(fi*12.9898+78.233)*43758.5453),sa=6.28318*fract(sin(fi*39.346+11.135)*43758.5453),sr=sqrt(1.-sy*sy),d=dot(cd,vec3(sr*cos(sa),sy,sr*sin(sa)));stars=max(stars,smoothstep(.999997,.9999995,d)*(.55+.4*fract(sin(fi*7.13)*173.7)));}
gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.004,.008,.022)+stars*.8+smoothstep(.9995,.9998,dot(cd,-vSunDirection))*vec3(2.,2.2,2.6),uNight);
if(cd.y>0.){vec2 p=cameraPosition.xz+cd.xz*(300./(cd.y+.08));float c=cover(p,cameraPosition.xz),lit=clamp((c-cover(p+vSunDirection.xz*60.,cameraPosition.xz))*1.2+.55,0.,1.),nr=smoothstep(0.,1.,dot(normalize(cd.xz),uSky.zw))*uStorm;
gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(.42,.48,.6),vec3(1.5,1.4,1.28),lit)*uTint*(1.-.7*nr),c*.92*smoothstep(0.,.1,cd.y));}
gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(dot(gl_FragColor.rgb,vec3(.1,.12,.14))),uStorm*.85);
#include <tonemapping_fragment>`);
scene.add(sky);const pm=new THREE.PMREMGenerator(renderer),envScene=new THREE.Scene(),envSky=new THREE.Mesh(sky.geometry,sky.material);envSky.scale.setScalar(3000);envScene.add(envSky);
let envRT;function refreshEnv(){const old=envRT;envRT=pm.fromScene(envScene,0,.1,4000);scene.environment=envRT.texture;old?.dispose();}
scene.fog=new THREE.FogExp2(0xaebccb,.0016);
const sun=new THREE.DirectionalLight(0xffe4c0,3.2);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0002;sun.shadow.normalBias=.04;
Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:300});scene.add(sun,sun.target);
await boot(.3,'Raising the plains');
const world=createWorld(scene),physics=new RAPIER.World({x:0,y:-9.81,z:0});
physics.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(world.geo.attributes.position.array),new Uint32Array(world.geo.index.array)));
const chassis=physics.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0,2,0).setCanSleep(false));
physics.createCollider(RAPIER.ColliderDesc.cuboid(1.1,.45,2.4).setTranslation(0,.25,0).setMass(2200),chassis);
const car=physics.createVehicleController(chassis);car.indexUpAxis=1;car.setIndexForwardAxis=2;
[[-1.05,1.6],[1.05,1.6],[-1.05,-1.6],[1.05,-1.6]].forEach(([x,z],i)=>{car.addWheel({x,y:0,z},{x:0,y:-1,z:0},{x:-1,y:0,z:0},.4,.45);
  car.setWheelSuspensionStiffness(i,28);car.setWheelSuspensionCompression(i,3.2);car.setWheelSuspensionRelaxation(i,4);car.setWheelFrictionSlip(i,2.2);car.setWheelMaxSuspensionForce(i,40000);});
await boot(.46,'Spinning up the supercell');
const tornado=createTornado(scene,heightAt),clearFog=scene.fog.color.clone(),stormFog=new THREE.Color(0x3d454b),cell=createSupercell(scene,heightAt,(x,z)=>sfx.thunder(Math.hypot(x-camera.position.x,z-camera.position.z)));
const rainFx=createRain(scene,heightAt),ground=createGroundFx(scene,heightAt);const fx=createDestruction(scene,physics,RAPIER,world,heightAt);const sfx=createAudio();const roadside=createRoadside(scene,physics,RAPIER,heightAt);const rig=new THREE.Group();scene.add(rig);
const aero=createWindPhysics(chassis,RAPIER);chassis.enableCcd(true);const anchorRig=createAnchorRig(rig);
const tint=atmosphereTint;scene.traverse(o=>{const x=o.material;if(o!==sky&&x?.isShaderMaterial&&x.fragmentShader.includes('#include <tonemapping_fragment>')){x.uniforms.uTint={value:tint};x.fragmentShader='uniform vec3 uTint;\n'+x.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.rgb*=uTint;\n#include <tonemapping_fragment>');}});
const fill=new THREE.HemisphereLight(0x5a6caa,0x14141c,0);scene.add(fill);
const lamps=[-.8,.8].map(x=>{const l=new THREE.SpotLight(0xfff0d0,0,90,.5,.6,2);l.position.set(x,.3,2.2);l.target.position.set(x,-.6,14);rig.add(l,l.target);return l;});
let day=.75;const lightDir=sunDir.clone(),C3=c=>new THREE.Color(c),S=THREE.MathUtils.smoothstep,view=new THREE.Vector3();
const rays=new ShaderPass({uniforms:{tDiffuse:{value:null},uP:{value:new THREE.Vector2()},uK:{value:0}},
vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 uP;uniform float uK;varying vec2 vU;void main(){vec4 b=texture2D(tDiffuse,vU);vec3 s=vec3(0);vec2 d=(uP-vU)/20.,p=vU+d*fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);float w=1.;
for(int i=0;i<16;i++){s+=max(min(texture2D(tDiffuse,p).rgb,vec3(6.))-1.3,0.)*w;w*=.9;p+=d;}gl_FragColor=vec4((b.rgb+s*uK*.1)*(1.-.6*dot(vU-.5,vU-.5)),b.a);}`});
const noop=()=>new THREE.Group(),builders=[buildDominator3,buildDominator2,buildDominator1],REST=.4,HANG=.312;let model,wheels=[],carIndex=0,glows=[],lights=null;
function useVehicle(i){carIndex=i;if(model)rig.remove(model);model=new THREE.Group();builders[i](model,noop,{ground:0});model.rotation.y=Math.PI;
  model.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;}});roughen(model);glows=[];model.traverse(m=>{const x=m.material;if(x?.emissive&&x.emissive.g>.6&&x.emissive.b>.25&&!glows.includes(x)){x.userData.base??=x.emissiveIntensity;glows.push(x);}});
  model.updateMatrixWorld(true);wheels=[];model.traverse(o=>{if(o.userData.isVehicleWheel)wheels.push({o,p:o.getWorldPosition(new THREE.Vector3())});});
  const xs=wheels.map(w=>Math.abs(w.p.x)),zs=wheels.map(w=>w.p.z),hx=Math.max(...xs),zf=Math.max(...zs),zr=Math.min(...zs);
  model.position.y=model.userData.y=-HANG-wheels[0].p.y;rig.add(model);
  for(let k=0;k<4;k++){car.setWheelChassisConnectionPointCs(k,{x:k%2?hx:-hx,y:0,z:k<2?zf:zr});car.setWheelRadius(k,wheels[0].o.userData.spinRadius);}
  anchorRig.fit(hx,zf,zr,wheels[0].o.userData.spinRadius,HANG);
  for(const w of wheels)w.i=(w.p.z>(zf+zr)/2?0:2)+(w.p.x>0?1:0);rainFx.setVehicle(model);sfx.setVehicle(model);}
function animateWheels(dt,speed){for(const{o,i}of wheels){const u=o.userData,len=car.wheelSuspensionLength(i)??REST;
  u.spin.rotation.x-=speed*dt/u.spinRadius;o.rotation.y=i<2?steer:0;o.position.y=u.suspensionBaseY+(HANG-len+.16*S(aero.deploy,0,.4))*u.suspensionRadius/u.spinRadius;}}
useVehicle(0);
const keys={},AFK_DELAY=30000;let playing=false,playAt=0,lastInput=performance.now(),showcaseBlend=1;
addEventListener('keydown',e=>{if(e.repeat&&(e.code==='KeyL'||e.code==='KeyX'))return;keys[e.code]=true;if(!e.repeat)lastInput=performance.now();const i=['Digit1','Digit2','Digit3'].indexOf(e.code);if(i>=0)useVehicle(i);});
addEventListener('keyup',e=>{keys[e.code]=false;lastInput=performance.now();});
addEventListener('pointerdown',()=>lastInput=performance.now());
let pointerX=-1,pointerY=-1;
addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-pointerX,e.clientY-pointerY)>10)lastInput=performance.now();pointerX=e.clientX;pointerY=e.clientY;});
const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4}));
composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(innerWidth,innerHeight);
composer.addPass(new RenderPass(scene,camera));composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.15,.4,1.2));composer.addPass(rays);const lens=createDroplets();composer.addPass(lens.pass);composer.addPass(new OutputPass());
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);});
const fwd=new THREE.Vector3(),want=new THREE.Vector3(),chaseLook=new THREE.Vector3(),showLook=new THREE.Vector3(),showPos=new THREE.Vector3(),hud=createHud(document.getElementById('h'));let last=performance.now(),acc=0,steer=0,fps=60;
camera.position.set(0,5,-11);
const prevP=new THREE.Vector3(0,2,0),currP=prevP.clone(),prevQ=new THREE.Quaternion(),currQ=new THREE.Quaternion();
const sunRight=new THREE.Vector3(0,1,0).cross(sunDir).normalize(),sunUp=sunDir.clone().cross(sunRight),TEXEL=90/2048,focus=new THREE.Vector3();
// Preload: compile every shader and upload every vehicle before the menu appears.
await boot(.58,'Compiling shaders');
sky.material.uniforms.sunPosition.value.set(.3,.9,-.3);refreshEnv();
for(const i of[2,1,0]){
  useVehicle(i);
  renderer.setRenderTarget(composer.readBuffer);await renderer.compileAsync(scene,camera);renderer.setRenderTarget(null);
  const saved=[];scene.traverse(o=>{saved.push([o,o.visible,o.frustumCulled]);o.visible=true;o.frustumCulled=false;});
  sky.position.copy(camera.position);composer.render();
  for(const[o,v,f]of saved){o.visible=v;o.frustumCulled=f;}
  await boot(.64+(2-i)*.06,'Fuelling the Dominators');
}
last=performance.now();
renderer.setAnimationLoop(now=>{const dt=Math.min((now-last)/1000,.1);last=now;acc+=dt;
  const key=(a,b)=>keys[a]||keys[b]?1:0,speed=car.currentVehicleSpeed();
  if(Object.values(keys).some(Boolean))lastInput=now;
  const wantsShowcase=!playing||now-lastInput>AFK_DELAY?1:0;showcaseBlend+=(wantsShowcase-showcaseBlend)*Math.min(1,dt*(wantsShowcase?0.8:now-playAt<2500?1.4:4.5));
  steer+=(((key('KeyA','ArrowLeft')-key('KeyD','ArrowRight'))*.55/(1+Math.abs(speed)*.04))-steer)*Math.min(1,dt*8);
  const drive=key('KeyW','ArrowUp')-key('KeyS','ArrowDown')*.6;
  const at=chassis.translation(),off=Math.abs(at.x-roadX(at.z))>5.5,soaked=wetAt(at.x,at.z),mu=(off?1.6:2.4)*(1-(off?.4:.25)*soaked);
  for(let i=0;i<4;i++){car.setWheelFrictionSlip(i,mu);car.setWheelSideFrictionStiffness?.(i,(off?.75:1)*(1-.2*soaked));}
  while(acc>=1/60){const v=chassis.linvel(),drag=((off?90:0)+1.3*Math.hypot(v.x,v.z))/60;if(!aero.speed)chassis.applyImpulse({x:-v.x*drag,y:0,z:-v.z*drag},true);prevP.copy(currP);prevQ.copy(currQ);for(let i=0;i<4;i++){if(i<2)car.setWheelSteering(i,steer);car.setWheelEngineForce(i,aero.deploy?0:drive*2600*Math.max(0,1-(speed/50)**2));car.setWheelBrake(i,keys.Space||aero.deploy?60:drive?0:6);}
    aero.step(1/60,tornado.contact());car.updateVehicle(1/60);const bang=fx.collide(chassis,1/60);if(bang)sfx.crash(bang);physics.timestep=1/60;physics.step();currP.copy(chassis.translation());currQ.copy(chassis.rotation());acc-=1/60;}
  animateWheels(dt,speed);aero.tick(dt,speed);model.position.y=model.userData.y-.16*S(aero.deploy,0,.4);anchorRig.update(dt,aero.deploy,aero.grinding,ground);wind.value=cloudTime.value=now/1000;
  const t=chassis.translation();rig.position.lerpVectors(prevP,currP,acc*60);rig.quaternion.slerpQuaternions(prevQ,currQ,acc*60);
  if(keys.KeyR||t.y<-20){aero.release();const z=THREE.MathUtils.clamp(t.z,-900,900);chassis.setTranslation({x:roadX(z),y:heightAt(roadX(z),z)+2,z},true);chassis.setRotation({x:0,y:0,z:0,w:1},true);chassis.setLinvel({x:0,y:0,z:0},true);chassis.setAngvel({x:0,y:0,z:0},true);
    currP.copy(chassis.translation());prevP.copy(currP);currQ.identity();prevQ.identity();}
  fwd.set(0,0,1).applyQuaternion(rig.quaternion).setY(0).normalize();
  want.copy(rig.position).addScaledVector(fwd,-13);want.y=Math.max(rig.position.y+4.6,heightAt(want.x,want.z)+1);
  const orbit=now*.0001,radius=10.5+Math.sin(orbit*.55)*.8;
  showPos.set(rig.position.x+Math.cos(orbit)*radius,rig.position.y+3.7+Math.sin(now*.00032)*.45,rig.position.z+Math.sin(orbit)*radius);
  showLook.set(rig.position.x,rig.position.y+1.05,rig.position.z);
  want.lerp(showPos,showcaseBlend);chaseLook.set(rig.position.x+fwd.x*5,rig.position.y+1,rig.position.z+fwd.z*5).lerp(showLook,showcaseBlend);
  camera.position.lerp(want,1-Math.exp(-dt*(5-2*showcaseBlend)));camera.lookAt(chaseLook);
  day+=(playing?dt:0)*(keys.KeyN?1.2:Math.PI/240);
  sunDir.set(Math.cos(day)*.8,Math.sin(day),Math.cos(day)*.3+.4).normalize();
  lightDir.copy(sunDir);if(sunDir.y<0)lightDir.negate();lightDir.y=Math.max(lightDir.y,.08);lightDir.normalize();
  sunRight.set(0,1,0).cross(lightDir).normalize();sunUp.copy(lightDir).cross(sunRight);
  const a=rig.position.dot(sunRight),b=rig.position.dot(sunUp);
  focus.copy(rig.position).addScaledVector(sunRight,Math.round(a/TEXEL)*TEXEL-a).addScaledVector(sunUp,Math.round(b/TEXEL)*TEXEL-b);
  sun.position.copy(focus).addScaledVector(lightDir,120);sun.target.position.copy(focus);
  if(keys.KeyT){keys.KeyT=false;tornado.spawn(rig.position,fwd);cell.force(tornado.pos);}
  if(keys.KeyX){keys.KeyX=false;aero.toggle(speed);}
  if(keys.KeyG){keys.KeyG=false;tornado.toggle();}
  // Keep the tornado dormant on the landing page; its lifecycle begins with play.
  if(playing)tornado.update(dt,camera);const flash=cell.update(playing?dt*(keys.KeyN?8:1):0,now/1000,tornado,t);rainFx.update(dt,now/1000,rig,camera,cell.rain,Math.min(1,lamps[0].intensity/900));lens.update(dt,now/1000,cell.rain.amt*(1-S(Math.hypot(camera.position.x-cell.rain.x,camera.position.z-cell.rain.z),250,700)),camera.aspect);ground.update(dt,rig,speed,tornado.contact());soakGround(dt,cell.rain);rainC.set(cell.rain.amt>.2?[cell.rain.x,cell.rain.z]:[1e6,1e6]);stormDir.set(cell.center.x-t.x,cell.center.z-t.z).normalize();const away=Math.hypot(cell.center.x-t.x,cell.center.z-t.z),storm=(1-THREE.MathUtils.smoothstep(away,300,1800))*cell.g;
  const y=sunDir.y,night=1-S(y,-.12,.08),dusk=1-S(Math.abs(y),.05,.4),U=sky.material.uniforms;
  sun.color.set(y<0?0x8fa8ff:0xfff1dc);if(y>=0)sun.color.lerp(C3(0xff7a30),dusk);
  sun.intensity=(y<0?.45*S(-y,0,.2):3.4*S(y,0,.25))*(1-storm*.45);renderer.toneMappingExposure=.55+night*.3-storm*.14+flash*.12;
  fill.intensity=night*.5;if(keys.KeyL){keys.KeyL=false;lights=!(lights??night>.5);}const lit=lights??night>.5;
  for(const l of lamps)l.intensity=lights===null?night*900:lit?900:0;for(const m of glows)m.emissiveIntensity=m.userData.base*(lit?2.5:.15);
  U.uNight.value=night;U.rayleigh.value=1.6+dusk*1.8;U.sunPosition.value.copy(sunDir);
  tint.set(0xffffff).lerp(C3(0xff9a66),dusk).lerp(C3(0x1c2438),night);
  clearFog.set(0xaebccb).lerp(C3(0xc08a72),dusk).lerp(C3(0x0b1020),night);stormFog.set(0x3d454b).multiplyScalar(1-night*.85);
  envU.set([tint.r,tint.g,tint.b].map(v=>v*(1-.65*storm)));
  const snapped=roadside.update(dt,tornado.contact(),chassis,keys.KeyF);if(snapped)sfx.crash(snapped);const vib=fx.update(dt,now/1000,rig,tornado.contact(),speed),T=now/1000;sfx.update(speed,drive,away/Math.max(cell.g,.05),tornado.contact().p);sfx.rain(cell.rain.amt*(1-S(Math.hypot(camera.position.x-cell.rain.x,camera.position.z-cell.rain.z),250,700)));
  const jx=(Math.sin(T*71)+Math.sin(T*113))*.14*vib*(1-showcaseBlend),jy=(Math.sin(T*89)+Math.sin(T*137))*.11*vib*(1-showcaseBlend);camera.position.x+=jx;camera.position.y+=jy;camera.rotateZ(Math.sin(T*53)*.018*vib*(1-showcaseBlend));
  model.rotation.z=Math.sin(T*61)*.02*vib*(1-showcaseBlend)+(aero.grinding?Math.sin(T*70)*.005:0);scene.fog.color.lerpColors(clearFog,stormFog,storm);scene.fog.density=.0016+storm*.002;stormSky.value=storm;skyU.set([now/1000,storm,stormDir.x,stormDir.y]);sunU.set(sunDir.toArray());
  world.update(rig.position);camera.getWorldDirection(view);rays.uniforms.uK.value=Math.max(0,view.dot(sunDir))*S(sunDir.y,-.02,.08)*(1-storm*.7);
  view.copy(camera.position).addScaledVector(sunDir,1000).project(camera);rays.uniforms.uP.value.set(view.x*.5+.5,view.y*.5+.5);rig.updateMatrixWorld();grimeInv.value.copy(rig.matrixWorld).invert();composer.render();camera.position.x-=jx;camera.position.y-=jy;
  if(dt)fps+=(1/dt-fps)*.05;const aim=tornado.alive?tornado.pos:cell.center,ax=aim.x-t.x,az=aim.z-t.z;hud.update(dt,{playing,car:carIndex,speed:Math.abs(speed),wind:aero.speed,ef:aero.ef,anchored:aero.anchored,deploy:aero.deploy,deploying:aero.target,lights:lit,stage:cell.stage,idle:showcaseBlend>.5,dist:Math.hypot(ax,az)});});

// Let grass, physics and the camera settle behind the loading screen.
for(let i=0;i<90;i++){await new Promise(requestAnimationFrame);if(i%15===0)window.boot?.progress(.82+i/500,'Growing the grass');}
await boot(1,'Ready');
window.game={vehicle:useVehicle,play(){playing=true;playAt=lastInput=performance.now();
  dispatchEvent(new KeyboardEvent('keydown',{code:'ShiftLeft'}));}}; // new tornado ahead, and starts audio