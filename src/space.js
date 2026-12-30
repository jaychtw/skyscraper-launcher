import * as THREE from 'three';

// A deliberately toy-sized globe. Hand-sketched coastlines, ridged cloud belts and a soft limb.
function worldMap(){
  const el=document.createElement('canvas');el.width=2048;el.height=1024;
  const c=el.getContext('2d');
  c.fillStyle='#000'; c.fillRect(0,0,2048,1024);
  c.scale(2048/360,-1024/180); c.translate(180,-90);
  let seed=315;
  function edge(a,b,x,y){
    if(Math.abs(a-x)+Math.abs(b-y)<1.1) { c.lineTo(x,y);return; }
    seed=Math.imul(1664525,seed)+1013904223|0;
    const off=seed/2147483648*.124, mx=(x+a)*.5+(y-b)*off,my=(y+b)*.5+(a-x)*off;
    edge(a,b,mx,my); edge(mx,my,x,y);
  }
  function mass(...p){
    c.fillStyle='white'; c.beginPath(); c.moveTo(p[0],p[1]);p.push(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)edge(p[i-2],p[i-1],p[i],p[i+1]);
    c.closePath();c.fill();
  }
  mass(-167,66,-149,71,-118,69,-107,73,-83,69,-96,56,-78,54,-80,63,-59,54,-53,47,-71,42,-80,32,-81,24,-88,31,-97,28,-95,18,-88,21,-83,14,-76,8,-82,8,-95,15,-109,23,-117,32,-124,48,-139,59,-154,56,-168,53,-157,61);
  mass(-80,8,-70,13,-51,4,-49,-1,-35,-7,-40,-21,-54,-33,-65,-45,-67,-55,-74,-50,-72,-19,-81,-5);
  mass(-72,79,-43,84,-16,79,-23,68,-43,59,-51,70);
  mass(-17,15,-16,26,-7,35,11,36,19,31,33,31,43,12,52,12,42,-2,40,-15,33,-27,18,-35,11,-18,13,0,8,5,-8,5);
  mass(-10,37,-8,44,1,45,-5,49,9,55,26,59,24,66,13,56,5,60,21,70,41,66,64,70,97,77,124,72,155,71,179,66,177,62,164,59,161,51,157,55,140,55,132,43,128,34,121,37,120,24,109,20,105,9,99,14,104,1,95,7,92,21,80,8,71,22,59,25,56,17,43,12,33,31,28,41,21,39,14,44,15,37,10,43,2,42,-3,36);
  mass(112,-22,122,-15,132,-12,139,-17,143,-11,154,-27,146,-39,133,-33,115,-34);
  mass(95,5,105,-6,103,-2);mass(109,3,118,7,117,-4,111,-4);
  mass(106,-6,115,-8,110,-9);mass(132,-2,148,-5,151,-10,139,-7);
  mass(130,31,142,43,145,44,139,35);
  mass(-8,51,-4,59,1,53);mass(44,-23,50,-12,47,-24);
  mass(168,-47,176,-37,175,-43);
  mass(-180,-90,-180,-72,-110,-69,-64,-72,-57,-63,-50,-75,8,-71,71,-69,140,-66,180,-77,180,-90);
  return new THREE.CanvasTexture(el);
}
export function makeSpace(noise){
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-22,22,12,-12,.1,155);
  camera.position.z=58;
  const hemi=new THREE.HemisphereLight(0xf5fbff,0x93b6f6,2.15);
  const sun=new THREE.DirectionalLight(0xfff1d3,2.38);sun.position.set(-5,6,4);
  scene.add(hemi,sun);
  const u={clock:{value:0}, noiseMap:{value:noise}, land:{value:worldMap()}, aspect:{value:1},spin:{value:0}};
  const globe=new THREE.Mesh(new THREE.SphereGeometry(6.6,100,64),new THREE.ShaderMaterial({
    uniforms:u,
    vertexShader:`
      varying vec3 N;varying vec2 coord;
      void main(){N=normalMatrix*normal;coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 coord; varying vec3 N;
      uniform float clock;uniform sampler2D land,noiseMap;
      float n(vec2 p){return texture2D(noiseMap,p/256.).g;}
      void main(){
        vec3 normal=normalize(N);
        float d=dot(normal,normalize(vec3(-.67,.67,.43)));
        float rim=pow(1.-max(normal.z,0.),1.7);
        vec2 p=coord*vec2(65.,32.);
        float rough=n(p*1.5)*.64+n(p*3.)*.24+n(p*10.)*.12;
        float l=texture2D(land,coord).r;
        float shoal=texture2D(land,coord+.003,3.4).r;
        vec3 coast=vec3(.13,.79,.81);
        vec3 water=mix(vec3(.036,.26,.645),vec3(.07,.62,.9),rough*.38+normal.z*.58);
        water=mix(water,coast,smoothstep(.026,.47,shoal)*.94);
        vec3 soil=mix(vec3(.094,.586,.449),vec3(.777,.875,.443),smoothstep(.19,.85,rough));
        soil=mix(soil,vec3(1.,.82,.48),smoothstep(.45,.82,n(p*.55))*smoothstep(.07,.19,abs(coord.y-.5))*.63);
        soil=mix(soil,vec3(.92,.97,.99),smoothstep(.35,.413,abs(coord.y-.5)+.044*rough));
        vec3 col=mix(water,soil,l);
        vec2 wind=p*vec2(.97,2.85)+vec2(clock*.092,sin(p.x*.74));
        wind+=vec2(n(wind*.57),n(wind*.41))*1.8;
        float cloud=.69*n(wind)+.21*n(wind*2.)+.10*n(wind*5.);
        col*=1.-smoothstep(.611,.68,n(wind+vec2(.25,-.4)))*.13;
        col=mix(col,vec3(.976,.987,1.),smoothstep(.588,.749,cloud)*.93);
        col*=mix(vec3(.11,.235,.43),vec3(1.13,1.09,1.04),smoothstep(-.54,.61,d));
        col+=vec3(.026,.156,.31)*pow(1.-normal.z,.9);
        col=mix(col,vec3(.54,.936,1.),rim*.92);
        gl_FragColor=vec4(col,1.);
      }
    `
  }));
  globe.rotation.z=.28;
  const bg=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms:u,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=vec4(v,1.,1.);}`,
    fragmentShader:`
      varying vec2 v;uniform float aspect,clock,spin;uniform sampler2D noiseMap;
      float n(vec2 p){return texture2D(noiseMap,p/256.).b;}
      void main(){
        vec2 p=v*vec2(aspect,1.);
        float r=length(p);p.x+=spin*.14;
        float fog=n(p*2.)*.54+n(p*4.)*.26+n(p*9.)*.14+n(p*26.)*.06;
        float lane=abs(p.y-p.x*.4+.34+.42*(fog-.5));
        vec3 c=mix(vec3(.023,.047,.158),vec3(.132,.235,.452),fog*.66);
        c+=vec3(.126,.063,.26)*exp(-lane*3.)*fog;
        c+=vec3(.02,.184,.36)*exp(-r*r*2.1);
        gl_FragColor=vec4(c,1.);
      }`
  }));
  bg.frustumCulled=false;bg.renderOrder=-999;
  scene.add(bg,globe);
  // Radial bloom and four-point stars are small shared procedural sprites.
  const el=document.createElement('canvas');el.width=el.height=256;
  const c=el.getContext('2d');const g=c.createRadialGradient(128,128,0,128,128,128);
  for(const [stop,a] of [[0,1],[.56,.91],[.605,.8],[.63,.45],[.72,.15],[.88,.029],[1,0]])g.addColorStop(stop,'rgba(70,195,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,256,256);
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(el),blending:THREE.AdditiveBlending,depthWrite:false}));
  halo.position.z=-1;halo.scale.set(21.3,21.3,1);scene.add(halo);
  const particles=new THREE.Group();scene.add(particles);
  const vertices=[],colors=[];
  for(let i=0;i<1980;i++){
    let x=98*(Math.random()-.5),y=74*(Math.random()-.5),size=.018+Math.random()**4*.061;
    const tint=new THREE.Color().setHSL(.53+Math.random()*.12,.95,.59+Math.random()*.41);
    for(let axis=0;axis<(i%11===0?3:1);axis++){
      const w=size*(axis===2?3:axis===1?.33:1),h=size*(axis===1?3:axis===2?.33:1);
      vertices.push(x-w,y,-25,x,y-h,-25,x+w,y,-25,x-w,y,-25,x+w,y,-25,x,y+h,-25);
      for(let j=0;j<6;j++)colors.push(...tint.toArray());
    }
  }
  const stars=new THREE.BufferGeometry();stars.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));stars.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  particles.add(new THREE.Mesh(stars,new THREE.MeshBasicMaterial({vertexColors:true})));
  // Projected paths encircle the planet. Keep both tracks outside the bright limb.
  function loc(track,a){
    const x=[12.25,17.8][track]*Math.cos(a),y=[8.83,12.35][track]*Math.sin(a);
    return [x*.992-y*.125,y*.992+x*.125,Math.sin(a)*4];
  }
  const tracks=[];
  for(let i=0;i<2;i++){
    const points=Array.from({length:200},(_,j)=>new THREE.Vector3(...loc(i,Math.PI*j/100)));
    const line=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({transparent:true,opacity:.29,color:0x83deff,depthWrite:false}));
    tracks.push(line);scene.add(line);
  }
  return {scene,camera,update(list,aspect,time,turn,zoom,transition){
    const h=Math.max(16.35,20.7/aspect)/zoom*(1+transition*1.25);
    Object.assign(camera,{left:-h*aspect,right:h*aspect,top:h,bottom:-h});
    camera.updateProjectionMatrix();
    u.clock.value=time;u.aspect.value=aspect;u.spin.value=turn;
    globe.rotation.y=-.15-time*.059-turn;
    particles.rotation.z=turn*.048;
    tracks[1].visible=list.some(b=>b.index>=10);
    for(const b of list){
      const i=b.index;
      // Fill the inner path first, scattering successive arrivals around its circumference.
      const track=i<10?0:1;
      const phase=(track?(i-10)*7/18:i*3/10)*Math.PI*2+.27;
      const a=phase+time*(track?-.068:.094)+turn;
      const obj=b.satellite;
      obj.position.set(...loc(track,a));
      obj.rotation.set(Math.sin(time*.24+i)*.49,time*.31+i*26,Math.sin(time*.28+i*13)*.65+Math.cos(a)*.23);
      obj.scale.setScalar(b.size*Math.min(1,.12+(time-b.arrived)*2.7));
    }
  }};
}
