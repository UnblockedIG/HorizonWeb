// Relative collector pulse amplitudes over two crank revolutions, harmonic
// decay, intake resonance, overrun gain and unequal runner delays.
const voices={
  kestrel:[[1,.61,.8,.87,.54,.72],18,571,.48],
  raijin:[[1,.48,.73,.47,.97,.62],15,462,.66],
  rhein:[[1,.81,.89,.97,.86,.91],29,918,.42],
  redwood:[[1,.38,.84,1,.42,.96,.43,.35],19,508,.71],
  strata:[[1,.36,.96,.41,.89,.43],31,1030,.81],
  fulmine:[[1,.47,.89,.45,.91,.53,1,.46,.95,.42],35,1240,.91],
  minnow:[[1,.72,.89,.8],14,760,.09],
  boreal:[[1,.84,.69,.55],16,397,.55,[0,.42,-.05,.37]],
  titan:[[1,.31,.96,1,.34,.87,.32,.36],13,327,.78],
  stadt:[[1,.88,.97,.83],12,520,.29]
};
function combustionWave(ctx,p,intake){
  const [pulses,brightness,,,delay]=voices[p.id];
  const real=new Float32Array(65),imag=new Float32Array(65);
  for(let harmonic=1;harmonic<65;harmonic++){
    const envelope=Math.exp(-harmonic/(intake?brightness*.69:brightness));
    pulses.forEach((gain,i)=>{
      const theta=2*Math.PI*harmonic*(i+(delay?.[i]||0))/p.cylinders;
      const amp=envelope*(intake?1.14-gain*.53:gain);
      real[harmonic]+=amp*Math.cos(theta);imag[harmonic]+=amp*Math.sin(theta);
    });
  }
  return ctx.createPeriodicWave(real,imag);
}
// Allocate a single graph on user interaction and reuse it across drives.
class EngineSound {
  start(){
    if(!this.ctx){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      const ctx=this.ctx=new Audio();
      this.master=ctx.createGain();this.master.gain.value=0;
      const limiter=ctx.createDynamicsCompressor();
      // Vehicle sounds have their own level under the master volume.
      this.engine=ctx.createGain();this.engine.connect(this.master);
      this.master.connect(limiter);limiter.connect(ctx.destination);
      const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
      const channel=noise.getChannelData(0),rng=seeded(47);
      for(let i=0;i<channel.length;i++)channel[i]=rng()*2-1;
      const voice=(spectrum,type,hz,q)=>{
        const gain=ctx.createGain(),filter=ctx.createBiquadFilter();
        filter.type=type;filter.frequency.value=hz;filter.Q.value=q;
        let src;
        if(spectrum){
          src=ctx.createOscillator();
          src.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(spectrum.length),new Float32Array(spectrum)));
        }else{
          src=ctx.createBufferSource();src.buffer=noise;src.loop=true;
        }
        gain.gain.value=0;src.connect(filter);filter.connect(gain);gain.connect(this.engine);src.start();
        const adjust=(freq,level,cutoff)=>{
          const t=ctx.currentTime;
          if(src.frequency)src.frequency.setTargetAtTime(freq,t,.032);
          gain.gain.setTargetAtTime(level,t,.036);
          filter.frequency.setTargetAtTime(cutoff||hz,t,.044);
        };
        if(spectrum)adjust.wave=w=>src.setPeriodicWave(w);
        return adjust;
      };
      this.environment=new Soundscape(ctx,this.master,noise);
      this.exhaust=voice([0,1],'lowpass',660,1);
      this.intake=voice([0,1],'bandpass',630,1.55);
      this.bass=voice([0,.7,1,.37,.64,.1,.33,.09,.06,.025,.12],'lowpass',230,.5);
      this.turbo=voice([0,.68,.19,.07],'lowpass',2550,1.2);
      this.second=voice([0,1,.29,.13,.07],'bandpass',2600,1);
      this.air=voice(null,'lowpass',340,.5);
      this.road=voice(null,'bandpass',135,1.3);
      this.skid=voice(null,'bandpass',1040,6);
      this.hiss=voice(null,'bandpass',3100,.9);
      this.impact=voice(null,'lowpass',215,1);
      this.scrape=voice(null,"bandpass",485,2.5);
      this.gravel=voice(null,"highpass",1340,.6);
      this.gearNoise=voice(null,"bandpass",340,1.7);
      this.crackle=voice(null,"lowpass",420,2);
      this.rng=seeded(74);this.pop=0;this.lastThrottle=0;this.pitch=850;
      this.release=0;this.load=0;this.boost=0;this.gear=1;
    }
    this.ctx.resume().catch(()=>{});
  }
  mute(){
    if(this.ctx)this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.025);
  }
  update(car,volume,inside,dt){
    if(!this.ctx)return;
    const t=this.ctx.currentTime;
    const spec=car.spec;
    if(this.spec!==spec){
      this.spec=spec;
      this.exhaust.wave(combustionWave(this.ctx,spec,false));
      this.intake.wave(combustionWave(this.ctx,spec,true));
      this.gear=car.gear;this.pitch=car.rpm;
      this.thump=this.lastThrottle=this.boost=this.pop=this.release=0;
    }
    const [,,resonance,overrun]=voices[spec.id];
    const whine=spec.induction==='supercharged',twin=spec.induction==='twin turbo';
    this.pitch=mix(this.pitch,car.rpm,1-Math.exp(-dt*23));
    const hz=this.pitch/120*(1+(.002+.005*spec.idle/this.pitch)*Math.sin(t*21)+.002*Math.sin(t*37));
    const rpm=car.rpm/spec.limit,speed=Math.min(1,Math.hypot(car.u,car.v)/52);
    const load=car.load;
    if((this.lastThrottle>.48&&car.throttle<.48)||car.gear!==this.gear){
      this.release=spec.turbo?this.boost:0;if(rpm>.43)this.pop=overrun*rpm;
    }
    this.lastThrottle=car.throttle;
    this.pop*=Math.exp(-dt*15);this.release*=Math.exp(-dt*6);this.load=load;
    this.boost=mix(this.boost,spec.boostFraction?car.boost*(.39+.61*rpm):0,1-Math.exp(-dt*5));
    if(car.gear!==this.gear){this.gear=car.gear;this.thump=spec.type==='MT'?.27:.18;}
    this.thump=(this.thump||0)*Math.exp(-dt*18);
    this.master.gain.setTargetAtTime(volume*.92,t,.045);
    this.engine.gain.setTargetAtTime(comfort.engine,t,.045);
    const coast=(1-car.throttle)*rpm,insulation=inside&&spec.id!=='minnow'?.72:1;
    this.exhaust(hz,insulation*(.21+load*.43+coast*.18),insulation*(resonance*.7+rpm*870+load*1060));
    this.intake(hz*1.001,.068+load*(inside?.34:.29),resonance*(.83+rpm*1.25));
    this.bass(hz*spec.cylinders*.5,(.093+.032*spec.litres+load*.19)*insulation,155+rpm*207);
    this.turbo(whine?hz*41:500+this.boost*1570,whine?.012+this.boost*.113:.054*this.boost);
    this.second(whine?hz*82:535+this.boost*1605,(twin||whine)?.037*this.boost:0);
    const gate=spec.turbo&&spec.build?.charger ? .038*smooth((car.boost-.84)/.16)*load:0;
    this.hiss(0,this.release*.28+load*(spec.turbo?.059:.017)+coast*.022+gate);
    this.air(0,.046+speed*(inside?.29:.62),340+speed*520);
    this.road(0,speed*(.38+car.off*.75),120+speed*185+car.off*140);
    let scrub=0,loose=0,spin=0;
    for(const w of car.wheels){
      if(w.surface==="asphalt"){scrub=Math.max(scrub,w.slide);spin=Math.max(spin,Math.abs(w.slipSpeed))}
      else loose=Math.max(loose,w.slide,Math.abs(w.long)/35);
    }
    const variation=Math.sin(19*t)+.5*Math.sin(41*t);
    this.skid(0,scrub*(.31+Math.min(.28,spin*.015)),750+scrub*305+variation*65+Math.min(250,spin*9));
    this.scrape(0,scrub*.31,390+variation*30+spin*6);
    this.gravel(0,Math.min(1,loose)*(.047+.14*this.rng()),1090+this.rng()*730);
    this.gearNoise(0,this.thump*.55,475+rpm*220);
    this.crackle(0,this.pop*(.5+this.rng()),350+this.rng()*500);
    this.impact(0,car.hit*1.56+this.thump,240+car.hit*300);
  }
}
