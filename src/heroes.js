// Five launchable landmarks, in city units. All decorative surfaces share
// vertex-colour buffers with their parent structure, including the trusses.
import * as THREE from 'three';

const TAU = 2 * Math.PI
const mix = (a,b,t) => a+(b-a)*t
const lerp = (a,b,t) => a.map((n,i)=>mix(n,b[i],t))
const offset = (a,b,s=1) => a.map((n,i)=>n+b[i]*s)
const radiusPoint = (a,y,r) => [Math.sin(a)*r,y,Math.cos(a)*r]
export const rotate = (x,y,z,a) => [x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)]
const square = (y,w,d=w,x=0,z=0) => [[x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d],[x-w,y,z-d]]
const circle = (y,r,n=24,x=0,z=0) => Array.from({length:n},(_,i)=>offset(radiusPoint(i*TAU/n,y,r),[x,0,z]))
const palette = new Map()
function rgb(hex) {
  if (!palette.has(hex)) palette.set(hex,new THREE.Color(hex).toArray())
  return palette.get(hex)
}

// Clockwise horizontal sections, starting at the front-left corner.
// Sections can taper or lean, so neither plinths nor braces require matrices.
export class Parts {
  points=[]
  colors=[]
  tri(a,b,c,col) {
    const ink=rgb(col)
    this.points.push(...a,...b,...c)
    this.colors.push(...ink,...ink,...ink)
  }
  quad(a,b,c,d,col) {
    this.tri(a,b,c,col)
    this.tri(c,d,a,col)
  }
  skin(lo,hi,col) {
    for(let i=0;i<lo.length;i++){
      const j=(i+1)%lo.length
      this.quad(lo[i],lo[j],hi[j],hi[i],Array.isArray(col)?col[i%col.length]:col)
    }
  }
  solid(lo,hi,col,cap=col) {
    this.skin(lo,hi,col)
    for(let i=1;i<lo.length-1;i++){
      this.tri(lo[0],lo[i+1],lo[i],Array.isArray(col)?col[0]:col)
      this.tri(hi[0],hi[i],hi[i+1],Array.isArray(cap)?cap[0]:cap)
    }
  }
  drum(y,h,r,col,n=24,top=r,x=0,z=0) {
    this.solid(circle(y,r,n,x,z),circle(y+h,top,n,x,z),col)
  }
  box(y,h,w,col,d=w,x=0,z=0,top=w) {
    this.solid(square(y,w,d,x,z),square(y+h,top,d*top/w,x,z),col)
  }
  beam(a,b,w,col,d=w) {
    const dy=new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
    if(dy.lengthSq()<1e-10)return
    dy.normalize()
    const dx=new THREE.Vector3(0,0,1)
    if(Math.abs(dy.z)>.95) dx.set(1,0,0)
    dx.cross(dy).normalize()
    const dz=dx.clone().cross(dy).multiplyScalar(d/2).toArray()
    const side=dx.multiplyScalar(w/2).toArray()
    const ring=p=>[offset(offset(p,side,-1),dz),offset(offset(p,side),dz),offset(offset(p,side),dz,-1),offset(offset(p,side,-1),dz,-1)]
    this.solid(ring(a),ring(b),col)
  }
  mesh(name,roughness=.55,metalness=.08) {
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.points,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3))
    g.computeVertexNormals()
    const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,metalness,roughness}))
    m.name=name
    m.castShadow=m.receiveShadow=true
    return m
  }
}

export function group(name) {
  const g=new THREE.Group()
  g.name=name
  return g
}

