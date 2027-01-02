import * as THREE from 'three';
export function createAnchorRig(rig){
  const g=new THREE.Group(),S=THREE.MathUtils.smoothstep,w=new THREE.Vector3();rig.add(g);
  const steel=new THREE.MeshStandardMaterial({color:0x23272b,metalness:.6,roughness:.7}),bright=new THREE.MeshStandardMaterial({color:0x8a8f94,metalness:.8,roughness:.4});
  let skirts=[],spikes=[],floor=0,top=0;
  const mesh=(geo,mat,parent)=>{const m=new THREE.Mesh(geo,mat);m.castShadow=m.receiveShadow=true;parent.add(m);return m;};
  return{
    fit(hx,zf,zr,R,hang){for(const o of g.children)o.traverse(m=>m.geometry?.dispose());g.clear();skirts=[];spikes=[];floor=-hang-R;top=-hang+.18;
      const plate=(a,b,x,z)=>{const m=mesh(new THREE.BoxGeometry(a,1,b).translate(0,-.5,0),steel,g);m.position.set(x,top,z);skirts.push(m);};
      for(const x of[-1,1])plate(.07,Math.max(.5,zf-zr-2*R-.15),x*(hx+.22),(zf+zr)/2);
      plate(2*hx,.07,0,zf+R+.18);plate(2*hx,.07,0,zr-R-.18);
      for(const x of[-hx+.38,hx-.38])for(const z of[zf-R-.3,zr+R+.3]){const s=new THREE.Group();s.position.set(x,top,z);g.add(s);spikes.push(s);
        mesh(new THREE.CylinderGeometry(.06,.06,.65,8).translate(0,.62,0),steel,s);mesh(new THREE.ConeGeometry(.095,.32,6).rotateX(Math.PI).translate(0,.16,0),bright,s);
        for(let i=0;i<3;i++)mesh(new THREE.TorusGeometry(.085,.016,4,10).rotateX(1.4),bright,s).position.y=.34+i*.13;}},
    update(dt,p,grinding,ground){g.visible=p>.001;if(!g.visible)return;
      const drop=S(p,0,.35),d=S(p,.3,1);for(const m of skirts)m.scale.y=Math.max(.02,(top-floor-.03)*drop);
      for(const s of spikes){s.position.y=THREE.MathUtils.lerp(top,floor-.3,d)+(grinding?Math.sin(p*900)*.012:0);
        if(grinding){s.rotation.y+=dt*20;if(s.position.y<floor+.05)ground.grind(rig.localToWorld(w.set(s.position.x,floor,s.position.z)));}}}};
}
