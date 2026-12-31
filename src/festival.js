import * as THREE from 'three';

// All glowing bulbs and sparks use the same soft point shape. One batch per
// setting avoids a light, material, or sprite per window or firework trail.
function lights(capacity,dynamic=false){
  const geometry=new THREE.BufferGeometry();
  const coords=new THREE.BufferAttribute(new Float32Array(capacity*3),3);
  const paint=new THREE.BufferAttribute(new Float32Array(capacity*3),3);
  const radius=new THREE.BufferAttribute(new Float32Array(capacity),1);
  for(const a of [coords,paint,radius])if(dynamic)a.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',coords);geometry.setAttribute('spark',paint);geometry.setAttribute('radius',radius);
  const layer=new THREE.Points(geometry,new THREE.ShaderMaterial({
    depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,
    uniforms:{pixels:{value:1}},
    vertexShader:`
      uniform float pixels;
      attribute float radius;
      attribute vec3 spark;
      varying vec3 tint;
      void main(){
        tint=spark;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(pixels*projectionMatrix[1][1]*radius/gl_Position.w,1.,102.);
      }`,
    fragmentShader:`
      varying vec3 tint;
      void main(){
        vec2 v=gl_PointCoord*2.-1.;
        float r=dot(v,v);
        float glow=exp(-r*4.7)*.34+exp(-r*37.);
        gl_FragColor=vec4(tint*glow+vec3(exp(-r*85.)*.6*dot(tint,vec3(.333))),1.);
      }`
  }));
  layer.renderOrder=8;layer.frustumCulled=false;
  const size=new THREE.Vector2();
  layer.onBeforeRender=renderer=>{layer.material.uniforms.pixels.value=renderer.getDrawingBufferSize(size).y*.5;};
  const palette=new Map();
  let n=0;
  function put(x,y,z,hex,r,gain=1){
    if(n>=capacity)return;
    if(!palette.has(hex))palette.set(hex,new THREE.Color(hex).convertLinearToSRGB());
    const c=palette.get(hex);
    coords.setXYZ(n,x,y,z);radius.setX(n,r);paint.setXYZ(n++,c.r*gain,c.g*gain,c.b*gain);
  }
  function commit(){
    geometry.setDrawRange(0,n);layer.visible=n!==0;n=0;
    coords.needsUpdate=paint.needsUpdate=radius.needsUpdate=true;
  }
  commit();
  return {layer,put,commit};
}

