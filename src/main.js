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
import {createDestruction} from './destruct.js';
import {createAudio} from './audio.js';
import {buildDominator1} from './vehicles/DOM1.js';
import {buildDominator2} from './vehicles/DOM2.js';
import {buildDominator3} from './vehicles/DOM3.js';
await RAPIER.init();
const renderer=new THREE.WebGLRenderer({powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.55;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;document.body.appendChild(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.3,4000);
const sunDir=new THREE.Vector3().setFromSphericalCoords(1,THREE.MathUtils.degToRad(68),THREE.MathUtils.degToRad(130));
const sky=new Sky();sky.scale.setScalar(3000);Object.entries({turbidity:6,rayleigh:1.6,mieCoefficient:.004,mieDirectionalG:.85}).forEach(([k,v])=>sky.material.uniforms[k].value=v);
sky.material.uniforms.sunPosition.value.copy(sunDir);
const cloudTime={value:0},stormSky={value:0};sky.material.uniforms.uStorm=stormSky;sky.material.uniforms.uT=cloudTime;const stormDir=new THREE.Vector2(0,1);sky.material.uniforms.uDir={value:stormDir};
sky.material.fragmentShader='uniform float uT,uStorm;uniform vec2 uDir;\nfloat h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}\nfloat fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}\n'
  +sky.material.fragmentShader.replace('#include <tonemapping_fragment>',`vec3 cd=normalize(vWorldPosition-cameraPosition);
if(cd.y>0.){vec2 q=cd.xz/(cd.y+.08)*1.1+uT*vec2(.01,.004);float w=fbm(q*.7),d=fbm(q+w);
float nr=smoothstep(0.,1.,dot(normalize(cd.xz),uDir))*uStorm;
float cover=smoothstep(.46-.25*nr,.72-.2*nr,d)*smoothstep(.0,.1,cd.y),lit=clamp((d-fbm(q+w+vSunDirection.xz*.18))*4.+.55,0.,1.);
gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(.42,.48,.6),vec3(1.5,1.4,1.28),lit)*(1.-.7*nr),cover*.92);}
gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(dot(gl_FragColor.rgb,vec3(.1,.12,.14))),uStorm*.85);
#include <tonemapping_fragment>`);
const envScene=new THREE.Scene();envScene.add(sky);scene.environment=new THREE.PMREMGenerator(renderer).fromScene(envScene,0,.1,4000).texture;scene.add(sky);
scene.fog=new THREE.FogExp2(0xaebccb,.0016);
const sun=new THREE.DirectionalLight(0xffe4c0,3.2);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0002;sun.shadow.normalBias=.04;
Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:300});scene.add(sun,sun.target);
const world=createWorld(scene),physics=new RAPIER.World({x:0,y:-9.81,z:0});
physics.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(world.geo.attributes.position.array),new Uint32Array(world.geo.index.array)));
const chassis=physics.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0,2,0).setCanSleep(false));
physics.createCollider(RAPIER.ColliderDesc.cuboid(1.1,.45,2.4).setTranslation(0,.25,0).setMass(2200),chassis);
const car=physics.createVehicleController(chassis);car.indexUpAxis=1;car.setIndexForwardAxis=2;
[[-1.05,1.6],[1.05,1.6],[-1.05,-1.6],[1.05,-1.6]].forEach(([x,z],i)=>{car.addWheel({x,y:0,z},{x:0,y:-1,z:0},{x:-1,y:0,z:0},.4,.45);
  car.setWheelSuspensionStiffness(i,28);car.setWheelSuspensionCompression(i,3.2);car.setWheelSuspensionRelaxation(i,4);car.setWheelFrictionSlip(i,2.2);car.setWheelMaxSuspensionForce(i,40000);});
