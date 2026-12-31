import * as THREE from 'three';
import { mergeGeometries } from './merge.js';

const TAU = Math.PI * 2;
const pick = (rng, array) => array[Math.floor(rng() * array.length)];
const cube = new THREE.BoxGeometry();
const sphere = new THREE.SphereGeometry(1,12,8);
const tin = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.74, metalness:.08});

// Each static assembly has one draw call. UVs on accessories sample a white
// strip in the same atlas as the facade, leaving their vertex colours intact.
function batch() {
  const parts = [];
  function add(geo, color, x,y,z, sx,sy,sz, rx=0,ry=0,rz=0) {
    geo.scale(sx,sy,sz);
    if (rx || ry || rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz)));
    geo.translate(x,y,z);
    const c = new THREE.Color(color);
    const n = geo.attributes.position.count;
    const rgb = new THREE.BufferAttribute(new Float32Array(n*3),3);
    for(let i=0;i<n;i++) {
      rgb.setXYZ(i,c.r,c.g,c.b);
      geo.attributes.uv.setXY(i,.5,.5);
    }
    geo.setAttribute('color',rgb);
    parts.push(geo);
    return geo;
  }
  function box(color,...args) {return add(cube.clone(),color,...args)}
  function ball(color,...args) {return add(sphere.clone(),color,...args)}
  function cyl(color,x,y,z,r,h,top=r,rx=0,rz=0,n=12) {
    return add(new THREE.CylinderGeometry(top,r,h,n),color,x,y,z,1,1,1,rx,0,rz);
  }
  function finish(material=tin) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  return {box,ball,cyl,add,finish};
}

// Three.BoxGeometry face order is +X, -X, +Y, -Y, +Z, -Z.
function mapFace(geom, faces, x, y, w, h) {
  for (const face of faces) {
    for(let i=0;i<4;i++) {
      const uv=face*4+i;
      geom.attributes.uv.setXY(uv, x+cube.attributes.uv.getX(uv)*w, 1-y-(1-cube.attributes.uv.getY(uv))*h);
    }
  }
}
function surface(w,h) {
  const canvas = document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,w,h);
  return ctx;
}
function texture(ctx, linear=false) {
  const t = new THREE.CanvasTexture(ctx.canvas);
  if (!linear) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy=4;
  return t;
}
function rect(c,color,x,y,w,h) {
  c.fillStyle=color;
  c.fillRect(x,y,w,h);
}
function gradient(c,from,to,y,h) {
  const g=c.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,from);
  g.addColorStop(1,to);
  return g;
}

