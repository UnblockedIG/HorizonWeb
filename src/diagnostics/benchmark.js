// Automatic A82 run with a separate Drive. Restore the player's parked car,
// navigation, timer and tire effects even if the run is interrupted.
const roadTest={
  active:false,sampling:false,
  start(){
    if(this.active||graphics.measuring)return;
    this.saved={sim,state,view,lights,time,driveTime,chaseAngle,scale,slow,goal:nav.goal,route:nav.route,
      input:{...input},lamps:{...lamps},lean:lean.clone()};
    this.active=true;this.sampling=false;
    this.times=[];this.cpu=this.build=this.buildPeak=this.gpuTotal=this.gpuCount=this.peak=0;
    this.points=routes.find(r=>r.kind==='motorway').pts;this.index=0;
    nav.goal=nav.route=null;
    sim=new Drive(selectedVehicle);reset(this.points[0]);
    view=0;lights=false;driveTime=time=0;scale=graphics.ceiling;
    input.up=input.down=input.turn=0;
    $('openAtlas').disabled=true;
    $('benchResult').hidden=true;
    play();
    this.width=gl.drawingBufferWidth;this.height=gl.drawingBufferHeight;
    this.startTime=last=performance.now();
    this.label=-1;this.tick(last);
  },
  steer(){
    const pts=this.points;
    let best=Infinity;
    for(let j=Math.max(0,this.index-2),end=Math.min(pts.length,this.index+8);j<end;j++){
      const p=pts[j],d=(p.x-sim.x)**2+(p.z-sim.z)**2;
      if(d<best){this.index=j;best=d}
    }
    let j=this.index;
    while(j<pts.length-1&&pts[j].s-pts[this.index].s<Math.max(10,sim.u*.65))j++;
    const target=pts[j],a=Math.atan2(target.x-sim.x,sim.z-target.z)-sim.a;
    input.turn=clamp(Math.atan2(Math.sin(a),Math.cos(a))*6.8,-1,1);
    input.up=clamp((55-sim.u)*.48,0,1);input.down=sim.u>55.4?.18:0;
    return best<100;
  },
  record(ms,cpu){
    this.times.push(ms);this.cpu+=cpu;this.build+=stream.buildMs;
    this.buildPeak=Math.max(this.buildPeak,stream.buildMs);
    this.peak=Math.max(this.peak,sim.u*3.6);
  },
  tick(now){
    if(this.width!==gl.drawingBufferWidth||this.height!==gl.drawingBufferHeight)return this.finish('Size changed. Run again.');
    if(!this.sampling&&now-this.startTime>=5000){
      this.sampling=true;this.startTime=now;perfWindow.reset();
    }
    const left=Math.ceil(((this.sampling?30000:5000)-(now-this.startTime))/1000);
    if(left<=0&&this.sampling){
      const s=frameSummary(this.times),n=this.times.length;
      const gpu=this.gpuCount?(this.gpuTotal/this.gpuCount).toFixed(1)+' ms':'unavailable';
      return this.finish([
        `A82 · ${sim.spec.name} · ${$('quality').value} · ${this.width}×${this.height} · ${Math.round(this.peak)} km/h peak`,
        `${s.fps.toFixed(1)} FPS avg · ${s.low.toFixed(1)} FPS 1% low · ${s.mean.toFixed(1)} ms avg · ${s.p95.toFixed(1)} ms p95`,
        `CPU work ${(this.cpu/n).toFixed(1)} ms avg · GPU ${gpu} · Build ${(this.build/n).toFixed(1)} ms avg / ${this.buildPeak.toFixed(1)} ms peak`
      ].join('\n'));
    }
    if(left!==this.label){
      this.label=left;$('tuning').hidden=false;
      $('tuning').textContent=(this.sampling?'A82 benchmark':'A82 warm-up')+' · '+left+' s · Esc to stop';
    }
  },
  finish(message='Benchmark cancelled.'){
    const s=this.saved;
    this.saved=null;this.active=this.sampling=false;
    keys.clear();sound.mute();
    ({sim,state,view,lights,time,driveTime,chaseAngle,scale,slow}=s);
    Object.assign(input,s.input);Object.assign(lamps,s.lamps);lean.copy(s.lean);
    nav.goal=s.goal;nav.route=s.route;remember();acc=frames=elapsed=0;
    $('openAtlas').disabled=false;$('tuning').hidden=true;
    perfWindow.reset();
    if(state==='home')titleView();else{render(1,0);sound.mute()}
    show('settings');openTab('bench');
    $('benchResult').textContent=message;$('benchResult').hidden=false;
    $('benchmark').focus();
  }
};
$('benchmark').onclick=()=>roadTest.start();