const tornado=createTornado(scene,heightAt),clearFog=scene.fog.color.clone(),stormFog=new THREE.Color(0x3d454b),cell=createSupercell(scene,heightAt);
const rainFx=createRain(scene,heightAt);const fx=createDestruction(scene,physics,RAPIER,world,heightAt);const sfx=createAudio();const rig=new THREE.Group();scene.add(rig);
const noop=()=>new THREE.Group(),builders=[buildDominator3,buildDominator2,buildDominator1],REST=.4,HANG=.312;let model,wheels=[];
function useVehicle(i){if(model)rig.remove(model);model=new THREE.Group();builders[i](model,noop,{ground:0});model.rotation.y=Math.PI;
  model.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;}});
  model.updateMatrixWorld(true);wheels=[];model.traverse(o=>{if(o.userData.isVehicleWheel)wheels.push({o,p:o.getWorldPosition(new THREE.Vector3())});});
  const xs=wheels.map(w=>Math.abs(w.p.x)),zs=wheels.map(w=>w.p.z),hx=Math.max(...xs),zf=Math.max(...zs),zr=Math.min(...zs);
  model.position.y=-HANG-wheels[0].p.y;rig.add(model);
  for(let k=0;k<4;k++){car.setWheelChassisConnectionPointCs(k,{x:k%2?hx:-hx,y:0,z:k<2?zf:zr});car.setWheelRadius(k,wheels[0].o.userData.spinRadius);}
  for(const w of wheels)w.i=(w.p.z>(zf+zr)/2?0:2)+(w.p.x>0?1:0);rainFx.setVehicle(model);sfx.setVehicle(model);}
function animateWheels(dt,speed){for(const{o,i}of wheels){const u=o.userData,len=car.wheelSuspensionLength(i)??REST;
  u.spin.rotation.x-=speed*dt/u.spinRadius;o.rotation.y=i<2?steer:0;o.position.y=u.suspensionBaseY+(HANG-len)*u.suspensionRadius/u.spinRadius;}}