// Two independently lit elevations share a single 512px atlas. The companion
// roughness texture lets the recessed glazing catch the sun independently.
function elevations(box, style, palette, w,h,d, floors,rng,night) {
  const c=surface(512,512), rough=surface(128,128);
  const lit=night?surface(256,256):null;
  if(lit)rect(lit,'#000000',0,0,256,256);
  const [wall,trim,shadow]=palette;
  const ribbon=style==='ribbon', glass=style==='glass', brick=style==='brick';
  const pier=style==='pier';
  const pitch = 496/floors;
  const band = ribbon || glass;
  for (const [span,left,faces] of [[w,272,[4,5]],[d,8,[0,1]]]) {
    const bays = Math.max(3,Math.round(span*(glass?3.35:ribbon?2.9:pier?2.9:2.23)));
    const step=232/bays;
    mapFace(box,faces,left/512,8/512,232/512,496/512);
    c.save();
    c.translate(left,8);
    c.beginPath();
    c.rect(-3,-3,238,502);
    c.clip();
    rough.save();
    rough.scale(.25,.25);
    rough.translate(left,8);
    rect(c,wall,-4,-4,240,504);
    if (brick) {
      for (let i=0;i<85;i++) {
        rect(c,'#ffcaa337',0,6*i,232,.85);
        for(let j=0;j<16;j++) {
          const x=16*j-(i%2)*8;
          rect(c,rng()<.5?'#ffffff12':'#47271f18',x,i*6,15,5.3);
        }
      }
    }
    for(let i=0;i<floors;i++) {
      const y=i*pitch;
      const ground=i===floors-1;
      if (ground) {
        rect(c,trim,0,y,232,pitch);
        rect(c,shadow,0,y,232,pitch*.14);
      } else if (ribbon || glass) {
        rect(c,trim,0,y,232,pitch*.15);
        rect(c,shadow,0,y+pitch*.14,232,pitch*.07);
      } else if (!pier && !brick) {
        rect(c,shadow,0,y,232,1.3);
        rect(c,trim,0,y+1.3,232,1.3);
      }
      for(let j=0;j<bays;j++) {
        const inset=(ground?.105:glass?.028:ribbon?.035:pier?.18:.205)*step;
        const ww = step-2*inset;
        const wh = pitch*(ground?.81:glass?.91:ribbon?.57:pier?.74:.63);
        const x=step*j+inset, wy=y+pitch*(ground?.18:glass?.07:ribbon?.20:.165);
        if (pier && !ground) rect(c,shadow,x,wy-.18*pitch,ww,pitch);
        if (brick || (!band && !pier)) {
          rect(c,trim,x-2.5,wy-2.5,ww+5,wh+5);
          rect(c,'#44261e70',x-3,wy+wh+2.5,ww+6,2);
        }
        let colors = (band?['#739cb1','#355365']:['#668596','#354854']);
        const pane=rng();
        if(pane>.85) colors=['#b1ced5','#5a7889'];
        if(pane<.11) colors=['#49677b','#253340'];
        if(pane<.032 && !band) colors=['#fae3aa','#c29575'];
        rect(c,gradient(c,colors[0],colors[1],wy,wh),x,wy,ww,wh);
        if(lit&&pane>.38){
          const glow=pane>.86?'#ffaf4c':pane>.78?'#7edfff':pane>.6?'#ffd688':'#ce7136';
          rect(lit,glow,(left+x+1)/2,(8+wy+2)/2,(ww-2)/2,(wh-3)/2);
          if(!band)rect(lit,'#331b16',(left+x)/2,(8+wy+wh*.33)/2,ww/2,1);
        }
        rect(rough,band?'#626262':'#787878',x,wy,ww,wh);
        rect(c,'#162f415e',x,wy,ww,wh*.14);
        rect(c,'#132c454a',x,wy,1.75,wh);
        rect(c,'#ebffff55',x+ww-1.3,wy,1.3,wh);
        if(!band) {
          rect(c,'#243341ce',x,wy+wh*.33,ww,1.7);
          rect(c,'#effaff65',x,wy+wh*.33+1.7,ww,1);
          if (!pier || ground) rect(c,'#acc0bf87',x+ww*.48,wy,1.6,wh);
          if (rng()<.18) rect(c,'#fff1d759',x,wy,ww,wh*.38);
        }
      }
    }
    rect(c,gradient(c,'#19263580','#19263500',0,pitch*.4),0,-1,232,pitch*.4);
    rect(c,gradient(c,'#19263500','#19263589',464,32),0,464,232,34);
    rough.restore();
    c.restore();
  }
  return new THREE.MeshStandardMaterial({
    ...(lit?{emissive:0xffffff,emissiveMap:texture(lit),emissiveIntensity:1.48}:{}),
    map:texture(c),roughnessMap:texture(rough,true),vertexColors:true,roughness:.84,metalness:.05
  });
}

const facades = {
  brick:[['#bc7355','#f5dbb8','#844e3d'],['#aa6151','#eed3b7','#683b32'],['#ce8e65','#fff1d5','#895338']],
  shop:[['#dfa554','#ffebc2','#af7443'],['#e0c399','#fff7df','#996247'],['#d69977','#fce8c6','#996654']],
  pier:[['#dfd0ba','#fff4dc','#a2988c'],['#d6d9d1','#f2f4e9','#8f9898'],['#d0b196','#f9e0c0','#876f61']],
  glass:[['#96babb','#c3dbdb','#45647b'],['#aec5d2','#f5f2e2','#4a687e']],
  ribbon:[['#c4ccc5','#f5f2e4','#7a898f'],['#b4bdbf','#e6ece1','#5a6b78'],['#d9d3ca','#fff1dc','#8f918d']]
};

