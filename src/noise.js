import * as THREE from 'three';
const d=new Uint8Array(64**3);for(let i=0;i<d.length;i++)d[i]=Math.random()*256;
export const noiseTex=new THREE.Data3DTexture(d,64,64,64);
Object.assign(noiseTex,{format:THREE.RedFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,wrapR:THREE.RepeatWrapping,unpackAlignment:1,needsUpdate:true});
export const NOISE=`uniform highp sampler3D uN;
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture(uN,(i+f+.5)/64.).r;}
float ign(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}`;