// White swept wings with red tips and dark-blue leading edges. The hinge is
// at the narrow root, so deployment reads as a mechanical snap.
function airfoil(root,sign,span,y,x,chord) {
  const p=new Parts()
  // Cross-sections perpendicular to the span, wound along the positive X axis.
  const wing=t=>{
    const x=span*t,y=.08*t,z=-span*t*.24,h=.058-.034*t,d=chord*(1-.56*t)
    return [[x,y+h,z+d],[x,y-h,z+d],[x,y-h,z-d],[x,y+h,z-d]]
  }
  const stops=[0,.17,.76,.84,1]
  for(let i=0;i<4;i++){
    const a=wing(stops[i]), b=wing(stops[i+1])
    const mat=i===3?0xee4b36:i===0?0xd5dde3:0xfffaf1
    p.solid(a,b,[i===3?0xab2928:0x637385,0xb4c8d8,0x53677b,mat],mat)
  }
  p.beam(wing(.17)[0],wing(.76)[0],.036,0xe8f2f9)
  p.beam(wing(.19)[3],wing(.76)[3],.026,0x586b80)
  const mesh=p.mesh('Fold-out wing',.43,.18)
  mesh.position.set(sign*x,y,0)
  mesh.rotation.y=sign<0?Math.PI:0
  if(sign<0)mesh.scale.z=-1
  mesh.visible=false
  root.add(mesh)
  return t=>{
    mesh.visible=t>0
    mesh.scale.x=Math.max(.001,t)
    mesh.rotation.z=(1-t)*.55
  }
}

function taipei() {
  const root=group('Taipei 101')
  const teal=0x277d79, shadow=0x104b52, trim=0x93c8b6, pale=0xd3e2c8
  const stages=[]
  const attach=(p,y,name,detachable)=>{
    const mesh=p.mesh(name,.33,.19)
    mesh.position.y=y
    root.add(mesh)
    if(detachable)stages.push(mesh)
  }
  // A panelled, tapering entrance block supporting eight flared glass tiers.
  const base=new Parts()
  base.box(0,.13,1.16,0xbbc6b4)
  base.box(.13,.18,1.09,0x617b76)
  base.box(.31,1.44,1.03,teal,1.03,0,0,.77)
  const corners=square(.29,1.045), shoulder=square(1.75,.78)
  for(let k=0;k<4;k++){
    const j=(k+1)%4
    for(let i=0;i<9;i++){
      const s=i/9
      base.beam(lerp(corners[k],corners[j],s),lerp(shoulder[k],shoulder[j],s),i===0?.093:.031,i===0?trim:0x729f97)
    }
    const a=k*TAU/4
    base.solid(square(.13,.26,.12,0,1.02).map(v=>rotate(...v,a)),square(.79,.22,.12,0,.96).map(v=>rotate(...v,a)),0x23454b,0xf2d391)
    base.beam(rotate(-.29,.8,1.085,a),rotate(.29,.8,1.085,a),.068,0xf4ce7c)
  }
  for(let i=1;i<=9;i++){
    const w=1.046-.26*i/10
    base.box(.29+.146*i,.024,w,shadow)
  }
  base.box(1.74,.1,.842,trim)
  attach(base,0,'101 • lobby stage',true)
  const top=new Parts()
  for(let i=0;i<8;i++){
    const p=i<2?new Parts():top
    const y=i<2?0:1.84+i*.98
    const glass=[0x2a8885,0x2a8d88,0x35948e,0x308582][i%4]
    p.box(y,.072,.77,shadow)
    p.box(y+.065,.817,.733,glass,.733,0,0,.907)
    // Window mullions, floor seams, and the white upturned corner brackets.
    for(let f=1;f<8;f++){
      const w=.738+.174*f/8
      p.skin(square(y+.065+.817*f/8,w),square(y+.083+.817*f/8,w+.004),f===4?0x569f97:0x196966)
    }
    const bottom=square(y+.062,.746), upper=square(y+.89,.919)
    for(let k=0;k<4;k++){
      const j=(k+1)%4
      for(const f of [0,.18,.35,.5,.65,.82]) {
        p.beam(lerp(bottom[k],bottom[j],f),lerp(upper[k],upper[j],f),f===0?.056:.014,f===0?trim:0x60aaa0)
      }
      p.beam(upper[k],offset(upper[k],[upper[k][0]*.044,.155,upper[k][2]*.044]),.055,pale)
    }
    p.box(y+.876,.052,.94,trim)
    p.box(y+.928,.052,.856,shadow)
    if(i<2)attach(p,1.84+.98*i,'101 • tier '+(i+1),true)
  }
  // The crown has two setback storeys and a narrow lightning rod.
  top.box(9.68,.4,.47,teal)
  top.box(9.75,.034,.48,trim)
  top.box(9.88,.034,.48,trim)
  top.box(10.04,.064,.525,pale)
  top.box(10.10,.27,.30,0x48857e)
  top.box(10.36,.07,.33,0xe3be70)
  top.box(10.43,.19,.154,0x8eaba5)
  top.drum(10.6,.8,.071,0xe7e7dd,8,.016)
  attach(top,0,'101 • upper storeys',false)
  // Four raked fins pop out below the lowest tier.
  const fins=[]
  for(let i=0;i<4;i++){
    const p=new Parts()
    const edge=(z,w,y)=>[[-w,0,z],[w,0,z],[w,y,z],[-w,y,z]]
    p.solid(edge(0,.087,1.45),edge(.91,.038,.28),[0x304959,0xe7eeef,0x788d9c,0xf5f4e7],0xde412a)
    p.solid(edge(.91,.038,.28),edge(1.09,.026,.10),0xdf4638)
    const mesh=p.mesh('101 • stabilizer',.38,.21)
    const a=i*TAU/4
    mesh.rotation.y=a
    mesh.position.set(...radiusPoint(a,.03,.81))
    mesh.visible=false
    stages[0].add(mesh)
    fins.push(mesh)
  }
  return {root,stages,height:11.4,jets:[[0,0]],deploy(t){
    for(const part of fins){part.visible=t>0;part.scale.z=Math.max(.001,t)}
  }}
}