function roofDetails(m,w,h,d,style,trim,gag,rng) {
  const halfW=w*.5, halfD=d*.5;
  m.box('#756f68',0,h+.01,0,w+.03,.035,d+.03);
  m.box('#b2aea6',0,h+.032,0,w-.2,.02,d-.2);
  for(const s of [-1,1]) {
    m.box(trim,0,h+.067,s*(halfD-.025),w+.065,.135,.105);
    m.box(trim,s*(halfW-.025),h+.067,0,.105,.135,d-.1);
    m.box('#98948e',s*w*.17,h+.044,0,.014,.01,d-.26);
  }
  // Raised plant rooms, ventilation fans, a roof access door and a service pipe.
  const px=-w*.245, pz=-d*.21;
  m.box('#847e78',px,h+.13,pz,.65,.24,.63);
  m.box('#e0daca',px,h+.18,pz,.62,.3,.58);
  m.box('#eee8d9',px,h+.346,pz,.68,.052,.64);
  m.box('#596771',px,h+.164,pz+.296,.175,.26,.018);
  const fans=w>2.28?2:1;
  for(let i=0;i<fans;i++) {
    const x=w*.245, z=-d*.21+i*.41;
    m.box('#857e73',x,h+.076,z,.42,.09,.4);
    m.box('#e2ded5',x,h+.155,z,.39,.14,.37);
    m.cyl('#626b6a',x,h+.232,z,.145,.018);
    m.cyl('#adb1ab',x,h+.247,z,.05,.017);
    for(let k=0;k<3;k++) m.box('#aab1b1',x,h+.244,z,.28,.009,.016,0,k*TAU/6);
  }
  m.box('#e6e0d4',0,h+.066,-d*.24,.52*w,.046,.064);
  const x=-w*.235,z=d*.215;
  let highest=.38;
  if (gag!=='rotor' && (style==='brick' || (style==='shop' && rng()<.44))) {
    for(const a of [-1,1]) for(const b of [-1,1])
      m.box('#594e47',x+.137*a,h+.225,z+.137*b,.045,.39,.045);
    m.cyl('#996749',x,h+.588,z,.27,.444);
    for(const level of [.38,.58,.79]) m.cyl('#584d43',x,h+level,z,.279,.038);
    m.cyl('#756458',x,h+.895,z,.32,.21,.018);
    highest=1;
  } else if(gag!=='rotor' && (style==='glass' || rng()<.32)) {
    m.cyl('#686f71',px,h+.79,pz,.035,.85,.022);
    m.cyl('#af5545',px,h+1.215,pz,.028,.088);
    m.box('#e3e5dc',px,h+.923,pz,.44,.022,.026);
    highest=1.26;
  } else {
    m.cyl('#93897f',x,h+.17,z,.105,.26);
    m.cyl('#d5c7b7',x,h+.32,z,.135,.049);
  }
  return highest;
}

function gadgets(root,gag,w,h) {
  const m=batch(), jets=[[0,0]];
  let rotor;
  if(gag==='boosters') {
    for(const sign of [-1,1]) {
      const x=sign*(w/2+.236);
      jets.push([x,0]);
      m.cyl('#344657',x,.12,0,.184,.23,.129);
      m.cyl('#ed6246',x,.28,0,.204,.153);
      m.cyl('#f9f2df',x,.827,0,.19,.97);
      for(const y of [.49,1.11]) {
        m.cyl('#cf453a',x,y,0,.201,.106);
        m.box('#516270',x-sign*.2,y,0,.22,.1,.13);
      }
      m.cyl('#f66442',x,1.514,0,.196,.415,.016);
    }
  } else if (gag==='wings') {
    for(const sign of [-1,1]) {
      const x=sign*w/2;
      const shape = new THREE.Shape();
      shape.moveTo(-.04,.74);
      shape.lineTo(1.02,.014);
      shape.lineTo(1.02,-.225);
      shape.lineTo(-.04,-.1);
      shape.closePath();
      const fin=new THREE.ExtrudeGeometry(shape,{depth:.14,bevelEnabled:false});
      m.add(fin,'#fff4d9',x,.51,-sign*.07,1,1,1,0,sign<0?Math.PI:0);
      m.box('#dc4c3e',x+sign,.4,0,.13,.32,.15);
      m.box('#455974',x+sign*.48,.89,0,1.24,.05,.16,0,0,-sign*.6);
    }
  } else {
    m.cyl('#445563',0,.31,0,.057,.59);
    m.cyl('#f7b224',0,.105,0,.225,.19,.124);
    for(let i=0;i<3;i++) {
      const angle=i*TAU/3;
      for(const [color,r,l] of [['#405067',.62,1.2],['#fff4e0',1.24,.13],['#e94e33',1.38,.15]]) {
        m.box(color,Math.cos(angle)*r,.6,-Math.sin(angle)*r,l,.052,.165,0,angle);
      }
    }
    m.cyl('#e74b38',0,.646,0,.127,.11,.091);
  }
  const gear=m.finish();
  gear.visible=false;
  root.add(gear);
  if(gag==='rotor') {
    gear.position.y=h;
    rotor=gear;
  }
  function deploy(t) {
    gear.visible=t>.001;
    gear.scale.set(Math.max(t,.001),Math.max(t,.001),Math.max(t,.001));
  }
  return {jets,rotor,deploy};
}

