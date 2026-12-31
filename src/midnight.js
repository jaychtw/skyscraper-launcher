// Miniature landmarks. Widths and depths passed to Parts.box are half spans.
import * as THREE from 'three';
import { Parts, group, rotate } from './heroes.js';

const {sin, cos, PI}=Math, TAU=PI*2
const clamp=t=>Math.max(0,Math.min(1,t))
function ease(t){t=clamp(t);return t*t*(3-2*t)}
function lantern(p,name){
  const m=p.mesh(name)
  m.material.dispose()
  m.material=new THREE.MeshBasicMaterial({vertexColors:true})
  m.castShadow=m.receiveShadow=false
  return m
}
function four(fn){
  for(let k=0;k<4;k++){
    const angle=k*PI/2
    fn((x,y,z)=>rotate(x,y,z,angle),k)
  }
}
function panel(p,v,left,bottom,right,top,z,color){
  p.quad(v(left,bottom,z),v(right,bottom,z),v(right,top,z),v(left,top,z),color)
}

// Continuous window strips and evenly spaced stone piers are carried on
// separate planes, a little forward of the backing wall on all elevations.
function bays(p,y,h,w,d,columns,floors,stone,glass,accent=stone){
  p.box(y,h,w,stone,d)
  four((v,k)=>{
    const width=k%2?d:w, depth=k%2?w:d
    const n=k%2?Math.max(3,Math.round(columns*d/w)):columns
    const step=(width-.07)*2/n
    for(let j=0;j<n;j++){
      const x=(j+.5-n/2)*step
      if(j%3===0)p.beam(v(x-.47*step,y+.015,depth+.013),v(x-.47*step,y+h-.015,depth+.013),.035,accent)
      for(let i=0;i<floors;i++){
        const color=(i*3+j*5+k)%19
        const ink=color===0?0xffdc92:color===3?0x8aabb9:glass
        panel(p,v,x-step*.315,y+h*(i+.14)/floors,x+step*.315,y+h*(i+.87)/floors,depth+.011,ink)
      }
    }
  })
}
// The signs are physical four-sided panels, including a tiny countdown
// display that is legible from either end of the avenue.
function times(){
  const root=group('One Times Square'),p=new Parts(),signs=new Parts()
  const blue=0x203251,steel=0x7b899b,white=0xffffde,cyan=0x45f4ff,pink=0xff3c85,gold=0xffc32c
  p.box(0,.167,1.008,0x485373,1.137)
  bays(p,.167,4.813,.873,1.033,7,17,steel,blue)
  p.box(4.98,.164,1.014,blue,1.144)
  const displays=[]
  const letters={
    N:['10001','11001','10101','10011','10001'],
    Y:['10001','01010','00100','00100','00100'],
    C:['1111','1000','1000','1000','1111'],
    3:['111','001','111','001','111'],
    2:['111','001','111','100','111'],
    1:['010','110','010','010','111'],
    star:['00100','10101','01110','10101','00100'],
    heart:['0110110','1111111','1111111','0111110','0011100','0001000']
  }
  function symbol(target,v,mark,x,y,size,z,color){
    const cells=letters[mark]
    cells.forEach((row,r)=>{
      for(let i=0;i<row.length;i++){
        if(row[i]==='0')continue
        const l=x+(i-row.length*.5)*size,b=y+(cells.length*.5-1-r)*size
        panel(target,v,l,b,l+.973*size,b+.973*size,z,color)
      }
    })
  }
  four((v,k)=>{
    const z=k%2?.951:1.106
    panel(p,v,-.84,.65,.84,4.947,z,blue)
    for(const [y,h,c] of [[.71,.695,0x902f77],[1.49,.86,0x235abe],[2.44,1.39,0x1b2851],[3.905,.991,0xc12d48]]){
      panel(signs,v,-.791,y,.791,y+h,z+.01,c)
      for(let i=-5;i<=5;i++)panel(signs,v,i*.142-.024,y+h-.074,i*.142+.024,y+h-.027,z+.018,gold)
    }
    for(const s of [-1,1])p.beam(v(s*.839,.65,z),v(s*.839,4.883,z),.056,steel)
    for(let j=-2;j<=2;j++){
      const x=j*.3
      for(const s of [-1,1])signs.beam(v(x+s*.122,1.174,z+.04),v(x,.967,z+.04),.094,gold)
    }
    for(const [letter,x] of [['N',-.507],['Y',.018],['C',.501]])symbol(signs,v,letter,x,1.891,.088,z+.027,white)
    symbol(signs,v,'heart',0,3.131,.177,z+.029,pink)
    for(const x of [-.512,0,.512])symbol(signs,v,'star',x,4.392,.093,z+.03,x?gold:cyan)
  })
  for(let n=1;n<=3;n++){
    const q=new Parts()
    four((v,k)=>{
      const z=k%2?1.01:1.165
      panel(q,v,-.79,2.44,.79,3.83,z,0x223774)
      symbol(q,v,n,0,3.135,.23,z+.012,n===1?gold:cyan)
    })
    const countdown=lantern(q,'Count '+n)
    displays.push(countdown)
    root.add(countdown)
  }
  p.box(5.144,.2,.503,steel)
  p.drum(5.344,2.392,.07,0xcfe3ef,12,.058)
  for(const s of [-1,1]){
    p.beam([s*.8,5.144,0],[s*.05,5.956,0],.064,steel)
    p.beam([0,5.144,s*.8],[0,5.956,s*.05],.064,steel)
  }
  const crystal=new THREE.IcosahedronGeometry(.538,2)
  const colors=[],palette=[0xfff6bd,0x4be1fe,0xff77af,0xa7ffff,0xffffff,0xffc321]
  for(let i=0;i<crystal.attributes.position.count/3;i++){
    const c=new THREE.Color(palette[(i*17+(i%7)*3)%palette.length]).toArray()
    colors.push(...c,...c,...c)
  }
  crystal.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
  const ball=new THREE.Mesh(crystal,new THREE.MeshBasicMaterial({vertexColors:true}))
  ball.name='Crystal ball'
  root.add(p.mesh('Broadway billboards'),lantern(signs,'Broadway lights'),ball)
  return {root,height:7.953,jets:[[0,0]],igniteAt:1.8,deploy(t){
    const u=clamp(t)
    ball.position.y=7.415-1.449*ease(u*1.08)
    ball.rotation.y=TAU*1.5*u
    ball.scale.setScalar(1+.206*sin(PI*ease((u-.817)*5.45)))
    const number=u>0&&u<.90?3-Math.floor(u/.3):0
    displays.forEach((display,i)=>display.visible=number===i+1)
  }}
}

