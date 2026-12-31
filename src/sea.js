import * as THREE from 'three';

// Tileable value noise. The mip chain turns the shortest ripples into calm distant water.
export function noiseTile() {
  let seed=19527;
  const n=256, data=new Uint8Array(n*n*4);
  for(let i=0;i<data.length;i++){
    seed=Math.imul(seed,1664525)+1013904223|0;
    data[i]=seed>>>24;
  }
  const tex=new THREE.DataTexture(data,n,n);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}

function clouds(){
  const canvas=document.createElement('canvas');
  canvas.width=4096; canvas.height=512;
  const c=canvas.getContext('2d');
  let seed=12208;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>0)/4294967296;
  // Paint the distant banks first, then clusters of sunlit cumulus above them.
  for(let band=0;band<3;band++){
    for(let x=50;x<4120;x+=135+rnd()*300){
      const size=(21+band*13)*(.7+rnd()*.84), y=498-23*band-rnd()*(10+band*50);
      for(let repeat of [-4096,0,4096]){
        const state=seed;
        c.save(); c.translate(x+repeat,y);c.scale(1.51,.82);
        for(let j=0;j<20;j++){
          const u=rnd()*2-1;
          const f=Math.sqrt(1-u*u);
          const r=size*(.14+.74*f*rnd());
          const xx=u*size*1.95, yy=-r*.48-rnd()*size*.5*f;
          const g=c.createRadialGradient(xx-r*.36,yy-r*.46,.01,xx,yy,r*1.2);
          g.addColorStop(0,'#fffef8'); g.addColorStop(.47,'#f9fdff');g.addColorStop(.75,'#dbeef9');
          g.addColorStop(1,'rgba(208,227,246,0)');
          c.fillStyle=g;c.globalAlpha=(.27+band*.15)*(.6+rnd()*.38);
          c.beginPath(); c.arc(xx,yy,r*1.2,0,Math.PI*2); c.fill();
        }
        c.restore();
        if(repeat!==4096)seed=state;
      }
    }
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=THREE.RepeatWrapping;
  return texture;
}

