import * as THREE from 'three';
import {wetMap} from './weather.js';
const wet=new Float32Array(3),C=THREE.ShaderChunk;
wetMap.clone=()=>wetMap; // stops three.js giving every material its own copy of the map
for(const k of['standard','physical'])Object.assign(THREE.ShaderLib[k].uniforms,{uWet:{value:wet},uWetMap:{value:wetMap}});
C.roughnessmap_pars_fragment+=`
uniform vec3 uWet;
uniform sampler2D uWetMap;
float wHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float wNoise(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
  return mix(mix(wHash(i),wHash(i+vec2(1,0)),f.x),mix(wHash(i+vec2(0,1)),wHash(i+1.),f.x),f.y);}
vec2 wRipple(vec2 p,float t){vec2 id=floor(p),f=fract(p)-.5;float h=wHash(id),k=fract(t*1.4+h);
  vec2 d=f-(vec2(wHash(id+7.),wHash(id+13.))-.5)*.4;float r=length(d),e=r-k*.4;
  return d/max(r,.001)*sin(e*55.)*(1.-smoothstep(0.,.07,abs(e)))*(1.-k);}`;
C.roughnessmap_fragment+=`
vec3 wPos=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;
float wLocal=texture2D(uWetMap,wPos.xz/4000.+.5).r; // how much rain has fallen on this spot
#ifdef NO_PUDDLE
float wetSurface=clamp(uWet.x*.82+uWet.z*.35,0.,1.); // truck: stays wet for a while after leaving the rain
#else
float wetSurface=wLocal;
#endif
roughnessFactor=mix(roughnessFactor,max(.18,roughnessFactor*.52),wetSurface);diffuseColor.rgb*=1.-.2*wetSurface;`;
// puddles and ripples go here because the surface normal is known by now
const puddles=`
#ifndef NO_PUDDLE
{vec3 wp=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;
float flatness=smoothstep(.96,.995,inverseTransformDirection(normal,viewMatrix).y);
float pud=flatness*smoothstep(.57,.73,wNoise(wp.xz*.23)*.7+wNoise(wp.xz*.9)*.3)*smoothstep(.25,.8,wLocal);
if(pud>0.){
  vec2 rp=(wRipple(wp.xz*2.3,uWet.y)+wRipple(wp.xz*3.1+17.,uWet.y+.37))*(1.-smoothstep(250.,700.,distance(wp.xz,uRainC)))*(1.-smoothstep(20.,50.,length(vViewPosition)));
  normal=normalize(mix(normal,(viewMatrix*vec4(normalize(vec3(rp.x*.35,1.,rp.y*.35)),0.)).xyz,pud));
  roughnessFactor=mix(roughnessFactor,.06,pud);diffuseColor.rgb*=1.-.35*pud;}}
#endif
`;
C.lights_physical_fragment=puddles+C.lights_physical_fragment.replace(
  'material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );',
  'material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );\n\tmaterial.clearcoat = max( material.clearcoat, wetSurface * 0.55 );\n\tmaterial.clearcoatRoughness = mix( material.clearcoatRoughness, max( 0.08, geometryRoughness ), wetSurface );'
);

