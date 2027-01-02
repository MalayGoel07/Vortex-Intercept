import * as THREE from 'three';
export function createWindPhysics(chassis,RAPIER){
  const V=THREE.Vector3,Q=new THREE.Quaternion(),I=new THREE.Quaternion(),u=new V(),f=new V(),up=new V(),p=new V(),zero={x:0,y:0,z:0};
  let t=0,anchored=false,prog=0,want=false;
  const free=()=>{if(!anchored)return;anchored=false;chassis.setBodyType(RAPIER.RigidBodyType.Dynamic,true);};
  const api={speed:0,get anchored(){return anchored;},get deploy(){return prog;},get target(){return want;},get grinding(){return want&&prog>.3&&prog<1;},
    get ef(){const i=[29,38,50,61,75,89].filter(v=>api.speed>=v).length;return i?'EF'+(i-1):'';},
    release(){free();want=false;prog=0;},
    toggle(speed){want=!want&&Math.abs(speed)<3;},
    tick(dt,speed){if(want){if(!anchored&&Math.abs(speed)>6){want=false;return;}prog=Math.min(1,prog+dt/5);
        if(prog===1&&!anchored){chassis.setLinvel(zero,true);chassis.setAngvel(zero,true);chassis.setBodyType(RAPIER.RigidBodyType.Fixed,true);anchored=true;}}
      else{prog=Math.max(0,prog-dt/3);if(prog<.35)free();}},
    step(dt,s){t+=dt;api.speed=0;if(s.p<.01)return;
      const c=chassis.translation(),dx=c.x-s.x,dz=c.z-s.z,r=Math.max(Math.hypot(dx,dz),.5);
      const rm=30*(.16+.84*Math.max(s.w,0))*s.s,Vm=(38+50*s.w)*Math.min(1,s.p/(.35+.65*s.w))*(.85+.15*s.s);
      const gust=1+.18*Math.sin(t*4.3)+.12*Math.sin(t*11.7+c.x),Vt=Vm*(r<rm?r/rm:rm/r)*gust,lift=.3*Vm*Math.exp(-(((r-.6*rm)/rm)**2))*gust;
      u.set((dz-dx*.45)*Vt/r,lift,(-dx-dz*.45)*Vt/r);api.speed=Math.hypot(u.x,u.z);
      if(anchored){if(api.speed>95)api.release();return;}
      const v=chassis.linvel();u.sub(v);Q.copy(chassis.rotation());up.set(0,1,0).applyQuaternion(Q);
      u.applyQuaternion(I.copy(Q).invert());const k=.6*u.length();
      f.set(u.x*9.9,u.y*8,u.z*2.8).multiplyScalar(k);f.y+=.6*(u.x*u.x+u.z*u.z)*5.5*Math.max(0,up.y)*(1-.7*prog);
      f.applyQuaternion(Q).clampLength(0,2200*60);
      p.set(0,.8,.25).applyQuaternion(Q).add(c);chassis.applyImpulseAtPoint(f.multiplyScalar(dt),p,true);
      const n=Math.hypot(v.x,v.y,v.z),a=chassis.angvel(),m=Math.hypot(a.x,a.y,a.z);
      if(n>60)chassis.setLinvel({x:v.x*60/n,y:v.y*60/n,z:v.z*60/n},true);if(m>5)chassis.setAngvel({x:a.x*5/m,y:a.y*5/m,z:a.z*5/m},true);}};
  return api;
}