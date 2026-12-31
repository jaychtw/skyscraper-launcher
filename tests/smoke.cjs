// Exercise the packaged scripts and Three.js scene graph in Node. The DOM,
// canvas drawing and renderer are test doubles, so this is not a visual test.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(scripts.length,2);
function run(w,h,touch=false,classic=false){
  const nodes={},memory=new Map(),frames=[];
  if(classic)memory.set('skyscraper.edition','classic');
  const noop=()=>{};
  function node(){
    const handlers={},e={
      style:{},classList:{toggle:noop},hidden:true,
      setAttribute(k,v){this[k]=v;},focus(){doc.activeElement=this},
      setPointerCapture:noop,hasPointerCapture:()=>false,
      addEventListener(k,f){(handlers[k]??=[]).push(f)},
      send(type,props={}){for(const fn of handlers[type]||[])fn({type,preventDefault:noop,...props})},
      getContext(){
        const gradient=()=>({addColorStop:noop});
        return new Proxy({canvas:e,measureText:s=>({width:s.length*11}),createLinearGradient:gradient,createRadialGradient:gradient},
          {get:(o,k)=>o[k]??noop});
      }
    };return e;
  }
  for(const m of html.matchAll(/ id="([^"]+)"/g))nodes[m[1]]=node();
  const doc=Object.assign(node(),{hidden:false,createElement:node,createElementNS:node,getElementById:id=>nodes[id],documentElement:node(),fonts:{ready:Promise.resolve()}});
  const g=vm.createContext(Object.assign(node(),{innerWidth:w,innerHeight:h,devicePixelRatio:1,document:doc,
    localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)},navigator:{language:touch?'zh-TW':'en'},
    Path2D:class{},requestAnimationFrame:f=>frames.push(f),matchMedia:()=>({matches:false}),console,setTimeout,clearTimeout}));
  g.window=g.self=g;
  vm.runInContext(scripts[0],g);
  g.THREE.WebGLRenderer=class{
    shadowMap={};setSize(){}setPixelRatio(){}
    render(scene,camera){scene.updateMatrixWorld();camera.updateMatrixWorld()}
  };
  vm.runInContext(scripts[1].replace('reset(true);resize();','window.probe={city,s,pick,projection,choose,hud,get zoom(){return zoom},get angle(){return angle}};reset(true);resize();'),g);
  const t=g.probe, {city,s,pick,projection}=t;
  let time=0;
  function step(n){while(n--){assert.equal(frames.length,1);frames.shift()(time+=1000/60)}}
  function pointer(type,x,y,id=1){nodes.game.send('pointer'+type,{clientX:x,clientY:y,pointerId:id,button:0,pointerType:touch?'touch':'mouse'})}
  const click=id=>nodes[id].send('click');
  step(2);assert.equal(s.lang,touch?'zh':'en');assert.equal(city.list.length,28);
  const arrangement=()=>city.list.filter(b=>b.hero).map(b=>b.kind);
  const first=arrangement();assert.equal(new Set(first).size,5);
  assert.equal(s.night,!classic);
  const expected=classic?['pisa','eiffel','gherkin','burj','taipei']:['sydney','bigben','times','burj','taipei'];
  assert.equal(first.slice().sort().join(),expected.sort().join());
  assert(t.hud.rects.edition.y>t.hud.rects.lang.y+t.hud.rects.lang.h);
  function verifySoles(){
    // A single quad must own the entire y=0 underside. Previously the
    // white wall and the plinth both drew two triangles on that plane.
    for(const b of city.list.filter(b=>!b.hero)){
      const {attributes:{position:p,normal:n,color:c},index}=b.root.children[0].geometry;
      const sole=[];
      for(let i=0;i<index.count;i+=3){
        const face=[index.getX(i),index.getX(i+1),index.getX(i+2)];
        if(face.every(v=>Math.abs(p.getY(v))<.00001))sole.push(...face);
      }
      assert.equal(sole.length,6);
      assert.equal(new Set(sole).size,4);
      for(const v of sole){
        assert.equal(n.getY(v),-1);
        assert(c.getX(v)<.4&&c.getY(v)<.4&&c.getZ(v)<.4);
      }
    }
  }
  verifySoles();
  const a=t.angle;pointer('down',w/2,h/2);pointer('move',w/2+110,h/2+25);pointer('up',w/2+110,h/2+25);step(40);
  assert.notEqual(t.angle,a);assert.equal(s.count,0);assert(s.dragged);
  pointer('down',100,100);pointer('down',200,100,2);pointer('move',240,100,2);pointer('up',240,100,2);pointer('up',100,100);step(20);
  assert(t.zoom>1.25);assert.equal(s.count,0);
  pointer('down',w/2,h/2);pointer('cancel',w/2,h/2);pointer('up',w/2,h/2);assert.equal(s.count,0);
  nodes.game.send('wheel',{deltaY:340,deltaMode:0});step(60);assert(t.zoom<1.15);
  for(let j=0;j<4;j++){
    for(const b of city.list){
      if(b.state!=='ready')continue;
      for(const f of [.5,.84,.23,.07,.95]){
        const {x,y}=projection(b,f);
        if(x<0||y<0||x>=w||y>=h||pick(x,y,touch)!==b)continue;
        pointer('down',x,y);pointer('up',x,y);break;
      }
    }
    step(2);
  }
  assert.equal(s.count,28);assert.equal(s.heroes,5);
  click('lang');click('orbit');
  // Even the underground shaft and its New Year's ignition finish in 6 s.
  for(let k=0;k<360&&city.satellites.length<28;k++)step(1);
  assert(s.orbit);assert.equal(city.satellites.length,28);
  step(55);assert.equal(s.cheering,!classic);
  if(!classic)assert.equal(nodes.status.textContent,t.hud.strings.cheers);
  step(325);assert(!s.cheering);
  assert(s.cleared);assert(city.list.every(b=>b.lot.ashes.visible));
  assert.equal(s.lang,touch?'en':'zh');
  click('edition');step(3);
  assert.equal(s.night,classic);assert.equal(s.count,0);assert(!s.orbit);
  assert.equal(city.satellites.length,0);verifySoles();
  const destination=city.list.find(b=>b.hero);
  assert(t.choose(destination));step(6);assert.equal(s.heroes,1);
  click('edition');step(3);
  assert.equal(s.night,!classic);assert.equal(city.satellites.length,28);
  assert.equal(s.count,28);assert(s.cleared);assert.equal(s.heroes,5);
  assert.equal(arrangement().join(),first.join());
  click('edition');step(3);
  assert.equal(city.satellites.length,1);assert.equal(s.heroes,1);
  assert.equal(city.satellites[0].kind,destination.kind);
  click('edition');step(3);
  click('rebuild');step(70);verifySoles();assert(!s.orbit&&!s.cleared);assert.equal(s.count,0);
  assert.equal(city.satellites.length,0);assert(arrangement().every((k,i)=>first[i]!==k));
  nodes.game.send('keydown',{key:'ArrowRight'});nodes.game.send('keydown',{key:'Enter'});assert.equal(s.count,1);
  step(21);click('rebuild');step(85);assert(city.list.every(b=>b.state==='ready'));assert.equal(city.satellites.length,0);
  const shape=()=>city.list.map(b=>[b.kind,b.height,b.prop].join('/')).join();
  const rebuilt=shape();
  click('edition');step(3);click('edition');step(3);
  assert.equal(shape(),rebuilt);assert.equal(s.count,0);
  assert.equal(memory.get('skyscraper.edition'),classic?'classic':'midnight');
  console.log('Passed',w,h,touch?'touch':'mouse',classic?'day':'New Year');
}
for(const classic of [true,false]){
  run(1344,756,false,classic);run(390,844,true,classic);
}
