import * as THREE from 'three';
const frag=`uniform float uT,uG,uW,uD,uTl,uS,uB;uniform vec3 uC;varying vec3 vW;
float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
vec2 dens(vec3 p){vec3 q=p-uC;float y=clamp(q.y/190.,0.,1.);
q.xz-=vec2(sin(y*3.+uT*.4),cos(y*2.3+uT*.3))*18.*y*(1.-y*.5);
q.xz-=vec2(55,30)*uTl*(1.-y)*(1.-y)+uTl*9.*vec2(sin(y*11.+uT*1.7),cos(y*9.+uT*1.3))*sin(y*3.14);
float r=length(q.xz),a=uT*(2.4-y*1.5)+q.y*.05+16./(r+7.),c=cos(a),s=sin(a);
vec3 k=vec3(c*q.x-s*q.z,q.y*.6-uT*10.,s*q.x+c*q.z);
float f=n(k*.07)*.5+n(k*.17)*.27+n(k*.41)*.15+n(k*.97)*.08;
float R=30.+20.*y+10.*y*y+30.*pow(y,7.);
R*=mix((.16+.84*uW)*uS,1.,y*y*y);
float funnel=smoothstep(1.2,.65,r/R+(f-.5)*1.5)*smoothstep(1.02,.9,y)*smoothstep(-14.,20.,q.y-(1.-uG)*190.+(f-.5)*45.);
float dust=smoothstep(1.,.25,r/((55.+50.*uW+q.y*.6)*uS)+(f-.5)*2.8)*smoothstep(30.,0.,q.y)*uD;
return vec2(max(funnel,dust*.55),dust*(1.-funnel*.6));}
void main(){vec3 ro=cameraPosition,rd=normalize(vW-ro);
vec2 o=ro.xz-uC.xz;float A=dot(rd.xz,rd.xz),B=dot(o,rd.xz),C=dot(o,o)-uB*uB,D=B*B-A*C;if(D<0.)discard;
float t=max((-B-sqrt(D))/A,0.),t1=(-B+sqrt(D))/A;
if(rd.y<-.001)t1=min(t1,(uC.y-ro.y)/rd.y);if(rd.y>.001)t1=min(t1,(uC.y+200.-ro.y)/rd.y);
float st=(t1-t)/64.;if(st<=0.)discard;t+=st*h(vec3(gl_FragCoord.xy,1.));
vec3 col=vec3(0);float al=0.;
for(int i=0;i<64;i++){vec3 p=ro+rd*t;vec2 d=dens(p);
if(d.x>.01){float a=1.-exp(-d.x*st*.11),lit=clamp((d.x-dens(p+vec3(6,4,2)).x)*1.4+.45,0.,1.);
vec3 base=mix(vec3(.07,.075,.085),vec3(.36,.37,.39),lit);base=mix(base,vec3(.2,.13,.08)*(.5+lit),clamp(d.y*1.4,0.,1.));
base*=mix(1.,.5,smoothstep(.7,1.,(p.y-uC.y)/190.));col+=(1.-al)*a*base;al+=(1.-al)*a;if(al>.97)break;}t+=st;}
if(al<.01)discard;gl_FragColor=vec4(col/al,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export function createTornado(scene,heightAt){
  const U={uT:{value:0},uG:{value:0},uS:{value:1},uB:{value:90},uW:{value:.2},uD:{value:0},uTl:{value:0},uC:{value:new THREE.Vector3(30,0,220)}},C=U.uC.value;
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