function pisa() {
  const root=group('Leaning Tower of Pisa'), lean=group('Bell tower')
  root.add(lean)
  lean.rotation.z=.215
  lean.rotation.x=.04
  lean.position.y=.175
  const p=new Parts()
  const ivory=0xffefd1, sand=0xd8b88a, warm=0xf7dbb1, cool=0xc6b69f
  // Recessed cylindrical drums behind open Romanesque arcades. A wedge at
  // each springing carries the outer arch and a darker inset soffit.
  function arcade(y,h,r,n,ground=false) {
    const step=TAU/n, w=r*Math.sin(step/2), depth=r*Math.cos(step/2)
    const h0=y+h-.10
    const arcTop=h0-.018
    const rise=w*.96
    const spring=arcTop-rise
    const colWidth=ground?.068:.046
    p.drum(y,h,r-.20,ground?0xb49876:0x716459,n)
    for(let i=0;i<n;i++){
      const a=i*step
      const [x,,z]=radiusPoint(a,0,r)
      p.drum(y+.02,spring-y,colWidth,i%3?ivory:warm,6,colWidth*.9,x,z)
      p.drum(y,.094,colWidth*1.45,cool,6,colWidth*1.14,x,z)
      p.drum(spring-.069,.073,colWidth*1.02,ivory,6,colWidth*1.58,x,z)
      const v=(dx,dy,dz=0)=>rotate(dx,dy,depth+dz,a+step/2)
      const arc=(j,inset=0)=>v(-Math.cos(Math.PI*j/6)*w,spring+Math.sin(Math.PI*j/6)*rise,inset)
      for(let j=0;j<6;j++){
        const lo=arc(j),hi=arc(j+1)
        p.quad(lo,hi,v(-Math.cos(Math.PI*(j+1)/6)*w,h0),v(-Math.cos(Math.PI*j/6)*w,h0),j%3===0?warm:ivory)
        p.quad(arc(j,-.105),arc(j+1,-.105),hi,lo,sand)
      }
      if(ground){
        const tint=i%3?0x654e3d:0x473e39
        p.quad(v(-w*.54,y,-.17),v(w*.54,y,-.17),v(w*.54,spring-.025,-.17),v(-w*.54,spring-.025,-.17),tint)
        p.solid(square(spring-.045,.072,.031).map(([a,b,c])=>v(a,b,c-.151)),square(spring+.055,.072,.031).map(([a,b,c])=>v(a,b,c-.151)),warm)
      }
    }
    p.drum(h0-.011,.048,r+.048,sand,n)
    p.drum(h0+.037,.063,r+.09,ivory,n)
  }
  // The first course is a wedge. Its upper edge leans along with the
  // galleries but its sole is level with the pavement, even in flight.
  const inverse=lean.quaternion.clone().invert()
  const sole=circle(-lean.position.y,1.18,32).map(v=>new THREE.Vector3(...v).applyQuaternion(inverse).toArray())
  p.solid(sole,circle(.104,1.14,32),cool)
  p.drum(.104,.03,1.135,warm,32)
  p.drum(.134,.018,1.108,ivory,32)
  arcade(.135,1.38,1.01,16,true)
  p.drum(1.515,.053,1.105,0xab8767,32)
  p.drum(1.568,.082,1.14,ivory,32)
  for(let i=0;i<6;i++){
    const y=1.65+i*.89
    arcade(y,.837,1.016,20)
    p.drum(y+.837,.053,1.092,i%2?cool:0xb69776,40)
  }
  p.drum(6.99,.055,1.08,ivory,32)
  arcade(7.045,.85,.765,10)
  p.drum(7.895,.055,.844,0xc5a276,24)
  p.drum(7.95,.034,.82,ivory,24)
  for(let i=0;i<24;i++){
    const [x,,z]=radiusPoint(i*TAU/24,0,.789)
    p.drum(7.98,.161,.014,0x816044,4,.014,x,z)
  }
  p.skin(circle(8.108,.802),circle(8.14,.802),0x967047)
  lean.add(p.mesh('Pisan marble galleries',.79,.02))
  const deploy=airfoil(lean,-1,1.84,3.83,.91,.64)
  return {root,height:8.1,jets:[[0,0]],deploy}
}

