import * as THREE from 'three';
import {wetMap} from './weather.js';
import {createTrees,backlight,sway,trail,torn,scar} from './trees.js';
export const roadX=z=>Math.sin(z*.004)*40;
const hash=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s);};
const noise=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(i,j),hash(i+1,j),u),THREE.MathUtils.lerp(hash(i,j+1),hash(i+1,j+1),u),v);};
export const heightAt=(x,z)=>(noise(x*.008,z*.008)*6+noise(x*.03,z*.03)*.9)*THREE.MathUtils.smoothstep(Math.abs(x-roadX(z)),8,45);
function detail(){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),d=g.createImageData(512,512);
  for(let i=0;i<512*512;i++){const x=i%512,y=i>>9,v=110+noise(x/6,y/6)*90+hash(x,y)*90;d.data.set([v,v,v,255],i*4);}
  g.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;}
function clump(blades=13,wide=1){const pos=[],col=[],nor=[];
  for(let i=0;i<blades;i++){const a=i*2.4,r=Math.sqrt(hash(i,1))*.4,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.25+hash(i,2)*.4,yaw=hash(i,3)*6.28,
      bx=(hash(i,4)-.5)*.5,bz=(hash(i,5)-.5)*.5,dry=hash(i,6)>.75?1:0;
    const at=(t,side)=>{const wd=.016*wide*(1-t*t)*side;return[x+bx*t*t+Math.cos(yaw)*wd,h*(t-.18*t*t*t),z+bz*t*t+Math.sin(yaw)*wd,t];};
    const A=at(0,-1),B=at(0,1),C=at(.4,-1),D=at(.4,1),E=at(.75,-1),F=at(.75,1),T=at(1,0);
    for(const v of[A,B,C,B,D,C,C,D,E,D,F,E,E,F,T]){const k=v[3];pos.push(v[0],v[1],v[2]);col.push(.025+k*(.17+dry*.2),.05+k*(.23+dry*.08),.01+k*.045);nor.push(0,1,0);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));return g;}
