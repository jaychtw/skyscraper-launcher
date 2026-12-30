import * as THREE from 'three';

const rnd=Math.random, tau=Math.PI*2;

function sprite(kind) {
  const el=document.createElement('canvas');el.width=el.height=128;
  const ctx=el.getContext('2d');
  const fill=(x,y,r,stops)=>{
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    for(const [pos,col] of stops)g.addColorStop(pos,col);
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  };
  if(kind==='puff'){
    ctx.beginPath();ctx.arc(64,64,61,0,tau);
    ctx.clip();
    fill(64,64,61,[[0,'#fff'],[.6,'#fff'],[.92,'rgba(253,252,255,.85)'],[1,'rgba(255,254,255,0)']]);
    ctx.globalCompositeOperation='source-atop';
    fill(43,35,97,[[0,'#fffef7'],[.40,'#f7f4ee'],[.77,'#d7d3d1'],[.93,'#bfbcc1'],[1,'#dad7d7']]);
  }else if(kind==='bubble'){
    fill(64,64,62,[[0,'rgba(209,255,255,.1)'],[.67,'rgba(152,255,255,.24)'],[.89,'rgba(228,176,255,.51)'],[.94,'#fff'],[1,'transparent']]);
    ctx.lineCap='round';
    for(const [a,b,r,w,col] of [[3.64,4.39,46,9,'#fff'],[.82,1.6,50,6,'#fff697'],[2,2.58,49,4,'#ffa7ee']]){
      ctx.beginPath();ctx.arc(64,64,r,a,b);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke();
    }
  }else{
    fill(64,64,64,[[0,'#ffffea'],[.2,'rgba(255,239,151,.88)'],[.44,'rgba(255,154,47,.45)'],[1,'rgba(251,119,37,0)']]);
  }
  const tex=new THREE.CanvasTexture(el);tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}