function eiffel() {
  const root=group('Eiffel Tower')
  const p=new Parts()
  const iron=0x835136, dark=0x603e2c, copper=0xb87748, light=0xe9ae6a, gold=0xffce76
  const jets=[]
  function truss(lo,hi,width,web) {
    for(let k=0;k<4;k++){
      const j=(k+1)%4
      p.beam(lo[k],hi[k],width,copper)
      p.beam(lo[k],lo[j],web,iron)
      p.beam(lo[k],hi[j],web,iron)
      p.beam(lo[j],hi[k],web,iron)
    }
  }
  // Four independent flared legs, each a hollow latticed box. The span
  // between them stays fully open, even when seen directly from below.
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=sx*1.335,z=sz*1.335
    jets.push([x,z])
    p.box(0,.073,.294,dark,.294,x,z)
    p.box(.073,.092,.303,0xcea272,.303,x,z,.28)
    p.box(.165,.077,.256,copper,.256,x,z)
    const rings=[[.237,1.335,.214],[.64,1.17,.2],[1.05,1.015,.18],[1.46,.89,.166],[1.88,.769,.154],[2.22,.69,.147],[2.62,.57,.138],[3.03,.465,.131],[3.45,.366,.119]]
    let lo
    for(const [y,c,w] of rings){
      const hi=square(y,w,w,c*sx,c*sz)
      if(lo)truss(lo,hi,.064,.032)
      lo=hi
    }
    // Highlight the outermost strut, like a painted rolled-steel flange.
    for(let j=1;j<rings.length;j++){
      const point=([y,c,w])=>[(c+w+.022)*sx,y,(c+w+.022)*sz]
      p.beam(point(rings[j-1]),point(rings[j]),.041,light)
    }
  }
  // The four cast-iron arch ribs and fan-shaped spandrels under level one.
  for(let side=0;side<4;side++){
    const v=(x,y,z)=>rotate(x,y,z,side*TAU/4)
    const point=(i,rise)=> {
      const a=i*Math.PI/16
      const y=.46+rise*Math.sin(a)
      const z=1.46-.32*(y-.46)
      return v(-1.095*Math.cos(a),y,z)
    }
    for(let i=0;i<16;i++) {
      p.beam(point(i,1.12),point(i+1,1.12),.075,copper,.058)
      p.beam(point(i,1.23),point(i+1,1.23),.043,iron)
      p.beam(point(i,1.12),point(i+1,1.23),.025,light)
      if(i>=2 && i<=14){
        const x=-.858*Math.cos(Math.PI*i/16)
        p.beam(point(i,1.23),v(x,1.91,.9),.032,iron)
      }
    }
  }
  function deck(y,width,h,panes){
    p.box(y,.055,width*1.006,dark)
    p.box(y+.055,.035,width,light)
    p.box(y+.09,h-.126,width*.93,0x533d30)
    for(let k=0;k<4;k++) {
      const a=k*TAU/4
      for(let i=0;i<=panes;i++){
        const x=width*.93*(2*i/panes-1)
        p.beam(rotate(x,y+.085,width*.942,a),rotate(x,y+h-.03,width*.942,a),.028,copper)
      }
    }
    p.box(y+h-.046,.046,width,copper)
    p.box(y+h,.022,width*1.006,light)
  }
  deck(1.87,1.018,.235,14)
  deck(3.38,.614,.216,9)
  // The upper tower narrows in a continuous curve into the observation room.
  const rings=[[3.57,.49],[3.95,.413],[4.35,.352],[4.76,.312],[5.15,.276],[5.54,.245],[5.94,.222],[6.35,.204],[6.76,.188],[7.14,.174],[7.5,.163],[7.84,.152],[8.17,.141],[8.48,.129],[8.76,.12]]
  for(let i=1;i<rings.length;i++){
    const [y,w]=rings[i], [prev,lower]=rings[i-1]
    truss(square(prev,lower),square(y,w),i<5?.064:.049,i<7?.033:.024)
    if(i===3 || i===9)p.box(y-.022,.046,w+.045,copper)
  }
  deck(8.695,.298,.225,5)
  p.box(8.94,.087,.235,copper,.235,0,0,.166)
  p.box(9.02,.12,.174,gold)
  p.box(9.14,.084,.203,copper,.203,0,0,.108)
  p.drum(9.22,.24,.108,iron,8,.073)
  p.drum(9.46,.47,.053,gold,8,.027)
  p.drum(9.93,.27,.029,0xb15638,6,.011)
  root.add(p.mesh('Puddled iron lattice',.54,.19))
  return {root,height:10.2,jets,deploy(){}}
}

