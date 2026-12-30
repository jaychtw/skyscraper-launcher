import * as THREE from 'three';
export function mergeGeometries(geos,useGroups=false) {
  const merged=new THREE.BufferGeometry();
  let n=0, ni=0;
  for(const g of geos){
    n+=g.attributes.position.count;
    ni+=g.index?.count??g.attributes.position.count;
    if(!g.attributes.normal) g.computeVertexNormals();
  }
  const ix=new (n>65535?Uint32Array:Uint16Array)(ni);
  let k=0,offset=0,slot=0;
  for(const g of geos){
    const count=g.index?.count??g.attributes.position.count;
    if(useGroups) merged.addGroup(k,count,slot++);
    for(let i=0;i<count;i++)ix[k++]=offset+(g.index?g.index.getX(i):i);
    offset+=g.attributes.position.count;
  }
  merged.setIndex(new THREE.BufferAttribute(ix,1));
  for(const a of ['position','normal','uv','color']){
    if(!geos.some(g=>g.attributes[a]))continue;
    const size=a==='uv'?2:3, target=new Float32Array(n*size);
    let p=0;
    for(const g of geos){
      const attr=g.attributes[a], len=g.attributes.position.count*size;
      if(attr)target.set(attr.array,p);
      else if(a==='color')target.fill(1,p,p+len);
      p+=len;
    }
    merged.setAttribute(a,new THREE.BufferAttribute(target,size));
  }
  return merged;
}