const colors=[0xffb12c,0xff3969,0x39ecff,0xe18cff,0xffda59,0x68ffb8];
const TAU=Math.PI*2, {cos,sin}=Math;
export function makeFestival(scene,space,sound,reduced,reflections){
  const shore=lights(800),sky=lights(6100,true),globe=lights(4400,true);
  scene.add(shore.layer,sky.layer);space.add(globe.layer);
  for(let i=0;i<235;i++){
    const a=i*TAU/235;
    const r=17.47,y=.26+.084*cos(i*.77);
    if(a>.085&&a<.19)continue;
    shore.put(r*sin(a),y,r*cos(a),i%4?0xffba55:0xffedd9,i%4?.38:.72);
  }
  for(const z of [4.7,9.4,14.1])for(let i=0;i<24;i++){
    const f=i/23;
    for(const sign of [-1,1])shore.put(f*4.7,.21+(z===9.4?.35:.235)*sin(Math.PI*f),z+sign*.71,0xffcc68,.39);
  }
  shore.commit();
  const tint=new THREE.Color(),shows=[],skyPos=new THREE.Vector3();
  let timer=0,seq=0,finale=-1,salutes=0;
  function reset(enabled,celebrated=false){
    shore.layer.visible=enabled;shows.length=0;sky.commit();globe.commit();
    timer=.24;seq=0;salutes=celebrated?16:0;finale=celebrated?10:-1;
  }
  function flower(x,y,z,col,r,outer=false,duration=1.55){
    if(shows.length>=14)shows.shift();
    shows.push({x,y,z,col,r,outer,duration,age:0,seed:Math.random()*6.28});
  }
  function illuminate(model,kind){
    model.root.traverse(o=>{
      if(!o.isMesh||!o.material.isMeshStandardMaterial)return;
      const color={bigben:0x492b0d,taipei:0x00564a,burj:0x1c4380,sydney:0x553151,times:0x261628};
      o.material.emissive.setHex(color[kind]);
      o.material.emissiveIntensity=.85;
      // Pick out stone trim, the eight flared 101 tiers, and the silver
      // setbacks. These vertex colours stay with the moving pieces.
      const attr=o.geometry.getAttribute('color');
      if(!attr)return;
      const pos=o.geometry.getAttribute('position');
      for(let i=0;i<attr.count;i++){
        const r=attr.getX(i),g=attr.getY(i),b=attr.getZ(i),y=pos.getY(i);
        if(kind==='taipei'&&g>.49&&r>.2)attr.setXYZ(i,1.8,2.3,1.15);
        if(kind==='burj'&&r>.52)attr.setXYZ(i,1.56,1.95,2.3);
        if(kind==='bigben'&&r>.68&&g>.28)attr.setXYZ(i,r*2.1,g*1.54,b);
        if(kind==='sydney'&&b>.49&&g>.5){
          const factor=.48+.52*Math.min(y,2.);
          attr.setXYZ(i,r*factor*2.4,g*factor*1.58,b*factor*1.35);
        }
      }
    });
  }
  // Streamers issue from the edges of the tiers, never from inside
  // the building. The Burj's three setbacks light up in sequence.
  function windup(b){
    const k=b.kind;
    if(k!=='taipei'&&k!=='burj')return;
    const step=Math.floor(b.age/b.igniteAt*(k==='taipei'?8:12));
    if(step===b.fuse)return;
    b.fuse=step;
    const y=k==='taipei'?2.4+.98*step:.95+step*.97;
    const color=k==='taipei'?(step%2?0xff3541:0xffce43):colors[step%6];
    flower(b.x,y,b.z,color,k==='taipei'?3.6:2.48,false,.73);
    if(step%2===0)sound.play('noise',3300,550,.18,.15);
  }
  function burst(b){
    const c=colors[b.order%6];
    flower(b.x,b.height*.93,b.z,c,3.5,false,1.08);
    if(b.kind==='sydney')for(const s of [-1,1])flower(b.x+s*2.1,b.height*.76,b.z,0xffbb42,2.5,false,1.22);
    sound.boom();
  }
  // Reuse each car's pose, including its pitch on the three arched bridges.
  const bulb=new THREE.Vector3(),sides=[-1,1];
  function traffic(cars){
    for(const {mesh} of cars)for(const side of sides){
      bulb.set(.089*side,.146,.334).applyQuaternion(mesh.quaternion).add(mesh.position);
      sky.put(bulb.x,bulb.y,bulb.z,0xffe69c,.34,1.38);
      bulb.set(.095*side,.147,-.33).applyQuaternion(mesh.quaternion).add(mesh.position);
      sky.put(bulb.x,bulb.y,bulb.z,0xff2711,.255,.98);
    }
  }
  function update(dt,camera,inOrbit,satellites,cars){
    if(!inOrbit)traffic(cars);
    timer-=dt;
    if(timer<=0&&!inOrbit&&!reduced){
      // Place distant blooms behind the skyline, even as the island rotates.
      const x=[-.49,.52,-.52,.43,-.36,.55][seq%6];
      const y=[.63,.63,.68,.55,.66,.53][seq%6];
      const d=camera.position.length()+22;
      const portrait=camera.aspect<.88;
      skyPos.set(portrait?x*1.08:x,portrait?y-.314:y,0).unproject(camera).sub(camera.position).normalize().multiplyScalar(d).add(camera.position);
      if(skyPos.y>0)flower(skyPos.x,skyPos.y,skyPos.z,colors[seq%6],(.084+.016*(seq%3))*d*(portrait?.74:1),false,2.15);
      timer=seq%2?1.52:.72;seq++;
    }
    if(inOrbit&&finale<0&&satellites.filter(b=>b.hero).length===5)finale=0;
    if(inOrbit&&finale>=0)finale+=dt;
    if(inOrbit&&finale>=0&&salutes<(reduced?3:16)){
      if(finale>.52+salutes*(reduced?.75:.34)){
        const a=salutes*2.4+.31;
        flower(8.04*cos(a),7.65*sin(a),1.2,colors[salutes%6],reduced?2.1:3.95,true);
        if(salutes%2===0)sound.boom();salutes++;
      }
    }
    for(const r of reflections)r.set(0,0,0,0);
    let reflection=0;
    for(let k=shows.length-1;k>=0;k--){
      const b=shows[k];b.age+=dt;
      if(b.age>b.duration){shows.splice(k,1);continue;}
      if(b.outer!==inOrbit)continue;
      const batch=b.outer?globe:sky;
      const t=b.age/b.duration, fade=Math.min(1,2.2*(1-t));
      if(!inOrbit&&reflection<3&&b.r>=2.5){
        const u=skyPos.set(b.x,b.y,b.z).project(camera).x;
        tint.setHex(b.col).multiplyScalar(fade*.72);
        reflections[reflection++].set(u,tint.r,tint.g,tint.b);
      }
      const tier=b.duration<1;
      const count=reduced?16:tier?28:92;
      const f=1.08*b.r*(1-Math.exp(-4*t));
      batch.put(b.x,b.y,b.z,b.col,b.r*1.2,Math.exp(-t*14)*2);
      for(let i=0;i<count;i++){
        const a=2.399963*i+b.seed,vy=tier?.17+.42*sin(i*8.4):1-2*(i+.5)/count;
        const r=Math.sqrt(1-vy*vy),vx=r*cos(a),vz=r*sin(a);
        const speed=i%7?.97+.059*sin(i*47.2):.59;
        const gain=(.78+.28*sin(a*29+t*18))*fade;
        for(let j=0;j<(reduced?1:7);j++){
          const v=(tier?.84:0)+f*speed*(1-(tier?.064:.033)*j);
          const drop=b.r*(tier?.27:.46)*t*t*(1-j*.054);
          batch.put(b.x+vx*v,b.y+vy*v-drop,b.z+vz*v,i%7?b.col:0xffe5a1,
            b.r*(tier?(j===0?.19:.122):j===0?.092:.06),gain*(j===0?1.68:1-j*.12));
        }
      }
    }
    sky.commit();globe.commit();
  }
  reset(false);
  return {reset,illuminate,windup,burst,update,
    get cheering(){return finale>.52&&finale<5.55;},
    get celebrated(){return salutes>0;}
  };
}