function bigben(){
  const root=group('Elizabeth Tower · Big Ben'),p=new Parts(),glow=new Parts(),hands=[]
  const stone=0xe5bc76,cream=0xffdd96,dark=0x23354c,slate=0x315260,gold=0xf0ac39
  p.box(0,.18,.947,0xa16a3c)
  p.box(.18,.269,.878,stone)
  p.box(.449,4.831,.762,0xc7914d)
  for(let i=0;i<6;i++){
    const y=.449+i*.805
    p.box(y,.058,.792,cream)
    four(v=>{
      for(let j=-2;j<=2;j++){
        const x=j*.24
        panel(p,v,x-.068,y+.083,x+.068,y+.604,.777,dark)
        p.tri(v(x-.068,y+.604,.777),v(x+.068,y+.604,.777),v(x,y+.705,.777),dark)
        panel(p,v,x-.059,y+.164,x+.059,y+.516,.785,0x496070)
        p.beam(v(x+.112,y+.084,.792),v(x+.112,y+.776,.792),.051,stone)
      }
    })
  }
  for(const x of [-1,1])for(const z of [-1,1]){
    p.box(.449,4.831,.123,cream,.123,x*.701,z*.701)
    p.box(5.488,1.868,.09,gold,.09,x*.85,z*.85)
    p.box(7.456,.563,.154,cream,.154,x*.82,z*.82,.032)
    p.drum(8.019,.273,.04,gold,8,.01,x*.82,z*.82)
  }
  p.box(5.28,.12,.849,slate)
  p.box(5.4,.088,.956,cream)
  p.box(5.488,1.868,.857,slate)
  p.box(7.356,.113,.948,gold)
  p.box(7.469,.053,.867,dark)
  four((v,k)=>{
    const hand=new Parts(),cy=6.42
    const dial=(a,r,d)=>v(sin(a)*r,cy+cos(a)*r,d)
    for(let i=0;i<48;i++){
      const a=i*TAU/48,b=(i+1)*TAU/48
      glow.tri(v(0,cy,.886),dial(b,.671,.886),dial(a,.671,.886),0xfff4c8)
      for(const [lo,hi,color] of [[.67,.72,dark],[.72,.776,gold]]){
        p.quad(dial(a,lo,.885),dial(b,lo,.885),dial(b,hi,.885),dial(a,hi,.885),color)
      }
      if(i%4===0){
        const step=i%12===0?.052:.031,r=i%12===0?.464:.521
        glow.quad(dial(a-step,r,.906),dial(a+step,r,.906),dial(a+step,.642,.906),dial(a-step,.642,.906),dark)
      }
    }
    for(const x of [-1,1])for(const y of [-1,1]){
      const cx=x*.626,yy=cy+y*.658
      p.quad(v(cx-.104,yy,.913),v(cx,yy-.104,.913),v(cx+.104,yy,.913),v(cx,yy+.104,.913),gold)
    }
    hand.beam([0,-.117,0],[0,.516,0],.069,dark)
    hand.tri([-.077,.389,.044],[.077,.389,.044],[0,.564,.044],dark)
    const minute=lantern(hand,'Minute hand')
    const hour=minute.clone()
    hour.name='Hour hand'
    hour.scale.set(1.49,.675,1)
    hour.position.z=-.09
    const pivot=group('Clock face')
    pivot.position.set(...v(0,cy,1.036));pivot.rotation.y=k*PI/2
    pivot.add(minute,hour);root.add(pivot);hands.push({minute,hour})
  })
  // Ribbed slate roof and the gilded lantern above the belfry.
  p.box(7.522,1.062,.769,slate,.769,0,0,.382)
  p.box(8.584,.093,.486,gold)
  p.box(8.677,.541,.337,dark)
  p.box(9.218,.105,.434,gold)
  p.box(9.323,.912,.39,slate,.39,0,0,.054)
  four(v=>{
    for(const x of [-1,-.5,0,.5]){
      p.beam(v(x*.775,7.55,.775),v(x*.377,8.611,.377),.035,cream)
      p.beam(v(x*.351,8.681,.35),v(x*.351,9.214,.35),.067,stone)
      p.beam(v(x*.391,9.321,.391),v(x*.06,10.235,.06),.032,gold)
    }
  })
  p.drum(10.235,.153,.105,gold,8,.079)
  p.drum(10.388,.352,.055,gold,8,.007)
  root.add(p.mesh('Gothic bell tower'),lantern(glow,'Backlit clock faces'))
  return {root,height:10.74,jets:[[0,0]],igniteAt:1.33,deploy(t){
    // Nine five-minute ticks advance the four dials from 11:15 to midnight.
    const n=clamp(t/.872)*9
    const remaining=9-Math.floor(n)-ease((n%1)*2.2)
    for(const {minute,hour} of hands){
      minute.rotation.z=TAU*remaining/12
      hour.rotation.z=minute.rotation.z/12
    }
  }}
}

