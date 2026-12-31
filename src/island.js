import * as THREE from 'three';

const PI = Math.PI, TAU = 2 * PI, {sin,cos,hypot} = Math;
const R = 17.65, sea = -.60, exitAngle = Math.asin(2.35/R);
const clamp = x => Math.max(0,Math.min(x,1));
const smooth = (a,b,x) => { const t = clamp((x-a)/(b-a)); return t*t*(3-2*t); };
const polar = (a,r,y) => [sin(a)*r,y,cos(a)*r];

// Bake the small pieces into indexed, vertex-painted buffers. A whole quay,
// including every plank and mooring post, is part of a single draw call.
function batcher() {
  const col = new THREE.Color(), v = new THREE.Vector3(), n = v.clone();
  const geom = new Map(), rgb = new Map(), quat = new THREE.Quaternion();
  const up = new THREE.Vector3(0,1,0), euler = new THREE.Euler();
  function tint(c) {
    if (!rgb.has(c)) rgb.set(c, col.set(c).toArray());
    return rgb.get(c);
  }
  function batch() {
    const pos = [], nor = [], colors = [], idx = [];
    function face(a,b,c,d,color) {
      const k=pos.length/3;
      const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
      const vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
      n.set(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx).normalize();
      const paint=tint(color);
      for (const p of (d?[a,b,c,d]:[a,b,c])) {
        pos.push(...p); nor.push(n.x,n.y,n.z); colors.push(...paint);
      }
      idx.push(k,k+1,k+2); if(d) idx.push(k,k+2,k+3);
    }
    function shape(key,ctor,x,y,z,w,h,d,color,q) {
      if (!geom.has(key)) geom.set(key,ctor());
      const g=geom.get(key), {position,normal}=g.attributes, paint=tint(color);
      const k=pos.length/3;
      for(let i=0;i<position.count;i++) {
        v.set(position.getX(i)*w,position.getY(i)*h,position.getZ(i)*d);
        n.set(normal.getX(i)/w,normal.getY(i)/h,normal.getZ(i)/d).normalize();
        if(q){ v.applyQuaternion(q); n.applyQuaternion(q); }
        pos.push(x+v.x,y+v.y,z+v.z); nor.push(n.x,n.y,n.z); colors.push(...paint);
      }
      if (g.index) for (const j of g.index.array) idx.push(k+j);
      else for (let j=0;j<position.count;j++) idx.push(k+j);
    }
    const rot=(yaw,pitch=0,roll=0)=>quat.setFromEuler(euler.set(pitch,yaw,roll,'YXZ'));
    const cube=()=>new THREE.BoxGeometry();
    function box(x,y,z,w,h,d,c,yaw=0,pitch=0,roll=0) {
      shape('box',cube,x,y,z,w,h,d,c,yaw||pitch||roll?rot(yaw,pitch,roll):null);
    }
    function beam(a,b,w,c,d=w) {
      v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      const len=v.length(); if(len<1e-6) return;
      quat.setFromUnitVectors(up,v.normalize());
      shape('box',cube,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,len,d,c,quat);
    }
    function leaf(x,y,z,w,h,d,c,yaw=0) {
      shape('leaf',()=>new THREE.DodecahedronGeometry(1,0),x,y,z,w,h,d,c,rot(yaw,.22,.1));
    }
    function cyl(x,y,z,r,h,c,t=1,segments=7) {
      shape('c'+t+'-'+segments,()=>new THREE.CylinderGeometry(t,1,1,segments),x,y,z,r,h,r,c);
    }
    function mesh(name,mat) {
      const g=new THREE.BufferGeometry();
      for (const [key,values] of [['position',pos],['normal',nor],['color',colors]])
        g.setAttribute(key,new THREE.Float32BufferAttribute(values,3));
      g.setIndex(idx);
      const result=new THREE.Mesh(g,mat);
      result.name=name; result.castShadow=true; result.receiveShadow=true;
      return result;
    }
    return {face,box,beam,leaf,cyl,mesh};
  }
  return {batch, dispose(){for(const g of geom.values())g.dispose();}};
}