export function createRain(scene,heightAt){
  const r=Math.random,V=()=>new THREE.Vector3(),MAX=12000;
  const U={uT:{value:0},uA:{value:0},uPx:{value:900},uCam:{value:V()},uCol:{value:new THREE.Color()},
    uHead:{value:V()},uFwd:{value:V()},uLamp:{value:0}};
  const setPx=(re,s,cam)=>{const t=re.getRenderTarget();U.uPx.value=(t?t.height:re.domElement.height)*cam.projectionMatrix.elements[5]*.5;};

  // falling rain: motion-blurred quads, slanted by wind AND camera speed
  const g=new THREE.InstancedBufferGeometry(),seeds=new Float32Array(MAX*4);
  for(let i=0;i<MAX;i++)seeds.set([r()*50,r()*30,r()*50,r()],i*4);
  g.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0, 1,0,0, -1,1,0, 1,1,0],3));g.setIndex([0,1,2,2,1,3]);
  g.setAttribute('p',new THREE.InstancedBufferAttribute(seeds,4));
  const drops=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`attribute vec4 p;uniform float uT,uPx,uLamp;uniform vec3 uCam,uHead,uFwd;varying float vA,vL;varying vec2 vQ;
void main(){float sp=14.+p.w*6.,ph=p.z*.05,k=uT*.8+ph;vec3 box=vec3(50,30,50);
vec3 q=p.xyz+vec3(uT*9.-5.*cos(k),-uT*sp,uT*2.);
vec3 w=mod(q-cameraPosition+box*.5,box)-box*.5+cameraPosition;
vec3 vel=vec3(9.+4.*sin(k),-sp,2.)-uCam;
vec4 a=viewMatrix*vec4(w,1.),b=viewMatrix*vec4(w-vel*(.018+p.w*.012),1.),mv=mix(a,b,position.y);
vec2 d=a.xy/max(-a.z,.3)-b.xy/max(-b.z,.3),side=normalize(vec2(-d.y,d.x)+1e-5);
float wide=.007+.006*p.w,hw=max(wide,-mv.z/uPx);mv.xy+=side*position.x*hw;
vA=smoothstep(.8,3.,-a.z)*(1.-smoothstep(16.,25.,-a.z))*(.5+.5*p.w)*sqrt(wide/hw);
vec3 l=w-uHead;float dl=length(l);vL=uLamp*smoothstep(.82,.96,dot(l/dl,uFwd))/(1.+dl*dl*.012);
vQ=position.xy;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform float uA;uniform vec3 uCol;varying float vA,vL;varying vec2 vQ;
void main(){float a=(1.-vQ.x*vQ.x)*smoothstep(0.,.15,vQ.y)*(1.-smoothstep(.4,1.,vQ.y));
gl_FragColor=vec4(uCol+vec3(1.,.9,.7)*vL*1.5,min(a*vA*uA*(1.+vL*2.),1.));}`}));
  drops.frustumCulled=false;drops.renderOrder=2;drops.onBeforeRender=setPx;scene.add(drops);

  // splashes and wheel spray
  const N=2400,pos=new Float32Array(N*3),look=new Float32Array(N*4),list=Array.from({length:N},()=>({v:V(),age:1,life:1,size:0,grav:0,type:0,a:0}));
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(pos,3));sg.setAttribute('look',new THREE.BufferAttribute(look,4));
  const fx=new THREE.Points(sg,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
    vertexShader:'attribute vec4 look;uniform float uPx;varying vec4 vL;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vL=look;vL.y*=smoothstep(1.,4.,-mv.z);gl_PointSize=min(look.x*uPx/-mv.z,128.);gl_Position=projectionMatrix*mv;}',
    fragmentShader:`uniform vec3 uCol;varying vec4 vL;void main(){vec2 c=gl_PointCoord-.5;float t=vL.w,a;
if(vL.z<.5){float u=c.x,v=.18-c.y,x=u/(.12+.34*t),H=.42*sin(3.14*t)*(.35+.65*abs(x));
float ring=1.-smoothstep(0.,.045,abs(length(vec2(u,v*3.2))-.47*t));
float jet=abs(x)<1.?pow(abs(cos(x*8.)),14.)*step(0.,v)*(1.-smoothstep(H*.5,H+.001,v)):0.;a=max(ring*.7,jet);}
else if(vL.z<1.5){float d=length(c)*2.;a=pow(max(1.-d,0.),2.)*(.7+.3*sin(c.x*19.+t*7.)*sin(c.y*23.-t*5.));}
else a=1.-smoothstep(.1,.45,length(c*vec2(2.6,1.)));
a*=vL.y;if(a<.008)discard;gl_FragColor=vec4(uCol*1.1,a);}`}));
  fx.frustumCulled=false;fx.renderOrder=2;fx.onBeforeRender=setPx;scene.add(fx);

  let next=0,soak=0,started=false,top=[],n1=0,n2=0,n3=0;
  const p=V(),vel=V(),last=V(),camV=V(),camLast=V(),look3=V();
  function emit(at,vx,vy,vz,life,size,grav,type,a){const i=next=(next+1)%N,e=list[i];at.toArray(pos,i*3);e.v.set(vx,vy,vz);e.age=0;e.life=life;e.size=size;e.grav=grav;e.type=type;e.a=a;}
  return{
    setVehicle(model){const rig=model.parent;rig.updateMatrixWorld(true);const inv=rig.matrixWorld.clone().invert();top=[];
      model.traverse(m=>{if(!m.isMesh)return;
        for(const x of[].concat(m.material))if(x.defines&&!('NO_PUDDLE'in x.defines)){x.defines.NO_PUDDLE='';x.needsUpdate=true;}
        const P=m.geometry.attributes.position,Nm=m.geometry.attributes.normal;if(!Nm)return;
        const M=inv.clone().multiply(m.matrixWorld),nm=new THREE.Matrix3().getNormalMatrix(M);
        for(let i=0;i<P.count;i+=3){const n=V().fromBufferAttribute(Nm,i).applyMatrix3(nm).normalize(),v=V().fromBufferAttribute(P,i).applyMatrix4(M);if(n.y>.7&&v.y>.3)top.push(v);}});},
    update(dt,time,rig,camera,storm,lamp=0){
      const amt=(1-THREE.MathUtils.smoothstep(Math.hypot(rig.position.x-storm.x,rig.position.z-storm.z),250,700))*storm.amt,step=Math.max(dt,.001);
      if(!started){soak=amt;started=true;camLast.copy(camera.position);last.copy(rig.position);}
      else soak=THREE.MathUtils.clamp(soak+dt*(amt>.1?amt/6:-1/30),0,1);
      wet.set([soak,time,amt]);
      camV.subVectors(camera.position,camLast).divideScalar(step);camLast.copy(camera.position);if(camV.length()>80)camV.set(0,0,0);
      U.uCam.value.lerp(camV,1-Math.exp(-dt*8));
      U.uT.value=time%1000;U.uA.value=Math.sqrt(amt)*.85;U.uLamp.value=lamp;
      if(scene.fog){const c=U.uCol.value.copy(scene.fog.color).multiplyScalar(5).addScalar(.07);c.multiplyScalar(Math.min(1,.6/Math.max(c.r,c.g,c.b)));}
      rig.localToWorld(U.uHead.value.set(0,.3,2.2));U.uFwd.value.set(0,-.06,1).normalize().applyQuaternion(rig.quaternion);
      drops.visible=amt>.01;g.instanceCount=Math.round(MAX*Math.min(1,.25+.75*amt));
      vel.subVectors(rig.position,last).divideScalar(step);last.copy(rig.position);const sp=Math.min(vel.length(),50);
      camera.getWorldDirection(look3);
      for(n1+=dt*600*amt;n1>=1;n1--){const x=camera.position.x+look3.x*14+(r()-.5)*30,z=camera.position.z+look3.z*14+(r()-.5)*30;p.set(x,heightAt(x,z)+.07,z);
        emit(p,0,0,0,.18+r()*.1,.16+r()*.16,0,0,.4);if(r()<.35)emit(p,(r()-.5)*1.2,1+r(),(r()-.5)*1.2,.2,.04,9,2,.35);}
      if(!top.length)n2=0;
      for(n2+=dt*300*amt;n2>=1&&top.length;n2--){p.copy(top[r()*top.length|0]);rig.localToWorld(p);
        emit(p,vel.x,vel.y,vel.z,.12,.09+r()*.08,0,0,.45);if(r()<.4)emit(p,vel.x*.8+(r()-.5)*1.5,1+r(),vel.z*.8+(r()-.5)*1.5,.22,.035,9,2,.4);}
      for(n3+=dt*soak*sp*14;n3>=1;n3--){rig.localToWorld(p.set((r()<.5?-1.15:1.15)+(r()-.5)*.3,-.65,-2.1));
        emit(p,vel.x*.4+(r()-.5)*2,.5+r()*sp*.06,vel.z*.4+(r()-.5)*2,.4+r()*.5,.35+r()*.3,1.5,1,.09);
        if(r()<.5)emit(p,vel.x*.5+(r()-.5)*3,1.5+r()*2,vel.z*.5+(r()-.5)*3,.3,.05,9,2,.35);}
      list.forEach((e,i)=>{e.age+=dt;const k=i*3,t=e.age/e.life,on=t<1;if(on){if(e.type===1)e.v.multiplyScalar(Math.exp(-dt*2));e.v.y-=e.grav*dt;pos[k]+=e.v.x*dt;pos[k+1]+=e.v.y*dt;pos[k+2]+=e.v.z*dt;}
        const q=i*4;look[q]=on?e.size*(e.type===1?1+2.5*t:1):0;look[q+1]=on?e.a*(1-t):0;look[q+2]=e.type;look[q+3]=t;});
      sg.attributes.position.needsUpdate=sg.attributes.look.needsUpdate=true;}};
}