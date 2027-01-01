import * as THREE from 'three';
const wet=new Float32Array(3),C=THREE.ShaderChunk;
for(const k of['standard','physical'])THREE.ShaderLib[k].uniforms.uWet={value:wet};
C.roughnessmap_pars_fragment+='\nuniform vec3 uWet;';
C.roughnessmap_fragment+='\nfloat wetSurface=clamp(uWet.x*.82+uWet.z*.35,0.,1.);roughnessFactor=mix(roughnessFactor,max(.18,roughnessFactor*.52),wetSurface);diffuseColor.rgb*=1.-.2*wetSurface;';
C.lights_physical_fragment=C.lights_physical_fragment.replace(
  'material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );',
  'material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );\n\tmaterial.clearcoat = max( material.clearcoat, wetSurface * 0.55 );\n\tmaterial.clearcoatRoughness = mix( material.clearcoatRoughness, max( 0.08, geometryRoughness ), wetSurface );'
);
export function createRain(scene,heightAt){
  const r=Math.random,U={uT:{value:0},uA:{value:0}},pts=[];
  for(let i=0;i<9000;i++){const x=r()*70,y=r()*40,z=r()*70,s=r();pts.push(x,y,z,s,x,y,z,s);}
  const g=new THREE.BufferGeometry();g.setAttribute('p',new THREE.Float32BufferAttribute(pts,4));g.setDrawRange(0,18000);g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(54000),3));
  const drops=new THREE.LineSegments(g,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
    vertexShader:`attribute vec4 p;uniform float uT;varying float vA;void main(){float sp=28.+p.w*16.,gx=7.+4.*sin(uT*.8+p.z*.05);
vec3 q=p.xyz+vec3(uT*9.,-uT*sp,uT*2.);vec3 w=mod(q-cameraPosition+vec3(35,20,35),vec3(70,40,70))-vec3(35,20,35)+cameraPosition;
float tail=float(gl_VertexID%2);w+=vec3(-gx,sp,-2.)*tail*(.018+p.w*.02);
vec4 mv=viewMatrix*vec4(w,1.);vA=(1.-tail)*smoothstep(1.,6.,-mv.z)*(1.-smoothstep(20.,40.,-mv.z))*(.4+p.w*.6);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:'uniform float uA;varying float vA;void main(){gl_FragColor=vec4(.5,.58,.7,uA*vA);}'}));
  drops.frustumCulled=false;drops.renderOrder=2;scene.add(drops);
  const N=2400,pos=new Float32Array(N*3),look=new Float32Array(N*4),list=Array.from({length:N},()=>({v:new THREE.Vector3(),age:1,life:1,size:0,grav:0,type:0,a:0}));
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(pos,3));sg.setAttribute('look',new THREE.BufferAttribute(look,4));
  const fx=new THREE.Points(sg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'attribute vec4 look;varying vec4 vL;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vL=look;vL.y*=smoothstep(1.,4.,-mv.z);gl_PointSize=min(look.x*800./-mv.z,90.);gl_Position=projectionMatrix*mv;}',
    fragmentShader:`varying vec4 vL;void main(){vec2 c=gl_PointCoord-.5;float t=vL.w,a;
if(vL.z<.5){float u=c.x,v=.18-c.y,x=u/(.12+.34*t),H=.42*sin(3.14*t)*(.35+.65*abs(x));
float ring=smoothstep(.045,0.,abs(length(vec2(u,v*3.2))-.47*t));
float jet=abs(x)<1.?pow(abs(cos(x*8.)),14.)*step(0.,v)*(1.-smoothstep(H*.5,H+.001,v)):0.;a=max(ring*.7,jet);}
else if(vL.z<1.5){float d=length(c)*2.;a=pow(max(1.-d,0.),2.)*(.7+.3*sin(c.x*19.+t*7.)*sin(c.y*23.-t*5.));}
else a=smoothstep(.45,.1,length(c*vec2(2.6,1.)));
a*=vL.y;if(a<.008)discard;gl_FragColor=vec4(.52,.58,.66,a);}`}));
  fx.frustumCulled=false;fx.renderOrder=2;scene.add(fx);
  let next=0,soak=0,started=false,top=[],n1=0,n2=0,n3=0;const p=new THREE.Vector3(),vel=new THREE.Vector3(),last=new THREE.Vector3();
  function emit(at,vx,vy,vz,life,size,grav,type,a){const i=next=(next+1)%N,e=list[i];at.toArray(pos,i*3);e.v.set(vx,vy,vz);e.age=0;e.life=life;e.size=size;e.grav=grav;e.type=type;e.a=a;}
  return{
    setVehicle(model){const rig=model.parent;rig.updateMatrixWorld(true);const inv=rig.matrixWorld.clone().invert();top=[];
      model.traverse(m=>{if(!m.isMesh)return;const P=m.geometry.attributes.position,Nm=m.geometry.attributes.normal;if(!Nm)return;
        const M=inv.clone().multiply(m.matrixWorld),nm=new THREE.Matrix3().getNormalMatrix(M);
        for(let i=0;i<P.count;i+=3){const n=new THREE.Vector3().fromBufferAttribute(Nm,i).applyMatrix3(nm).normalize(),v=new THREE.Vector3().fromBufferAttribute(P,i).applyMatrix4(M);if(n.y>.7&&v.y>.3)top.push(v);}});},
    update(dt,time,rig,camera,storm){const amt=(1-THREE.MathUtils.smoothstep(Math.hypot(rig.position.x-storm.x,rig.position.z-storm.z),250,700))*storm.amt;
      if(!started){soak=amt;started=true;}else soak=THREE.MathUtils.clamp(soak+dt*(amt>.1?amt/6:-1/30),0,1);wet.set([soak,time,amt]);U.uT.value=time;U.uA.value=amt*.28;drops.visible=amt>.01;
      vel.subVectors(rig.position,last).divideScalar(Math.max(dt,.001));last.copy(rig.position);const sp=Math.min(vel.length(),50);
      for(n1+=dt*600*amt;n1>=1;n1--){const x=camera.position.x+(r()-.5)*30,z=camera.position.z+(r()-.5)*30;p.set(x,heightAt(x,z)+.07,z);
        emit(p,0,0,0,.18+r()*.1,.16+r()*.16,0,0,.4);if(r()<.35)emit(p,(r()-.5)*1.2,1+r(),(r()-.5)*1.2,.2,.04,9,2,.35);}
      for(n2+=dt*300*amt;n2>=1&&top.length;n2--){p.copy(top[r()*top.length|0]);rig.localToWorld(p);
        emit(p,vel.x,vel.y,vel.z,.12,.09+r()*.08,0,0,.45);if(r()<.4)emit(p,vel.x*.8+(r()-.5)*1.5,1+r(),vel.z*.8+(r()-.5)*1.5,.22,.035,9,2,.4);}
      for(n3+=dt*soak*sp*14;n3>=1;n3--){rig.localToWorld(p.set((r()<.5?-1.15:1.15)+(r()-.5)*.3,-.65,-2.1));
        emit(p,vel.x*.4+(r()-.5)*2,.5+r()*sp*.06,vel.z*.4+(r()-.5)*2,.4+r()*.5,.35+r()*.3,1.5,1,.09);
        if(r()<.5)emit(p,vel.x*.5+(r()-.5)*3,1.5+r()*2,vel.z*.5+(r()-.5)*3,.3,.05,9,2,.35);}
      list.forEach((e,i)=>{e.age+=dt;const k=i*3,t=e.age/e.life;if(t<1){if(e.type===1)e.v.multiplyScalar(1-dt*2);e.v.y-=e.grav*dt;pos[k]+=e.v.x*dt;pos[k+1]+=e.v.y*dt;pos[k+2]+=e.v.z*dt;}
        const q=i*4,on=t<1;look[q]=on?e.size*(e.type===1?1+2.5*t:1):0;look[q+1]=on?e.a*(1-t):0;look[q+2]=e.type;look[q+3]=t;});
      sg.attributes.position.needsUpdate=sg.attributes.look.needsUpdate=true;}};
}
