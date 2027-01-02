import * as THREE from 'three';
import {roadX} from './world.js';
import {wetAt} from './weather.js';
export function createGroundFx(scene,heightAt){
  const r=Math.random,V=THREE.Vector3,N=900,M=600,pos=new Float32Array(N*3),look=new Float32Array(N*4),size=new Float32Array(N);
  const dust=Array.from({length:N},()=>({v:new V(),age:1,life:1,s:0,a:0}));
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('look',new THREE.BufferAttribute(look,4));g.setAttribute('size',new THREE.BufferAttribute(size,1));
  const puffs=new THREE.Points(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'attribute vec4 look;attribute float size;varying vec4 vL;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vL=look;vL.a*=smoothstep(1.5,5.,-mv.z);gl_PointSize=min(size*750./-mv.z,180.);gl_Position=projectionMatrix*mv;}',
    fragmentShader:`varying vec4 vL;void main(){vec2 c=gl_PointCoord-.5;float a=smoothstep(1.,.1,length(c)*2.)*(.75+.25*sin(c.x*11.+vL.r*90.)*sin(c.y*13.+vL.g*70.))*vL.a;
if(a<.006)discard;gl_FragColor=vec4(vL.rgb,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));
  const bits=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({roughness:1}),M),o=new THREE.Object3D(),tone=new THREE.Color();
  const list=Array.from({length:M},()=>({p:new V(),v:new V(),s:new V(),life:0,drag:1,spin:0}));
  o.scale.setScalar(0);o.updateMatrix();for(let i=0;i<M;i++){bits.setMatrixAt(i,o.matrix);bits.setColorAt(i,tone.set(0x5a4a30));}
  puffs.frustumCulled=bits.frustumCulled=false;puffs.renderOrder=2;scene.add(puffs,bits);
  let n=0,m=0,acc=0,wacc=0;const P=new V(),vel=new V(),last=new V();
  function puff(x,y,z,vx,vy,vz,s,a,road){const i=n=(n+1)%N,e=dust[i],k=.85+r()*.3;pos.set([x,y,z],i*3);e.v.set(vx,vy,vz);e.age=0;e.life=.8+r()*1.4;e.s=s;e.a=a;
    look.set(road?[.24*k,.23*k,.21*k]:[.27*k,.19*k,.1*k],i*4);}
  function chip(x,y,z,vx,vy,vz,blade){const i=m=(m+1)%M,b=list[i];b.p.set(x,y,z);b.v.set(vx,vy,vz);b.life=1+r()*1.5;b.drag=blade?2.6:.6;b.spin=r()*9;
    if(blade){b.s.set(.014,.13+r()*.14,.005);tone.setHSL(.12+r()*.05,.35,.13+r()*.12);}else{b.s.setScalar(.025+r()*.05);tone.setHSL(.07+r()*.03,.35,.04+r()*.06);}
    bits.setColorAt(i,tone);bits.instanceColor.needsUpdate=true;}
  return{grind(v){const y=heightAt(v.x,v.z),road=Math.abs(v.x-roadX(v.z))<7;if(r()<.25)puff(v.x,y+.15,v.z,(r()-.5)*2,.4+r(),(r()-.5)*2,.25+r()*.3,.28,road);if(r()<.2)chip(v.x,y+.05,v.z,(r()-.5)*4,1+r()*2.5,(r()-.5)*4,false);},
    update(dt,rig,speed,storm){const h=Math.min(dt,.05),c=rig.position;
    vel.subVectors(c,last).divideScalar(Math.max(dt,.001)).clampLength(0,50);last.copy(c);
    const sp=Math.min(Math.abs(speed),45);
    if(sp>3&&c.y-heightAt(c.x,c.z)<1.8)for(acc+=h*sp*1.5;acc>=1;acc--){const front=r()<.25;
      rig.localToWorld(P.set((r()<.5?-1.1:1.1)+(r()-.5)*.4,-.6,front?1.5:-1.9));
      const y=heightAt(P.x,P.z),road=Math.abs(P.x-roadX(P.z))<7,dry=1-wetAt(P.x,P.z),kick=sp*.05,vx=vel.x*.25+(r()-.5)*2.5,vz=vel.z*.25+(r()-.5)*2.5;
      if(dry>.15&&(!road||r()<.35))puff(P.x,y+.25,P.z,vx,.3+r()*kick,vz,.35+r()*.5,(road?.08:.24)*dry*Math.min(1,sp/20),road);
      if(!road){if(r()<.6)chip(P.x,y+.1,P.z,vx*1.6,1+r()*(1+kick),vz*1.6,true);if(r()<.4)chip(P.x,y+.1,P.z,vx*1.4,1+r()*(1+kick),vz*1.4,false);}}
    const dx=storm.x-c.x,dz=storm.z-c.z,d=Math.hypot(dx,dz)||1,near=storm.p*(1-THREE.MathUtils.smoothstep(d,20,240)),W=5+16*near,wx=(dx*.45-dz*.9)/d*W,wz=(dz*.45+dx*.9)/d*W;
    for(wacc+=h*110*near;wacc>=1;wacc--){const x=c.x+(r()-.5)*60,z=c.z+(r()-.5)*60,y=heightAt(x,z),road=Math.abs(x-roadX(z))<7,dry=1-wetAt(x,z);
      if(!road&&r()<.5)chip(x,y+.1,z,wx,1+r()*3*near,wz,true);else if(dry>.2)puff(x,y+.3,z,wx,r()*.6,wz,.8+r()*1.2,.14*dry*near,road);}
    dust.forEach((e,i)=>{e.age+=h;const t=e.age/e.life,k=i*3;if(t<1){e.v.multiplyScalar(1-h*1.2);e.v.y+=h*.35;pos[k]+=e.v.x*h;pos[k+2]+=e.v.z*h;pos[k+1]=Math.max(pos[k+1]+e.v.y*h,heightAt(pos[k],pos[k+2])+.2);}
      size[i]=t<1?e.s*(1+2.5*t):0;look[i*4+3]=t<1?e.a*(1-t)*Math.min(1,t*8):0;});
    for(const a of['position','look','size'])g.attributes[a].needsUpdate=true;
    list.forEach((b,i)=>{if(b.life<=0)return;b.life-=h;b.v.y-=9.8*h;b.v.multiplyScalar(1-h*b.drag);b.p.addScaledVector(b.v,h);
      const y=heightAt(b.p.x,b.p.z)+.02,down=b.p.y<=y;if(down){b.p.y=y;b.v.set(0,0,0);}
      o.position.copy(b.p);o.rotation.set(down?1.57:b.life*b.spin,i,down?0:b.life*b.spin*.7);o.scale.copy(b.s).multiplyScalar(b.life>0?Math.min(1,b.life*3):0);o.updateMatrix();bits.setMatrixAt(i,o.matrix);});
    bits.instanceMatrix.needsUpdate=true;}};
}