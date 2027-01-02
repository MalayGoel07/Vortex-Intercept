import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {roadX} from './world.js';
export function createRoadside(scene,physics,RAPIER,heightAt){
  const V=THREE.Vector3,o=new THREE.Object3D(),r=Math.random,X=new V(1,0,0),Q=new THREE.Quaternion(),I=new THREE.Quaternion(),A=new V(),B=new V(),D=new V();
  const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:1}),wood=mat(0x4a3726);
  const inst=(geo,m,n)=>{const x=new THREE.InstancedMesh(geo,m,n);x.castShadow=x.receiveShadow=true;x.frustumCulled=false;scene.add(x);return x;};
  const put=(m,i,p,q,sx=1)=>{o.position.copy(p);o.quaternion.copy(q);o.scale.set(sx,1,1);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.instanceMatrix.needsUpdate=true;};
  function posts(geo,step,off,solid){const n=Math.floor(3600/step),m=inst(geo,wood,n);
    return Array.from({length:n},(_,i)=>{const z=-1800+i*step,x=roadX(z)+off,pos=new V(x,heightAt(x,z),z),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,0,(r()-.5)*.06));
      const p={m,i,pos,q,axis:null,a:0,w:0,col:null,solid:()=>solid?physics.createCollider(RAPIER.ColliderDesc.cylinder(4.5,.16).setTranslation(x,pos.y+4.5,z)):null};
      p.col=p.solid();put(m,i,pos,q);return p;});}
  const fall=(p,fx,fz,w)=>{if(p.axis)return;p.axis=new V(fz,0,-fx).normalize();p.w=w;p.a=.05;if(p.col){physics.removeCollider(p.col,true);p.col=null;}};
  // power poles with sagging wires
  const poles=posts(mergeGeometries([new THREE.CylinderGeometry(.12,.17,9,8).translate(0,4.5,0),new THREE.BoxGeometry(2,.14,.14).translate(0,8.5,0)]),45,10,true),pts=[],SPAN=96;
  for(let i=0;i<poles.length-1;i++){const a=poles[i].pos,b=poles[i+1].pos;for(const dx of[-.85,.85])for(let s=0;s<8;s++)for(const t of[s/8,(s+1)/8])pts.push(a.x+(b.x-a.x)*t+dx,a.y+(b.y-a.y)*t+8.65-2.4*t*(1-t),a.z+(b.z-a.z)*t);}
  const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));const home=wg.attributes.position.array.slice();
  const wires=new THREE.LineSegments(wg,new THREE.LineBasicMaterial({color:0x14161a,transparent:true,opacity:.6}));wires.frustumCulled=false;scene.add(wires);
  const cut=i=>{const a=wg.attributes.position.array;for(const j of[i-1,i])if(j>=0&&j<poles.length-1)for(let k=3,s=j*SPAN;k<SPAN;k+=3)a.copyWithin(s+k,s,s+3);wg.attributes.position.needsUpdate=true;};
  // post-and-rail fence
  const fence=posts(new THREE.BoxGeometry(.14,1.25,.14).translate(0,.62,0),3,-9.5,false),rm=inst(new THREE.BoxGeometry(1,.12,.05),mat(0x6e553a),(fence.length-1)*3),flying=new Set();
  const spans=fence.slice(0,-1).map((a,i)=>{const b=fence[i+1];D.subVectors(b.pos,a.pos);const len=D.length(),q=new THREE.Quaternion().setFromUnitVectors(X,D.normalize());
    return{a,b,broken:false,rails:[.4,.73,1.06].map((h,k)=>{const home=a.pos.clone().lerp(b.pos,.5);home.y+=h;return{i:i*3+k,len,home,q0:q,p:home.clone(),q:q.clone(),v:new V(),spin:new V()};})};});
  const reset=s=>{s.broken=false;for(const x of s.rails){x.p.copy(x.home);x.q.copy(x.q0);put(rm,x.i,x.p,x.q,x.len);}};spans.forEach(reset);
  const snap=(s,vx,vz,lift)=>{s.broken=true;for(const x of s.rails){x.v.set(vx*(.4+r()*.5)+(r()-.5)*3,1+r()*lift,vz*(.4+r()*.5)+(r()-.5)*3);x.spin.set(r()-.5,r()-.5,r()-.5).multiplyScalar(14);flying.add(x);}};
  // does the segment A-B (in truck space) cross the truck's footprint?
  const crosses=()=>{let lo=0,hi=1;for(const[s,d,e]of[[A.x,B.x-A.x,1.25],[A.z,B.z-A.z,2.55]]){if(Math.abs(d)<1e-6){if(Math.abs(s)>e)return false;continue;}const u=(-e-s)/d,w=(e-s)/d;lo=Math.max(lo,Math.min(u,w));hi=Math.min(hi,Math.max(u,w));}return lo<=hi;};
  const under=P=>Math.abs(P.x)<1.6&&Math.abs(P.z)<2.9&&Math.abs(P.y)<2.5;
  const stones=inst(new THREE.DodecahedronGeometry(.07),mat(0x77706a),7000);
  for(let i=0;i<7000;i++){const z=r()*3600-1800,x=roadX(z)+(r()<.5?-1:1)*(4.7+r()**2*2);o.position.set(x,heightAt(x,z)+.02,z);o.rotation.set(r()*6,r()*6,r()*6);o.scale.set(.4+r(),.3+r()*.6,.4+r());o.updateMatrix();stones.setMatrixAt(i,o.matrix);}
  return{update(dt,storm,body,restore){const h=Math.min(dt,.05),c=body.translation(),v=body.linvel(),speed=Math.hypot(v.x,v.z),R=(14+24*storm.w)*storm.s;let slow=1;I.copy(body.rotation()).invert();
    if(restore){for(const p of[...poles,...fence])if(p.axis){p.axis=null;p.a=p.w=0;p.col=p.solid();put(p.m,p.i,p.pos,p.q);}
      spans.forEach(reset);flying.clear();wg.attributes.position.array.set(home);wg.attributes.position.needsUpdate=true;}
    const blow=(p,k)=>{const dx=storm.x-p.x,dz=storm.z-p.z;return storm.p>.5&&Math.hypot(dx,dz)<R*k?[dx*.45-dz*.9,dz*.45+dx*.9]:null;};
    for(const p of poles){const w=!p.axis&&blow(p.pos,.6);if(w){fall(p,w[0],w[1],.5);cut(p.i);}}
    for(const p of fence){if(p.axis)continue;const w=blow(p.pos,1);if(w)fall(p,w[0],w[1],1);
      else if(Math.abs(p.pos.x-c.x)<5&&Math.abs(p.pos.z-c.z)<5&&under(A.subVectors(p.pos,c).applyQuaternion(I))){fall(p,speed>1?v.x:p.pos.x-c.x,speed>1?v.z:p.pos.z-c.z,1.5+speed*.1);slow*=.98;}}
    for(const s of spans){if(s.broken)continue;const a=s.a.pos,w=blow(a,1);
      if(w){const n=22/(Math.hypot(w[0],w[1])||1);snap(s,w[0]*n,w[1]*n,9);continue;}
      if(Math.abs(a.x-c.x)>8||Math.abs(a.z-c.z)>8)continue;
      A.subVectors(a,c);B.subVectors(s.b.pos,c);A.y+=.7;B.y+=.7;A.applyQuaternion(I);B.applyQuaternion(I);
      if(Math.abs(A.y+B.y)<4&&crosses()){snap(s,v.x,v.z,3+speed*.15);slow*=.95;}}
    for(const p of[...poles,...fence])if(p.axis&&p.a<1.5){p.w+=6*Math.sin(p.a)*h;p.a=Math.min(1.5,p.a+p.w*h);put(p.m,p.i,p.pos,Q.setFromAxisAngle(p.axis,p.a).multiply(p.q));}
    for(const x of flying){x.v.y-=9.8*h;x.p.addScaledVector(x.v,h);const turn=x.spin.length();if(turn)x.q.premultiply(Q.setFromAxisAngle(D.copy(x.spin).divideScalar(turn),turn*h));
      const g=heightAt(x.p.x,x.p.z)+.05;if(x.p.y<g){x.p.y=g;x.v.y*=-.3;x.v.x*=.6;x.v.z*=.6;x.spin.multiplyScalar(.5);
        if(x.v.y<1){D.copy(X).applyQuaternion(x.q).setY(0).normalize();x.q.setFromUnitVectors(X,D);flying.delete(x);}}
      put(rm,x.i,x.p,x.q,x.len);}
    if(slow<1){body.setLinvel({x:v.x*slow,y:v.y,z:v.z*slow},true);return Math.min(.7,speed/25);}
    return 0;}};}