export function makeBlock(index,height,gag,random,midnight=false) {
  const root=new THREE.Group(), m=batch();
  const styles=height<3.25?['shop','brick','pier','shop','ribbon']:
    height>4.8?['glass','pier','ribbon','glass','pier']:['pier','brick','ribbon','glass','brick'];
  const style=styles[(index+Math.floor(random()*3))%styles.length];
  const palette=pick(random,facades[style]);
  const [wall,trim,shadow]=palette;
  const w=1.96+random()*.77, d=1.91+random()*.8, h=height-.142;
  const floors=Math.max(3,Math.round(h/(style==='shop'?.76:.565)));
  // The sole belongs exclusively to the foundation. Seat the white facade
  // and all four pilasters *inside* the slab so their end caps never compete
  // with the underside at y=0, even under the orthographic orbit camera.
  const sill=.064, body=h-sill;
  const base=m.box('#ffffff',0,sill+body/2,0,w,body,d);
  const mat=elevations(base,style,palette,w,h,d,floors,random,midnight);
  // Recessed floor plates and a cornice above the street-level shop front.
  const foot=m.box(shadow,0,.046,0,w+.087,.092,d+.087);
  const sole=new THREE.Color(0x626876);
  for(let i=12;i<16;i++)foot.attributes.color.setXYZ(i,sole.r,sole.g,sole.b);
  m.box(shadow,0,h-.098,0,w+.062,.069,d+.062);
  m.box(trim,0,h-.032,0,w+.127,.093,d+.127);
  const f=h/floors;
  m.box(trim,0,f,0,w+.113,.075,d+.113);
  if(style==='ribbon') {
    for(let i=2;i<floors;i++) m.box(trim,0,i*f,0,w+.055,.052,d+.055);
  }
  if(style==='pier' || style==='glass') {
    for(const s of [-1,1]) for(const t of [-1,1]) {
      m.box(trim,s*(w/2-.027),sill+body/2,t*(d/2-.027),.109,body,.109);
    }
    if(style==='pier') for(const s of [-1,1]) {
      for(let i=1;i<Math.round(w*2.9);i++)
        m.box(wall,w*(i/Math.round(w*2.9)-.5),(h+f)/2,s*d*.5,.058,h-f,.076);
    }
  }
  const shop=style==='shop' || style==='brick';
  for(const s of [-1,1]) {
    const color = shop?(style==='brick'?'#3c706c':'#ac4637'):shadow;
    const span=shop?w*.78:.86;
    m.box(color,0,f*.82,s*(d/2+.136),span,.069,.342,shop?s*.27:0);
    m.box(color,0,f*.74,s*(d/2+.278),span,.1,.057);
    if(shop) {
      for(let k=-3;k<=3;k++) m.box('#ffe8ba',k*span/7,f*.831,s*(d/2+.136),span/15,.056,.35,s*.27);
    }
    m.box('#b6afa1',0,.052,s*(d/2+.078),.77,.092,.16);
  }
  const extra=roofDetails(m,w,h,d,style,trim,gag,random);
  root.add(m.finish(mat));
  return {root,height:h+extra,...gadgets(root,gag,w,h)};
}