function gherkin() {
  const root=group('The Gherkin')
  const p=new Parts()
  p.drum(0,.115,1.045,0xa0acb7,32)
  p.drum(.115,.215,.838,0x2f4a5c,32)
  for(let i=0;i<24;i++) {
    const a=i*TAU/24
    p.beam(radiusPoint(a,.11,.93),radiusPoint(a,.34,.978),.052,0xced6d9)
    if(i%4===0) p.beam(radiusPoint(a,.16,.84),radiusPoint(a,.31,.84),.108,0xf3ca86)
  }
  // Half-step successive rings twist alternating facets into the glazed
  // spiral. Pale diagonal ribs interlock across the darker ventilation bays.
  const rings=[.97,1.032,1.091,1.137,1.178,1.208,1.221,1.224,1.219,1.205,1.174,1.125,1.064,.988,.897,.791,.674,.542,.381,.198,.012]
  const n=18
  const point=(i,j)=>radiusPoint((i+j*.5)*TAU/n,.314+j*(5.886/20),rings[j])
  const glass=[0x335676,0x719ab7,0x87aec3,0x2e526f,0x86aeca,0x648fac]
  for(let j=0;j<20;j++)for(let i=0;i<n;i++){
    const a=point(i,j),b=point(i+1,j),c=point(i,j+1),d=point(i-1,j+1)
    p.tri(a,b,c,glass[i%6])
    p.tri(a,c,d,glass[(i+5)%6])
    p.beam(a,c,i%3===0?.029:.018,i%3===0?0xdbedf2:0xb8cdd5)
    p.beam(a,d,(i+j)%2===0?.027:.015,(i+j)%2===0?0xd7e8ed:0x9ab8c6)
  }
  p.drum(6.12,.08,.152,0x9cbdcf,18,.025)
  root.add(p.mesh('Diagrid and spiral glazing',.25,.28))
  return {root,height:6.2,jets:[],deploy(){}}
}