// Rounded octagonal boulevard and a smaller inner loop. The very same
// centerlines are used to paint the street and place the vehicles.
function loop(coords, radius) {
  const path=[];
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  coords.forEach((p,i) => {
    const toward=other=>mix(p,other,radius/hypot(p[0]-other[0],p[1]-other[1]));
    const a=toward(coords[(i+coords.length-1)%coords.length]);
    const b=toward(coords[(i+1)%coords.length]);
    for (let j=0;j<11;j++) {
      const t=j/10;
      path.push(mix(mix(a,p,t),mix(p,b,t),t));
    }
  });
  path.push(path[0]);
  const lengths=[0];
  for(let i=1;i<path.length;i++) lengths.push(lengths[i-1]+hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
  const length=lengths[lengths.length-1];
  function sample(s) {
    s=((s%length)+length)%length;
    let j=1;
    while (j<lengths.length-1 && lengths[j]<s) j++;
    return mix(path[j-1],path[j],(s-lengths[j-1])/(lengths[j]-lengths[j-1]));
  }
  return {path,length,sample};
}

const cx = z => 2.35 + (.4*sin(z*1.18)+.1*cos(z*2.4))*smooth(1,2.5,z)*(1-smooth(11,15,z));
const half = z => (.89+.16*sin(z*1.55)+.14*cos(z*1.02)) * Math.sqrt(1-(1-clamp((z-.84)/.97))**2)*(1-smooth(14,16.5,z))+.84*smooth(14,16.5,z);
const surface = z => -.22-.374*smooth(12.5,17.45,z);
const bridgeHeight=(x,amp)=>amp*(.5-.5*cos(TAU*clamp(x/4.7)));

function groundMap(perimeter,rand) {
  const size=2048, canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d');
  c.scale(size/(R*2),size/(R*2)); c.translate(R,R);
  function path(nodes,close=false) {
    c.beginPath(); c.moveTo(...nodes[0]);
    for(let i=1;i<nodes.length;i++)c.lineTo(...nodes[i]);
    if(close)c.closePath();
  }
  function line(nodes,width,color,dash=[]) {
    path(nodes); c.lineWidth=width; c.strokeStyle=color;
    c.setLineDash(dash); c.stroke(); c.setLineDash([]);
  }
  function rect(x,z,w,d,col) { c.fillStyle=col;c.fillRect(x-w*.5,z-d*.5,w,d); }
  function disk(x,z,r,col) {c.beginPath(); c.arc(x,z,r,0,TAU); c.fillStyle=col; c.fill();}
  function shade(x,z,r,strength=.49) {
    const g=c.createRadialGradient(x,z,0,x,z,r);
    g.addColorStop(0,'rgba(48,39,23,'+strength+')');
    g.addColorStop(1,'rgba(51,45,18,0)');
    disk(x,z,r,g);
  }
  // Concrete promenade, radial expansion joints and grass.
  rect(0,0,38,38,'#c9c6b4'); disk(0,0,17.5,'#d9d4c7');
  for (let j=0;j<140;j++) {
    const a=j*TAU/140;
    line([[16.36*sin(a),16.36*cos(a)],[R*sin(a),R*cos(a)]],.023,'#ada997');
  }
  disk(0,0,16.65,'#ece1c8'); disk(0,0,16.56,'#819655'); disk(0,0,16.51,'#aac269');
  for(let i=0;i<2500;i++){
    const a=rand()*TAU,r=Math.sqrt(rand())*16.25;
    disk(r*sin(a),r*cos(a),.07+rand()*.24,i%3?'#728c4418':'#ffec9b22');
  }
  for(let k=0;k<4;k++) {
    c.save(); c.rotate(k*PI/2);
    for(const x of [-4.7,0,4.7]) line([[x,14.49],[x,16.9]],.43,'#d9d4c7');
    c.restore();
  }
  // Paved canal walks and a play area.
  const banks=[[],[]];
  for(let j=0;j<=160;j++){
    const z=.84+j/160*17.04;
    for(let b=0;b<2;b++) banks[b].push([cx(z)+(2*b-1)*half(z),z]);
  }
  for(const edge of banks) {
    line(edge,.99,'#839c5f'); line(edge,.90,'#d7c498'); line(edge,.75,'#ead7b1');
  }
  line([[-4.7,10.63],[-2.67,10.63],[-1.31,12.45],[-1.31,14]],.34,'#ebd7ae');
  disk(-2.76,12.09,1.13,'#b8ae83'); disk(-2.76,12.09,1.08,'#e0c593');
  for(let k=0;k<4;k++){
    c.save(); c.rotate(k*PI/2);
    line([[9.4,9.4],[11.9,11.9]],.34,'#dfc9a4');
    c.restore();
  }
  // Street beds first, markings on top so junctions stay open.
  const streets=[perimeter.path];
  const grid=[-9.4,-4.7,0,4.7,9.4];
  for (const axis of grid) {
    const end=Math.abs(axis)>8?13.78:14.1;
    streets.push([[axis,-end],[axis,end]],[[-end,axis],[end,axis]]);
  }
  c.lineJoin='round';
  for(const [width,color] of [[1.52,'#b2b29e'],[1.46,'#ddd9ca'],[1.18,'#f3efd9'],[1.10,'#424850'],[1.02,'#67686a']])
    for (const street of streets) line(street,width,color);
  const edge=(a,b,p,t)=>t?[[p,a],[p,b]]:[[a,p],[b,p]];
  for(let swap=0;swap<2;swap++){
    for(const a of grid) for(let slot=-3;slot<3;slot++){
      const start=slot*4.7+.91,end=start+2.88;
      for (const k of [-1,1]) line(edge(start-.18,end+.18,a+k*.467,swap),.036,'#e1e0d4');
      line(edge(start,end,a,swap),.042,'#eadeaf',[.37,.26]);
      for (const side of [start-.17,end+.17]) {
        if(Math.abs(side)>12.5 && Math.abs(a)>8)continue;
        for(let i=-3;i<=3;i++) line(edge(side-.15,side+.15,a+i*.133,swap),.082,'#faf8e9');
      }
    }
  }
  line(perimeter.path,.042,'#e6ddc8',[.4,.31]);
  // Painted ambient occlusion below the lots and at the rim.
  for(let x=-2.5;x<3;x++)for(let z=-2.5;z<3;z++) {
    if ((Math.abs(x)===2.5&&Math.abs(z)===2.5)||(x===.5&&z>0)||(x===-.5&&z===2.5))continue;
    for(let j=0;j<5;j++) rect(x*4.7,z*4.7,3.54+.049*j,3.54+.049*j,'#2825221a');
  }
  return {shade,finish(){
    c.globalCompositeOperation='destination-out';
    path([...banks[0],...banks[1].slice().reverse()],true); c.fillStyle='#fff'; c.fill();
    const texture=new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=4;
    const mesh=new THREE.Mesh(new THREE.CircleGeometry(R,256).rotateX(-PI/2),new THREE.MeshStandardMaterial({
      map:texture,roughness:.91,alphaTest:.48
    }));
    mesh.name='Garden district · avenues and promenade'; mesh.receiveShadow=true;
    return mesh;
  }};
}

function waterfront(stone,shore,rand) {
  const {face,box,beam}=stone;
  const segments=192, gap=.049;
  const angle=i=>exitAngle+gap+(TAU-2*gap)*i/segments;
  const sand=a=>{
    const blend=smooth(gap,.158,Math.min(a-exitAngle,TAU-a+exitAngle));
    return R+.155+blend*(.328+.178*cos(12*a)+.115*sin(18*a)+.193*sin(5*a));
  };
  for(let i=0;i<segments;i++){
    const a=angle(i),b=angle(i+1),m=(a+b)*.5;
    const panel=(r0,y0,r1,y1,c)=>face(polar(a,r0,y0),polar(b,r0,y0),polar(b,r1,y1),polar(a,r1,y1),c);
    panel(R+.06,-.604,R+.01,-.18,['#c3b8a6','#b5ac9c','#b7aea1','#c7bdad'][i%4]);
    panel(R+.06,-.2,R+.06,.01,'#ddd0bd');
    panel(R+.06,.01,R-.05,.012,'#faf2d9');
    panel(R-.05,.012,R-.05,-.006,'#c1b8a8');
    if(!(i%2))beam(polar(a,R+.06,-.53),polar(a,R+.039,-.188),.027,'#8b8177');
    if(i%2===0 && !landings.some(([a0])=>Math.abs(Math.sin((angle(i+1)-a0)/2))<.025)) {
      const point=(u,y)=>polar(u,R-.065,y);
      beam(point(a,.101),point(angle(i+2),.101),.03,'#5c686b');
      box(...point(a,.044),.055,.15,.055,'#6e736d',a);
    }
    // Sand apron with darker wet edge, disappearing into the water.
    const s=(t,offset,y)=>polar(t,sand(t)+offset,y);
    function apron(u0,y0,u1,y1,c) {
      const p=(t,o,y)=>o===null?polar(t,R-.06,y):s(t,o,y);
      shore.face(p(a,u0,y0),p(b,u0,y0),p(b,u1,y1),p(a,u1,y1),c);
    }
    apron(null,-.31,-.13,-.53,i%6===0?'#edd19c':'#f1d9ab');
    apron(-.13,-.53,.01,-.59,'#dbbc90'); apron(.01,-.59,.06,-.60,'#d7f1e0');
    if(i%7===0 && sand(m)>18.4)
      shore.leaf(...polar(m,R+.19,-.48),rand()*.11+.09,.13,.14,'#c5b39a',m);
  }
  // A stone arch is built into the sea wall where the river opens out.
  const pt=(x,y,d)=>[sin(exitAngle)*(R+d)+x*cos(exitAngle),y,cos(exitAngle)*(R+d)-x*sin(exitAngle)];
  const arch=(x)=>-.37+.47*Math.sqrt(Math.max(0,1-(x/.88)**2));
  for(let i=0;i<16;i++){
    const lo=(i-8)*.115, hi=lo+.115, a=arch(lo), b=arch(hi);
    const h=(x)=>.36*(1-(x/1.25)**2);
    const u=h(lo),v=h(hi);
    face(pt(lo,a,.1),pt(hi,b,.1),pt(hi,v,.1),pt(lo,u,.1),i%2?'#d6c9b9':'#dfd3c1');
    face(pt(lo,u,.1),pt(hi,v,.1),pt(hi,v,-.68),pt(lo,u,-.68),'#e5ddcb');
    face(pt(lo,a,.1),pt(hi,b,.1),pt(hi,b,-.68),pt(lo,a,-.68),'#9c9585');
    beam(pt(lo,a,.126),pt(hi,b,.126),.06,'#efe1cc');
    for (const d of [.09,-.61]) {
      beam(pt(lo,u+.12,d),pt(hi,v+.12,d),.037,'#535d62');
      if (i%2===0)beam(pt(lo,u,d),pt(lo,u+.13,d),.034,'#626b6b');
    }
  }
  for(const sign of [-1,1]){
    const x=sign*.912;
    box(...pt(x,-.201,-.27),.19,.79,.78,'#c8b9a5',exitAngle);
    box(...pt(x,.18,-.27),.23,.09,.81,'#ebe1c9',exitAngle);
    const next=x*1.67;
    face(pt(x,.19,.09),pt(next,.004,.04),pt(next,.004,-.68),pt(x,.19,-.68),'#e0d6bf');
    beam(pt(x,.3,.09),pt(next,.114,.04),.04,'#656d6c');
  }
}

function river(stone,water,rand) {
  const {face,beam,box}=stone;
  const edge=(z,s,y,offset=0)=>[cx(z)+s*(half(z)+offset),y,z];
  const count=90;
  for(let j=0;j<count;j++) {
    const a=.84+j*17.02/count,b=.84+(j+1)*17.02/count;
    const low=surface(a),next=surface(b);
    const surfacePt=(z,s)=>edge(z,s,surface(z),.018);
    water.face(surfacePt(a,-1),surfacePt(b,-1),surfacePt(b,1),surfacePt(a,1),'#47aeae');
    for(const s of [-1,1]) {
      face(edge(a,s,low-.05),edge(b,s,next-.05),edge(b,s,.055),edge(a,s,.055),j%3?'#ae9f86':'#b8a993');
      face(edge(a,s,.056),edge(b,s,.056),edge(b,s,.056,.098),edge(a,s,.056,.098),'#e3d8be');
      face(edge(a,s,.056,.098),edge(b,s,.056,.098),edge(b,s,-.04,.098),edge(a,s,-.04,.098),'#a89d85');
      if(b<16.56&&j>2&&Math.abs(a/4.7-Math.round(a/4.7))>.16) {
        if(j%2===0) box(...edge(a,s,.114,.053),.037,.158,.037,'#5a6965');
        beam(edge(a,s,.189,.053),edge(b,s,.189,.053),.023,'#677d76');
      }
      if (j>2) {
        const p=(z,dx)=>edge(z,s,surface(z)+.008,dx);
        water.face(p(a,0),p(b,0),p(b,-.147),p(a,-.147),'#318e9a');
      }
    }
    if(j>3 && j<count-4){
      const x=cx(a)+(rand()-.5)*half(a)*1.21;
      const d=.053+rand()*.15;
      water.face([x-d,low+.017,a],[x,low+.018,a+.019],[x+d,low+.017,a],[x,low+.018,a-.018],j%4?'#70c9be':'#b8eee0');
    }
  }
  for (const z of [4.7,9.4,14.1]) {
    const steps=22;
    const lift=z===9.4 ? .35 : .235;
    const p=(i,w,y=0)=>{
      const x=4.7*i/steps;
      return [x,.009+bridgeHeight(x,lift)+y,z+w];
    };
    for(let i=0;i<steps;i++) {
      const band=(a,b,y,c)=>face(p(i,a,y),p(i+1,a,y),p(i+1,b,y),p(i,b,y),c);
      band(-.58,.58,0,'#666769');
      if(i%3===1)band(-.019,.019,.008,'#e4ddc7');
      for(const s of [-1,1]){
        band(.46*s,.49*s,.008,'#e1ded4');
        band(.55*s,.733*s,.047,'#dfd6bd');
        face(p(i,s*.55),p(i+1,s*.55),p(i+1,s*.55,.047),p(i,s*.55,.047),'#e4ddca');
        face(p(i,s*.733,-.177),p(i+1,s*.733,-.177),p(i+1,s*.733,.047),p(i,s*.733,.047),'#cfbd9f');
        beam(p(i,.704*s,.196),p(i+1,.704*s,.196),.042,'#596970');
        if(i%2===0 || i===21)box(...p(i,s*.704,.122),.043,.154,.043,'#536267');
      }
    }
    for(const x of [0.65,4.05]) for(const s of [-1,1]) {
      box(x,.15,z+s*.7,.13,.29,.155,'#c7b79d');
      box(x,.323,z+s*.7,.167,.062,.18,'#f5e6c8');
    }
  }
}

function landscaping(detail,map,rand) {
  const {box,cyl,leaf,beam}=detail;
  const pick=xs=>xs[Math.floor(rand()*xs.length)];
  const leaves=['#688f38','#82aa3d','#5e8336','#799d3d','#50854c','#669644','#7d9d45'];
  const lights=['#9ab746','#99b957','#8fb951','#83ac45','#789d42'];
  function tree(x,z,height,skinny=false) {
    const r=height*(skinny ? .196 : .362);
    map.shade(x+.05,z+.047,r*1.64,.62);
    cyl(x,.287*height,z,.05*height,.575*height,'#80614a',.65,5);
    leaf(x,.58*height,z,r,.327*height,r,pick(leaves),rand()*5);
    if(skinny)leaf(x,.76*height,z,r*.8,height*.367,r*.76,pick(leaves));
    else {
      leaf(x-.08*height,.73*height,z+.019,r*.786,height*.294,r*.81,pick(lights),rand()*4);
      if(height>1)leaf(x+.164*height,.67*height,z-.05,r*.68,height*.27,r*.68,pick(leaves));
    }
  }
  function shrub(x,z,size) {
    leaf(x,size*.51,z,size,size*.94,size*.79,pick(leaves),rand()*4);
    map.shade(x,z,size*1.53,.36);
  }
  function lamp(x,z,yaw) {
    const s=sin(yaw),c=cos(yaw);
    box(x,.08,z,.078,.16,.078,'#535d61',yaw);
    box(x,.345,z,.035,.69,.035,'#575d5c',yaw);
    beam([x,.656,z],[x+.19*s,.725,z+.19*c],.036,'#666660');
    box(x+.219*s,.722,z+.219*c,.094,.067,.178,'#f4edcc',yaw);
    box(x+.219*s,.76,z+.219*c,.103,.028,.189,'#6b7070',yaw);
    map.shade(x,z,.15,.41);
  }
  function bench(x,z,yaw) {
    const pt=(dx,y,dz)=>[x+dx*cos(yaw)+dz*sin(yaw),y,z-dx*sin(yaw)+dz*cos(yaw)];
    box(...pt(0,.118,0),.59,.047,.19,'#a86543',yaw);
    box(...pt(0,.213,-.074),.59,.12,.037,'#b47249',yaw);
    for(const s of [-1,1])box(...pt(s*.216,.061,0),.052,.118,.139,'#4f5753',yaw);
    map.shade(x,z,.36,.46);
  }
  // The outer belt of trees has gaps for the roads, seats and watercourse.
  for(let q=0;q<4;q++) {
    const yaw=q*PI/2;
    const at=(x,z)=>[x*cos(yaw)+z*sin(yaw),z*cos(yaw)-x*sin(yaw)];
    for(const k of [-1,1]) {
      for (const x of [.7,1.5,2.46,3.26,4.06,5.45,6.38,7.23]) {
        if (q===0&&k>0&&x>.75&&x<3.7)continue;
        const z=x<5.5 ? 15.2+rand()*.59 : 14.94+rand()*.16;
        tree(...at(x*k,z),.68+rand()*.56,x===.7||rand()<.16);
        if(x<5.49 && x>1.1)shrub(...at(k*(x+.28),z-.319),.17+rand()*.11);
      }
      for(const x of [1.1,4.98]) {
        if(!q&&k>0&&x===1.1)continue;
        bench(...at(k*x,Math.sqrt(16.67**2-x*x)),yaw+.064*k*x);
      }
      for(const x of [3.96,7.89])lamp(...at(x*k,14.817),yaw+PI);
      tree(...at(k*10.19,10.96),.91+rand()*.21);
      shrub(...at(k*10.63,11.236),.28);
      tree(...at(k*10.42,11.71),.78,true);
    }
    for(const x of [-.5,3.7,7.7]) {
      const z=Math.sqrt(17.26**2-x*x);
      lamp(...at(x,z),yaw+x/17.26);
    }
  }
  // Riverbank tree clusters. Keep the bridges and the walk itself clear.
  for(const z of [1.06,2.04,3.2,5.78,6.64,7.51,8.18,10.56,11.5,12.38,13.08]){
    for(const s of [-1,1]) {
      const x=cx(z)+s*(half(z)+.72);
      if(x<.79||x>3.91)continue;
      tree(x,z,.63+rand()*.59,rand()<.45);
      if(rand()<.59)shrub(x+s*.17,z+.19,.15);
    }
  }
  for (const [x,z] of [[.86,3.77],[3.82,5.52],[.84,8.59],[3.85,10.2],[.83,13.22]])lamp(x,z,x>2?-.5:.5);
  for (const [x,z] of [[-3.73,10.22],[-3.56,13.12],[-2.27,13.12],[-1.3,10.27],[-.92,11.57]])tree(x,z,.77+rand()*.37);
  bench(-3.53,10.88,0); bench(-1.85,12.85,-PI);
  // Two swings, a yellow slide and a timber sandbox in the waterfront park.
  for(const x of [-3.54,-2.52]){
    for(const z of [11.37,11.99])beam([x,.024,z],[x,.762,11.68],.046,'#b94b36');
  }
  box(-3.03,.768,11.68,1.16,.057,.057,'#df653a');
  for(const x of [-3.29,-2.81]){
    for(const s of [-1,1])beam([x+.114*s,.15,11.74],[x+.114*s,.76,11.68],.015,'#54616d');
    box(x,.145,11.74,.261,.04,.143,'#5b91a5');
  }
  for(const s of [-1,1]) {
    const x=-2.29+s*.156;
    box(x,.31,12.18,.043,.62,.044,'#c7543c');
    beam([x,.595,12.19],[x,.096,12.904],.044,'#e99732');
  }
  box(-2.29,.331,12.544,.31,.037,.886,'#fac744',0,.612);
}

const landings=[
    [-.087,2.92],[-.23,2.43],[-.37,2.75],[.484,3.54],[.638,2.22],
    [-1.1,2.96],[-1.226,2.45],[1.576,3.03],[2.362,2.54],[2.49,3.17],
    [-2.313,2.8],[-2.756,2.22],[-2.887,2.36]
  ];
  function docks(wood,rand) {
  const {box,beam}=wood;
  const planks=['#b38862','#ad7d54','#c69566','#cb9e74','#b5865e'];
  for (const [a,length] of landings) {
    const n=Math.round(length/.175), d=length/n, s=sin(a),c=cos(a);
    const pt=(x,y,z)=>[s*(R+z)+x*c,y,c*(R+z)-x*s];
    const ramp=z=>-.038-.183*clamp(z/.83);
    for(let j=0;j<n;j++){
      const z=(j+.5)*d;
      box(...pt(0,ramp(z),z),.692,.081,d*.965,planks[Math.floor(rand()*planks.length)],a,z<.83?.205:0);
    }
    for (const side of [-1,1]) {
      const x=side*.321;
      for(const z of [.1,.85,length*.621,length-.047]){
        box(...pt(x,-.296,z),.086,.615,.089,'#694b37',a);
        box(...pt(x,.018,z),.095,.044,.095,'#dbd5bf',a);
      }
      beam(pt(x,-.202,0),pt(x,-.312,.82),.063,'#614c39');
      beam(pt(x,-.286,.82),pt(x,-.286,length),.077,'#675039');
    }
  }
}

// The open water is a full-screen shader, so it cannot receive shadows.
// Ground boats and piers with a single soft contact-shadow mesh at sea level.
function harbourShadows(moorings) {
  const pos=[],uv=[],idx=[];
  function patch(a,r,w,d) {
    const k=pos.length/3;
    for(const [u,v] of [[0,0],[0,1],[1,1],[1,0]]){
      const x=(u-.5)*w, z=r+(v-.5)*d;
      pos.push(x*cos(a)+z*sin(a)+.084,sea,z*cos(a)-x*sin(a)-.036); uv.push(u,v);
    }
    idx.push(k,k+1,k+2,k,k+2,k+3);
  }
  for(const [a,length] of landings)patch(a,R+length/2,1.54,length*1.49);
  for(const [a,r] of moorings)patch(a,r,1.07,2.21);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx); g.computeVertexNormals();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const c=canvas.getContext('2d'),gradient=c.createRadialGradient(32,32,2,32,32,32);
  gradient.addColorStop(0,'#fff');gradient.addColorStop(.5,'#ffffffd0');gradient.addColorStop(1,'#ffffff00');
  c.fillStyle=gradient;c.fillRect(0,0,64,64);
  const mat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),color:0x0b424b,opacity:.50,transparent:true,depthWrite:false});
  const m=new THREE.Mesh(g,mat); m.name='Harbour contact shadows'; return m;
}

