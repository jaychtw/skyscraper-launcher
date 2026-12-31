// One gesture-unlocked Web Audio graph. Short pitch envelopes, filtered
// noise, and a few impact transients produce all of the toy's sounds.
export class Sound {
  constructor(){
    this.level=1
    this.voices=new Map()
  }

  unlock(){
    if(!this.ctx){
      const Context=globalThis.AudioContext||globalThis.webkitAudioContext
      if(!Context)return
      try{
        const c=new Context()
        const limiter=c.createDynamicsCompressor()
        limiter.threshold.value=-14
        limiter.knee.value=9
        limiter.ratio.value=12
        limiter.attack.value=.002
        limiter.release.value=.15
        const master=c.createGain()
        master.gain.value=.69*this.level
        limiter.connect(master)
        master.connect(c.destination)
        const noise=c.createBuffer(1,Math.ceil(3*c.sampleRate),c.sampleRate)
        const samples=noise.getChannelData(0)
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
        this.noise=noise
        this.master=master
        this.bus=limiter
        this.ctx=c
      }catch{return} // The toy stays playable if audio access is unavailable.
    }
    if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{})
  }

  volume(level){
    this.level=Math.max(0,Math.min(1,level))
    if(!this.ctx)return
    this.master.gain.setTargetAtTime(this.level*.69,this.ctx.currentTime,.008)
    if(!this.level)this.reset()
  }

  fade(source){
    const t=this.ctx.currentTime
    const {amp,start}=this.voices.get(source)
    if(start>t){
      amp.cancelScheduledValues(t)
      amp.setValueAtTime(0,t)
    }else{
      if(amp.cancelAndHoldAtTime)amp.cancelAndHoldAtTime(t)
      else{
        const value=amp.value
        amp.cancelScheduledValues(t)
        amp.setValueAtTime(value,t)
      }
      amp.linearRampToValueAtTime(0,t+.015)
    }
    source.stop(t+.017)
    this.voices.delete(source)
  }

  reset(){
    for(const source of this.voices.keys())this.fade(source)
  }

  // Every voice has an explicit stop time. Steal the oldest with a short
  // release if a rapid sequence of launches would exceed the voice budget.
  play(type,from,to,duration,level,delay=0,attack=.004,sustain=.03){
    const c=this.ctx
    if(!c||!this.level)return
    if(this.voices.size>=52)this.fade(this.voices.keys().next().value)
    const start=c.currentTime+delay, end=start+duration
    const envelope=c.createGain()
    const amp=envelope.gain
    amp.setValueAtTime(0,start)
    amp.linearRampToValueAtTime(level,start+attack)
    amp.exponentialRampToValueAtTime(level*.68,start+Math.max(attack+.001,duration*sustain))
    amp.exponentialRampToValueAtTime(.0001,end)
    envelope.connect(this.bus)
    let source,filter,freq
    if(type==='noise'){
      source=c.createBufferSource()
      source.buffer=this.noise
      filter=c.createBiquadFilter()
      filter.type='bandpass'
      filter.Q.value=.72
      freq=filter.frequency
      source.connect(filter)
      filter.connect(envelope)
    }else{
      source=c.createOscillator()
      source.type=type
      freq=source.frequency
      source.connect(envelope)
    }
    freq.setValueAtTime(from,start)
    freq.exponentialRampToValueAtTime(to,end)
    this.voices.set(source,{amp,start})
    source.onended=()=>{
      this.voices.delete(source)
      source.disconnect()
      filter?.disconnect()
      envelope.disconnect()
    }
    if(filter)source.start(start,Math.random()*(this.noise.duration-duration))
    else source.start(start)
    source.stop(end+.008)
  }

  click(){
    this.play('triangle',1230,760,.059,.105)
    this.play('noise',3550,1900,.035,.105)
  }

  plop(){
    const f=490+Math.random()*96
    this.play('sine',f*1.52,f,.165,.143)
    this.play('sine',f*3.82,f*3.56,.074,.042)
  }

  boom(){
    this.play('noise',685,78,.84,.33,0,.008)
    this.play('sine',116,45,.52,.155)
    for(let i=0;i<5;i++)this.play('noise',4950,2130,.081,.074,.17+Math.random()*.49)
  }

  tap(kind){
    if(kind==='bigben'){
      for(const d of [0,.72])for(const k of [1,2.015,2.69,4.1]){
        this.play('sine',163*k,162*k,1.86,.126/k,d,.009,.095)
      }
      return
    }
    if(kind==='times'){
      for(const delay of [0,.54,1.08])this.play('sine',778,744,.12,.15,delay)
      return
    }
    if(kind==='gherkin'){
      this.play('sine',322,1230,.194,.142,0,.017,.65)
      this.play('triangle',625,1890,.165,.049,.025,.014,.63)
      return
    }
    const f=kind==='eiffel'?320:kind==='burj'?248:465+Math.random()*62
    this.play('triangle',f*1.48,f*.64,.105,.175)
    this.play('noise',4400,1210,.076,.345)
    this.play('noise',2240,1070,.078,.263,.061)
    this.play('sine',f*2.68,f*1.7,.082,.109,.061)
    if(kind==='rotor'){
      this.play('triangle',47,214,.635,.091,.018,.08,.81)
      for(let i=0;i<10;i++){
        const t=i/10
        this.play('noise',640+610*t,370,.082,.224,.044+.58*(1.48*t-.48*t*t),.009,.23)
      }
    }
    if(kind==='boosters')this.play('noise',1790,870,.096,.249,.125)
  }

  launch(kind){
    if(kind==='gherkin'){
      // A short, hollow cork pop followed by individual escaping bubbles.
      this.play('sine',480,55,.183,.4,0,.004,.32)
      this.play('noise',2180,280,.201,.491)
      for(let i=0;i<7;i++){
        const f=395+Math.random()*690
        this.play('sine',f,f*2.18,.143,.103-i*.009,.087+i*.116+Math.random()*.056,.011,.34)
      }
      return
    }
    const deep=kind==='burj', tall=kind==='taipei', d=deep?2.65:tall?1.58:1.22
    // Pressure thump, sustained exhaust and a lighter upward air rush.
    this.play('sine',164,39,.36,.277,0,.011,.19)
    this.play('triangle',deep?91:112,43,d,.121,0,.071,.53)
    this.play('noise',1120,155,d,.593,0,.044,.55)
    this.play('noise',438,2880,d*.86,.225,.044,.15,.48)
    if(kind==='pisa'){
      for(let i=0;i<3;i++)this.play('sine',273+i*95,661+i*147,.327,.073-i*.01,.142+i*.312,.075,.44)
    }else if(kind==='eiffel'){
      this.play('noise',5750,1820,1.23,.233,.027,.05,.48)
      for(let i=0;i<14;i++)this.play('noise',2880+Math.random()*2950,1420,.052,.162,.067*i+Math.random()*.033,.001)
    }else if(tall){
      for(const delay of [.61,.88,1.11])this.play('noise',1950,229,.267,.301,delay,.005,.21)
    }else if(kind==='boosters'){
      this.play('noise',2800,490,.893,.344,.052,.012,.32)
    }else if(deep){
      this.play('noise',347,110,1.67,.477,1.32,.18,.36)
      this.play('noise',640,174,1.08,.536,2.65,.061,.29)
    }
  }
}
