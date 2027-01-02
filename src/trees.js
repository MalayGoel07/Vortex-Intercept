import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,V=THREE.Vector3;
export const wind={value:0};
export const scarCanvas=document.createElement('canvas');scarCanvas.width=scarCanvas.height=1024;
export const scar={value:new THREE.CanvasTexture(scarCanvas)};scar.value.flipY=false;
export const trail={value:Array.from({length:48},()=>new THREE.Vector3(1e9,0,0))},torn={value:new THREE.Vector3(1e9,0,1)};
export function sway(mat,amp,flutter=0){mat.onBeforeCompile=s=>{s.uniforms.uT=wind;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
vec4 w=instanceMatrix*vec4(position,1.);float k=max(position.y,0.)*${amp.toFixed(4)};
float gust=.5+smoothstep(-.3,1.,sin(uT*.7-w.x*.06-w.z*.04));
transformed.x+=(sin(uT*1.7+w.x*.35+w.z*.2)+.6*gust)*k*gust;transformed.z+=cos(uT*1.3+w.z*.4)*k*.6*gust;
transformed+=normal*sin(uT*8.+position.x*9.+position.y*7.+w.x)*${flutter.toFixed(4)}*gust;`);};return mat;}
// sunlight passing through thin leaves and grass when you look toward the sun
export function backlight(s,k){s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`#if NUM_DIR_LIGHTS>0
outgoingLight+=diffuseColor.rgb*directionalLights[0].color*pow(max(dot(normalize(-vViewPosition),directionalLights[0].direction),0.),3.)*${k};
#endif
#include <opaque_fragment>`);}
function canvas(size,draw){const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'));
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
const leafTexture=()=>canvas(512,g=>{for(let i=0;i<170;i++){const a=rnd()*6.28,r=Math.sqrt(rnd())*205,h=70+rnd()*35,l=18+rnd()*24,len=18+rnd()*14;
  g.save();g.translate(256+Math.cos(a)*r,256+Math.sin(a)*r);g.rotate(a+(rnd()-.5)*1.6);
  g.fillStyle=`hsl(${h},${38+rnd()*22}%,${l}%)`;g.beginPath();g.moveTo(-len,0);g.quadraticCurveTo(-len*.2,-len*.62,len,0);g.quadraticCurveTo(-len*.2,len*.62,-len,0);g.fill();
  g.strokeStyle=`hsl(${h},40%,${l+16}%)`;g.lineWidth=1.5;g.beginPath();g.moveTo(-len,0);g.lineTo(len*.85,0);g.stroke();g.restore();}});
const barkTexture=()=>{const t=canvas(256,g=>{g.fillStyle='#5a4535';g.fillRect(0,0,256,256);
  for(let i=0;i<900;i++){g.fillStyle=`hsl(${22+rnd()*16},${15+rnd()*20}%,${10+rnd()*35}%)`;g.fillRect(rnd()*256,rnd()*256,1+rnd()*5,8+rnd()*46);}});
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,2);return t;};
const tag=(g,v)=>g.setAttribute('aTwig',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v),1));
function bendable(mat,isLeaf){mat.customProgramCacheKey=()=>'tree'+isLeaf;mat.onBeforeCompile=s=>{s.uniforms.uT=wind;
  s.vertexShader='uniform float uT;attribute vec4 aBend;attribute float aTwig;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
vec3 B=vec3(aBend.x,0.,aBend.y)*mat3(instanceMatrix)/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);
float H=max(position.y,0.)/7.,R=length(position.xz)/3.,W=.08+aBend.w,ph=uT*5.+position.x*2.+position.z*2.5+instanceMatrix[3].x;
transformed+=B*H*H;transformed.y-=length(B.xz)*H*H*.3;
transformed+=vec3(sin(ph),sin(ph*1.7)*.6,cos(ph*1.3))*R*H*W*.22;
${isLeaf?'transformed+=normal*sin(uT*(9.+aTwig*6.)+position.x*11.+position.y*7.)*W*.09;':''}
if(aTwig<aBend.z)transformed=vec3(0.);`);
  if(isLeaf){ // darker inside the canopy, brighter at the outer leaves
    s.vertexShader='varying float vAO;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAO=mix(.38,1.15,smoothstep(.6,3.2,length((position-vec3(0.,4.6,0.))*vec3(1.,1.3,1.))));');
    s.fragmentShader='varying float vAO;\n'+s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=vAO;');
    backlight(s,.35);}};return mat;}
function limb(a,b,r0,r1,n){const d=b.clone().sub(a),l=d.length(),g=new THREE.CylinderGeometry(r1,r0,l*1.04,n,1,true).translate(0,l/2,0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0,1,0),d.normalize()));return g.translate(a.x,a.y,a.z);}
function tree(){const wood=[],leaves=[],centre=new V(0,4.5,0),UP=new V(0,1,0);
  const clump=(at,th)=>{const own=Math.min(th,.1+rnd());const p=new V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(.7).add(at),yaw=rnd()*6.28,tip=(rnd()-.5)*1.4,n=p.clone().sub(centre).normalize().add(UP).normalize(),size=.65+rnd()*.35;
    for(const turn of[0,1.57]){const q=new THREE.PlaneGeometry(size,size);q.rotateX(tip).rotateY(yaw+turn).translate(p.x,p.y,p.z);for(let k=0;k<4;k++)q.attributes.normal.setXYZ(k,n.x,n.y,n.z);leaves.push(tag(q,own));}};
  function grow(from,dir,len,rad,level,th){const N=level?3:5,d=dir.clone(),path=[];let a=from.clone(),r=rad;
    for(let i=0;i<N;i++){const g=[.16,.35,.55][level];d.x+=(rnd()-.5)*g;d.z+=(rnd()-.5)*g;d.y+=level?.1:.25;d.normalize();
      const b=a.clone().addScaledVector(d,len/N),r1=rad*(1-.65*(i+1)/N);wood.push(tag(limb(a,b,!level&&!i?r*1.5:r,r1,[9,6,4][level]),th));path.push({p:b,d:d.clone(),r:r1});a=b;r=r1;}
    if(level===2){for(let i=0;i<9;i++)clump(path[i%N].p,th);return;}
    const count=level?4:8;
    for(let k=0;k<count;k++){const at=path[Math.min(N-1,(level?0:1)+Math.floor(k/count*(N-(level?0:1))))],side=new V(1,0,0).applyAxisAngle(UP,k*2.4+rnd()),
        out=at.d.clone().multiplyScalar(.5).addScaledVector(side,.9).normalize();grow(at.p,out,len*(level?.55:.6)*(1-.3*k/count+rnd()*.2),at.r*.75,level+1,Math.min(th,(level?.4:.6)+rnd()*.7));}
    grow(path[N-1].p,d,len*.45,path[N-1].r,level+1,Math.min(th,.8+rnd()*.5));}
  grow(new V(),UP,5,.36,0,2);
  return[mergeGeometries(wood),mergeGeometries(leaves)];}
export function createTrees(scene,spots){
  const barkMap=barkTexture(),bark=new THREE.MeshStandardMaterial({map:barkMap,bumpMap:barkMap,bumpScale:3,roughness:1});
  const map=leafTexture(),leaf=bendable(new THREE.MeshStandardMaterial({map,alphaTest:.35,alphaToCoverage:true,side:THREE.DoubleSide,roughness:.85}),true);bendable(bark,false);
  const[woodDepth,leafDepth]=[false,true].map(l=>bendable(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,...(l&&{map,alphaTest:.35})}),l));
  const o=new THREE.Object3D(),tint=new THREE.Color(),all=[];
  for(let v=0;v<3;v++){const list=spots.filter((_,i)=>i%3===v);const ms=tree().map((geo,j)=>{const m=new THREE.InstancedMesh(geo,j?leaf:bark,list.length);
    list.forEach(([x,y,z,s],i)=>{o.position.set(x,y,z);o.scale.set(s,s*(.85+rnd()*.35),s);o.rotation.y=i*2.1;o.updateMatrix();m.setMatrixAt(i,o.matrix);
      if(j)m.setColorAt(i,tint.setHSL(.14+rnd()*.12,.5,.6+rnd()*.2));});
    m.castShadow=m.receiveShadow=true;scene.add(m);return m;});const bend=new THREE.InstancedBufferAttribute(new Float32Array(list.length*4),4);
    ms.forEach((m,j)=>{m.geometry.setAttribute('aBend',bend);m.customDepthMaterial=j?leafDepth:woodDepth;});list.forEach(([x,y,z,s],i)=>all.push({ms,i,x,y,z,s,bend}));}
  return all;}