export function createWorld(scene){
  const geo=new THREE.PlaneGeometry(4000,4000,500,500).rotateX(-Math.PI/2),p=geo.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,heightAt(p.getX(i),p.getZ(i)));geo.computeVertexNormals();
  const tex=detail(),mat=new THREE.MeshStandardMaterial({roughness:.92,bumpMap:tex,bumpScale:1.5});tex.repeat.set(800,800);
  mat.onBeforeCompile=s=>{s.uniforms.uD={value:tex};s.uniforms.uScar=scar;s.uniforms.uWm={value:wetMap};
    s.vertexShader='varying vec3 vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;');
    s.fragmentShader=`varying vec3 vP;uniform sampler2D uD,uScar,uWm;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float wet=0.,damp=0.;
float ln(float d,float hw,float w){return clamp((min(d+w*.5,hw)-max(d-w*.5,-hw))/w,0.,1.);}
float dI(float x){return floor(x)*.55+max(fract(x)-.45,0.);}
`+s.fragmentShader.replace('#include <map_fragment>',`vec2 q=vP.xz;float d=texture2D(uD,q*.21).r,d2=texture2D(uD,q*.017).r,m=n(q*.018)*.65+n(q*.11)*.35;
vec3 c=mix(vec3(.065,.095,.022),vec3(.22,.17,.065),smoothstep(.35,.7,n(q*.006)+n(q*.05)*.2));
c=mix(c,vec3(.15,.085,.042),smoothstep(.58,.72,m));
float s=q.x-sin(q.y*.004)*40.,r=abs(s),fw=max(fwidth(s),.002),fz=max(fwidth(q.y*.09),.002),lod=smoothstep(.04,.4,fw);
// farm fields with furrows, so the distant plains aren't one flat colour
float fh=h(floor((q+n(q*.02)*9.)/vec2(210.,170.)));
vec3 field=fh<.33?vec3(.25,.175,.06):fh<.66?vec3(.065,.105,.022):vec3(.125,.08,.042);
float fc=(fract(fh*7.)>.5?q.x:q.y)*2.,furrow=mix(0.,sin(fc),1.-smoothstep(.5,2.,fwidth(fc)));
c=mix(c,field*(1.+.18*furrow)*(.8+.4*n(q*.07)),smoothstep(30.,80.,r)*.7);
c=mix(c,vec3(.2,.125,.065),1.-smoothstep(5.,8.,r+n(q*.4)*2.));
float road=1.-smoothstep(4.4-fw,4.7+fw,r),grain=texture2D(uD,q*.9).r;
vec3 tar=vec3(.045,.045,.048)*(.6+grain*.8)*(.8+n(q*.25)*.4);
tar*=1.-.28*(1.-smoothstep(.35,.9,abs(abs(r-2.2)-.8)));
float crack=1.-smoothstep(.0,.025,abs(n(q*.55+n(q*1.7))-.5));tar*=1.-crack*(1.-lod)*.6*smoothstep(.45,.7,n(q*.09));
c=mix(c,tar,road);
c=mix(c,vec3(.5,.5,.47),ln(r-4.05,.085,fw)*mix(smoothstep(.25,.6,n(q*1.4)+.2),.75,lod));
c=mix(c,vec3(.75,.5,.04),ln(s,.13,fw)*(dI(q.y*.09+fz*.5)-dI(q.y*.09-fz*.5))/fz);
float sd=texture2D(uScar,q/4000.+.5).r*(1.-road*.75),torn=clamp(sd*(.5+n(q*.35)+n(q*1.3)*.6),0.,1.);
c=mix(c,mix(vec3(.13,.075,.04),vec3(.05,.032,.02),n(q*.8)),torn);
diffuseColor.rgb=c*(.35+d*.75+d2*.45);
float W=texture2D(uWm,q/4000.+.5).r,ruts=road*(1.-smoothstep(.1,.7,abs(abs(r-2.2)-.8)));
float pm=n(q*.09)*.65+n(q*.31)*.35+ruts*.07+(1.-smoothstep(5.,8.,r))*.04,th=mix(1.05,.9,W);
wet=smoothstep(th,th+.035,pm)*smoothstep(0.,.3,W);damp=max(wet,W*(.5+.5*smoothstep(th-.2,th,pm)));
diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.4*damp),vec3(.018,.016,.012),wet*.75);`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.4,damp*road*.8),.38,wet);diffuseColor.rgb/=1.-.28*wetSurface;').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
if(wet>0.){vec2 g=vec2(0);float rr=1.-smoothstep(250.,700.,distance(vP.xz,uRainC));
for(int k=0;k<1;k++){vec2 p=vP.xz*2.2+float(k)*.5;float t=fract(uSky.x*1.6+h(floor(p)+float(k)*7.));vec2 v=fract(p)-.5;float l=length(v)+1e-4,x=(l-t*.5)*38.;g+=v/l*sin(x)*exp(-x*x*.08)*(1.-t);}
vec3 wn=normalize(vec3(g.x*rr*.5+0.,1.,g.y*rr*.5));
normal=normalize(mix(normal,(viewMatrix*vec4(wn,0.)).xyz,wet));}`);};
  const ground=new THREE.Mesh(geo,mat);ground.receiveShadow=true;scene.add(ground);
  const o=new THREE.Object3D();
  const layer=(step,radius,max,size,in0,in1,out0,out1,shape)=>{const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide});sway(mat,.22);const swayed=mat.onBeforeCompile;
    mat.onBeforeCompile=s=>{swayed(s);s.uniforms.uTrail=trail;s.uniforms.uTorn=torn;s.vertexShader='float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y);}\nuniform sampler2D uScar;uniform vec3 uTrail[48],uTorn;\n'+s.vertexShader.replace('#include <project_vertex>',`float press=0.;if(distance(instanceMatrix[3].xz,cameraPosition.xz)<90.)for(int i=0;i<48;i++)press=max(press,(1.-smoothstep(.45,1.1,distance(instanceMatrix[3].xz,uTrail[i].xy)))*uTrail[i].z);