function yacht(b,accent,flag) {
  const {box,beam,face}=b;
  // Narrow transom and a raked, rising bow.
  const hull=[[-.76,.235],[-.22,.304],[.293,.287],[.654,.183],[.913,.013]];
  for(let i=0;i<hull.length-1;i++){
    const section=(j,x,y)=>[hull[j][1]*x,y+.067*Math.max(0,hull[j][0]),hull[j][0]];
    const u=i+1;
    for(const s of [-1,1]) {
      const stripe=(w0,y0,w1,y1,col)=>face(section(i,s*w0,y0),section(u,s*w0,y0),section(u,s*w1,y1),section(i,s*w1,y1),col);
      stripe(.812,-.050,.92,.033,'#394960'); stripe(.92,.033,.961,.095,accent); stripe(.961,.095,1,.159,'#f4f0da');
      stripe(1,.159,.863,.182,'#fff9e9'); stripe(.863,.182,0,.172,'#bc9978');
      if(i>0)beam(section(i,s*.93,.23),section(u,s*.93,.23),.017,'#e8ece9');
    }
  }
  box(0,.066,-.754,.439,.204,.031,'#d6dcd6');
  box(0,.197,-.027,.45,.158,.756,'#e9e7d9');
  box(0,.321,-.035,.408,.135,.523,'#416579');
  box(0,.399,-.073,.46,.048,.521,'#f7f6ef');
  box(0,.311,.226,.386,.147,.069,'#486e82',0,-.45);
  box(0,.434,-.108,.236,.036,.278,accent);
  for(const s of [-1,1]) {
    box(.212*s,.316,-.01,.022,.16,.042,'#e8e8dd');
    box(.249*s,.208,-.588,.032,.087,.24,'#f8f1d6');
  }
  if(flag){
    box(-.049,.521,-.193,.022,.421,.02,'#c6c9c9');
    box(-.049,.682,-.286,.021,.083,.186,accent);
  }
}