function burj() {
  const root=group('Burj Khalifa')
  const p=new Parts()
  const silver=0xc5d5df, pale=0xe5ebee, blue=0x7c9bb6
  const wings=[.388, .388+TAU/3, .388+2*TAU/3]
  const glazing=[0x8daec7,0x7294ac,0x8daac0,0x608499,0x85a5bc,0xaac3d3,0x7399b1,0x8faec7]
  p.drum(0,.153,1.23,0xa5b0b8,24,1.18)
  // Three round-ended wings step inward at staggered levels. The upper
  // spire remains cylindrical once the buttresses have fallen away.
  for(let k=0;k<3;k++) {
    const a=wings[k]
    let h=.15
    for(let j=0;j<6;j++){
      const r=.325-.036*j
      const span=.91-.131*j
      const rise=j===0?1.15+k*.48:1.48
      const section=(y,b=0)=>{
        const v=(x,z)=>rotate(x,y,z,a)
        const ring=[]
        for(let i=0;i<=6;i++){
          const angle=-Math.PI/2+Math.PI*i/6
          ring.push(v((r+b)*Math.sin(angle),span+(r+b)*Math.cos(angle)))
        }
        ring.push(v(r+b,-.03),v(-r-b,-.03))
        return ring
      }
      p.solid(section(h),section(h+rise-.09),glazing,silver)
      const count=Math.round(rise/.12)
      for(let floor=1;floor<count;floor++){
        const y=h+floor*(rise-.09)/count
        p.skin(section(y,.004),section(y+.021,.004),floor%5===0?0xdbe2e8:0x52778c)
      }
      for(const i of [0,2,4,6,7,8])p.beam(section(h,.014)[i],section(h+rise-.08,.014)[i],i===0||i===6?.039:.023,pale)
      for(const s of [-1,1]){
        const v=y=>rotate((r+.011)*s,y,span*.56,a)
        p.beam(v(h),v(h+rise-.08),.026,silver)
      }
      p.solid(section(h+rise-.09,.027),section(h+rise,.027),silver,pale)
      h+=rise
    }
  }
  const stages=[[.15,.415],[3.18,.356],[5.69,.284],[7.61,.218],[8.86,.178],[9.71,.126],[10.48,.079],[11.27,.044],[12.8,.01]]
  for(let i=1;i<stages.length;i++){
    const [y,r]=stages[i-1],[to,r2]=stages[i]
    p.drum(y,to-y,r,i===stages.length-1?pale:blue,12,i===stages.length-1?r2:r)
    if(i>=stages.length-1)continue
    p.drum(to-.076,.076,r+.014,silver,12)
    for(let z=y+.107;z<to-.11;z+=.109)p.skin(circle(z,r+.004,12),circle(z+.023,r+.004,12),0xb3ccdb)
    for(let n=0;n<6;n++) p.beam(radiusPoint(n*TAU/6,y,r),radiusPoint(n*TAU/6,to,r),.024,silver)
  }
  root.add(p.mesh('Buttressed silver spire',.32,.19))
  const left=airfoil(root,-1,.924,.59,.63,.354),right=airfoil(root,1,.924,.59,.63,.354)
  const shaft=group('Endless basement')
  const b=new Parts()
  b.box(-10.78,10.78,.761,0x697988)
  for(let i=0;i<15;i++){
    const y=-.706*(i+1)
    b.box(y,.094,.816,0xa1a9ad)
    for(let k=0;k<4;k++){
      const v=(x,d)=>rotate(x,y+d,.769,k*TAU/4)
      b.beam(v(-.68,.136),v(.68,.63),.063,0x404d5d)
      b.beam(v(-.68,.63),v(.68,.136),.063,0x4c5866)
      b.beam(v(-.614,.536),v(-.324,.536),.091,i%3===0?0xff773d:0xffdf8d)
    }
  }
  for(let k=0;k<4;k++){
    const pillar=y=>rotate(.695,y,.695,k*TAU/4)
    b.beam(pillar(-10.79),pillar(0),.19,0xb6bdc1)
  }
  b.box(-10.8,.174,.848,0xebb646)
  b.drum(-11,.2,.422,0x30374b,12,.591)
  shaft.add(b.mesh('Reinforced underground floors',.75,.04))
  shaft.visible=false
  root.add(shaft)
  return {root,height:12.8,jets:[[0,0]],shaft,deploy(t){left(t);right(t)}}
}

const makers={taipei,pisa,eiffel,gherkin,burj}
export function makeHero(kind) {
  return makers[kind]()
}