// Bake the slab and its scorched counterpart once. The launch overlay is
// opaque all the way out to the cracks to keep the sidewalk free of z-sorting.
let paving;
function pavingMaterial() {
  if(paving) return paving;
  const c=surface(512,256);
  let seed=917;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(const left of [8,272]) {
    c.save();
    c.translate(left,12);
    c.beginPath();
    c.rect(-5,-5,242,242);
    c.clip();
    rect(c,'#d8d3c6',-5,-5,242,242);
    for(let i=0;i<9;i++) {
      const v=i*29;
      for(const [offset,ink] of [[0,'#a6a39c'],[1.1,'#f5ede0']]) {
        rect(c,ink,v+offset,0,1,232);
        rect(c,ink,0,v+offset,232,1);
      }
    }
    rect(c,'#aaa69f',14,14,204,204);
    rect(c,'#ccc7bb',16,16,200,200);
    const ao=c.createRadialGradient(116,116,0,116,116,122);
    ao.addColorStop(0,'#554233ae');
    ao.addColorStop(.55,'#514e4772');
    ao.addColorStop(1,'#65635b00');
    rect(c,ao,0,0,232,232);
    for(const i of [5,216]) {
      rect(c,'#8e8b80',i,87,10,23);
      for(let k=0;k<6;k++) rect(c,'#514f47',i+1,88+3.6*k,8,1.6);
    }
    if(left===272) {
      c.shadowColor='#423429df';
      c.shadowBlur=14;
      rect(c,'#524a42',33,33,166,166);
      c.shadowBlur=0;
      const soot=c.createRadialGradient(118,116,3,118,116,105);
      soot.addColorStop(0,'#302a29');
      soot.addColorStop(.67,'#352e2aaf');
      soot.addColorStop(1,'#62554300');
      rect(c,soot,0,0,232,232);
      for(let j=0;j<11;j++) {
        let a=(j+rnd()*.56)*TAU/11;
        let radius=48+rnd()*33;
        let x=116+Math.sin(a)*radius, y=116+Math.cos(a)*radius;
        const limit=Math.min(102/Math.abs(Math.sin(a)),102/Math.abs(Math.cos(a)));
        for(let i=0;i<5;i++) {
          radius+=9;
          a+=rnd()*.19-.095;
          if(radius>limit) break;
          c.beginPath();
          c.moveTo(x,y);
          x=116+Math.sin(a)*radius;
          y=116+Math.cos(a)*radius;
          c.lineTo(x,y);
          c.lineWidth=6-i;
          c.strokeStyle='#292329';
          c.stroke();
          c.closePath();
        }
      }
      for(let i=0;i<790;i++) {
        const a=rnd()*TAU,r=rnd()*108;
        rect(c,rnd()>.41?'#2925264f':'#a5937530',116+Math.sin(a)*r,116+Math.cos(a)*r,1+rnd()*5,1+rnd()*4);
      }
    }
    for(let i=0;i<1700;i++) rect(c,rnd()>.5?'#443a3318':'#ffffff34',rnd()*232,rnd()*232,1.2,1.2);
    c.restore();
  }
  paving=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,map:texture(c)});
  return paving;
}

function daisy() {
  const m=batch();
  m.cyl('#669842',0,.61,0,.046,1.22,.035);
  for(const sign of [-1,1]) m.ball('#8bb848',sign*.161,.48+sign*.1,0,.231,.089,.075,0,0,sign*.53);
  const root=m.finish(), bloom=batch();
  for(let i=0;i<9;i++) {
    const a=i*TAU/9;
    bloom.ball('#fffdf3',Math.cos(a)*.314,Math.sin(a)*.314,0,.238,.121,.092,0,0,a);
  }
  bloom.ball('#e8940d',0,0,0,.23,.23,.14);
  bloom.ball('#ffce2a',0,0,.05,.217,.217,.145);
  const flower=bloom.finish();
  flower.position.y=1.17;
  flower.rotation.x=-.54;
  root.add(flower);
  root.rotation.y=.47;
  return {root,animate(t){
    root.rotation.z=Math.sin(2.7*t)*.092;
    flower.rotation.z=.16*Math.cos(1.7*t);
  }};
}

