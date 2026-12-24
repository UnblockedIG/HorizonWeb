// A fixed number of procedural sources, sharing the existing audio context,
// limiter, pause envelope and master volume. The nearest two cars get voices.
class Soundscape{
  constructor(ctx,master,noise){
    this.bus=ctx.createGain();this.bus.gain.value=0;this.bus.connect(master);
    this.ctx=ctx;this.next=0;
    const layer=(type,cutoff,q,osc)=>{
      const src=osc?ctx.createOscillator():ctx.createBufferSource();
      if(osc)src.type=osc;else{src.loop=true;src.buffer=noise}
      const f=ctx.createBiquadFilter(),g=ctx.createGain(),pan=ctx.createStereoPanner();
      f.type=type;f.Q.value=q;f.frequency.value=cutoff;g.gain.value=0;
      src.connect(f).connect(g).connect(pan).connect(this.bus);src.start();
      return (level,hz,side=0)=>{
        const t=ctx.currentTime;
        g.gain.setTargetAtTime(level,t,.09);pan.pan.setTargetAtTime(clamp(side,-1,1),t,.08);
        (osc?src:f).frequency.setTargetAtTime(hz,t,.055);
      };
    };
    this.rain=layer('highpass',2400,.3);
    this.wind=layer('lowpass',380,.64);
    this.bank=layer('bandpass',710,.88);
    this.rumble=layer('lowpass',92,1.74);
    this.road=layer('bandpass',1250,.45);
    this.birds=layer('highpass',1420,.3,'sine');
    this.crowd=layer('bandpass',860,.7);
    this.pass=[layer('lowpass',310,.46,'sawtooth'),layer('lowpass',310,.46,'sawtooth')];
  }
  update(p,w,cars,volume,inside){
    const t=this.ctx.currentTime;
    this.bus.gain.setTargetAtTime(volume*(inside?.55:1),t,.08);
    if(t<this.next||!volume)return;
    this.next=t+.045;
    const x=p.x,z=p.z,{woods,town,lake}=world.ambience(x,z);
    const surf=smooth(1-lake/90),speed=smooth(Math.abs(p.u)/28),birds=woods?1:town?.19:.6;
    const hush=(1-w.rain)*(1-skyState.value.y)*(1-.93*w.winter);
    this.rain(w.rain*.175,2100-w.rain*700);
    this.wind((woods?.22:.14)*w.wind*(.82+.15*Math.sin(t*.89)),340+110*Math.cos(t*.54));
    this.bank(.097*surf*(.7+.29*Math.cos(t*1.3))+(town?.055:0),town?285:733,Math.sin(x*.018)*.53);
    this.rumble(.57*smooth((w.rain-.83)*6)*Math.exp(-(w.elapsed%37)*1.64),93);
    this.road(speed*(.14*w.wet+.09*w.winter+.093*p.off),w.winter>.5?440:p.off>.4?1100:2600);
    // A handful of spectators at the line. No separate asset or characters.
    const line=race?Math.min(Math.hypot(race.e.origin.x-x,race.e.origin.z-z),Math.hypot(race.e.finish.x-x,race.e.finish.z-z)):999;
    this.crowd(.085*smooth(1-line/95)*(.75+.25*Math.sin(t*2.3)*Math.sin(t*.71)),820+120*Math.sin(t*1.7));
    const call=(t+1.2)%7.7;
    this.birds(.042*birds*hush*(call<.91?Math.max(0,Math.sin(call*23)):0),2920+580*Math.sin(call*21),.73*Math.sin(t*.72));
    let a,b,da=118,db=118;
    for(const q of cars){
      const d=Math.hypot(q.x-x,q.y-p.y,q.z-z);
      if(d<da){db=da;b=a;da=d;a=q}else if(d<db){db=d;b=q}
    }
    for(let i=0;i<2;i++){
      const q=i?b:a,d=i?db:da;
      if(!q){this.pass[i](0,63);continue}
      const dx=(q.x-x)/(d+.01),dz=(q.z-z)/(d+.01);
      const radial=q.speed*(dx*Math.sin(q.a)-dz*Math.cos(q.a))-p.u*(dx*Math.sin(p.a)-dz*Math.cos(p.a));
      const f=(q.type===4||q.type===7?42:54)+q.speed*3.7+4*q.accel;
      this.pass[i]((.032+.071*smooth(q.speed/15))/(1+(d/13)**2),f*clamp(342/(342+radial),.77,1.26),dx*Math.cos(p.a)+dz*Math.sin(p.a));
    }
  }
}