useVehicle(0);
const keys={},AFK_DELAY=30000;let lastInput=performance.now(),showcaseBlend=0;
addEventListener('keydown',e=>{keys[e.code]=true;if(!e.repeat)lastInput=performance.now();const i=['Digit1','Digit2','Digit3'].indexOf(e.code);if(i>=0)useVehicle(i);});
addEventListener('keyup',e=>{keys[e.code]=false;lastInput=performance.now();});
addEventListener('pointerdown',()=>lastInput=performance.now());
let pointerX=-1,pointerY=-1;
addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-pointerX,e.clientY-pointerY)>10)lastInput=performance.now();pointerX=e.clientX;pointerY=e.clientY;});
const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4}));
composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(innerWidth,innerHeight);
composer.addPass(new RenderPass(scene,camera));composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.15,.4,1.2));composer.addPass(new OutputPass());
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);});
const fwd=new THREE.Vector3(),want=new THREE.Vector3(),chaseLook=new THREE.Vector3(),showLook=new THREE.Vector3(),showPos=new THREE.Vector3(),hud=document.getElementById('h');let last=performance.now(),acc=0,steer=0,fps=60;
camera.position.set(0,5,-11);
const prevP=new THREE.Vector3(0,2,0),currP=prevP.clone(),prevQ=new THREE.Quaternion(),currQ=new THREE.Quaternion();
const sunRight=new THREE.Vector3(0,1,0).cross(sunDir).normalize(),sunUp=sunDir.clone().cross(sunRight),TEXEL=90/2048,focus=new THREE.Vector3();
renderer.setAnimationLoop(now=>{const dt=Math.min((now-last)/1000,.1);last=now;acc+=dt;
  const key=(a,b)=>keys[a]||keys[b]?1:0,speed=car.currentVehicleSpeed();
  if(Object.values(keys).some(Boolean))lastInput=now;
  const wantsShowcase=now-lastInput>AFK_DELAY?1:0;showcaseBlend+=(wantsShowcase-showcaseBlend)*Math.min(1,dt*(wantsShowcase?0.8:4.5));
  steer+=(((key('KeyA','ArrowLeft')-key('KeyD','ArrowRight'))*.55/(1+Math.abs(speed)*.04))-steer)*Math.min(1,dt*8);
  const drive=key('KeyW','ArrowUp')-key('KeyS','ArrowDown')*.6;
  while(acc>=1/60){prevP.copy(currP);prevQ.copy(currQ);for(let i=0;i<4;i++){if(i<2)car.setWheelSteering(i,steer);car.setWheelEngineForce(i,speed>45?0:drive*2600);car.setWheelBrake(i,keys.Space?60:drive?0:6);}
    tornado.wind(chassis,chassis.translation(),1/60);car.updateVehicle(1/60);const bang=fx.collide(chassis,1/60);if(bang)sfx.crash(bang);physics.timestep=1/60;physics.step();currP.copy(chassis.translation());currQ.copy(chassis.rotation());acc-=1/60;}
  animateWheels(dt,speed);wind.value=cloudTime.value=now/1000;
  const t=chassis.translation();rig.position.lerpVectors(prevP,currP,acc*60);rig.quaternion.slerpQuaternions(prevQ,currQ,acc*60);
  if(keys.KeyR||t.y<-20){const z=THREE.MathUtils.clamp(t.z,-900,900);chassis.setTranslation({x:roadX(z),y:heightAt(roadX(z),z)+2,z},true);chassis.setRotation({x:0,y:0,z:0,w:1},true);chassis.setLinvel({x:0,y:0,z:0},true);chassis.setAngvel({x:0,y:0,z:0},true);
    currP.copy(chassis.translation());prevP.copy(currP);currQ.identity();prevQ.identity();}
  fwd.set(0,0,1).applyQuaternion(rig.quaternion).setY(0).normalize();
  want.copy(rig.position).addScaledVector(fwd,-13);want.y=Math.max(rig.position.y+4.6,heightAt(want.x,want.z)+1);
  const orbit=now*.0001,radius=10.5+Math.sin(orbit*.55)*.8;
  showPos.set(rig.position.x+Math.cos(orbit)*radius,rig.position.y+3.7+Math.sin(now*.00032)*.45,rig.position.z+Math.sin(orbit)*radius);
  showLook.set(rig.position.x,rig.position.y+1.05,rig.position.z);
  want.lerp(showPos,showcaseBlend);chaseLook.set(rig.position.x+fwd.x*5,rig.position.y+1,rig.position.z+fwd.z*5).lerp(showLook,showcaseBlend);
  camera.position.lerp(want,1-Math.exp(-dt*(5-2*showcaseBlend)));camera.lookAt(chaseLook);
  const a=rig.position.dot(sunRight),b=rig.position.dot(sunUp);
  focus.copy(rig.position).addScaledVector(sunRight,Math.round(a/TEXEL)*TEXEL-a).addScaledVector(sunUp,Math.round(b/TEXEL)*TEXEL-b);
  sun.position.copy(focus).addScaledVector(sunDir,120);sun.target.position.copy(focus);
  if(keys.KeyT){keys.KeyT=false;tornado.spawn(rig.position,fwd);}
  if(keys.KeyG){keys.KeyG=false;tornado.toggle();}
  tornado.update(dt,camera);const flash=cell.update(dt,now/1000,tornado.pos,t,tornado.contact().s);rainFx.update(dt,now/1000,rig,camera,tornado.pos);stormDir.set(tornado.pos.x-t.x,tornado.pos.z-t.z).normalize();const away=Math.hypot(tornado.pos.x-t.x,tornado.pos.z-t.z),storm=1-THREE.MathUtils.smoothstep(away,200,1100);
  sun.intensity=3.2-storm*1.4;renderer.toneMappingExposure=.55-storm*.14+flash*.12;
  const vib=fx.update(dt,now/1000,rig,tornado.contact(),speed),T=now/1000;sfx.update(speed,drive,away,tornado.contact().p);
  const jx=(Math.sin(T*71)+Math.sin(T*113))*.14*vib*(1-showcaseBlend),jy=(Math.sin(T*89)+Math.sin(T*137))*.11*vib*(1-showcaseBlend);camera.position.x+=jx;camera.position.y+=jy;camera.rotateZ(Math.sin(T*53)*.018*vib*(1-showcaseBlend));
  model.rotation.z=Math.sin(T*61)*.02*vib*(1-showcaseBlend);scene.fog.color.lerpColors(clearFog,stormFog,storm);scene.fog.density=.0016+storm*.002;stormSky.value=storm;
  world.update(rig.position);composer.render();camera.position.x-=jx;camera.position.y-=jy;
  if(dt)fps+=(1/dt-fps)*.05;hud.textContent=`${Math.round(Math.abs(speed)*3.6)} km/h · ${Math.round(fps)} fps${showcaseBlend>.5?' · SHOWCASE':''} · WASD drive · Space brake · R reset · 1-3 vehicle · T new tornado · G drop/lift · F restore trees · ${Math.round(away)} m away · tornado life ${Math.round(tornado.contact().life)}s, ${Math.round(tornado.contact().left)}s left · M mute`;});
