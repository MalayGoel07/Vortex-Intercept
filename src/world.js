import * as THREE from 'three';
import {createTrees,sway} from './trees.js';
export const roadX=z=>Math.sin(z*.004)*40;
const hash=(x,z)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s);};
const noise=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(i,j),hash(i+1,j),u),THREE.MathUtils.lerp(hash(i,j+1),hash(i+1,j+1),u),v);};
export const heightAt=(x,z)=>(noise(x*.008,z*.008)*6+noise(x*.03,z*.03)*.9)*THREE.MathUtils.smoothstep(Math.abs(x-roadX(z)),8,45);
function detail(){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),d=g.createImageData(512,512);
  for(let i=0;i<512*512;i++){const x=i%512,y=i>>9,v=110+noise(x/6,y/6)*90+hash(x,y)*90;d.data.set([v,v,v,255],i*4);}
  g.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;}
function clump(){const pos=[],col=[],nor=[];
  for(let i=0;i<14;i++){const a=i*2.4,r=hash(i,1)*.35,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.22+hash(i,2)*.28,yaw=hash(i,3)*6.28,wx=Math.cos(yaw)*.018,wz=Math.sin(yaw)*.018,bx=(hash(i,4)-.5)*.3,bz=(hash(i,5)-.5)*.3;
    const A=[x-wx,0,z-wz],B=[x+wx,0,z+wz],C=[x+bx*.35-wx*.7,h*.6,z+bz*.35-wz*.7],D=[x+bx*.35+wx*.7,h*.6,z+bz*.35+wz*.7],T=[x+bx,h,z+bz];
    for(const v of[A,B,C,B,D,C,C,D,T]){pos.push(...v);const k=v[1]/h;col.push(.035+k*.16,.06+k*.2,.012+k*.045);nor.push(0,1,0);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));return g;}
export function createWorld(scene){
  const geo=new THREE.PlaneGeometry(2000,2000,250,250).rotateX(-Math.PI/2),p=geo.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,heightAt(p.getX(i),p.getZ(i)));geo.computeVertexNormals();
  const tex=detail(),mat=new THREE.MeshStandardMaterial({roughness:.92,bumpMap:tex,bumpScale:1.5});tex.repeat.set(400,400);
  mat.onBeforeCompile=s=>{s.uniforms.uD={value:tex};
    s.vertexShader='varying vec3 vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;');
    s.fragmentShader=`varying vec3 vP;uniform sampler2D uD;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float wet=0.;
`+s.fragmentShader.replace('#include <map_fragment>',`vec2 q=vP.xz;float d=texture2D(uD,q*.21).r,d2=texture2D(uD,q*.017).r,m=n(q*.018)*.65+n(q*.11)*.35;
vec3 c=mix(vec3(.065,.095,.022),vec3(.22,.17,.065),smoothstep(.35,.7,n(q*.006)+n(q*.05)*.2));
c=mix(c,vec3(.15,.085,.042),smoothstep(.58,.72,m));
float r=abs(q.x-sin(q.y*.004)*40.);
c=mix(c,vec3(.2,.125,.065),1.-smoothstep(5.,8.,r+n(q*.4)*2.));
float road=1.-smoothstep(4.4,4.7,r),grain=texture2D(uD,q*.9).r;
vec3 tar=vec3(.045,.045,.048)*(.6+grain*.8)*(.8+n(q*.25)*.4);
tar*=1.-.28*(1.-smoothstep(.35,.9,abs(abs(r-2.2)-.8)));
float crack=1.-smoothstep(.0,.025,abs(n(q*.55+n(q*1.7))-.5));tar*=1.-crack*.6*smoothstep(.45,.7,n(q*.09));
wet=road*smoothstep(.56,.68,n(q*.11)*.7+n(q*.37)*.3);
c=mix(c,tar*(1.-wet*.55),road);
c=mix(c,vec3(.75,.5,.04),(1.-smoothstep(.1,.16,r))*step(.45,fract(q.y*.09)));
diffuseColor.rgb=c*(.35+d*.75+d2*.45);`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.08,wet);');};
  const ground=new THREE.Mesh(geo,mat);ground.receiveShadow=true;scene.add(ground);
  const o=new THREE.Object3D(),shape=clump();
  const layer=(step,radius,max,size,in0,in1,out0,out1)=>{const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide});sway(mat,.22);const swayed=mat.onBeforeCompile;
    mat.onBeforeCompile=s=>{swayed(s);s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`float gd=distance(instanceMatrix[3].xz,cameraPosition.xz);
transformed*=smoothstep(${in0}.,${in1}.,gd)*(1.-smoothstep(${out0}.,${out1}.,gd));
#include <project_vertex>`);s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);');};
    mat.customProgramCacheKey=()=>'grass'+out1;
    const m=new THREE.InstancedMesh(shape,mat,max);m.frustumCulled=false;m.receiveShadow=true;scene.add(m);let gx=1e9,gz=0;
    return pos=>{if(Math.hypot(pos.x-gx,pos.z-gz)<6)return;gx=pos.x;gz=pos.z;const cx=Math.round(gx/step),cz=Math.round(gz/step),n=Math.ceil(radius/step);let k=0;
      for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){if(i*i+j*j>n*n||k>=max)continue;const a=cx+i,b=cz+j,x=(a+hash(a,b))*step,z=(b+hash(b,a))*step;
        if(Math.abs(x-roadX(z))<6.5||noise(x*.09,z*.09)<.42)continue;
        o.position.set(x,heightAt(x,z),z);o.rotation.set((hash(a,3)-.5)*.5,hash(b,7)*6,(hash(b,5)-.5)*.5);o.scale.setScalar((.6+hash(a+b,9)*.9)*size);o.updateMatrix();m.setMatrixAt(k++,o.matrix);}
      m.count=k;m.instanceMatrix.needsUpdate=true;o.rotation.set(0,0,0);};};
  const near=layer(.7,75,32000,1,-2,-1,42,56),far=layer(1.7,200,32000,1.5,42,56,130,180);
const spots=[];
  for(let i=0;i<60;i++){const z=hash(i,1)*900-450,x=roadX(z)+(hash(i,2)<.5?-1:1)*(16+hash(i,3)*150);spots.push([x,heightAt(x,z)-.1,z,.8+hash(i,4)*.6]);}
  createTrees(scene,spots);
  return{geo,update(pos){near(pos);far(pos);}};
}
