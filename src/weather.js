import * as THREE from 'three';
export const skyU=new Float32Array(4),sunU=new Float32Array(3),rainC=new Float32Array(2);
export const atmosphereTint=new THREE.Color(1,1,1);
export const envU=new Float32Array([1,1,1]);
const N=256,W=new Float32Array(N*N),D=new Uint8Array(N*N),C=THREE.ShaderChunk;let acc=0;
export const wetMap=new THREE.DataTexture(D,N,N,THREE.RedFormat);
wetMap.magFilter=wetMap.minFilter=THREE.LinearFilter;wetMap.needsUpdate=true;
let initialized=false;
export function soakGround(dt,c){
  if(!initialized){
    for(let i=0;i<N*N;i++){const a=1-THREE.MathUtils.smoothstep(Math.hypot((i%N+.5)*4000/N-2000-c.x,((i/N|0)+.5)*4000/N-2000-c.z),280,620),wet=THREE.MathUtils.smoothstep(0,.1,a);W[i]=wet;D[i]=wet*255;}
    initialized=true;wetMap.needsUpdate=true;return;
  }
  if((acc+=dt)<.25)return;
  for(let i=0;i<N*N;i++){const a=1-THREE.MathUtils.smoothstep(Math.hypot((i%N+.5)*4000/N-2000-c.x,((i/N|0)+.5)*4000/N-2000-c.z),250,700),b=a*c.amt;
    W[i]=THREE.MathUtils.clamp(W[i]+acc*(b>.1?b/8:-1/45),0,1);D[i]=W[i]*255;}
  acc=0;wetMap.needsUpdate=true;}
export const CLOUD=`uniform vec4 uSky;
float sh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+1.),f.x),f.y);}
#ifndef OCT
#define OCT 5
#endif
float sf(vec2 p){float v=0.,a=.5;for(int i=0;i<OCT;i++){v+=a*sn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v+a;}
float cover(vec2 p,vec2 cam){vec2 q=p*.00367+uSky.x*vec2(.01,.004);float d=sf(q+(OCT<3?.48:sf(q*.7))),nr=smoothstep(0.,1.,dot(normalize(p-cam+.001),uSky.zw))*uSky.y;return smoothstep(.46-.25*nr,.72-.2*nr,d);}`;
for(const k of['standard','physical'])Object.assign(THREE.ShaderLib[k].uniforms,{uSky:{value:skyU},uSun:{value:sunU},uRainC:{value:rainC},uEnv:{value:envU}});
C.lights_pars_begin+='\n#define OCT 2\n'+CLOUD+'\nuniform vec3 uSun;uniform vec2 uRainC;';
C.lights_fragment_end+=`
{vec3 p=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
float k=1.-.72*cover(p.xz+uSun.xz*(300./(max(uSun.y,0.)+.08)),cameraPosition.xz)*step(0.,uSun.y);
reflectedLight.directDiffuse*=k;reflectedLight.directSpecular*=k;}`;

C.envmap_physical_pars_fragment='uniform vec3 uEnv;\n'+C.envmap_physical_pars_fragment.replaceAll('envMapColor.rgb * envMapIntensity','envMapColor.rgb * envMapIntensity * uEnv');
export const wetAt=(x,z)=>{const q=v=>Math.min(N-1,Math.max(0,(v+2000)*N/4000|0));return D[q(z)*N+q(x)]/255;};