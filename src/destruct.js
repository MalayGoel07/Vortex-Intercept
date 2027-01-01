import * as THREE from 'three';
import {roadX} from './world.js';
import {trail,torn,scar,scarCanvas} from './trees.js';
export function createDestruction(scene,physics,RAPIER,world,heightAt){
  const V=THREE.Vector3,up=new V(0,1,0),r=Math.random,M=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new V(),P=new V(),o=new THREE.Object3D(),col=new THREE.Color();
  const solid=t=>physics.createCollider(RAPIER.ColliderDesc.cylinder(2.5,.32*t.s).setTranslation(t.x,t.y+2.5,t.z));
  const stumpGeo=new THREE.CylinderGeometry(.26,.45,.7,9),stumpMat=new THREE.MeshStandardMaterial({color:0x8a6a45,roughness:1});
  const trees=world.trees.map(t=>{t.ms[0].getMatrixAt(t.i,M);const q=new THREE.Quaternion(),s=new V();M.decompose(P,q,s);return Object.assign(t,{m0:M.clone(),q,sc:s,col:solid(t),state:0,dmg:0,shed:0,stress:0,bx:0,bz:0,vx:0,vz:0});});
  for(const t of trees)for(const m of t.ms)m.frustumCulled=false;
  const N=2000,chips=new THREE.InstancedMesh(new THREE.BoxGeometry(.2,.025,.08),new THREE.MeshStandardMaterial({roughness:1}),N);
  const bits=Array.from({length:N},()=>({p:new V(),v:new V(),life:0}));chips.frustumCulled=false;o.scale.setScalar(0);o.updateMatrix();
  for(let i=0;i<N;i++){chips.setMatrixAt(i,o.matrix);chips.setColorAt(i,col.set(0x3c5a1c));}scene.add(chips);
  const ctx=scarCanvas.getContext('2d'),wipe=()=>{ctx.fillStyle='#000';ctx.fillRect(0,0,1024,1024);scar.value.needsUpdate=true;};wipe();let paint=0;
  function lay(t){const base=t.pos??new V(t.x,t.y,t.z),full=new THREE.Quaternion().setFromAxisAngle(t.axis,t.a),dir=up.clone().applyQuaternion(full),half=2.6*t.s,c=base.clone().addScaledVector(dir,half);
    c.y=Math.max(c.y,heightAt(c.x,c.z)+.35*t.s);const rot=new THREE.Quaternion().setFromUnitVectors(up,dir);
    t.body=physics.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(c.x,c.y,c.z).setRotation(rot).setLinearDamping(.5).setAngularDamping(1.2));
    physics.createCollider(RAPIER.ColliderDesc.cylinder(half,.28*t.s).setMass(220*t.s).setFriction(1),t.body);
    t.rel=rot.clone().invert().multiply(full.multiply(t.q));t.half=half;}
  let next=0,hit=0,step=0,audio,gain;const last=new V();
  function burst(x,y,z,n,color,power,spread){for(let k=0;k<n;k++){const i=next=(next+1)%N,b=bits[i];b.p.set(x+(r()-.5)*spread,y+r()*spread,z+(r()-.5)*spread);
    b.v.set((r()-.5)*power,r()*power,(r()-.5)*power);b.life=1.5+r()*2;chips.setColorAt(i,col.set(color).multiplyScalar(.7+r()*.6));}chips.instanceColor.needsUpdate=true;}
  function fell(t,dx,dz,speed){physics.removeCollider(t.col,true);t.col=null;t.state=1;t.a=.08;t.w=.4+speed*.06;t.axis=new V(dz,0,-dx).normalize();
    t.stump=new THREE.Mesh(stumpGeo,stumpMat);t.stump.position.set(t.x,t.y+.3,t.z);t.stump.scale.setScalar(t.s);t.stump.castShadow=true;scene.add(t.stump);
    t.base=physics.createCollider(RAPIER.ColliderDesc.cylinder(.35,.4*t.s).setTranslation(t.x,t.y+.35,t.z));
    burst(t.x,t.y+.4,t.z,50,0x9a7448,8,.8);burst(t.x,t.y+4*t.s,t.z,90,0x44601e,6,3);}
  const place=t=>{Q.setFromAxisAngle(t.axis,t.a).multiply(t.q);M.compose(P,Q,t.sc);for(const m of t.ms){m.setMatrixAt(t.i,M);m.instanceMatrix.needsUpdate=true;}};
  addEventListener('keydown',e=>{
    if(!audio){audio=new AudioContext();const b=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate),d=b.getChannelData(0);let v=0;for(let i=0;i<d.length;i++)d[i]=v=(v+(r()*2-1)*.04)/1.02;
      const src=audio.createBufferSource(),low=audio.createBiquadFilter();src.buffer=b;src.loop=true;low.frequency.value=180;gain=audio.createGain();gain.gain.value=0;src.connect(low).connect(gain).connect(audio.destination);src.start();}
    if(e.code==='KeyF'){wipe();for(const t of trees)t.dmg=t.shed=t.stress=t.bx=t.bz=t.vx=t.vz=0;}
    if(e.code==='KeyF')for(const t of trees)if(t.state){t.state=0;if(t.stump)scene.remove(t.stump);t.col??=solid(t);if(t.body)physics.removeRigidBody(t.body);if(t.base)physics.removeCollider(t.base,true);t.body=t.base=t.pos=null;for(const m of t.ms){m.setMatrixAt(t.i,t.m0);m.instanceMatrix.needsUpdate=true;}}});
  return{
    collide(body,dt){let bang=0;const c=body.translation(),v=body.linvel(),speed=Math.hypot(v.x,v.z);if(speed<5)return;Q.copy(body.rotation()).invert();
      for(const t of trees){if(t.state||Math.hypot(t.x-c.x,t.z-c.z)>6||Math.abs(t.y-c.y)>4)continue;P.set(t.x-c.x,0,t.z-c.z).applyQuaternion(Q);
        const m=.32*t.s+speed*dt+.15;if(Math.abs(P.x)<1.1+m&&Math.abs(P.z)<2.4+m){fell(t,v.x,v.z,speed);body.setLinvel({x:v.x*.8,y:v.y,z:v.z*.8},true);hit=bang=Math.min(1,speed/20);}}return bang;},
    update(dt,time,rig,storm,speed){const car=rig.position;
      for(const t of trees){const dx=storm.x-t.x,dz=storm.z-t.z,d=Math.hypot(dx,dz);
        const n=d||1,q=t.pos??t,f=storm.p*Math.min(1,((20+32*storm.w)*storm.s/Math.max(Math.hypot(storm.x-q.x,storm.z-q.z),1))**1.3),
          gust=1+.3*Math.sin(time*3.1+t.x)+.2*Math.sin(time*7.3+t.z),wx=(dx*.45-dz*.9)/n,wz=(dz*.45+dx*.9)/n,k=t.state?0:f*2.2*gust,h=Math.min(dt,.05);
        t.vx+=((wx*k-t.bx)*14-t.vx*2.2)*h;t.vz+=((wz*k-t.bz)*14-t.vz*2.2)*h;t.bx+=t.vx*h;t.bz+=t.vz*h;
        if(f>.3)t.dmg=Math.min(1,t.dmg+(f-.3)*dt*.45);
        if(t.dmg-t.shed>.08){t.shed=t.dmg;const top=q.y+5*t.s;burst(q.x,top,q.z,24,0x44601e,5+f*12,3);burst(q.x,top-1,q.z,5,0x5a4028,4+f*9,2);}
        if(!t.state&&storm.p>.5&&(t.stress+=Math.max(0,f*gust-.6)*dt*.8)>1)fell(t,wx,wz,4+f*8);
        t.bend.setXYZW(t.i,t.bx,t.bz,t.dmg,Math.min(1.5,f*2));t.bend.needsUpdate=true;
        if(t.state<2&&storm.p>.5&&d<(20+32*storm.w)*storm.s){if(!t.state)fell(t,dx,dz,6);t.state=2;t.time=0;t.pos=new V(t.x,t.y,t.z);t.vel=new V(0,9,0);}
        if(t.state===1){t.w+=2.4*Math.sin(t.a)*dt;t.a+=t.w*dt;if(t.a>1.5){t.a=1.5;if(t.w>.8){t.w*=-.25;burst(t.x+t.axis.z*-4,t.y+.3,t.z+t.axis.x*4,40,0x44601e,5,3);}else t.state=3;}P.set(t.x,t.y,t.z);place(t);}
        else if(t.state===2){t.time+=dt;const n=Math.max(d,1),pull=t.time<2.5&&storm.p>.3?1:0;
          t.vel.x+=(dx/n*9-dz/n*18)*pull*dt;t.vel.z+=(dz/n*9+dx/n*18)*pull*dt;t.vel.y+=(pull*6-9.8)*dt;t.pos.addScaledVector(t.vel,dt);t.a+=dt*(pull?2.5:1);
          const g=heightAt(t.pos.x,t.pos.z)+.3;if(t.pos.y<g&&t.vel.y<0){t.pos.y=g;t.a=1.5;t.state=3;}P.copy(t.pos);place(t);}}
      for(const t of trees){if(t.state!==3)continue;if(!t.body)lay(t);const b=t.body,p=b.translation(),dx=storm.x-p.x,dz=storm.z-p.z,d=Math.hypot(dx,dz)||1;
        if(storm.p>.4&&d<60*storm.s){const m=b.mass()*dt*storm.p;b.applyImpulse({x:(dx*6-dz*14)/d*m,y:d<36*storm.s?15*m:0,z:(dz*6+dx*14)/d*m},true);}
        const rq=new THREE.Quaternion().copy(b.rotation());P.copy(b.translation()).addScaledVector(up.clone().applyQuaternion(rq),-t.half);M.compose(P,rq.multiply(t.rel),t.sc);
        for(const mesh of t.ms){mesh.setMatrixAt(t.i,M);mesh.instanceMatrix.needsUpdate=true;}}
      if(storm.p>.3&&(paint+=dt)>.2){paint=0;const x=(storm.x/4000+.5)*1024,y=(storm.z/4000+.5)*1024,R=(16+22*storm.w)*storm.s*.256,g=ctx.createRadialGradient(x,y,0,x,y,R);
        g.addColorStop(0,`rgba(255,0,0,${.35*storm.p})`);g.addColorStop(1,'rgba(255,0,0,0)');ctx.fillStyle=g;ctx.fillRect(x-R,y-R,R*2,R*2);scar.value.needsUpdate=true;}
      const moved=Math.hypot(car.x-last.x,car.z-last.z),low=car.y-heightAt(car.x,car.z)<1.8;
      for(const p of trail.value)p.z=Math.max(0,p.z-dt/10);
      if(moved>.9&&low){last.copy(car);for(const x of[-1.05,1.05]){rig.localToWorld(P.set(x,-.6,-1.6));trail.value[step=(step+1)%48].set(P.x,P.z,1);
        if(Math.abs(speed)>4&&Math.abs(P.x-roadX(P.z))>7)burst(P.x,heightAt(P.x,P.z)+.2,P.z,5,0x4d6b22,3+Math.abs(speed)*.1,.4);}}
      torn.value.set(storm.x,storm.z,(16+48*storm.w*storm.p)*storm.s);if(storm.p>.2)burst(storm.x,heightAt(storm.x,storm.z),storm.z,3,0x5a4a2a,14,14*storm.w+4);
      bits.forEach((b,i)=>{if(b.life<=0)return;b.life-=dt;const dx=storm.x-b.p.x,dz=storm.z-b.p.z,d=Math.hypot(dx,dz)||1,R=(20+32*storm.w)*storm.s;
        if(d<R*3){const f=storm.p*Math.min(1,R/d)*dt;b.v.x+=(dx*.5-dz)/d*f*40;b.v.z+=(dz*.5+dx)/d*f*40;b.v.y+=f*16;}b.v.y-=9.8*dt;b.v.multiplyScalar(1-dt*.8);b.p.addScaledVector(b.v,dt);const g=heightAt(b.p.x,b.p.z)+.04;
        if(b.p.y<g){b.p.y=g;b.v.set(0,0,0);}o.position.copy(b.p);o.rotation.set(b.life*5+i,b.life*3,i);o.scale.setScalar(b.life>0?1:0);o.updateMatrix();chips.setMatrixAt(i,o.matrix);});
      chips.instanceMatrix.needsUpdate=true;
      const near=storm.p*(1-THREE.MathUtils.smoothstep(Math.hypot(storm.x-car.x,storm.z-car.z),15,260));
      hit*=Math.exp(-dt*4);if(gain)gain.gain.value=Math.min(1,near*1.4+hit*.6);
      return near*near+hit*.6;}};
}