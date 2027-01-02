import * as THREE from 'three';
import {noiseTex} from './noise.js';
export const grimeInv={value:new THREE.Matrix4()};
const uGn={value:noiseTex};
function hook(s){Object.assign(s.uniforms,{uGn,uGi:grimeInv});
s.vertexShader='uniform mat4 uGi;varying vec3 vG;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
vec4 gp=vec4(transformed,1.);
#ifdef USE_INSTANCING
gp=instanceMatrix*gp;
#endif
vG=(uGi*modelMatrix*gp).xyz;`);
s.fragmentShader='uniform highp sampler3D uGn;varying vec3 vG;\n'+s.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
float g1=texture(uGn,vG*.028).r,g2=texture(uGn,vG*.11).r;
float dirt=clamp(smoothstep(.7,-.7,vG.y+(g1-.5)*.9)*(.55+.6*g2)+smoothstep(.55,.8,g1)*.3,0.,.85);
float chip=smoothstep(.76,.86,texture(uGn,vG*vec3(.16,.22,.05)).r)*(1.-dirt);
diffuseColor.rgb=mix(mix(diffuseColor.rgb*(.8+.3*g2),vec3(.2,.19,.18),chip*.6),vec3(.085,.062,.042),dirt);
roughnessFactor=mix(clamp(roughnessFactor+.14+(g2-.5)*.3,.2,1.),.95,dirt);
metalnessFactor*=1.-dirt;`);}
export function roughen(model){const seen=new Set();model.traverse(m=>{for(const x of[].concat(m.material??[])){
  if(seen.has(x)||!x.isMeshStandardMaterial||x.emissive.getHex()||(x.transparent&&!x.map))continue;
  seen.add(x);if(x.clearcoat)x.clearcoat=Math.min(x.clearcoat,.1);x.onBeforeCompile=hook;}});}
