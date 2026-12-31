import * as THREE from 'three';
import {noiseTile} from './sea.js';
import {makeSpace} from './space.js';
import {createCity} from './city.js';
import {makeHUD} from './hud.js';
import {Sound} from './sound.js';

const get=id=>document.getElementById(id);
const canvas=get('game'), target=get('target'),coach=get('coach'),wash=get('wash');
const clamp=THREE.MathUtils.clamp;
const storage={
  read(key){try{return localStorage.getItem('skyscraper.'+key)}catch{return null}},
  write(key,value){try{localStorage.setItem('skyscraper.'+key,value)}catch{/* Session preferences still work. */}}
};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const saved=storage.read('language');
const sessions={};
const lastEdition=storage.read('edition');
const s={
  night:lastEdition!=='classic',
  lang:['en','zh'].includes(saved)?saved:(/^zh/i.test(navigator.language)?'zh':'en'),
  count:0,heroes:0,arrivals:0,mute:storage.read('mute')==='yes',level:clamp(Number(storage.read('volume'))||.85,.01,1),
  dragged:storage.read('dragged')==='yes',taught:storage.read('launched')==='yes',
  orbit:false,auto:false,compact:false,cleared:false
};
const hud=makeHUD(s),sound=new Sound();
function init(){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  // Shadows only need to change during launch, rebuilding and animated lot details.
  renderer.shadowMap.autoUpdate=false;
  const noise=noiseTile(),space=makeSpace(noise),city=createCity(noise,sound,space,reduced);
  const camera=city.camera;
  const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),v=new THREE.Vector3();
  const angle0=.425,tilt0=.319;
  let angle=angle0,tilt=tilt0,zoom=1,turn=0,orbZoom=1,transition=0;
  let goal=angle,goalTilt=tilt,goalZoom=1,goalTurn=0,goalOrb=1,autoDelay=0;
  let focus=null,hover=null,mouse=null,pinch=0,levelTimer,last=0,shadowTimer=0;
  let hint=null, lastName='';
  const pointers=new Map(),keys=new Set();
  const list=city.list;
  const pad=new THREE.Plane(new THREE.Vector3(0,1,0),-.072);
  const bridge=t=>t*t*(3-2*t);
  const label=b=>b.hero?hud.strings[b.kind]:hud.strings.block+' '+(b.slot+1);
  const projection=(b,fraction)=>{
    v.set(b.x,b.height*fraction+b.root.position.y,b.z).project(camera);
    return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2};
  };
  function sync(){
    hud.sync();
    get('tap').textContent=hud.strings.tap;
    get('volume').value=String(s.mute?0:Math.round(s.level*100));
    sound.volume(s.mute?0:s.level);
  }
  function shadows(){renderer.shadowMap.needsUpdate=true;shadowTimer=0;}
  function resize(){
    const w=innerWidth,h=innerHeight;if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(3100000/(w*h)));
    renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
    camera.aspect=w/h;city.aim(angle,tilt,zoom);
    hud.resize();shadows();
  }
  function reset(first=false,resume=null){
    sound.reset();focus=hover=mouse=null;cancel();
    s.count=s.heroes=s.arrivals=0;s.cheering=s.auto=s.cleared=s.orbit=s.compact=false;
    if(!first){goal=angle0+Math.round((angle-angle0)/(2*Math.PI))*Math.PI*2;goalTilt=tilt0;goalZoom=goalOrb=1;goalTurn=turn=0;}
    city.build(first,s.night,resume);
    s.celebrated=!!resume?.celebrated;
    if(resume){
      s.count=s.arrivals=city.satellites.length;
      s.heroes=city.satellites.filter(b=>b.hero).length;
      s.compact=s.count>0;
    }
    wash.classList.toggle('midnight',s.night);
    hint=list.find(b=>b.x===7.05&&b.z===7.05);
    shadows();sync();
  }
  function choose(b){
    if(!b||s.orbit||transition>.01||!city.launch(b))return false;
    s.count++;if(b.hero)s.heroes++;
    s.taught=s.compact=true;storage.write('launched','yes');
    focus=hover=null;
    sync();shadows();return true;
  }
  city.onClear=()=>{s.cleared=true;sync();};
  function pick(x,y,touch=false){
    if(s.orbit||transition>.01)return;
    pointer.set(x/innerWidth*2-1,1-y/innerHeight*2);
    ray.setFromCamera(pointer,camera);
    const matches=[];
    for(const b of list){
      if(b.state!=='ready')continue;
      b.root.updateWorldMatrix(true,true);
      b.root.traverseVisible(mesh=>{if(mesh.isMesh)mesh.raycast(ray,matches)});
    }
    if(matches.length){
      const closest=matches.reduce((a,b)=>a.distance<b.distance?a:b);
      return list[closest.object.userData.building];
    }
    // The open arch of the Eiffel tower, narrow spires and exposed pavements
    // also respond. Always give a direct mesh hit priority over this tolerance.
    if(ray.ray.intersectPlane(pad,v)){
      const lot=list.find(b=>b.state==='ready'&&Math.abs(v.x-b.x)<1.73&&Math.abs(v.z-b.z)<1.73);
      if(lot)return lot;
    }
    let nearest,dist=touch?Math.min(20,innerWidth*.04):5;
    for(const b of list){
      if(b.state!=='ready')continue;
      const bot=projection(b,0),top=projection(b,1);
      const u=clamp((y-bot.y)/(top.y-bot.y||1),0,1);
      const d=Math.hypot(x-(bot.x+u*(top.x-bot.x)),y-(bot.y+u*(top.y-bot.y)));
      if(d<dist){nearest=b;dist=d;}
    }
    return nearest;
  }
  function hideHints(){
    if(!s.dragged||!s.compact){
      s.dragged=s.compact=true; storage.write('dragged','yes');hud.draw();
    }
  }
  function rotate(dx,dy){
    if(s.orbit)goalTurn+=dx;
    else {goal+=dx;goalTilt=clamp(goalTilt+dy,.16,1.18);}
    autoDelay=1.65;hideHints();
  }
  function magnify(ratio){
    if(s.orbit)goalOrb=clamp(goalOrb*ratio,.8,1.98);
    else goalZoom=clamp(goalZoom*ratio,.80,Math.min(2.55,Math.max(1.72,1.78/camera.aspect)));
    focus=hover=null;s.compact=true;hud.draw();
  }
  function cancel(){
    pointers.clear();keys.clear();pinch=0;mouse=hover=null;
    canvas.style.cursor='grab';
    if(s.press){s.press=null;hud.draw();}
  }
  const span=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    sound.unlock();hideLevel();
    e.preventDefault();canvas.setPointerCapture(e.pointerId);
    canvas.focus({preventScroll:true});
    focus=hover=mouse=null;
    const x=e.clientX,y=e.clientY;
    pointers.set(e.pointerId,{x,y,bx:x,by:y,drag:false,down:pick(x,y,e.pointerType!=='mouse')});
    if(pointers.size>1){
      for(const p of pointers.values())p.drag=true;
      pinch=span();
    }
  });
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);
    if(!p){
      if(e.pointerType==='mouse'&&!pointers.size){
        mouse={x:e.clientX,y:e.clientY};focus=null;
      }
      return;
    }
    const x=e.clientX,y=e.clientY;
    if(!p.drag&&Math.hypot(x-p.bx,y-p.by)<8)return;
    p.drag=true;
    const dx=x-p.x,dy=y-p.y;p.x=x;p.y=y;
    if(pointers.size>1){
      const d=span();if(pinch>=10&&d>=10)magnify(d/pinch);pinch=d;
    }else{
      rotate(-dx*4.7/Math.min(1250,innerWidth),dy*1.85/innerHeight);
      canvas.style.cursor='grabbing';
    }
  });
  function release(e){
    const p=pointers.get(e.pointerId);
    if(!p)return;
    pointers.delete(e.pointerId);pinch=0;
    if(e.type==='pointerup'&&!p.drag&&Math.hypot(e.clientX-p.bx,e.clientY-p.by)<8){
      choose(p.down);
    }
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    canvas.style.cursor='grab';
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,release);
  canvas.addEventListener('pointerleave',()=>{mouse=hover=null});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
    magnify(Math.exp(clamp(-delta*.00133,-.35,.35)));
  },{passive:false});

  function cycle(dir){
    const choices=list.filter(b=>b.state==='ready');
    if(!choices.length||s.orbit)return;
    const i=focus?choices.indexOf(focus):(dir>0?-1:0);
    focus=choices[(i+dir+choices.length)%choices.length];mouse=hover=null;
    get('status').textContent=label(focus);
    s.compact=true;hud.draw();
  }
  canvas.addEventListener('keydown',e=>{
    const k=e.key.toLowerCase();
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(['arrowleft','arrowright','arrowup','arrowdown','a','d','w','s','+','=','-','enter',' ','escape'].includes(k))e.preventDefault();
    else return;
    sound.unlock();
    if(k==='arrowleft'||k==='arrowright')cycle(k==='arrowleft'?-1:1);
    else if(k==='enter'||k===' '){
      if(!e.repeat){if(!focus)cycle(1);const b=focus;if(choose(b))cycle(1);}
    }else if(k==='escape')focus=null;
    else if(k==='+'||k==='='||k==='-')magnify(k==='-'?1/1.12:1.12);
    else keys.add(k);
  });
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('blur',()=>{focus=null;keys.clear()});
  function showLevel(){
    clearTimeout(levelTimer);get('level').hidden=false;
    levelTimer=setTimeout(()=>{if(document.activeElement!==get('volume'))hideLevel()},2600);
  }
  function hideLevel(){clearTimeout(levelTimer);get('level').hidden=true;}
  const volume=get('volume');
  volume.addEventListener('input',()=>{
    sound.unlock();const n=Number(volume.value)*.01;
    s.mute=n===0;if(n)s.level=n;
    storage.write('volume',s.level);storage.write('mute',s.mute?'yes':'no');
    showLevel();sync();
  });
  volume.addEventListener('change',()=>sound.click());
  volume.addEventListener('blur',hideLevel);
  get('sound').addEventListener('focus',showLevel);
  get('sound').addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')showLevel()});
  get('level').addEventListener('pointerenter',()=>clearTimeout(levelTimer));
  get('level').addEventListener('pointerleave',showLevel);
  for(const id of ['rebuild','rotate','orbit','lang','sound','edition']){
    const el=get(id);
    el.addEventListener('pointerenter',()=>{s.hover=id;hud.draw()});
    el.addEventListener('pointerleave',()=>{s.hover=s.press=null;hud.draw()});
    el.addEventListener('pointerdown',()=>{s.press=id;hud.draw()});
    el.addEventListener('pointerup',()=>{s.press=null;hud.draw()});
    el.addEventListener('pointercancel',()=>{s.press=null;hud.draw()});
    el.addEventListener('click',()=>{
      sound.unlock();if(id!=='sound')hideLevel();
      if(id==='edition'){
        sessions[s.night]=city.snapshot();
        s.night=!s.night;
        storage.write('edition',s.night?'midnight':'classic');
        transition=turn=goalTurn=0;angle=goal=angle0;tilt=goalTilt=tilt0;
        orbZoom=goalOrb=zoom=goalZoom=1;
        reset(true,sessions[s.night]);
      }
      if(id==='rebuild')reset();
      if(id==='lang'){
        s.lang=s.lang==='en'?'zh':'en';storage.write('language',s.lang);
      }
      if(id==='rotate'){s.auto=!s.auto;autoDelay=0;s.compact=true;}
      if(id==='sound'){s.mute=!s.mute;storage.write('mute',s.mute?'yes':'no');showLevel();}
      if(id==='orbit'){s.orbit=!s.orbit;focus=hover=mouse=null;cancel();s.compact=true;}
      sync();sound.click();
    });
  }
  function highlights(){
    if(mouse&&!pointers.size){
      hover=pick(mouse.x,mouse.y);
      canvas.style.cursor=hover?'pointer':'grab';
      if(!s.auto)mouse=null;
    }
    const b=focus||hover;
    const show=b&&b.state==='ready'&&!s.orbit&&transition===0;
    if(target.hidden===!!show)target.hidden=!show;
    if(show){
      const p=projection(b,1);
      const name=label(b);if(name!==lastName){target.textContent=name;lastName=name;}
      target.style.left=clamp(p.x,Math.min(100,innerWidth*.24),innerWidth-Math.min(100,innerWidth*.24))+'px';
      target.style.top=clamp(p.y-7,45,innerHeight-84)+'px';
    }
    const hideCoach=!!(s.taught||s.compact||s.orbit||s.auto||s.dragged||focus||hover||s.count||hint.state!=='ready');
    if(hideCoach!==coach.hidden)coach.hidden=hideCoach;
    if(!coach.hidden){
      const p=projection(hint,.78);
      coach.style.left=p.x+'px';coach.style.top=p.y+'px';
    }
  }
  function frame(now){
    const dt=last?Math.min(.067,(now-last)*.001):1/60;last=now;
    if(document.hidden){last=0;requestAnimationFrame(frame);return;}
    if(keys.size){
      const has=k=>Number(keys.has(k));
      rotate((has('d')-has('a'))*dt*1.57,(has('arrowup')+has('w')-has('arrowdown')-has('s'))*dt*.83);
    }
    autoDelay=Math.max(0,autoDelay-dt);
    if(s.auto&&!pointers.size&&!autoDelay){
      if(s.orbit)goalTurn+=dt*.15;else goal+=dt*.156;
    }
    const smooth=reduced?1:1-Math.exp(-dt*15.8);
    angle+=(goal-angle)*smooth;tilt+=(goalTilt-tilt)*smooth;
    zoom+=(goalZoom-zoom)*smooth;turn+=(goalTurn-turn)*smooth;orbZoom+=(goalOrb-orbZoom)*smooth;
    transition=reduced?Number(s.orbit):clamp(transition+(s.orbit?1:-1)*dt*1.12,0,1);
    if(transition<1)city.aim(angle,tilt,zoom,bridge(Math.min(1,transition*2)));
    const alpha=bridge(clamp(1-Math.abs(transition-.5)*3.8,0,1));
    if(wash.style.opacity!==String(alpha))wash.style.opacity=String(alpha);
    const airborne=list.some(b=>b.state==='flying'||b.state==='drop');
    city.step(dt,s.lang,transition>=.5);
    if(s.cheering!==city.cheering){
      s.cheering=city.cheering;
      if(s.cheering)s.celebrated=true;
      hud.sync();
    }
    if(s.arrivals!==city.satellites.length){
      const first=!s.arrivals; s.arrivals=city.satellites.length;
      if(first&&s.orbit)hud.draw();
    }
    if(transition<.5){
      shadowTimer+=dt;
      if(airborne||shadowTimer>.25)shadows();
      renderer.render(city.scene,camera);
    }else{
      space.update(city.satellites,camera.aspect,city.time,turn,orbZoom,bridge((1-transition)*2));
      renderer.render(space.scene,space.camera);
    }
    highlights();requestAnimationFrame(frame);
  }
  window.addEventListener('resize',resize);
  window.addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',()=>{cancel();last=0;if(document.hidden)sound.reset();});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancel();get('problem').hidden=false;});
  canvas.addEventListener('webglcontextrestored',()=>{shadows();get('problem').hidden=true;});
  reset(true);resize();requestAnimationFrame(frame);
}
try{init();}catch(error){get('problem').hidden=false;console.error(error);}