transformed.y*=(1.-.85*press)*(1.-.92*smoothstep(.1,.8,sd));transformed.xz*=1.+.8*press;transformed.y*=1.+.9*wheat;
float td=distance(instanceMatrix[3].xz,uTorn.xy),tk=1.-smoothstep(0.,uTorn.z,td);transformed.x+=(1.2+sin(uT*15.+td))*tk*position.y*1.6;transformed.y*=1.-.5*tk;
#include <project_vertex>`);s.vertexShader=s.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
float tn=sin(instanceMatrix[3].x*.11)*sin(instanceMatrix[3].z*.14);vColor.rgb*=vec3(1.+.45*tn,1.+.15*tn,1.);
float sd=texture2D(uScar,instanceMatrix[3].xz/4000.+.5).r;vColor.rgb*=mix(vec3(1.),vec3(1.7,.85,.45),sd);
vec2 gq=instanceMatrix[3].xz;float wheat=step(gh(floor((gq+gn(gq*.02)*9.)/vec2(210.,170.))),.33)*smoothstep(30.,80.,abs(gq.x-sin(gq.y*.004)*40.));
vColor.rgb*=mix(vec3(1.),vec3(3.2,1.7,.9),wheat);`).replace('#include <project_vertex>',`float gd=distance(instanceMatrix[3].xz,cameraPosition.xz);
transformed*=smoothstep(${in0}.,${in1}.,gd)*(1.-smoothstep(${out0}.,${out1}.,gd));
#include <project_vertex>`);s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);');backlight(s,.3);};
    mat.customProgramCacheKey=()=>'grass'+out1;
    const make=()=>{const m=new THREE.InstancedMesh(shape,mat,max);m.count=0;m.frustumCulled=false;m.receiveShadow=true;scene.add(m);return m;};
    let front=make(),back=make(),job=null,gx=1e9,gz=0;
    function*build(m){const cx=Math.round(gx/step),cz=Math.round(gz/step),n=Math.ceil(radius/step);let k=0;
      for(let i=-n;i<=n;i++){for(let j=-n;j<=n;j++){if(i*i+j*j>n*n||k>=max)continue;const a=cx+i,b=cz+j,x=(a+hash(a,b))*step,z=(b+hash(b,a))*step;
        if(Math.abs(x-roadX(z))<6.5||noise(x*.09,z*.09)<.42)continue;
        o.position.set(x,heightAt(x,z),z);o.rotation.set((hash(a,3)-.5)*.5,hash(b,7)*6,(hash(b,5)-.5)*.5);o.scale.setScalar((.6+hash(a+b,9)*.9)*size);o.updateMatrix();m.setMatrixAt(k++,o.matrix);}
        if((i+n)%12===11)yield;}
      m.count=k;m.instanceMatrix.needsUpdate=true;}
    back.visible=false;
    return pos=>{if(!job){if(Math.hypot(pos.x-gx,pos.z-gz)<6)return;gx=pos.x;gz=pos.z;job=build(back);}
      if(job.next().done){job=null;[front,back]=[back,front];front.visible=true;back.visible=false;}};};
  const near=layer(.7,115,72000,1,-2,-1,90,110,clump()),far=layer(1.7,340,96000,1.6,90,110,260,330,clump(5,3.5));
const spots=[];
  for(let i=0;i<60;i++){const z=hash(i,1)*1800-900,x=roadX(z)+(hash(i,2)<.5?-1:1)*(16+hash(i,3)*300);spots.push([x,heightAt(x,z)-.1,z,.8+hash(i,4)*.6]);}
  const trees=createTrees(scene,spots);
  return{geo,trees,update(pos){near(pos);far(pos);}};
}