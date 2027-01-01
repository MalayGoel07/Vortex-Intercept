import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {atmosphereTint} from './weather.js';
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
function canvas(size,draw){const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'));
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
const leafTexture=()=>canvas(512,g=>{for(let i=0;i<110;i++){const a=rnd()*6.28,r=Math.sqrt(rnd())*205,h=70+rnd()*35,l=18+rnd()*24,len=30+rnd()*16;
  g.save();g.translate(256+Math.cos(a)*r,256+Math.sin(a)*r);g.rotate(a+(rnd()-.5)*1.6);
  g.fillStyle=`hsl(${h},${38+rnd()*22}%,${l}%)`;g.beginPath();g.moveTo(-len,0);g.quadraticCurveTo(-len*.2,-len*.62,len,0);g.quadraticCurveTo(-len*.2,len*.62,-len,0);g.fill();
  g.strokeStyle=`hsl(${h},40%,${l+16}%)`;g.lineWidth=1.5;g.beginPath();g.moveTo(-len,0);g.lineTo(len*.85,0);g.stroke();g.restore();}});
const barkTexture=()=>{const t=canvas(256,g=>{g.fillStyle='#5a4535';g.fillRect(0,0,256,256);
  for(let i=0;i<900;i++){g.fillStyle=`hsl(${22+rnd()*16},${15+rnd()*20}%,${10+rnd()*35}%)`;g.fillRect(rnd()*256,rnd()*256,1+rnd()*5,8+rnd()*46);}});
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,2);return t;};
function limb(a,b,r0,r1){const d=b.clone().sub(a),l=d.length(),g=new THREE.CylinderGeometry(r1,r0,l,8,1,true).translate(0,l/2,0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0,1,0),d.normalize()));return g.translate(a.x,a.y,a.z);}
function tree(){const wood=[],leaves=[],centre=new V(0,4.8,0),tips=[];
  const trunk=[new V(0,0,0),new V(0,.5,0),new V(.12,2,-.05),new V(-.08,3.8,.1),new V(.15,5.8,.05)],rad=[.55,.32,.25,.16,.05];
  for(let i=0;i<4;i++)wood.push(limb(trunk[i],trunk[i+1],rad[i],rad[i+1]));tips.push(trunk[4]);
  for(let i=0;i<11;i++){const a=i*2.4+rnd(),y=2+i*.32,len=2.6-i*.13+rnd()*.7,s=new V(0,y,0),
      m=new V(Math.cos(a)*len*.6,y+.4+rnd()*.5,Math.sin(a)*len*.6),e=new V(Math.cos(a)*len,y+.7+rnd()*.9,Math.sin(a)*len);
    wood.push(limb(s,m,.12,.065),limb(m,e,.065,.02));tips.push(e,m);
    const f=m.clone().add(new V((rnd()-.5)*2,.4+rnd()*.8,(rnd()-.5)*2));wood.push(limb(m,f,.045,.012));tips.push(f);}
  for(const t of tips)for(let i=0;i<28;i++){const p=new V(rnd()-.5,(rnd()-.5)*.75,rnd()-.5).multiplyScalar(1.8).add(t),q=new THREE.PlaneGeometry(.62,.62);
    q.rotateX((rnd()-.5)*2.4).rotateY(rnd()*6.28).translate(p.x,p.y,p.z);const n=p.sub(centre).normalize();
    for(let k=0;k<4;k++)q.attributes.normal.setXYZ(k,n.x,n.y,n.z);leaves.push(q);}
  return[mergeGeometries(wood),mergeGeometries(leaves)];}
export function createTrees(scene,spots){
  const barkMap=barkTexture(),bark=new THREE.MeshStandardMaterial({map:barkMap,bumpMap:barkMap,bumpScale:3,roughness:1});
  const map=leafTexture(),leaf=sway(new THREE.MeshBasicMaterial({map,alphaTest:.4,side:THREE.DoubleSide}),.012,.035),swayed=leaf.onBeforeCompile;
  leaf.onBeforeCompile=s=>{swayed(s);s.uniforms.uAtmo={value:atmosphereTint};s.fragmentShader='uniform vec3 uAtmo;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=uAtmo;');};
  const o=new THREE.Object3D(),tint=new THREE.Color(),all=[];
  for(let v=0;v<3;v++){const list=spots.filter((_,i)=>i%3===v);const ms=tree().map((geo,j)=>{const m=new THREE.InstancedMesh(geo,j?leaf:bark,list.length);
    list.forEach(([x,y,z,s],i)=>{o.position.set(x,y,z);o.scale.set(s,s*(.85+rnd()*.35),s);o.rotation.y=i*2.1;o.updateMatrix();m.setMatrixAt(i,o.matrix);
      if(j)m.setColorAt(i,tint.setHSL(.14+rnd()*.12,.5,.36+rnd()*.18));});
    m.castShadow=m.receiveShadow=true;scene.add(m);return m;});list.forEach(([x,y,z,s],i)=>all.push({ms,i,x,y,z,s}));}
  return all;}