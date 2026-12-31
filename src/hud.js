const resources={
  en:{title:'Skyscraper Launcher',first:'SKYSCRAPER',second:'LAUNCHER',launched:'LAUNCHED',heroes:'HERO LANDMARKS',rebuild:'REBUILD CITY',rotate:'ROTATE 360°',orbit:'ORBIT VIEW',back:'ISLAND VIEW',tap:'TAP!',drag:['DRAG TO','ROTATE'],flight:'ON THE WAY TO ORBIT…',empty:'Launch a building to send it into orbit.',clear:'SKYLINE CLEARED!',lang:'Switch to Traditional Chinese',sound:'Mute sound',unmute:'Turn sound on',volume:'Volume',help:'Tap buildings to launch. Drag to rotate or tilt. Scroll or pinch to zoom. Use Left and Right to select, Enter to launch, A and D to rotate, and + and − to zoom.',pisa:'Leaning Tower of Pisa',burj:'Burj Khalifa',eiffel:'Eiffel Tower',gherkin:'The Gherkin',taipei:'Taipei 101',block:'Building',error:'The city needs WebGL. Please enable hardware acceleration or try a different browser.'},
  zh:{title:'摩天大樓發射器',first:'摩天大樓',second:'發射器',launched:'已發射',heroes:'地標建築',rebuild:'重建城市',rotate:'360° 旋轉',orbit:'軌道視角',back:'回到島嶼',tap:'點我！',drag:['拖曳','旋轉'],flight:'正在飛往軌道⋯',empty:'回到島嶼，點一下建築就能送它上軌道。',clear:'天際線清空！',lang:'切換為英文',sound:'關閉音效',unmute:'開啟音效',volume:'音量',help:'點一下建築就能發射。拖曳旋轉或調整角度，滾輪或雙指縮放。用左右方向鍵選擇建築，按 Enter 發射，A、D 旋轉，+、− 縮放。',pisa:'比薩斜塔',burj:'哈里發塔',eiffel:'艾菲爾鐵塔',gherkin:'小黃瓜大樓',taipei:'台北 101',block:'大樓',error:'這座城市需要 WebGL，請開啟硬體加速或改用其他瀏覽器。'}
};
Object.assign(resources.en,{
  bigben:'Big Ben',sydney:'Sydney Opera House',times:'One Times Square',
  midnight:'New Year’s Eve',day:'Daytime',cheers:'HAPPY NEW YEAR!'
});
Object.assign(resources.zh,{
  bigben:'大笨鐘',sydney:'雪梨歌劇院',times:'時報廣場一號大樓',
  midnight:'跨年夜',day:'白天',cheers:'新年快樂！'
});
const $=id=>document.getElementById(id);
const ink='#172c43', deep='#123351', white='#fffdf4';
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
export function makeHUD(s){
  const layer=$('hud'),c=layer.getContext('2d');
  const controls=['rebuild','rotate','orbit','lang','sound','edition'];
  let w,h,scale,small,txt,unit,top,bottom,edge,logoH,btnY;
  const rects={};
  const rgb=(y1,y2,...stops)=>{
    const g=c.createLinearGradient(0,y1,0,y2);
    stops.forEach((col,i)=>g.addColorStop(i/(stops.length-1),col));return g;
  };
  function path(d,fill,line,n=2){
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(line){c.lineWidth=n;c.strokeStyle=line;c.stroke(p);}
  }
  function box(x,y,b,h,r,fill,stroke,n=2){
    c.beginPath();c.roundRect(x,y,b,h,r);
    if(fill){c.fillStyle=fill;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=n;c.stroke();}
  }
  function drawAt(x,y,k,fn,a=0){
    c.save();c.translate(x,y);c.rotate(a);c.scale(k,k);fn();c.restore();
  }
  function font(size){
    c.font=(s.lang==='zh'?'500 ':'700 ')+size+'px Fredoka, "PingFang TC", "Microsoft JhengHei", sans-serif';
    c.textAlign='center';c.textBaseline='middle';
  }
  function text(word,x,y,size,fill=white,border=ink,n=size*.16,max=1000){
    font(size);
    if(border){c.lineWidth=n;c.strokeStyle=border;c.strokeText(word,x,y,max);}
    if(!/[\u3400-\u9fff]/.test(word)){c.strokeStyle=fill;c.lineWidth=size*.028;c.strokeText(word,x,y,max);}c.fillStyle=fill;c.fillText(word,x,y,max);
  }
  function rocket(){
    drawAt(0,0,1,()=>{
      path('M-9 19 Q-13 31 0 48 Q13 32 9 19 Z',rgb(19,47,'#dc4720','#ffba2c','#ffef66'),'#933318',1.8);
      path('M-5 20 L0 39 L6 20Z','#fffada');
      path('M-8 -6 Q-25 4 -22 25 L-10 17 L10 17 L22 25 Q25 4 8 -6Z',rgb(-4,22,'#fd7553','#bb1f24'),ink,2.5);
      box(-9,16,18,8,2,'#728594',ink,2.4);
      path('M0 -39 Q-23 -16 -10 19 L10 19 Q23 -16 0 -39Z',rgb(-9,19,'#fffef6','#bed7e8'),ink,2.7);
      path('M-10 -21 Q-7 -31 0 -38 Q8 -30 10 -21 Q0 -17 -10 -21Z','#ef4b39',ink,1.8);
      box(-7,-13,14,14,7,'#409bcb',deep,2.6);
      box(-4,-10,6,4,2,'#c9f7ff');
      path('M0 4 Q-5 13 0 29 Q5 13 0 4Z','#e73830',ink,1.8);
    },.725);
  }
  // Paint each outline across a whole line before laying down the next one.
  // Adjacent letters merge into a single enamelled silhouette.
  function logoLine(word,size,y,width,bend,gold) {
    const zh=s.lang==='zh';
    font(size);
    const chars=Array.from(word),advance=chars.map(k=>c.measureText(k).width);
    const tracking=zh?6:-1;
    const total=advance.reduce((a,b)=>a+b,0)+tracking*(chars.length-1);
    const stretch=width/total;
    const letters=[];let x=-total*.5;
    chars.forEach((ch,i)=>{
      const center=(x+advance[i]*.5)*stretch;x+=advance[i]+tracking;
      letters.push({ch,x:center,y:y+bend*(center*2/width)**2,a:Math.atan(8*bend*center/(width*width))});
    });
    function paint(offset,col,n=0){
      for(const l of letters){
        drawAt(l.x,l.y+offset,1,()=>{
          c.scale(stretch,1);
          if(n){c.strokeStyle=col;c.lineWidth=n;c.strokeText(l.ch,0,0);}
          else{c.fillStyle=col;if(!zh){c.lineWidth=1.6;c.strokeStyle=col;c.strokeText(l.ch,0,0);}c.fillText(l.ch,0,0);}
        },l.a);
      }
    }
    paint(8,'rgba(23,53,92,.27)',14);paint(6,'#69b5dd',14);
    paint(4,'#173658',13);paint(0,'#183958',11);
    paint(3,gold?'#8e421b':'#276798',4);
    if(!zh)paint(-1,gold?'#ffed9c':'#dbfbff',1.4);
    paint(0,gold?rgb(-22,23,'#fff799','#ffd452','#ff9c2b'):rgb(-24,19,'#fffef7','#c4eeff','#76c6ee'));
  }
  function logo(){
    const zh=s.lang==='zh';
    const shrink=s.orbit&&!small?.41:!small&&s.compact?.71:1;
    drawAt(w/2,top+unit*40*shrink,unit*shrink*.935,()=>{
      logoLine(txt.first,zh?51:66,0,zh?251:350,zh?6:17,false);
      logoLine(txt.second,zh?48:63,55,zh?194:276,zh?5:10,true);
    });
  }
  function place(id,x,y,b,a){
    const el=$(id),r={x,y,w:b,h:a};rects[id]=r;
    Object.assign(el.style,{left:x+'px',top:y+'px',width:b+'px',height:a+'px'});
  }
  function buttonIcon(id){
    if(id==='orbit'){
      if(!s.orbit)drawAt(0,-1,.42,rocket);
      else{
        path('M-16 9 Q-10 1 0 4 Q9 1 17 9 Q4 16 -16 9Z','#ffe491',ink,1.9);
        path('M0 5 Q3 -3 -2 -9 L1 -10 Q7 -2 4 5Z','#d89848',ink,1.7);
        path('M-2 -8 Q-14 -7 -10 1 Q-9 -4 -2 -4 Q-2 2 -6 4 Q4 4 2 -5 Q11 -7 13 -1 Q16 -11 2 -9 Q9 -14 9 -13 Q3 -19 -2 -12 Q-11 -18 -14 -10 Q-9 -12 -2 -8Z','#86df91',ink,1.6);
      }
    }else if(id==='rebuild'){
      path('M-12 -5 A14 14 0 1 1 -13 6 L-7 4 A8 8 0 1 0 -7 -4 L-3 0 L-15 1 L-16 -11 Z','#fffcea',deep,2);
    }else if(id==='rotate'&&s.auto){
      for(let a of [-9,2])box(a,-10,7,21,2,white,'#6d3a16',2);
    }else if(id==='rotate'){
      path('M-4 -8 L-4 -13 L6 -6 L-4 1 L-4 -3 C-18 -1 -16 4 -8 6 L-8 11 C-25 9 -26 -5 -4 -8Z M5 8 L5 13 L-5 6 L5 -1 L5 3 C19 1 17 -4 9 -6 L9 -11 C26 -9 27 5 5 8Z','#fff8da','#723708',2);
    }
  }
  function button(id,label){
    const r=rects[id],gold=id==='rotate',active=gold&&s.auto;
    const k=Math.min(r.h/56,r.w/139),bw=r.w/k,bh=r.h/k;
    const hover=s.hover===id,pressed=s.press===id;
    drawAt(r.x+r.w/2,r.y+r.h/2+(pressed?3:0),k,()=>{
      const rim=gold?'#934813':'#174576';
      const a=gold?['#ffec85','#ffbd37','#ed7c14']:['#82e6ff','#4db6e9','#2175bb'];
      if(active)a.splice(0,3,'#ffbd51','#ed8920','#cb5f0d');
      const x=-bw/2,y=-bh/2;
      c.shadowColor=gold?'rgba(103,43,4,.42)':'rgba(8,24,55,.42)';
      c.shadowBlur=5*k;c.shadowOffsetY=4*k;
      box(x,y+2,bw,bh,16,rim,deep,2.4);
      c.shadowBlur=0;c.shadowOffsetY=0;
      box(x,y,bw,bh,16,rgb(y,-y,white,gold?'#ffedb1':'#c4eeff'),ink,1.45);
      box(x+4,y+4,bw-8,bh-8,12,rgb(y,-y,...a),rim,2.5);
      box(x+7,y+6,bw-14,bh-14,9,null,hover?'white':'rgba(255,255,255,.36)',1.65);
      const icon=r.w>159,size=s.lang==='zh'?26:25;
      text(label,icon?-17:0,2,size,white,gold?'#7b401b':'#133b61',4.5,bw-(icon?69:25));
      if(icon)drawAt(bw/2-30,0,.95,()=>buttonIcon(id));
    });
  }
  function settings(){
    for(const id of ['sound','lang']){
      const r=rects[id];
      drawAt(r.x+r.w/2,r.y+r.h/2,r.h/46,()=>{
        const b=r.w/r.h*46;
        box(-b/2,-20,b,42,20,'#1c507a',deep,2);
        box(-b/2,-22,b,41,20,rgb(-21,21,'#feffff','#bde9f9'),white,2);
        if(id==='lang'){
          const en=s.lang==='en';
          box(en?-b/2+3:1,-19,b/2-4,35,17,rgb(-19,16,'#3da8dc','#16639e'),deep,1.4);
          text('EN',-b*.238,-1,20,en?white:deep,null);
          text('繁',b*.236,-1,19,en?deep:white,null);
        }else{
          path('M-13 -5 L-8 -5 L-1 -12 Q1 -13 1 -11 L1 10 Q1 12 -1 11 L-8 4 L-13 4Z','#2478ad',deep,2);
          path(s.mute?'M5 -6 L13 4 M13 -6 L5 4':'M6 -6 Q11 -1 6 4 M10 -10 Q19 -1 10 8',null,s.mute?'#cf4438':deep,3.2);
        }
      });
    }
  }
  function editionButton(){
    const r=rects.edition,day=s.night,label=day?txt.day:txt.midnight;
    const k=r.w/170,hover=s.hover==='edition',down=s.press==='edition';
    drawAt(r.x+r.w/2,r.y+r.h/2+(down?2:0),k,()=>{
      const h=Math.min(40,r.h/k-1);
      box(-85,-h/2+2,170,h,h/2,'#0e2543','#0e2543',3);
      box(-85,-h/2,170,h,h/2,day?rgb(-20,20,'#effaff','#a8ddfa'):rgb(-20,20,'#493b83','#142356'),hover?white:day?'#d7f6ff':'#ffe9a1',2.3);
      drawAt(-62,0,.92,()=>{
        if(day){
          for(let i=0;i<8;i++)drawAt(0,0,1,()=>box(-1.5,-16,3,5,1.5,'#f58c16'),i*Math.PI/4);
          box(-8.8,-8.8,17.6,17.6,9,'#ffce32','#ec801b',1.8);
        }else{
          for(let i=0;i<10;i++)drawAt(0,0,1,()=>{
            const tone=['#ffa750','#ffe774','#92faff','#ff7d92'][i%4];
            box(-1.2,-12,2.4,i%2?5:7,1.2,tone);
            box(-1.3,i%2?-15:-17,2.6,2.6,1.3,tone);
          },i*Math.PI/5);
          path('M0 -5 L1 -1 L5 0 L1 1 L0 5 L-1 1 L-5 0 L-1 -1 Z','#fff4a4');
        }
      });
      text(label,16,1,s.lang==='zh'?20:day?22:18.3,day?deep:'#fff6cc',null,0,119);
    });
  }
  function counters(){
    const u=small?clamp(w/545,.62,.83):clamp(Math.min(w/1280,h/745),.48,1.7);
    const y=small?top+1.09*logoH:top+11*u;
    drawAt(edge+2,y,u,()=>{
      c.shadowColor='rgba(18,48,66,.19)';c.shadowOffsetY=2*u;c.shadowBlur=3*u;
      if(!small)drawAt(33,35,1.11,rocket);
      const first=small?0:80;
      function stat(key,index,max,x,y){
        const label=txt[key];
        const size=s.lang==='zh'?24:21;font(size);text(label,x+c.measureText(label).width/2,y+12,size,white,'#222537',4.8);
        const cur=String(index),total=' / '+max;
        font(40);const wid=c.measureText(cur).width;
        text(cur,x+wid/2,y+48,40,'#ffda55','#212539',5.8);
        text(total,x+wid+c.measureText(total).width/2,y+48,40,white,'#212539',5.8);
      }
      stat('launched',s.count,28,first,0);
      stat('heroes',s.heroes,5,0,small?83:95);
    });
  }
  function guides(){
    if(s.orbit||s.dragged)return;
    const k=small?Math.min(w/530,.85):Math.min(w/1344,h/756);
    const y=small?h*.752:h*.767;
    for(const side of [-1,1]){
      drawAt(side<0?edge+68*k:w-edge-68*k,y,k,()=>{
        c.save();c.scale(-side,1);
        path('M60 -46 L60 -24 L53 -32 Q29 -3 81 14 L80 4 L98 25 L72 33 L77 23 Q14 6 46 -37 L37 -38Z','#b5e6f6','#13384c',2.7);
        c.restore();
        text(txt.drag[0],0,7,17,'#e0faff','#143149',4.2);
        text(txt.drag[1],0,26,17,'#e0faff','#143149',4.2);
      });
    }
  }
  function draw(){
    c.clearRect(0,0,w,h);c.lineJoin=c.lineCap='round';
    logo();settings();editionButton();counters();guides();
    for(const id of controls.slice(0,3))button(id,txt[id==='orbit'&&s.orbit?'back':id]);
    if(s.orbit&&s.cheering){
      text(txt.cheers,w/2,btnY-Math.min(46,h*.052),clamp(w/39,18,33),'#ffdb63','#392244',5,w*.85);
    }else if(s.orbit&&!s.arrivals || !s.orbit&&s.cleared){
      const word=txt[s.orbit?(s.count?'flight':'empty'):'clear'];
      const fs=clamp(w/46,16,27);
      text(word,w/2,btnY-Math.min(h*.062,52),fs,'#ffe789',ink,5,w*.88);
    }
  }
  function resize(){
    w=innerWidth;h=innerHeight;
    const inset=typeof getComputedStyle==='function'?getComputedStyle($('insets')):{};
    const safe=key=>parseFloat(inset['padding'+key])||0;
    scale=Math.min(devicePixelRatio||1,2);
    small=w/h<.96;
    layer.width=Math.round(w*scale);layer.height=Math.round(h*scale);c.setTransform(scale,0,0,scale,0,0);
    unit=small?Math.min(.91,w/530,h/670):Math.min(w/1280,h/756,1.65);
    edge=Math.max(safe('Left'),safe('Right'))+(small?12:clamp(w*.018,10,48));
    top=safe('Top')+(small?10:clamp(h*.031,6,55));
    logoH=unit*135;
    bottom=safe('Bottom')+clamp(h*.027,8,42);
    const gutter=small?6:12;
    const bh=clamp(h*.075,43,small?54:76);
    const bw=Math.min((w-2*edge-2*gutter)/3,Math.max(150,Math.min(w*.169,h*.31)));
    btnY=h-bottom-bh;
    place('rebuild',edge,btnY,bw,bh);place('rotate',(w-bw)/2,btnY,bw,bh);
    place('orbit',w-edge-bw,btnY,bw,bh);
    const d=clamp(w/27,42,62),ty=small?top+logoH*1.09:top+6*unit;
    place('sound',w-edge-d,ty,d,d);place('lang',w-edge-d*3.18-7,ty,d*2.18,d);
    place('edition',w-edge-d*3.18-7,ty+d+Math.max(5,6*unit),d*3.18+7,Math.max(41,d*.89));
    Object.assign($('level').style,{right:edge+'px',top:(rects.edition.y+rects.edition.h)+'px'});
    draw();
  }
  function sync(){
    txt=resources[s.lang];
    document.title=s.night?txt.title+' · '+txt.midnight:txt.title;
    document.documentElement.lang=s.lang==='zh'?'zh-Hant-TW':'en';
    for(const id of controls){
      const label=id==='edition'?(s.night?txt.day:txt.midnight):txt[id==='orbit'&&s.orbit?'back':id==='sound'&&s.mute?'unmute':id];
      $(id).setAttribute('aria-label',label);$(id).title=label;
    }
    $('volume').setAttribute('aria-label',txt.volume);
    $('rotate').setAttribute('aria-pressed',String(s.auto));
    $('orbit').setAttribute('aria-pressed',String(s.orbit));
    $('sound').setAttribute('aria-pressed',String(s.mute));
    $('orbit').classList.toggle('complete',!s.orbit&&(s.count===28||(s.night&&s.heroes===5&&!s.celebrated)));
    $('game').setAttribute('aria-label',document.title+'. '+txt.help);
    $('status').textContent=s.orbit&&s.cheering?txt.cheers:s.cleared?txt.clear:txt.launched+' '+s.count+' / 28. '+txt.heroes+' '+s.heroes+' / 5.';
    $('problem').textContent=txt.error;
    draw();
  }
  txt=resources[s.lang];resize();sync();
  if(document.fonts){
    document.fonts.ready.then(draw);
    document.fonts.load?.('700 40px Fredoka').then(draw).catch(()=>{});
  }
  return {draw,resize,sync,rects,get strings(){return txt;}};
}
