import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,V=THREE.Vector3;
export const wind={value:0};
export function sway(mat,amp){mat.onBeforeCompile=s=>{s.uniforms.uT=wind;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
vec4 w=instanceMatrix*vec4(position,1.);float k=max(position.y,0.)*${amp.toFixed(4)};
transformed.x+=sin(uT*1.7+w.x*.35+w.z*.2)*k;transformed.z+=cos(uT*1.3+w.z*.4)*k*.6;`);};return mat;}
function leafTexture(){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
  for(let i=0;i<150;i++){const a=rnd()*6.28,r=Math.sqrt(rnd())*105;g.save();g.translate(128+Math.cos(a)*r,128+Math.sin(a)*r);g.rotate(rnd()*6.28);
    g.fillStyle=`hsl(${72+rnd()*30},${35+rnd()*20}%,${18+rnd()*22}%)`;g.beginPath();g.moveTo(-13,0);g.bezierCurveTo(-9,-13,7,-12,15,0);g.bezierCurveTo(7,12,-9,13,-13,0);g.fill();g.restore();}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
function limb(a,b,r0,r1){const d=b.clone().sub(a),l=d.length(),g=new THREE.CylinderGeometry(r1,r0,l,7,1,true).translate(0,l/2,0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0,1,0),d.normalize()));return g.translate(a.x,a.y,a.z);}
function tree(){const wood=[limb(new V(0,0,0),new V(0,3,0),.34,.2),limb(new V(0,3,0),new V(.2,5.4,.1),.2,.07)],leaves=[],centre=new V(0,5,0),tips=[new V(.2,5.6,.1)];
  for(let i=0;i<9;i++){const a=i*2.4+rnd(),y=2.2+i*.34,s=new V(0,y,0),e=new V(Math.cos(a)*(1.4+rnd()*1.6),y+.7+rnd()*1.2,Math.sin(a)*(1.4+rnd()*1.6));
    wood.push(limb(s,e,.11,.03));tips.push(e,s.clone().lerp(e,.65));}
  for(const t of tips)for(let i=0;i<30;i++){const p=new V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(1.9).add(t),q=new THREE.PlaneGeometry(.72,.72);
    q.rotateX((rnd()-.5)*2.4).rotateY(rnd()*6.28).translate(p.x,p.y,p.z);const n=p.sub(centre).normalize();
    for(let k=0;k<4;k++)q.attributes.normal.setXYZ(k,n.x,n.y,n.z);leaves.push(q);}
  return[mergeGeometries(wood),mergeGeometries(leaves)];}
export function createTrees(scene,spots){
  const bark=new THREE.MeshStandardMaterial({color:0x4a3626,roughness:1}),leaf=sway(new THREE.MeshStandardMaterial({map:leafTexture(),alphaTest:.35,roughness:.85,side:THREE.DoubleSide}),.012);
  leaf.map.needsUpdate=true;const o=new THREE.Object3D();
  for(let v=0;v<3;v++){const list=spots.filter((_,i)=>i%3===v);tree().forEach((geo,j)=>{const m=new THREE.InstancedMesh(geo,j?leaf:bark,list.length);
    list.forEach(([x,y,z,s],i)=>{o.position.set(x,y,z);o.scale.setScalar(s);o.rotation.y=i*2.1;o.updateMatrix();m.setMatrixAt(i,o.matrix);});
    m.castShadow=m.receiveShadow=true;scene.add(m);});}}