function cone(){
  const points=[],colors=[];
  const rows=[[0,.78,0xffbc40],[.15,1,0xfffff4],[.42,.69,0xffffae],[.69,.38,0xffb123],[1,.006,0xff6324]];
  for(let i=1;i<rows.length;i++) for(let j=0;j<12;j++){
    for(const [row,k] of [[i-1,j],[i,j],[i,j+1],[i-1,j],[i,j+1],[i-1,j+1]]){
      const [y,r,col]=rows[row],a=k*tau/12;
      points.push(Math.cos(a)*r,-y,Math.sin(a)*r);colors.push(...new THREE.Color(col).toArray());
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return g;
}
export function makeEffects(){
  const tint=new THREE.Color(0xd4d6dd), root=new THREE.Group(), pools={}, dummy=new THREE.Object3D(),ink=new THREE.Color();
  function pool(type,limit,geometry,surface,order){
    const mesh=new THREE.InstancedMesh(geometry,new THREE.MeshBasicMaterial(surface),limit);
    mesh.frustumCulled=false;mesh.count=0;mesh.renderOrder=order;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh);
    pools[type]={mesh,items:Array.from({length:limit},()=>({life:0})),i:0};
  }
  const flat={transparent:true,depthWrite:false,side:THREE.FrontSide,forceSinglePass:true};
  pool('puff',800,new THREE.PlaneGeometry(1,1),{...flat,map:sprite('puff'),opacity:.88},3);
  pool('bubble',125,new THREE.PlaneGeometry(1,1),{...flat,map:sprite('bubble')},4);
  pool('spark',460,new THREE.OctahedronGeometry(1),{...flat,blending:THREE.AdditiveBlending},6);
  pool('paper',94,new THREE.PlaneGeometry(.7,1.38),{side:THREE.DoubleSide},1);
  pool('core',90,cone(),{side:THREE.DoubleSide,vertexColors:true},2);
  pool('glow',200,new THREE.PlaneGeometry(1,1),{...flat,map:sprite('glow'),blending:THREE.AdditiveBlending,opacity:.86},7);
  const paperColors=[0xfc4675,0xFFC928,0x52f9ef,0xbb65fe,0x62cc5e];
  function emit(type,x,y,z,vx,vy,vz,size,life,gravity=0){
    const p=pools[type], val=p.items[p.i++%p.items.length];
    Object.assign(val,{x,y,z,vx,vy,vz,size,life,ttl:life,gravity,seed:rnd()});
    return val;
  }
  function ignite(x,y,z,kind,scale=1){
    const fizz=kind==='gherkin',count=fizz?58:kind==='eiffel'?11:kind==='burj'?18:38;
    for(let j=0;j<count;j++){
      const a=tau*j/count+rnd()*.21,s=Math.sin(a),c=Math.cos(a),v=.8+rnd()*1.78;
      if(fizz){
        emit('paper',x+s*.68,y+.5,z+c*.68,s*v*1.5,2+rnd()*6,c*v*1.5,.09+rnd()*.15,1.4+rnd()*.93,-7);
        emit('bubble',x+s*.7,y+.43,z+c*.7,s*v*.63,1+rnd()*2.8,c*v*.63,.22+rnd()*.74,1+rnd()*1.68);
      }else{
        emit('puff',x+s*.32,y+.21,z+c*.32,s*v*scale,.32+rnd()*.92,c*v*scale,(.75+rnd()*1.05)*scale,.9+rnd()*.92);
        if(j%2)emit('spark',x,y+.14,z,s*v*2,2+rnd()*3,c*v*2,.033,.41+rnd()*.4,-9);
      }
    }
  }
  function jet(x,y,z,kind,s,age,dt){
    const fizz=kind==='gherkin',spark=kind==='eiffel',corkscrew=kind==='pisa';
    if(!fizz){
      const len=(1.98+rnd()*.63)*s;
      const core=emit('core',x,y+.04,z,0,0,0,.42*s,.02);
      core.len=len;
      emit('glow',x,y-.23*s,z,0,0,0,3.7*s,.02);
      emit('glow',x,y-1.17*s,z,0,0,0,2.4*s,.02);
      if(y<2.1)emit('glow',x,.21,z,0,0,0,3.8*s,.02);
    }
    const count=(spark?106:fizz?38:corkscrew?115:57)*dt, n=Math.floor(count+rnd());
    for(let j=0;j<n;j++){
      const a=tau*rnd(),v=.3+rnd(),dx=v*Math.sin(a),dz=v*Math.cos(a);
      if(fizz){
        emit('bubble',x+dx,y+.15,z+dz,dx,.33+rnd(),dz,.24+rnd()*.9,1.45+rnd());
        if(rnd()<.48)emit('paper',x+dx,y,z+dz,dx*1.7,1.5,dz*1.7,.13+rnd()*.17,1.75,-4);
      }else{
        if(!spark || rnd()<.18){
          const k=corkscrew?.28:.68;
          emit('puff',x+dx*.16,Math.max(.26,y-Math.min(age*4,1.72)*s),z+dz*.16,
               dx*k,.16+rnd()*.52,dz*k,(corkscrew?.59:.86)*(.7+rnd()*.81)*s,corkscrew?1.76:.66+rnd()*.84);
        }
        if(spark||rnd()<.37)emit('spark',x+dx*.22,y,z+dz*.22,dx*2,-4-rnd()*6,dz*2,.038+rnd()*.045,.33+rnd()*.48,-4);
      }
    }
  }
  const batches=Object.entries(pools);
  function update(dt,camera) {
    for(const [type,pool] of batches){
      const {mesh,items}=pool;
      let used=0;
      for(const e of items){
        if(e.life<=0)continue;
        const t=1-e.life/e.ttl;
        const a=e.seed*8.8;
        let size=e.size;
        dummy.position.set(e.x,e.y,e.z);
        dummy.rotation.set(0,0,0);
        if(type==='puff'||type==='bubble'||type==='glow'){
          dummy.quaternion.copy(camera.quaternion);
          if(type!=='glow'){
            size*=Math.min(1,t*5+.41)*Math.min(1,(1-t)*2.1)*(1+.5*t);
            dummy.position.x+=Math.sin(t*6+a)*t*.42;
            if(type==='puff')ink.setRGB(1,.97,.94).lerp(tint,e.seed*.45);
            else ink.setRGB(1,1,1);
            mesh.setColorAt(used,ink);
          }
          dummy.scale.setScalar(size);
        }else if(type==='core'){
          dummy.scale.set(size,e.len,size);e.life=0;
        }else if(type==='paper'){
          dummy.rotation.set(a+t*12,t*19,a+t*6);
          dummy.scale.setScalar(size*Math.min(1,(1-t)*3));
          mesh.setColorAt(used,ink.setHex(paperColors[Math.floor(e.seed*5)]));
        }else{
          size*=1-t;
          dummy.rotation.z=-e.vx/(e.vy||.1);
          dummy.scale.set(size*.58,size*(3+4*e.seed),size*.58);
          mesh.setColorAt(used,ink.setRGB(1,.21+.42*e.seed,.012));
        }
        dummy.updateMatrix();mesh.setMatrixAt(used++,dummy.matrix);
        e.life-=dt;if(type==='glow')e.life=0;
        e.x+=dt*e.vx;e.z+=dt*e.vz;e.y+=dt*e.vy;e.vy+=dt*e.gravity;
        if(e.y<.08&&type!=='paper')e.life=0;
        if(e.y<.12&&type==='paper'){e.y=.12;e.vy=e.vx=e.vz=0;}
      }
      mesh.count=used;
      if(used){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
    }
  }
  return {root,ignite,jet,update,clear(){for(const [,p] of batches){p.mesh.count=0;for(const e of p.items)e.life=0;}}};
}