function sydney(){
  const root=group('Sydney Opera House'),p=new Parts(),halls=[]
  const tile=0xfffae8,warm=0xe9dfc4,cool=0xc4d2da,glass=0x224056,gold=0xb98b5a
  p.box(0,.167,1.714,0xa86440,1.531)
  p.box(.167,.185,1.668,0xdc9160,1.498)
  p.box(.352,.055,1.687,0xf6c997,1.51)
  p.box(.407,.411,1.53,glass,1.349)
  p.box(.818,.069,1.598,0xe1b67b,1.46)
  for(const s of [-1,1]){
    for(let i=-7;i<=7;i++)p.box(.408,.404,.025,gold,.036,i*.207,1.355*s)
    for(let i=-6;i<=6;i++)p.box(.408,.404,.031,gold,.026,1.546*s,.212*i)
    for(let i=0;i<6;i++)p.box(.407+i*.068,.068,.189,0xf2c492,.514,s*(1.515-i*.042),0)
  }
  // Two banks of nested shells. Each fan is swept from a springing point
  // to an arched lip, with a ribbed glass curtain under the open end.
  function shell(q,heel,toe,h,w){
    const dir=Math.sign(toe-heel),steps=16,rows=10
    const roof=(a,b)=>{
      const t=b*PI*.5
      const arch=Math.sin(a*1.387)
      const span=sin(a*1.745)
      const x=heel+(toe-heel)*(a**1.43+.106*sin(PI*a)-.29*a*(1-cos(t)))
      return [x,h*arch*(.068+.932*cos(t)),dir*w*span*sin(t)]
    }
    const sill=b=>{
      const [x,,z]=roof(1,b)
      return [x-(toe-heel)*.314*cos(b*PI*.5),0,z]
    }
    for(let i=0;i<steps;i++){
      const a=i*2/steps-1,b=(i+1)*2/steps-1
      const color=i<3||i>=steps-3?cool:i%3===0?warm:tile
      for(let j=0;j<rows;j++){
        const t=j/rows,u=(j+1)/rows
        const start=roof(t,a),end=roof(u,a),right=roof(u,b)
        if(!j)q.tri(start,right,end,color)
        else q.quad(start,roof(t,b),right,end,color)
        if(i%4===0)q.beam(start,end,.025,tile)
      }
      const top=roof(1,a),next=roof(1,b)
      q.quad(sill(b),sill(a),top,next,i%3===0?0x486a7c:glass)
      q.beam(top,next,.069,tile)
      if(i%2===0)q.beam(top,sill(a),.032,0xd7b384)
    }
    for(const s of [-1,1]){
      for(let i=0;i<rows;i++){
        const a=roof(i/rows,s),b=roof((i+1)/rows,s)
        const foot=v=>[v[0],0,v[2]]
        if(i)q.quad(foot(a),foot(b),b,a,glass)
        q.beam(a,b,.036,warm)
      }
    }
  }
  for(const s of [-1,1]){
    const q=new Parts(),k=s===-1?1:.705
    shell(q,-1.487,.139,3.14*k,.635)
    shell(q,-.542,1.057,2.341*k,.61)
    shell(q,.447,1.605,1.451*k,.57)
    shell(q,-.46,-1.61,1.568*k,.591)
    const hall=q.mesh(s===-1?'Concert hall sails':'Opera theatre sails',.48,.025)
    hall.material.side=THREE.DoubleSide
    hall.position.set(0,.887,s*.679)
    halls.push(hall)
    root.add(hall)
  }
  root.add(p.mesh('Harbour podium and stairs'))
  return {root,height:4.027,igniteAt:1.165,jets:[[-.963,0],[0,0],[.963,0]],deploy(t){
    const u=ease(t)
    halls[0].rotation.x=-.69*u
    halls[1].rotation.x=.69*u
  }}
}

export const midnightHeroes={times,bigben,sydney}
