import * as THREE from 'three';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
export function createDroplets(){
  const pass=new ShaderPass({uniforms:{tDiffuse:{value:null},uT:{value:0},uA:{value:0},uAsp:{value:1}},
vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`uniform sampler2D tDiffuse;uniform float uT,uA,uAsp;varying vec2 vU;
vec3 hh(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
vec3 drop(vec2 d,float rad){float m=smoothstep(rad,rad*.72,length(d));return vec3(d/rad*m,m);}
vec3 still(vec2 uv,float sc,float rate){vec2 g=uv*sc,id=floor(g),f=fract(g)-.5;vec3 r=hh(id);float t=uT*rate*(.6+r.z)+r.x*9.,k=fract(t);vec3 s=hh(id+floor(t)*17.);
if(s.z>uA*.8)return vec3(0);vec2 d=f-(s.xy-.5)*.55;d+=.02*sin(d.yx*23.+s.xy*6.);
return drop(d*vec2(1.,.9),.07+.18*s.x*s.x)*smoothstep(0.,.03,k)*(1.-smoothstep(.5,1.,k));}
vec3 slide(vec2 uv,float sc){float col=floor(uv.x*sc);vec3 r=hh(vec2(col,3.));float y=uv.y*sc*.28+uT*(.12+.2*r.x)+r.y*7.;vec3 s=hh(vec2(col,floor(y))+31.);
if(s.z>uA*.65)return vec3(0);float fy=fract(y),t=uT*(.5+s.x)+s.y*6.,y0=.3+.14*sin(t+sin(t)),x=fract(uv.x*sc)-.5-(s.x-.5)*.45-.06*sin(y*9.+s.y*6.),rad=.13+.09*s.y;
vec3 n=drop(vec2(x,(fy-y0)/.28*.82),rad);
float tail=smoothstep(y0,y0+.08,fy)*(1.-smoothstep(y0,1.,fy));
return n+drop(vec2(x,(fract(fy*8.)-.5)/2.24),rad*.45)*tail;}
void main(){vec2 uv=vec2(vU.x*uAsp,vU.y);vec3 n=still(uv,11.,.12)+still(uv+3.7,23.,.2)+slide(uv,8.)+slide(uv+5.3,14.);
float e=min(length(n.xy),1.),m=min(n.z,1.);vec2 off=-n.xy*(.025+.035*e*e);
vec3 c=vec3(texture2D(tDiffuse,vU+off*1.08).r,texture2D(tDiffuse,vU+off).g,texture2D(tDiffuse,vU+off*.92).b);
c*=1.-.38*smoothstep(.55,1.,e)*m;c+=(pow(max(dot(n.xy,vec2(-.55,.75)),0.),4.)*.5+.015)*m;
gl_FragColor=vec4(c,1.);}`});
  let wet=0;const U=pass.uniforms;
  return{pass,update(dt,time,rain,aspect){wet=THREE.MathUtils.clamp(wet+dt*(rain>.05?(rain-wet)*.5:-.12),0,1);U.uT.value=time%1000;U.uA.value=wet;U.uAsp.value=aspect;pass.enabled=wet>.01;}};
}