export function makeSea(noise) {
  const uniforms={
    night:{value:0}, flare:{value:Array.from({length:3},()=>new THREE.Vector4())},
    t:{value:0}, tex:{value:noise}, sky:{value:clouds()},
    lens:{value:new THREE.Vector2()}, orient:{value:new THREE.Matrix3()},
    eye:{value:new THREE.Vector3()}, horizon:{value:.44}
  };
  const sea=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms, depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 screen;
      void main(){screen=position.xy;gl_Position=vec4(position.xy,1.,1.);}
    `,
    fragmentShader:`
      uniform float t,horizon,night;
      uniform vec4 flare[3];
      uniform vec2 lens;
      uniform vec3 eye;
      uniform mat3 orient;
      uniform sampler2D tex,sky;
      varying vec2 screen;
      float n(vec2 p){return texture2D(tex,p/256.).x;}
      void main(){
        vec3 ray=normalize(orient*vec3(screen*lens,-1.));
        float az=atan(ray.x,-ray.z);
        float h=screen.y-horizon+0.05*screen.x*screen.x;
        vec3 horizonCol=vec3(.83,.939,.985);
        float sunSide=pow(max(0.,dot(normalize(ray.xz),vec2(-.94,.341))),3.);
        vec3 light=vec3(1.,.97,.78);
        if(night>.5)horizonCol=vec3(.216,.218,.488);

        if(h>=0.) {
          vec3 air=mix(horizonCol,vec3(.276,.614,.869),smoothstep(-.1,.8,h));
          air+=sunSide*vec3(.145,.073,.012);
          vec4 cl=texture2D(sky,vec2(az*.63661977+.128+t*.001,h*1.34+.01));
          vec3 color=mix(air,cl.rgb,cl.a*.94);
          if(night>.5){
            vec2 grid=vec2(az*97.,h*26.);
            float stars=step(.881,n(floor(grid)+.5))*(1.-smoothstep(.015,.11,length(fract(grid)-.5)));
            color=mix(horizonCol,vec3(.021,.034,.155),smoothstep(-.14,.56,h));
            color+=vec3(.15,.048,.133)*sin(az*6.+t*.017)*exp(-h*6.);
            color+=cl.a*cl.rgb*vec3(.052,.031,.095)+vec3(.8,.84,1.)*stars;
          }
          gl_FragColor=vec4(mix(horizonCol,color,smoothstep(0.,.017,h)),1.);
          return;
        }
        vec2 p=eye.xz+ray.xz*(eye.y+.60)/max(.001,-ray.y);
        float r=length(p);
        vec2 flow=vec2(t*.52,t*.31);
        vec2 warp=vec2(n(p*.63),n(p*.68+64.))-.5;
        float reef=n(p*.83+warp)+.54*n(p*2.7+warp*2.);
        float shelf=1.-smoothstep(18.,24.8,r+reef*2.7-1.7);
        float sand=1.-smoothstep(18.45,20.75,r+reef-.75);
        vec3 sea=mix(vec3(.075,.325,.491),vec3(.193,.539,.70),smoothstep(-1.65,-.07,h));
        sea+=.055*(n(p*.25+warp)-.5)+.039*(reef-.81);
        sea=mix(sea,vec3(.04,.72,.728)+vec3(.08,.05,.035)*(reef-.45),shelf*.94);
        sea=mix(sea,vec3(.611,.883,.802),sand*.72);
        vec2 q=p+warp*.18;
        float ripple=n(q*vec2(4.,11.)+flow*2.3)*.53+n(q*vec2(8.,4.)-flow*1.7)*.47;
        float swell=n(q*vec2(1.2,3.2)+flow*.48)*.68+n(q*vec2(2.4,.8)-flow*.6)*.32;
        float dist=1.-smoothstep(30.,98.,length(eye.xz-p));
        float shine=pow(max(0.,dot(normalize(ray.xz),vec2(-.81,-.586))),21.);
        float line=sin(swell*16.+ripple*3.)*.5+.5;
        sea+=vec3(.11,.135,.145)*(ripple-.5+(.52-swell)*.74+line*.27)*dist;
        sea+=vec3(.13,.111,.064)*shine*(.68+line*.3);
        float peak=ripple*.73+swell*.27;
        float glitter=smoothstep(.78-.096*shine,.886-.107*shine,peak);
        sea+=light*(glitter*.8+smoothstep(.741,.93,1.-ripple)*.15)*dist;
        float shore=r-18.53+(swell-.5)*.64+sin(t*1.6+p.x*.7+p.y*.55)*.18;
        float foam=1.-smoothstep(.03,.49,abs(shore+.07));
        foam+=.55*(1.-smoothstep(.01,.21,abs(shore-.71-.14*sin(.93*t))));
        foam*=smoothstep(.225,.658,ripple*.56+reef*.24+line*.23);
        sea=mix(sea,vec3(.953,1.,.984),min(1.,foam));
        float mist=pow(smoothstep(-.57,.007,h),2.);
        sea=mix(sea,vec3(.66,.847,.917),mist*.87);
        sea=mix(sea,horizonCol,smoothstep(-.038,-.005,h));
        if(night>.5){
          sea=sea*vec3(.11,.19,.355)+vec3(.012,.022,.096);
          sea+=vec3(.023,.142,.178)*foam;
          sea+=vec3(.02,.12,.17)*pow(line,3.)*dist;
          float streak=pow(line,5.)*(.4+.6*dist);
          float lensX=screen.x+(ripple-.5)*.096;
          for(int i=0;i<3;i++){
            float falloff=exp(-abs(lensX-flare[i].x)*17.);
            sea+=flare[i].yzw*falloff*(.103+streak*1.22)*exp(h*.72);
          }
          float quay=exp(-max(0.,r-18.)*.32);
          float lamps=pow(max(0.,sin(atan(p.x,p.y)*43.+swell*5.)),5.);
          sea+=vec3(1.,.61,.23)*quay*lamps*(.28+streak*.8);
          sea=mix(sea,horizonCol,smoothstep(-.22,.01,h)*.86);
        }
        gl_FragColor=vec4(sea,1.);
      }
    `
  }));
  sea.renderOrder=-999;sea.frustumCulled=false;
  return {root:sea,
    setNight(on){uniforms.night.value=Number(on);},
    reflections:uniforms.flare.value,
    update(camera,time,elevation,transition) {
    uniforms.t.value=time;
    uniforms.eye.value.copy(camera.position);
    uniforms.orient.value.setFromMatrix4(camera.matrixWorld);
    const f=Math.tan(camera.fov*Math.PI/360);
    uniforms.lens.value.set(f*camera.aspect,f);
    uniforms.horizon.value=Math.min(1.16,.45-.22*Math.max(0,1-camera.aspect/1.12)+(elevation-.319)*2.38+transition*1.25);
  }};
}
