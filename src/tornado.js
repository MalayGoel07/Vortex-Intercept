import * as THREE from 'three';
const frag=`uniform float uT;uniform vec3 uC;varying vec3 vW;
float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
vec2 dens(vec3 p){vec3 q=p-uC;float y=clamp(q.y/190.,0.,1.);
q.xz-=vec2(sin(y*3.+uT*.4),cos(y*2.3+uT*.3))*18.*y*(1.-y*.5);
float r=length(q.xz),a=uT*(2.6-y*1.6)+q.y*.045+r*.05,c=cos(a),s=sin(a);
vec3 k=vec3(c*q.x-s*q.z,q.y-uT*14.,s*q.x+c*q.z);
float f=n(k*.09)*.6+n(k*.23)*.3+n(k*.55)*.1;
float R=5.+13.*y+62.*pow(y,5.);
float funnel=smoothstep(1.15,.55,r/R+(f-.5)*1.5);
float dust=smoothstep(1.,.2,r/34.+(f-.5)*2.2)*smoothstep(24.,0.,q.y);
return vec2(max(funnel,dust*.8),dust);}
void main(){vec3 ro=cameraPosition,rd=normalize(vW-ro);
vec2 o=ro.xz-uC.xz;float A=dot(rd.xz,rd.xz),B=dot(o,rd.xz),C=dot(o,o)-8100.,D=B*B-A*C;if(D<0.)discard;
float t=max((-B-sqrt(D))/A,0.),t1=(-B+sqrt(D))/A;
if(rd.y<-.001)t1=min(t1,(uC.y-ro.y)/rd.y);if(rd.y>.001)t1=min(t1,(uC.y+200.-ro.y)/rd.y);
float st=(t1-t)/64.;if(st<=0.)discard;t+=st*h(vec3(gl_FragCoord.xy,1.));
vec3 col=vec3(0);float al=0.;
for(int i=0;i<64;i++){vec3 p=ro+rd*t;vec2 d=dens(p);
if(d.x>.01){float a=1.-exp(-d.x*st*.11),lit=clamp((d.x-dens(p+vec3(6,4,2)).x)*1.4+.45,0.,1.);
vec3 base=mix(vec3(.07,.075,.085),vec3(.36,.37,.39),lit);base=mix(base,vec3(.2,.13,.08)*(.5+lit),clamp(d.y*1.4,0.,1.));
col+=(1.-al)*a*base;al+=(1.-al)*a;if(al>.97)break;}t+=st;}
if(al<.01)discard;gl_FragColor=vec4(col/al,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export function createTornado(scene,heightAt){
  const U={uT:{value:0},uC:{value:new THREE.Vector3(30,0,220)}},C=U.uC.value;
  const mat=new THREE.ShaderMaterial({uniforms:U,vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:frag,transparent:true,depthWrite:false});
  const vol=new THREE.Mesh(new THREE.CylinderGeometry(90,90,200,32).translate(0,100,0),mat);vol.frustumCulled=false;scene.add(vol);
  const deb=new THREE.InstancedMesh(new THREE.BoxGeometry(.9,.12,.35),new THREE.MeshStandardMaterial({color:0x3a2c20,roughness:1}),500),o=new THREE.Object3D(),r=Math.random;
  const bits=Array.from({length:500},()=>({a:r()*6.28,h:r()**2*70,r:8+r()*30,s:.3+r()*1.6}));deb.frustumCulled=false;deb.castShadow=true;scene.add(deb);
  let time=0;
  return{pos:C,
    spawn(p,dir){C.set(p.x+dir.x*180+40,0,p.z+dir.z*180);},
    wind(body,p,dt){const dx=C.x-p.x,dz=C.z-p.z,d=Math.hypot(dx,dz)||1;if(d>110)return;
      const k=(1-d/110)**2,m=body.mass()*dt,swirl=34*k,pull=22*k,lift=d<22?14*(1-d/22):0;
      body.applyImpulse({x:(dx/d*pull-dz/d*swirl)*m,y:lift*m,z:(dz/d*pull+dx/d*swirl)*m},true);
      body.applyTorqueImpulse({x:(Math.random()-.5)*k*m*6,y:k*m*3,z:(Math.random()-.5)*k*m*6},true);},
    update(dt,camera){time+=dt;U.uT.value=time;C.x+=Math.sin(time*.11)*3*dt;C.z-=2.5*dt;C.y=heightAt(C.x,C.z)-1;vol.position.copy(C);
      const inside=Math.hypot(camera.position.x-C.x,camera.position.z-C.z)<92;mat.side=inside?THREE.BackSide:THREE.FrontSide;mat.depthTest=!inside;
      bits.forEach((b,i)=>{b.a+=dt*b.s*40/(b.r+8);const R=b.r+b.h*.35;o.position.set(C.x+Math.cos(b.a)*R,C.y+b.h+Math.sin(b.a*3)*2,C.z+Math.sin(b.a)*R);o.rotation.set(b.a*3,b.a*2,b.a);o.scale.setScalar(b.s);o.updateMatrix();deb.setMatrixAt(i,o.matrix);});
      deb.instanceMatrix.needsUpdate=true;}};
}
