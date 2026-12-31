import * as THREE from 'three';
import { makeIsland } from './island.js';
import { makeBlock, makeLot } from './blocks.js';
import { makeHero } from './heroes.js';
import { midnightHeroes } from './midnight.js';
import { makeFestival } from './festival.js';
import { makeSea } from './sea.js';
import { makeEffects } from './effects.js';

const {sin,cos,exp,PI}=Math, clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>1+(x-1)**2*(2.7*(x-1)+1.7);
const shuffle=(arr,rng)=>{
  for(let i=arr.length-1;i>0;i--){
    const k=Math.floor(rng()*(i+1)); [arr[k],arr[i]]=[arr[i],arr[k]];
  }
  return arr;
};
const sites=[];
for(let i=0;i<6;i++) for(let j=0;j<6;j++){
  if((i===0||i===5)&&(j===0||j===5)||i===3&&j>=3||i===2&&j===5)continue;
  sites.push([i,j]);
}
const heroSlots=[[0,3],[2,4],[3,2],[4,3],[4,1]];
const original=['pisa','eiffel','gherkin','burj','taipei'];
const newYear=['bigben','sydney','times','burj','taipei'];
const padY=.071;

export function createCity(noise,sound,space,reduced){
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(31,16/9,.4,280);
  scene.fog=new THREE.FogExp2(0xd1e6f5,.0041);
  const sky=new THREE.HemisphereLight(0xf4faff,0xc1daff,1.72);
  const sun=new THREE.DirectionalLight(0xffecd2,2.43);
  sun.position.set(-24,34,12);
  sun.castShadow=true;
  const sh=sun.shadow;
  sh.mapSize.set(2048,2048);
  Object.assign(sh.camera,{left:-23,right:23,bottom:-23,top:23,near:1,far:86});
  sh.camera.updateProjectionMatrix();
  sh.normalBias=.026;sh.bias=-.00014;sh.radius=2.1;
  const rim=new THREE.DirectionalLight(0xd6ebff,.45);rim.position.set(5,8,-8);
  const sea=makeSea(noise),fx=makeEffects();
  const show=makeFestival(scene,space.scene,sound,reduced,sea.reflections);
  const island=makeIsland();
  let midnight,roster,contentSeed;
  scene.add(sky,sun,rim,sea.root,island.root,fx.root);
  const list=[],satellites=[];
  let layout=[],shake=0,launchCount=0,clock=0;
  
  const dispose=o=>{
    const resources=new Set();
    o.traverse(n=>{
      if(n.isInstancedMesh)resources.add(n);
      if(n.geometry)resources.add(n.geometry);
      if(!n.material)return;
      for(const m of [].concat(n.material)){
        resources.add(m);
        for(const t of Object.values(m))if(t?.isTexture)resources.add(t);
      }
    });
    resources.forEach(r=>r.dispose());
    o.removeFromParent();
  };

  // Keep small session snapshots instead of holding two cities in GPU memory.
  // A flight finishes off-screen if the player changes islands during liftoff.
  function snapshot(){
    const slots=list.filter(b=>b.state==='flying'||b.state==='orbit')
      .sort((a,b)=>a.order-b.order).map(b=>b.slot);
    return {slots,layout:[...layout],contentSeed,celebrated:show.celebrated};
  }
  function build(first=false,night=false,resume=null){
    if(midnight!==night){
      midnight=night;roster=night?newYear:original;
      sea.setNight(night);
      scene.fog.color.setHex(midnight?0x243067:0xd1e6f5);
      sky.color.setHex(midnight?0x8ca9ff:0xf4faff);
      sky.groundColor.setHex(midnight?0x9862a2:0xc1daff);
      sky.intensity=midnight?.86:1.72;
      sun.color.setHex(midnight?0xa3c5ff:0xffecd2);sun.intensity=midnight?1.28:2.43;
      rim.color.setHex(midnight?0xffac74:0xd6ebff);rim.intensity=midnight?1.42:.45;
    }
    show.reset(midnight,resume?.celebrated);
    for(const b of list){
      dispose(b.root);dispose(b.lot.root);
      if(b.satellite)b.satellite.removeFromParent();
    }
    list.length=satellites.length=0;
    fx.clear();shake=launchCount=0;
    let seed=first?72891:Math.random()*4294967296|0;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
    if(first){
      layout=resume?.layout??[...roster];
      seed=resume?.contentSeed??seed;
    }else{
      const old=layout;
      do layout=shuffle([...roster],rand);while(layout.some((k,i)=>k===old[i]));
    }
    contentSeed=seed;
    const gags=shuffle(Array.from({length:23},(_,i)=>['wings','boosters','rotor'][i%3]),rand);
    const props=shuffle(Array.from({length:28},(_,i)=>['flower','rent','pigeon','smoke'][i%4]),rand);
    let k=0;
    for(const [i,j] of sites){
      const hero=heroSlots.findIndex(([a,b])=>i===a&&j===b);
      const x=+(4.7*(i-2.5)).toFixed(2),z=+(4.7*(j-2.5)).toFixed(2);
      const h=j>=4 || (i>=4&&j>1) ? 1.74+rand()*1.53 :
          j<=1 ? 2.49+rand()*3.25 : 2.2+rand()*2.22;
      const kind=hero<0?gags[k]:layout[hero];
      const lot=makeLot(list.length,props[list.length],rand);
      const maker=midnightHeroes[kind];
      const model=hero<0?makeBlock(k++,h,kind,rand,midnight):maker?maker():makeHero(kind);
      const preflight=maker?(model.igniteAt??1):midnight&&hero>=0?1.55:0;
      if(midnight&&hero>=0)show.illuminate(model,kind);
      // The bottom of the Burj's lift shaft must stay hidden under the
      // pavement. From a low camera angle it can otherwise pierce the quay.
      if(model.shaft)model.shaft.traverse(o=>{
        if(!o.isMesh)return;
        o.material.clippingPlanes=[new THREE.Plane(new THREE.Vector3(0,1,0),-padY)];
        o.material.clipShadows=true;
      });
      const b={...model,preflight,x,z,kind,hero:hero>=0,lot,slot:list.length,prop:props[list.length],
        state:first||reduced?'ready':'drop',start:clock+rand()*.28,age:0};
      list.push(b);
      lot.root.position.set(x,0,z);lot.ashes.visible=false;
      if(model.stages)b.original=model.stages.map(s=>s.position.y);
      model.root.position.set(x,b.state==='drop'?18:padY,z);
      model.root.traverse(n=>{if(n.isMesh)n.userData.building=b.slot;});
      model.deploy(0);
      scene.add(lot.root,model.root);
    }
    for(const slot of resume?.slots??[]){
      const b=list[slot];
      b.order=launchCount++;b.deploy(1);
      b.lot.ashes.visible=true;
      b.cleared=clock-2;
      arrive(b);b.arrived=clock-1;
    }
    return list;
  }
  function aim(angle,elev,zoom,transition=0){
    const aspect=camera.aspect;
    const wide=Math.min(1,aspect/1.52);
    const fov=31+Math.max(0,1-wide)*25;
    camera.fov=fov;
    const tangent=Math.tan(fov*PI/360);
    const distance=Math.max(15.98/tangent,20.9/(tangent*aspect)+3.55)/zoom;
    const radius=distance*(1+transition*2.4);
    const portrait=Math.max(0,1-aspect/1.12);
    const tilt=elev+.235*portrait+transition*.95;
    const r=radius*cos(tilt),dy=shake*(Math.random()-.5),dx=shake*(Math.random()-.5);
    const target=1.53+1.16*(zoom-1)+portrait*.85;
    camera.position.set(r*sin(angle)+dx,target+radius*sin(tilt)+dy,r*cos(angle));
    camera.lookAt(dx,target+dy,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    sea.update(camera,clock,elev,transition);
  }
  function launch(b){
    if(!b||b.state!=='ready')return false;
    b.state='flying'; b.age=0; b.igniteAt=b.preflight||(b.kind==='rotor'?.65:.25);
    b.order=launchCount++;
    sound.tap(b.kind);
    if(!reduced&&navigator.vibrate&&navigator.userActivation?.isActive)navigator.vibrate(15);
    return true;
  }
  function arrive(b){
    b.state='orbit';
    if(b.shaft)b.shaft.visible=false;
    if(b.stages)b.stages.forEach((s,i)=>{
      s.visible=true;s.position.set(0,b.original[i],0);s.rotation.set(0,0,0);s.scale.setScalar(1);
    });
    b.satellite=new THREE.Group();
    b.satellite.add(b.root);
    b.root.position.set(0,-b.height*.5,0);
    b.root.rotation.set(0,0,0);b.root.scale.setScalar(1);
    b.index=b.order;
    b.arrived=clock;
    b.size=Math.min(.65,(b.hero?3.82:2.66)/b.height);
    space.scene.add(b.satellite);
    satellites.push(b);
    if(satellites.length===28)onclear();
  }
  let onclear=()=>{};
  function blast(b,dt){
    const {root,kind,x,z,hero,jets,rotor,shaft,stages}=b;
    b.age+=dt;
    const age=b.age, flight=age-b.igniteAt;
    const f=clamp(age/.25),flex=sin(f*PI*.77);
    if(rotor)rotor.rotation.y=age*57;
    if(flight<0){
      const jitter=reduced?0:.042*(1-.5*f)*(b.preflight?clamp(1+flight*4):1);
      root.position.set(x+sin(age*115)*jitter,padY+(rotor&&f===1?(age-.25)*.61:0),z+cos(age*119)*jitter);
      b.deploy(b.preflight?clamp(age/b.igniteAt):ease(clamp(age/.206)));
      if(midnight&&hero)show.windup(b);
      if(kind==='eiffel')root.scale.set(1+.086*flex,1-.228*flex,1+.086*flex);
      if(kind==='gherkin')root.scale.set(1+.245*flex,1-.077*flex,1+.245*flex);
      return;
    }
    if(!b.fired){
      b.fired=true; b.deploy(1);root.scale.setScalar(1);
      shake=reduced?0:Math.max(shake,hero?.215:.117);
      sound.launch(kind);
      if(midnight&&hero)show.burst(b);
      if(shaft)shaft.visible=true;
      if(kind==='eiffel')for(const [dx,dz] of jets)fx.ignite(x+dx,.1,z+dz,kind,.69);
      else fx.ignite(x,.1,z,kind);
    }
    const u=flight;
    let rise=1.7*u+3*u*u+2.17*u*u*u+(rotor?.24:0);
    if(kind==='gherkin')rise=6.4*u+10.5*u*u;
    if(kind==='eiffel')rise=3*u+6.8*u*u+2*u*u*u;
    if(shaft)rise=u<=3?1.62*u+.6823*u*u:11+5.72*(u-3)+22*(u-3)**2;
    let dx=0,dz=0,jetY=rise;
    if(kind==='pisa'){
      const a=u*10.6;const r=1.65*clamp(u*2.1);
      dx=-r*sin(a);dz=r*cos(a);
      rise=1.23*u+2.77*u*u+1.69*u*u*u;
      root.rotation.set(.12*sin(a),-.77*a,.11*cos(a));jetY=rise;
    }
    root.position.set(x+dx,padY+rise,z+dz);
    if(shaft)jetY=rise-11;
    if(!b.cleared&&jetY>.32){
      b.cleared=clock;b.lot.ashes.visible=true;sound.plop();
    }
    if(stages){
      for(let j=0;j<3;j++){
        const stage=stages[j],t=u-[.61,.88,1.11][j];
        if(t<=0)break;
        const offset=b.original[j];
        jetY=rise+(b.original[j+1]??3.8);
        if(!stage.userData.spent){
          stage.userData.spent=true;
          const start=u-t;
          stage.userData.release=1.7*start+3*start*start+2.17*start**3;
          fx.ignite(x,stage.userData.release+offset,z,'stage',.61);
        }
        stage.position.set(t*(j%2?-1:1)*1.8,offset+stage.userData.release-rise+1.6*t-3.8*t*t,.63*t);
        stage.rotation.z=t*(j%2?-1:1)*.84;
        stage.scale.setScalar(Math.max(.001,1-(t/.88)**3));
        stage.visible=t<.88;
      }
    }
    if(rise>46){arrive(b);return;}
    if(jetY>0){
      if(!jets.length)fx.jet(x+dx,padY+jetY,z+dz,kind,1,u,dt);
      for(const [jx,jz] of jets)fx.jet(x+dx+jx,padY+jetY,z+dz+jz,kind,kind==='eiffel'?.76:jx?.52:hero?1.09:1,u,dt);
    }
  }
  function step(dt,lang,inOrbit=false){
    clock+=dt;shake*=exp(-12*dt);
    island.update(clock,dt);
    for(const b of list){
      if(b.state==='drop'){
        const u=clamp((clock-b.start)/.56);
        b.root.position.y=padY+(u<.68?18*(1-(u/.68)**2):.79*sin((u-.68)/.32*PI));
        if(u>=1){b.root.position.y=padY;b.state='ready';}
      }else if(b.state==='flying')blast(b,dt);
      if(b.cleared){
        b.lot.ashes.scale.y=ease(clamp((clock-b.cleared)/.34));
        b.lot.update(clock,lang);
      }
    }
    fx.update(dt,camera);
    if(midnight)show.update(dt,camera,inOrbit,satellites,island.cars);
  }
  return {scene, camera, list,satellites, build, snapshot, aim, launch, step,
    set onClear(fn){onclear=fn;}, get time(){return clock;},get cheering(){return show.cheering;}};
}
