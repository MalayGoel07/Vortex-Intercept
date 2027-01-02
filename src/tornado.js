import * as THREE from 'three';
import {noiseTex,NOISE} from './noise.js';
import {sunU} from './weather.js';
const frag=`uniform float uT,uG,uW,uD,uTl,uS,uB;uniform vec3 uC,uSun,uFog;varying vec3 vW;
${NOISE}
vec2 dens(vec3 p){vec3 q=p-uC;float y=clamp(q.y/190.,0.,1.);
q.xz-=vec2(sin(y*3.+uT*.4),cos(y*2.3+uT*.3))*18.*y*(1.-y*.5);
q.xz-=vec2(55,30)*uTl*(1.-y)*(1.-y)+uTl*9.*vec2(sin(y*11.+uT*1.7),cos(y*9.+uT*1.3))*sin(y*3.14);
float r=length(q.xz),a=uT*2.1+q.y*.018+14./(r+9.),c=cos(a),s=sin(a);
vec3 k=vec3(c*q.x-s*q.z,q.y*.7-uT*8.,s*q.x+c*q.z);
float w=n(k*.028)-.5;vec3 j=k+w*18.;
float f=n(j*.04)*.57+n(j*.09)*.29+n(j*.19)*.14;
float R=30.+20.*y+10.*y*y+30.*pow(y,7.);
R*=mix((.16+.84*uW)*uS,1.,y*y*y);
float core=smoothstep(1.2,.6,r/R+(f-.5)*1.9);
float veil=smoothstep(1.9,.8,r/R+w*.8)*smoothstep(.48,.72,f)*.3;
float funnel=max(core*(.7+.6*f),veil)*smoothstep(1.02,.8,y)*smoothstep(-14.,24.,q.y-(1.-uG)*190.+(f-.5)*55.);
float d=0.;
if(q.y<60.*uS){float b=uT*1.3+log(r+6.)*3.,cb=cos(b),sb=sin(b),e=(r-(22.+26.*uW)*uS)/(38.*uS);
float g=n(vec3(cb*q.x-sb*q.z,q.y*1.6-uT*12.,sb*q.x+cb*q.z)*.05+w)*.65+n(vec3(cb*q.x-sb*q.z,q.y-uT*18.,sb*q.x+cb*q.z)*.13)*.35;
float top=(7.+30.*exp(-e*e*2.))*uS*(.3+1.4*g);
d=smoothstep(top,0.,q.y)*smoothstep(1.9,.4,abs(e))*smoothstep(.38,.68,g)*uD*.55;}
float all=funnel+d*(1.-min(funnel,1.));
return vec2(all,d/(all+.001));}
void main(){vec3 ro=cameraPosition,rd=normalize(vW-ro);
vec2 o=ro.xz-uC.xz;float A=dot(rd.xz,rd.xz),B=dot(o,rd.xz),C=dot(o,o)-uB*uB,D=B*B-A*C;if(D<0.)discard;
float t=max((-B-sqrt(D))/A,0.),t1=(-B+sqrt(D))/A;
if(rd.y<-.001)t1=min(t1,(uC.y-ro.y)/rd.y);if(rd.y>.001)t1=min(t1,(uC.y+200.-ro.y)/rd.y);
float st=(t1-t)/80.;if(st<=0.)discard;t+=st*ign();
vec3 col=vec3(0),L=normalize(uSun+vec3(0,.35,0));float al=0.;
for(int i=0;i<80;i++){vec3 p=ro+rd*t;vec2 d=dens(p);
if(d.x>.01){float a=1.-exp(-d.x*st*.095),lit=clamp((d.x-dens(p+L*11.).x)*.9+.25+(p.y-uC.y)/600.,0.,1.);
vec3 base=mix(vec3(.035,.045,.055),vec3(.42,.44,.48),lit);base=mix(base,vec3(.25,.18,.115)*(.5+.7*lit),d.y);
base=mix(base,vec3(.045,.056,.07)+lit*.08,smoothstep(.65,.95,(p.y-uC.y)/190.));col+=(1.-al)*a*base;al+=(1.-al)*a;if(al>.97)break;}t+=st;}
if(al<.01)discard;gl_FragColor=vec4(mix(col/al,uFog,1.-exp(-length(o)*.0007)),al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export function createTornado(scene,heightAt){
  const U={uN:{value:noiseTex},uSun:{value:sunU},uFog:{value:scene.fog.color},uT:{value:0},uG:{value:0},uS:{value:1},uB:{value:90},uW:{value:.2},uD:{value:0},uTl:{value:0},uC:{value:new THREE.Vector3(30,0,220)}},C=U.uC.value;
  const mat=new THREE.ShaderMaterial({uniforms:U,vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:frag,transparent:true,depthWrite:false});
  const vol=new THREE.Mesh(new THREE.CylinderGeometry(90,90,200,32).translate(0,100,0),mat);vol.frustumCulled=false;vol.visible=false;scene.add(vol);
  const N=110,deb=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.35),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,flatShading:true}),N),o=new THREE.Object3D(),r=Math.random,tone=new THREE.Color();
  const bits=Array.from({length:N},(_,i)=>{deb.setColorAt(i,tone.setHSL(.07+r()*.04,.25+r()*.2,.07+r()*.13));const plank=r()<.35;
    return{a:r()*6.28,h:r()**2*65,r:2+r()*20,s:.3+r()*.9,sx:plank?3:1+r(),sy:plank?.2:.4+r()*.5,sz:plank?.6:.6+r()};});deb.frustumCulled=false;deb.castShadow=true;deb.visible=false;scene.add(deb);
  let life=80,size=1,time=0,age=0,live=false;const S=THREE.MathUtils.smoothstep;
  const roll=()=>{const k=Math.random();life=120+k*180;size=.7+k*1.4;};roll();
  return{pos:C,get alive(){return live;},at(x,z){live=true;age=0;roll();C.set(x,0,z);},
    contact(){return{x:C.x+55*U.uTl.value,z:C.z+30*U.uTl.value,w:U.uW.value,life,left:age<24?life-age:age<40?(40-age)/16*(life-64)+40:80-age,s:U.uS.value,p:U.uD.value*(.35+.65*U.uW.value)};},
    toggle(){if(!live){live=true;age=0;roll();}else if(age<40)age=40;else{age=0;roll();}},
    spawn(p,dir){live=true;age=0;roll();C.set(p.x+dir.x*180+40,0,p.z+dir.z*180);},
    wind(body,p,dt){const dx=C.x+55*U.uTl.value-p.x,dz=C.z+30*U.uTl.value-p.z,d=Math.hypot(dx,dz)||1;const reach=280*U.uS.value;if(d>reach||U.uD.value<.15)return;
      const k=(1-d/reach)**2*U.uD.value*(.35+.65*U.uW.value),m=body.mass()*dt,swirl=34*k,pull=22*k,lift=d<55?14*(1-d/55):0;
      body.applyImpulse({x:(dx/d*pull-dz/d*swirl)*m,y:lift*m,z:(dz/d*pull+dx/d*swirl)*m},true);
      body.applyTorqueImpulse({x:(Math.random()-.5)*k*m*6,y:k*m*3,z:(Math.random()-.5)*k*m*6},true);},
    update(dt,camera){if(!live){vol.visible=deb.visible=false;U.uD.value=U.uG.value=0;return;}vol.visible=deb.visible=true;time+=dt;U.uT.value=time;age+=dt*(age>24&&age<40?16/(life-64):1);if(age>=80)live=false;const ease=(u,v)=>u.value+=(v-u.value)*Math.min(1,dt*1.5);
      ease(U.uG,(.25*S(age,2,8)+.75*S(age,8,18))*(1-S(age,55,64)));
      ease(U.uW,.15+.85*S(age,10,40)-.9*S(age,44,56));ease(U.uS,size);
      ease(U.uD,.55*S(age,0,6)+.45*S(age,14,20)-.4*S(age,48,56)-.6*S(age,60,68));
      ease(U.uTl,S(age,40,58)*(1-S(age,68,78)));deb.count=Math.round(N*Math.max(0,U.uD.value));C.x+=Math.sin(time*.11)*3*dt;C.z-=2.5*dt;C.y=heightAt(C.x,C.z)-1;vol.position.copy(C);const B=U.uB.value=60+130*U.uS.value+65*U.uTl.value;vol.scale.set(B/90,1,B/90);
      const inside=Math.hypot(camera.position.x-C.x,camera.position.z-C.z)<B+2;mat.side=inside?THREE.BackSide:THREE.FrontSide;mat.depthTest=!inside;
      bits.forEach((b,i)=>{b.a+=dt*40/(b.r+10);const y=b.h/190,R=(30+25*y+b.r)*U.uS.value,bend=18*y*(1-y*.5);
        const lean=U.uTl.value*(1-y)**2;o.position.set(C.x+55*lean+Math.sin(y*3+time*.4)*bend+Math.cos(b.a)*R,C.y+b.h+Math.sin(b.a*3+i)*1.5,C.z+30*lean+Math.cos(y*2.3+time*.3)*bend+Math.sin(b.a)*R);
        o.rotation.set(b.a*3,b.a*2+i,b.a);o.scale.set(b.sx,b.sy,b.sz).multiplyScalar(b.s);o.updateMatrix();deb.setMatrixAt(i,o.matrix);});
      deb.instanceMatrix.needsUpdate=true;}};
}