const signFaces={};
function signMap(lang) {
  if(signFaces[lang]) return signFaces[lang];
  const c=surface(256,256);
  rect(c,'#be2b22',0,0,256,224);
  c.lineWidth=6;
  c.strokeStyle='#ffefcc';
  c.strokeRect(9,9,238,206);
  c.fillStyle='#fffce9';
  c.textAlign='center';
  if(lang==='zh') {
    c.font='900 105px "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif';
    c.fillText('招租',128,150,210);
  } else {
    c.font='900 97px "Arial Black",Arial,sans-serif';
    c.fillText('FOR',128,104,204);
    c.fillText('RENT',128,192,207);
  }
  signFaces[lang]=texture(c);
  return signFaces[lang];
}
function sign() {
  const m=batch();
  m.box('#bfa17a',0,.29,0,.107,.58,.108);
  const board=m.finish();
  // A single printed solid keeps the text clear even at zoomed-out depth precision.
  const c=batch();
  const plane=c.box('#ffffff',0,1.02,0,1.49,1.05,.119);
  mapFace(plane,[0,1,2,3],.5,.94,0,0);
  mapFace(plane,[4,5],0,0,1,.875);
  const material=new THREE.MeshStandardMaterial({map:signMap('en'),roughness:.84});
  board.add(c.finish(material));
  board.rotation.y=.56;
  board.rotation.z=-.079;
  return {root:board,animate(t,lang='en'){
    material.map=signMap(lang);
    board.rotation.y=.56+Math.sin(t)*.035;
  }};
}
function pigeon() {
  const m=batch();
  m.ball('#99a7bb',0,.502,0,.341,.36,.466,-.29);
  m.ball('#52617a',0,.465,-.401,.201,.103,.311,.271);
  m.ball('#477875',0,.723,.212,.246,.234,.227);
  for(const s of [-1,1]) {
    m.cyl('#c84d34',s*.133,.136,.037,.041,.24);
    m.ball('#f4673f',s*.133,.037,.101,.093,.042,.166);
    m.ball('#6a7694',s*.282,.54,-.105,.125,.208,.315,-.285);
    m.ball('#475775',s*.312,.508,-.211,.103,.18,.045,-.42);
  }
  const body=m.finish(), head=batch();
  head.ball('#556585',0,0,0,.292,.266,.28);
  for(const s of [-1,1]) {
    head.ball('#ffffed',s*.155,.063,.182,.115,.117,.113);
    head.ball('#242841',s*.134,.076,.271,.056,.069,.049);
    head.ball('#ffffff',s*.148,.105,.311,.017,.019,.018);
  }
  head.cyl('#ffb339',0,-.048,.328,.102,.215,.014,Math.PI/2);
  const face=head.finish();
  face.position.set(0,.954,.242);
  body.add(face);
  body.rotation.y=.61;
  return {root:body, animate(t) {
    const bob=Math.sin(t*4.7);
    face.position.y=.96+.042*bob;
    face.rotation.y=Math.tanh(Math.sin(t*1.7)*4)*.63;
    face.rotation.z=.22*Math.sin(t*2.3);
    body.scale.y=1+bob*.032;
  }};
}
const smokeMaterial=new THREE.MeshStandardMaterial({transparent:true,opacity:.5,depthWrite:false,roughness:1});
const puff=new THREE.IcosahedronGeometry(1,1);
function residualSmoke() {
  const root=new THREE.InstancedMesh(puff,smokeMaterial,6);
  const dummy=new THREE.Object3D();
  root.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.95,0),1.44);
  for(let i=0;i<6;i++) root.setColorAt(i,new THREE.Color(i%2?'#b3a9a1':'#dbd2c8'));
  return {root,animate(t){
    for(let i=0;i<6;i++) {
      const progress=(t*.38+i/6)%1;
      const angle=progress*7.2+t*1.08;
      const radius=.055+progress*.29;
      dummy.position.set(Math.sin(angle)*radius,.055+progress*1.89,Math.cos(angle)*radius);
      dummy.rotation.set(progress*5,angle,progress*2);
      dummy.scale.setScalar(.24*Math.sin(progress*Math.PI)**.58*(1.32-progress*.6));
      dummy.updateMatrix();
      root.setMatrixAt(i,dummy.matrix);
    }
    root.instanceMatrix.needsUpdate=true;
  }};
}

export function makeLot(index,prop,random) {
  const root=new THREE.Group(), ashes=new THREE.Group();
  const slab=batch();
  const pavingBlock=slab.box('#ffffff',0,.035,0,3.5,.07,3.5);
  mapFace(pavingBlock,[2],8/512,12/256,232/512,232/256);
  const sidewalk=slab.finish(pavingMaterial());
  sidewalk.castShadow=false;
  root.add(sidewalk);
  const pad=batch();
  const overlay=pad.box('#ffffff',0,.006,0,3.494,.012,3.494);
  mapFace(overlay,[2],272/512,12/256,232/512,232/256);
  const foundation=pad.finish(pavingMaterial());
  foundation.rotation.y=Math.floor(random()*4)*Math.PI*.5;
  foundation.castShadow=false;
  const detail=({rent:sign,flower:daisy,pigeon,smoke:residualSmoke})[prop]();
  detail.root.position.y=.013;
  ashes.add(foundation,detail.root);
  ashes.position.y=.07;
  ashes.visible=false;
  root.add(ashes);
  const phase=index*.71+random()*.3;
  return {root,ashes,update(timeSeconds,lang) {
    if(ashes.visible) detail.animate(timeSeconds+phase,lang);
  }};
}