function car(b,paint,van) {
  const {box}=b;
  box(0,.082,0,.27,.087,.593,'#394550');
  box(0,.143,0,.286,.115,.617,paint);
  box(0,.209,-.037,.243,.106,van ? .486:.344,'#354c5a');
  if(van)box(0,.241,-.119,.26,.138,.33,paint);
  else box(0,.229,.127,.238,.089,.063,'#426274',0,-.586);
  box(0,van ? .301:.267,-.043,.252,.04,van ? .459:.298,paint);
  for(const s of [-1,1]) {
    box(.121*s,.213,-.05,.023,.11,.03,paint);
    box(.089*s,.146,.311,.068,.043,.015,'#f7efc6');
    box(.095*s,.147,-.311,.069,.044,.015,'#d94837');
    for (const z of [-.17,.17]) {
      box(.126*s,.065,z,.064,.118,.115,'#303236');
      box(.159*s,.068,z,.01,.058,.058,'#a59e93');
    }
  }
}

export function makeIsland() {
  let seed=14671;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>0)/4294967296;
  const root=new THREE.Group(); root.name='Harbour island';
  const {batch,dispose}=batcher();
  const opaque=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,side:THREE.DoubleSide});
  const canalMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.33,side:THREE.DoubleSide});
  const stone=batch(), sand=batch(), water=batch(), detail=batch();
  const p=14.1,q=9.03;
  const perimeter=loop([[-q,p],[q,p],[p,q],[p,-q],[q,-p],[-q,-p],[-p,-q],[-p,q]],.47);
  const core=loop([[-9.4,9.4],[9.4,9.4],[9.4,-9.4],[-9.4,-9.4]],.572);
  const map=groundMap(perimeter,rand);
  waterfront(stone,sand,rand);
  river(stone,water,rand);
  landscaping(detail,map,rand);
  docks(stone,rand);
  const beach=sand.mesh('Tidal sand',opaque);
  beach.castShadow=false;
  const canal=water.mesh('Canal',canalMat);
  canal.castShadow=false;
  root.add(map.finish(),beach,canal,stone.mesh('Masonry, bridges and boardwalks',opaque),detail.mesh('Park and street trees',opaque));
  const boats=[],cars=[];
  const moorings=[
    [-.127,19.65,'#4d89a6'],[-.319,19.45,'#b65e40'],[.435,19.76,'#337e98'],[.591,19.41,'#b55b40'],
    [-1.146,19.51,'#db9b44'],[1.53,19.78,'#588aaa'],[2.44,19.34,'#a34d46'],[-2.81,19.59,'#418176']
  ];
  root.add(harbourShadows(moorings));
  for(const [a,r,tint] of moorings) {
    const b=batch(); yacht(b,tint,boats.length%2===0);
    const model=b.mesh('Cabin cruiser',opaque);
    model.position.set(...polar(a,r,sea));
    model.rotation.order='YXZ';
    model.rotation.y=a+(boats.length%2?PI:0);
    root.add(model); boats.push(model);
  }
  const paints=['#e7a93d','#d85c44','#4782a9','#e5ddc0','#a43636','#63a9ae','#f8c355'];
  for(let j=0;j<13;j++){
    const b=batch(); car(b,paints[j%paints.length],j%4===1);
    const mesh=b.mesh('City traffic',opaque); root.add(mesh);
    const route=j<8?perimeter:core;
    const phase=j<8 ? (j+.306)/8 : (j-8+.613)/5;
    const direction=(j%3===2)?-1:1;
    cars.push({mesh,route,phase,direction});
  }
  dispose();
  function update(t){
    for(let j=0;j<boats.length;j++) {
      const b=boats[j];
      b.position.y=sea+.032*sin(1.59*t+3.7*j);
      b.rotation.z=.045*sin(t*1.82+2.3*j);
      b.rotation.x=.032*cos(t*1.34+3.2*j);
    }
    for(const {mesh,route,phase,direction} of cars) {
      const d=direction*(route===core?1.28:1.55)*t+phase*route.length;
      const a=route.sample(d-.14*direction), b=route.sample(d+.14*direction);
      const yaw=Math.atan2(b[0]-a[0],b[1]-a[1]);
      const x=(a[0]+b[0])*.5-.242*cos(yaw);
      const z=(a[1]+b[1])*.5+.242*sin(yaw);
      const amp=route===core ? .35 : .235;
      const height=u=>bridgeHeight(u,amp);
      const bridge=z>8&&x>=0&&x<=4.7;
      const pitch=bridge?-Math.atan((height(b[0])-height(a[0]))/.28):0;
      mesh.position.set(x,bridge ? .011+height(x) : .004,z);
      mesh.rotation.set(pitch,yaw,0,'YXZ');
    }
  }
  update(0);
  return {root,update,cars};
}
