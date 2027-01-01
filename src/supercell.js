import * as THREE from 'three';
const cellU=new Float32Array(3),C=THREE.ShaderChunk;
for(const k of['standard','physical'])THREE.ShaderLib[k].uniforms.uCell={value:cellU};
C.lights_pars_begin+='\nuniform vec3 uCell;';
C.lights_fragment_end+=`
vec3 cw=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
float csh=1.-.78*step(.1,uCell.z)*smoothstep(580.,180.,length(cw.xz-uCell.xy)/max(uCell.z,.1)+60.*sin(cw.x*.013)*sin(cw.z*.017));
reflectedLight.directDiffuse*=csh;reflectedLight.directSpecular*=csh;reflectedLight.indirectDiffuse*=mix(1.,csh,.6);`;
const frag=`uniform float uT,uF,uK,uG,uW;uniform vec3 uC,uL;varying vec3 vW;
float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
float dens(vec3 p){vec3 q=p-uC;q.xz/=uK;float r=length(q.xz),y=(q.y-175.)/325.,a=uT*(.09+.5*uW*step(y,0.))+r*.006-y*1.5,c=cos(a),s=sin(a);
vec3 k=vec3(c*q.x-s*q.z,q.y*1.8,s*q.x+c*q.z);float f=n(k*.012)*.55+n(k*.03)*.3+n(k*.08)*.15;
float R=mix(250.,340.,y)*(.35+.65*uG)+270.*smoothstep(.6,1.,y)*smoothstep(.65,1.,uG)+22.*sin(y*40.+f*5.)*step(y,.55);
float base=-.17*uW*smoothstep(130.,60.,r);
return smoothstep(0.,.1,y-base+(f-.5)*.25)*smoothstep(uG+.05,uG-.2,y)*smoothstep(1.15,.75,r/R+(f-.5));}
void main(){vec3 ro=cameraPosition,rd=normalize(vW-ro),o=ro-uC;
float A=max(dot(rd.xz,rd.xz),1e-4),B=dot(o.xz,rd.xz),D=B*B-A*(dot(o.xz,o.xz)-422500.*uK*uK);if(D<0.)discard;
float ry=abs(rd.y)<1e-4?1e-4:rd.y,a=(140.-o.y)/ry,b=(520.-o.y)/ry;
float t=max(max((-B-sqrt(D))/A,min(a,b)),0.),t1=min((-B+sqrt(D))/A,max(a,b));if(t1<=t)discard;
float st=min(t1-t,3200.)/40.;t+=st*h(vec3(gl_FragCoord.xy,2.));
vec3 col=vec3(0);float al=0.;
for(int i=0;i<40;i++){vec3 p=ro+rd*t;float d=dens(p);
if(d>.01){float x=1.-exp(-d*st*.045),lit=clamp((d-dens(p+vec3(30,22,12)))*.9+(p.y-uC.y-170.)/420.,0.,1.);
vec3 c=mix(vec3(.035,.045,.055),vec3(.42,.44,.48),lit)*mix(2.2,1.,uG)+vec3(2.5,2.8,4.)*uF*exp(-distance(p,uL)/110.);
col+=(1.-al)*x*c;al+=(1.-al)*x;if(al>.97)break;}t+=st;}
if(al<.01)discard;gl_FragColor=vec4(col/al,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export function createSupercell(scene,heightAt){
  const U={uT:{value:0},uF:{value:0},uK:{value:1.6},uG:{value:0},uW:{value:0},uC:{value:new THREE.Vector3(30,0,220)},uL:{value:new THREE.Vector3()}},P=U.uC.value;
  const cloud=new THREE.Mesh(new THREE.CylinderGeometry(650,650,380,32).translate(0,330,0),new THREE.ShaderMaterial({uniforms:U,fragmentShader:frag,side:THREE.BackSide,transparent:true,depthWrite:false,
    vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}'}));
  cloud.renderOrder=-1;cloud.frustumCulled=false;scene.add(cloud);
  const bolt=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:new THREE.Color(7,8,12),fog:false})),glow=new THREE.HemisphereLight(0xbfd0ff,0x202028,0);
  bolt.visible=bolt.frustumCulled=false;scene.add(bolt,glow);
  let flash=0,wait=3;const r=Math.random;
  function strike(){const a=r()*6.28,d=(60+r()*200)*U.uK.value,x=P.x+Math.cos(a)*d,z=P.z+Math.sin(a)*d,path=new THREE.CurvePath();let p=new THREE.Vector3(x,P.y+195,z);
    U.uL.value.copy(p);const g=heightAt(x,z);
    for(let i=1;i<=12;i++){const q=new THREE.Vector3(x+(r()-.5)*28,THREE.MathUtils.lerp(P.y+195,g,i/12),z+(r()-.5)*28);path.add(new THREE.LineCurve3(p,q));p=q;}
    bolt.geometry.dispose();bolt.geometry=new THREE.TubeGeometry(path,48,.55,4);flash=1;wait=2+r()*6;}
  const S=THREE.MathUtils.smoothstep,rain=new THREE.Vector3();let age=0,end=1e9,rolled=false;
  return{center:P,rain,g:0,stage:'',force(p){age=135;rolled=true;end=1e9;P.set(p.x,P.y,p.z);},
    update(dt,time,tor,car){age+=dt;
    if(!rolled&&age>135){rolled=true;if(r()<.55)tor.at(P.x,P.z);else end=175;}
    if(rolled&&end===1e9&&!tor.alive)end=age+10;
    if(age>end+75){age=0;end=1e9;rolled=false;const a=r()*6.28,d=700+r()*400;P.set(car.x+Math.cos(a)*d,P.y,car.z+Math.sin(a)*d);}
    const g=this.g=S(age,20,110)*(1-S(age,end,end+45));U.uG.value=g;U.uW.value=S(age,100,125)*(1-S(age,end-5,end+15));
    rain.set(P.x+560,0,P.z-280);rain.amt=S(age,65,105)*(1-S(age,end,end+30));
    this.stage=age>end?'storm dissipating':tor.alive?'TORNADO on the ground':age<20?'dryline: moist and dry air meeting':age<65?'cumulus towering':age<100?'supercell with rain':'rotating wall cloud';
    if(tor.alive)P.lerp(tor.pos,1-Math.exp(-dt*.6));else{P.x+=1.5*dt;P.z-=2.5*dt;}
    const K=U.uK.value+=(2.3-U.uK.value)*Math.min(1,dt*.3);cloud.scale.set(K,1,K);cloud.position.copy(P);cloud.visible=g>.02;U.uT.value=time;
    if(g>.6&&(wait-=dt)<0)strike();flash*=Math.exp(-dt*7);
    const fl=flash*(.6+.4*Math.sin(time*70));U.uF.value=fl;glow.intensity=fl*3;bolt.visible=flash>.25;
    cellU.set([P.x,P.z,K*g]);return fl;}};
}
