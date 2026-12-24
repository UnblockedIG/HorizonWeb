// Same route script can run on an archived Phase 7 page. Use four real
// 120 Hz steps per presented frame so machines sample identical road points.
const worldTrial={
  active:false,runs:world.trials?.runs||[],extra:world.trials?.extra||[],
  cancel(reason='Cancelled'){
    if(this.active)this.interrupted=reason;
  },
  async next(){
    if(this.interrupted)throw Error(this.interrupted);
    const t=await new Promise(resolve=>requestAnimationFrame(resolve));
    if(this.interrupted)throw Error(this.interrupted);
    if(gl.isContextLost()||document.hidden)throw Error('Display unavailable');
    if(innerWidth!==this.width||innerHeight!==this.height||devicePixelRatio!==this.dpr)
      throw Error('Viewport changed');
    return t;
  },
  prepare(){
    const values=opts.map(id=>[$(id),$(id).value,$(id).checked]);
    this.saved={values,sim,state,view,lights,scale,slow,time,driveTime,chaseAngle,acc,
      nav:{...nav},lean:lean.clone(),lamps:{...lamps},input:{...input},
      clock:graphics.clock,transition:graphics.transition,weather:living.weather,traffic:living.traffic,
      rate:living.rate,people:living.people.level,volume:living.volume};
    this.width=innerWidth;this.height=innerHeight;this.dpr=devicePixelRatio;
    state='trial';view=0;lights=false;keys.clear();sound.start();
    $('still').hidden=true;show();$('hud').hidden=false;$('perf').hidden=false;
    document.body.classList.add('testingWorld');$('trialProgress').hidden=false;
    nav.enabled=true;nav.zoom=1;nav.goal=nav.route=null;
    living.weather=new Climate();living.traffic=new Traffic();
    living.traffic.outside=this.saved.traffic.outside;
    sim=new Drive(vehicles.kestrel);fitCar(vehicles.kestrel);reflections.bindMaterials();
    $('quality').value='Ultra';$('cap').value='0';$('ev').value='0';$('fov').value='64';
    $('finish').selectedIndex=0;$('debug').checked=false;
    $('peopleDensity').selectedIndex=2;$('rainLevel').selectedIndex=$('snowLevel').selectedIndex=2;
    $('particles').checked=$('wetReflections').checked=true;
    living.configure('peopleDensity',sim);
    applyGraphics('quality');scale=1.25;resize();
    this.resolution=canvas.width+'×'+canvas.height;
    this.report=['HorizonWeb '+release.version+' • Living world • stock Kestrel R6 / chase 64° / Ultra 125% / uncapped',
      this.resolution+' internal • '+innerWidth+'×'+innerHeight+' CSS • DPR '+devicePixelRatio+
      ' • '+film.samples+'× MSAA • '+(viewport.limited?'device limited':'fixed'),
      'Traffic seed 708 • medium pedestrians • high rain/snow detail • 30× clock • 120 presented frames per route',
      'Main calls and triangles exclude shadow and reflection passes. CPU includes WebGL submission and stalls.',
      'Route | FPS | 1% low | mean ms | p95 ms | CPU ms | GPU ms | AI+weather ms | physics ms | stream ms | main calls | triangles | cars | geom | textures'];
  },
  restore(){
    const s=this.saved;
    if(!s)return;
    for(const [el,value,checked] of s.values){el.value=value;if(el.type==='checkbox')el.checked=checked}
    ({sim,state,view,lights,scale,slow,time,driveTime,chaseAngle,acc}=s);
    Object.assign(nav,s.nav);Object.assign(lamps,s.lamps);Object.assign(input,s.input);
    lean.copy(s.lean);
    Object.assign(living,{weather:s.weather,traffic:s.traffic,rate:s.rate,volume:s.volume});
    living.people.level=s.people;living.people.last=-1;
    living.fall.enabled=$('particles').checked;wetDetail.value=+$('wetReflections').checked;
    living.fall.rainQuality=$('rainLevel').selectedIndex;living.fall.snowQuality=$('snowLevel').selectedIndex;
    Object.assign(graphics,{clock:s.clock,transition:s.transition,level:$('quality').selectedIndex});
    fitCar(selectedVehicle);reflections.bindMaterials();applyGraphics('');scale=s.scale;
    trails.clear();perfWindow.reset();remember();sound.mute();
    $('perf').hidden=!$('stats').checked;document.body.classList.remove('testingWorld');$('trialProgress').hidden=true;
    reflections.invalid=true;last=performance.now();
    if(state==='home')titleView();else{render(1,0);sound.mute()}
    show('settings');this.saved=null;
  },
  async route([name,x,z,speed,density,sky,season,hour,mode={}],index){
    const event=mode.race&&eventList.find(e=>e.id===mode.race),own=mode.line?.();
    if(own)await world.prepare(own.points[0]);
    const start=event||own?null:closestRoad(x,z),path=event?event.path:own?own:pathData(start.line.pts.map(p=>({
      x:p.x-p.offset*Math.cos(p.angle),z:p.z-p.offset*Math.sin(p.angle)
    })));
    const pose={},origin=event||own?6:path.points[start.i].distance,total=this.list.length;
    living.traffic.time=living.traffic.tick=0;
    living.weather=new Climate();living.scenario(density,sky,season,hour);living.rate=30;
    living.people.last=-1;reflections.elapsed=0;time=driveTime=0;
    lanePose(path,origin,pose);reset({...pose,...own?{y:pose.laneY+.05}:0,offset:0});trails.clear();trails.rng=seeded(461);
    sim.u=speed;sim.gear=clamp(Math.ceil(speed/12),1,sim.spec.ratios.length-1);
    for(const w of sim.wheels)w.omega=speed/sim.spec.radius;
    view=mode.view||0;
    if(event){
      // A field on its own, outside journey.commit: no start, result or prize.
      race={e:event,line:gridRow(event,7),player:racer(event,sim),bots:[],t:2,level:2,epoch:sim.epoch,deltaUntil:0};
      race.bots=makeField(race,sim.spec,7);race.field={cars:race.bots,time:race.t};
    }
    const status=$('trialProgress');
    if(status)status.textContent=(index+1)+' / '+total+'   ·   '+name+'   ·   Warming up   ·   Esc to stop';
    // Warm both shader and streaming paths. Exclude relocations and asset
    // decode from the timings but retain normal streaming along the route.
    for(let i=0;i<12;i++){render(1,1/30);await this.next()}
    await finishes.ready;
    for(let i=0;i<24&&stream.queue.length;i++){render(1,1/30);await this.next()}
    // Shaders prepared in the background must be linked, or their first use
    // would be measured as one long frame.
    for(let i=0;i<400&&(warm.queue.length||warm.timer||renderer.info.programs.some(p=>!p.isReady()));i++){render(1,1/30);await this.next()}
    reflections.invalid=true;render(1,1/30);await this.next();
    for(let i=0;i<5;i++){render(1,1/30);await this.next()}
    if(status)status.textContent=(index+1)+' / '+total+'   ·   '+name+'   ·   Measuring   ·   Esc to stop';
    const times=[],cmd={up:.24,down:0,turn:0,hand:false};
    let dist=origin,cpu=0,ai=0,rivals=0,physics=0,build=0,calls=0,tris=0;
    gpuClock.reset();
    const late=stream.late,waits=world.chunks?chunkLand.stalls:0;
    let lastFrame=await this.next();
    for(let i=0;i<120;i++){
      const begin=performance.now();
      for(let k=0;k<4;k++){
        remember();const pt=performance.now();
        sim.step(cmd);
        // Keep the benchmark repeatable under different tyre conditions.
        // Body follows the sampled left lane. Wheels and suspension still run.
        dist+=speed*STEP;lanePose(path,dist,pose);
        sim.x=pose.x;sim.z=pose.z;sim.a=pose.a;sim.u=speed;sim.v=sim.yaw=0;
        // Counts as a wait if the ground here is missing. The test drives on.
        world.held?.(sim);
        const at=performance.now();physics+=at-pt;
        living.step(sim,STEP,false);ai+=performance.now()-at;
        if(event){const rt=performance.now();race.t+=STEP;race.field.time=race.t;stepField(race,sim,living.weather);rivals+=performance.now()-rt}
        trails.step(sim,STEP);time+=STEP;driveTime+=STEP;
      }
      render(1,1/30);
      cpu+=performance.now()-begin;build+=stream.buildMs;
      calls+=film.stats.calls;tris+=film.stats.triangles;
      const t=await this.next();times.push(t-lastFrame);lastFrame=t;
    }
    if(this.resolution!==canvas.width+'×'+canvas.height||graphics.dynamic)throw Error('Resolution changed');
    const stats=frameSummary(times),mem=renderer.info.memory,n=times.length;
    const row=[name,stats.fps,stats.low,stats.mean,stats.p95,cpu/n,gpuClock.count?gpuClock.total/gpuClock.count:'n/a',
      ai/n,physics/n,build/n,Math.round(calls/n),Math.round(tris/n),living.traffic.cars.length,mem.geometries,mem.textures];
    this.keep(name,times,{cpu:cpu/n,gpu:gpuClock.count?gpuClock.total/gpuClock.count:null,trafficAndWeather:ai/n,rivals:rivals/n,
      physics:physics/n,streaming:build/n,drawCalls:Math.round(calls/n),triangles:Math.round(tris/n),traffic:living.traffic.cars.length,
      pedestrians:living.people.activeCount||0,chunks:stream.active.size,streamedMB:stream.bytes===undefined?null:stream.bytes/1048576,
      lateFrames:world.chunks?stream.late-late:null,waits:world.chunks?chunkLand.stalls-waits:null,geometries:mem.geometries,textures:mem.textures,
      heapMB:performance.memory?performance.memory.usedJSHeapSize/1048576:null});
    this.report.push(row.map((v,i)=>i>0&&i<10&&typeof v==='number'?v.toFixed(2):v).join(' | '));
  },
  // Percentiles describe measured frames. Missing readings stay null.
  keep(name,times,more){
    const s=times.slice().sort((a,b)=>a-b),at=q=>s[Math.min(s.length-1,Math.floor(s.length*q))],f=frameSummary(times);
    const trim=v=>typeof v==='number'?Math.round(v*100)/100:v;
    const row={scenario:name,frames:times.length,averageFPS:f.fps,onePercentLowFPS:f.low,frameMs:{mean:f.mean,p50:at(.5),p95:at(.95),p99:at(.99),worst:s.at(-1)},...more};
    this.results.push(JSON.parse(JSON.stringify(row,(k,v)=>trim(v))));
  },
  // Every car on the turntable: the cost of the switch, then steady frames.
  async garage(index){
    $('trialProgress').textContent=(index+1)+' / '+this.list.length+'   ·   Garage   ·   Measuring   ·   Esc to stop';
    race=null;view=0;
    openFleet();setRotation(false);
    const switches=[],times=[];
    try{
      await this.next();
      for(let i=0;i<lineup.length;i++){
        const t=await this.next();showCar(i);switches.push(await this.next()-t);
        for(let k=0;k<4;k++){drawFleet();await this.next()}
        let before=await this.next();
        for(let k=0;k<12;k++){displayBay.angle+=.05;drawFleet();const now=await this.next();times.push(now-before);before=now}
      }
    }finally{closeFleet(false)}
    const s=frameSummary(times),worst=Math.max(...switches),mean=switches.reduce((a,b)=>a+b)/switches.length;
    this.keep('Garage',times,{vehicleSwitchMs:{mean,worst}});
    this.report.push('Garage | '+[s.fps,s.low,s.mean,s.p95].map(v=>v.toFixed(2)).join(' | ')+' | vehicle switch '+mean.toFixed(0)+' ms mean, '+worst.toFixed(0)+' ms worst');
  },
  data(){
    const info=gl.getExtension('WEBGL_debug_renderer_info'),settings={};
    for(const id of opts)settings[id]=$(id).type==='checkbox'?$(id).checked:$(id).value;
    return {game:'HorizonWeb',version:release.version,map:world.name,mapWidthKm:(bounds().east-bounds().west)/1000,date:new Date().toISOString(),
      note:'Measured on this device. GPU time and heap are null when the browser does not report them.',
      browser:navigator.userAgent,graphics:gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
      logicalCores:navigator.hardwareConcurrency||null,deviceMemoryGB:navigator.deviceMemory||null,
      window:innerWidth+'×'+innerHeight,devicePixelRatio,renderResolution:this.resolution,dynamicResolution:false,
      benchmarkSettings:this.used,settings,complete:!this.report.some(l=>l.startsWith('Stopped')),scenarios:this.results};
  },
  async start(choice='all'){
    if(this.active||roadTest.active||graphics.measuring||race)return;
    this.active=true;this.interrupted='';this.report=[];this.results=[];
    const every=[...this.runs,...this.extra];
    this.list=choice==='all'?this.runs:choice==='full'?[...every,['Garage']]:choice==='Garage'?[['Garage']]:every.filter(r=>r[0]===choice);

    try{
      // Load first, so no file arrives during a measurement.
      packs.hold('trial',this.list.some(r=>r[0]==='Garage'||r[8]?.race)?lineup.map(p=>p.id):['kestrel']);
      await packs.all([...packs.holders.get('trial')],3);
      this.prepare();
      this.used={quality:'Ultra',resolution:'125%',car:'Kestrel R6',camera:'Chase 64°'};
      for(const [i,route] of this.list.entries()){
        if(route[0]==='Garage')await this.garage(i);
        else try{await this.route(route,i)}finally{race=null;view=0;$('raceHUD').hidden=$('countdown').hidden=true;gateGroup.visible=false}
      }
      if(world.chunks){
        const sum=k=>this.results.reduce((n,r)=>n+(r[k]||0),0);
        this.report.push('Frames with ground still loading: '+sum('lateFrames')+' • times the car had to wait: '+sum('waits'));
      }
    }catch(e){
      this.report.push('Stopped • '+e.message);
    }finally{
      if(world.prepare&&this.saved)await world.prepare(this.saved.sim);
      this.active=false;this.restore();packs.hold('trial',[]);
      const box=$('worldReport');
      if(box){
        box.value=this.report.join('\n');$('trialOutput').hidden=false;openTab('bench');
        box.focus();box.select();
      }
    }
  }
};
if($('worldBenchmark')){
  const scene=$('benchScene');
  scene.add(new Option((world.chunks?world.name:'Living world')+', '+worldTrial.runs.length+' routes','all'));
  for(const [name] of [...worldTrial.runs,...worldTrial.extra,['Garage']])scene.add(new Option(name,name));
  scene.add(new Option('Everything, '+(worldTrial.runs.length+worldTrial.extra.length+1)+' scenarios','full'));
  $('worldBenchmark').onclick=()=>worldTrial.start(scene.value);
  const saveFile=(text,type,name)=>{
    const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([text],{type}));
    link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  $('saveJSON').onclick=()=>saveFile(JSON.stringify(worldTrial.data(),null,1),'application/json','HorizonWeb-benchmark.json');
  $('saveReport').onclick=()=>saveFile($('worldReport').value,'text/plain','HorizonWeb-world-report.txt');
  document.addEventListener('visibilitychange',()=>{if(document.hidden)worldTrial.cancel('Tab hidden')});
}
