const lamps={tcs:0,abs:0,esc:0,assist:0};
for(const tab of document.querySelectorAll('[data-tab]'))tab.onclick=()=>{
  for(const b of document.querySelectorAll('[data-tab]')){
    $(b.dataset.tab).hidden=b!==tab;b.classList.toggle('current',b===tab);
  }
};
function diagnostics(){
  const active=[sim.tcCut,sim.absCut,sim.escCut,0];
  for(let i=0;i<aids.length;i++){
    const k=aids[i],lamp=$(k+'Lamp');
    if(active[i]>.035)lamps[k]=time+.14;
    const mode=!sim[k]?'off':lamps[k]>time?'active':'';
    if(lamp.className!==mode)lamp.className=mode;
  }
  const el=$('telemetry');el.hidden=!$('debug').checked;
  if(el.hidden)return;
  const pct=v=>Math.round(v*100)+'%',pad=(n,w)=>String(n).padStart(w);
  const cut=aids.slice(0,3).map((k,i)=>k.toUpperCase()+' '+(sim[k]?pct(active[i]):'OFF')).join('  ');
  const lines=[
    (Math.hypot(sim.u,sim.v)*3.6).toFixed(1)+' km/h   '+Math.round(sim.rpm)+' RPM   '+(sim.gear===-1?'R':sim.gear||'N'),
    'Gas '+pct(input.up)+'  Brake '+pct(input.down)+'  Steer '+pct(input.turn),
    cut,'    km/h   slip    μ    °C   load N'];
  sim.wheels.forEach((w,i)=>lines.push(['FL','FR','RL','RR'][i]+pad(Math.round(w.omega*sim.spec.radius*3.6),6)+
    pad(pct(w.slip),7)+pad(w.grip.toFixed(2),6)+pad(Math.round(w.temp),5)+pad(Math.round(w.load),8)));
  if(!roadTest.active)lines.push(clockText(graphics.clock)+'  '+seasonNames[living.weather.season]+'  '+weatherNames[living.weather.id]+'  '+pct(living.weather.wet)+' wet');
  lines.push((sim.wheels[0].condition||sim.wheels[0].surface)+'  ·  '+(fps?Math.round(fps)+' FPS  '+(1000/fps).toFixed(1)+' ms':'Sampling FPS…'));
  el.textContent=lines.join('\n');
}

// Only sample GPU time when the browser exposes nonblocking timer queries.
// A disjoint event invalidates every pending result. Never wait for one.
const gpuClock={
  // Firefox offers the older name, and only with privileged extensions enabled.
  ext:gl.getExtension('EXT_disjoint_timer_query_webgl2')||gl.getExtension('EXT_disjoint_timer_query'),pending:[],frame:0,
  reset(){
    for(const q of this.pending)gl.deleteQuery(q);
    this.pending.length=0;this.frame=0;this.ms=null;this.total=0;this.count=0;
  },
  begin(){
    if(!this.ext||this.frame++%8)return;
    const e=this.ext;
    if(gl.getParameter(e.GPU_DISJOINT_EXT))this.reset();
    while(this.pending.length&&gl.getQueryParameter(this.pending[0],gl.QUERY_RESULT_AVAILABLE)){
      const q=this.pending.shift();
      this.ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q);
      this.total+=this.ms;this.count++;
      if(roadTest.sampling){roadTest.gpuTotal+=this.ms;roadTest.gpuCount++}
    }
    if(this.pending.length>=4)return;
    const q=gl.createQuery();
    if(q){this.pending.push(q);gl.beginQuery(e.TIME_ELAPSED_EXT,q);this.running=true}
  },
  end(){
    if(this.running){gl.endQuery(this.ext.TIME_ELAPSED_EXT);this.running=false}
  }
};
function frameSummary(times){
  if(!times.length)return {low:0,p95:0,mean:0,fps:0};
  const sorted=times.slice().sort((a,b)=>b-a),n=Math.ceil(times.length*.01);
  let worst=0,sum=0;
  for(let i=0;i<sorted.length;i++){sum+=sorted[i];if(i<n)worst+=sorted[i]}
  return {low:1000*n/worst,p95:sorted[Math.floor(times.length*.05)],mean:sum/times.length,fps:1000*times.length/sum};
}
const perfWindow={
  times:new Float32Array(300),count:0,ai:0,race:0,physics:0,faces:0,probeCalls:0,
  reset(){this.count=this.race=this.ai=this.physics=this.faces=this.probeCalls=0;this.totalCPU=this.work=this.totalBuild=this.peakBuild=this.samples=0;gpuClock.reset()},
  add(ms){
    if(ms<=0)return;
    this.times[this.count++%this.times.length]=ms;
    this.faces+=reflections.facesDrawn;this.probeCalls+=reflections.sceneCalls;
    this.totalCPU+=this.work;this.samples++;
    this.totalBuild+=stream.buildMs;this.peakBuild=Math.max(this.peakBuild,stream.buildMs);
    if(roadTest.sampling)roadTest.record(ms,this.work);
    this.work=0;
  }
};
// Draw only when the overlay text refreshes. Orange marks the 22.2 ms goal.
const frameGraph=document.createElement('canvas');
frameGraph.width=300;frameGraph.height=40;
frameGraph.setAttribute('aria-label','Frame times, newest at right. Orange line at 22.2 milliseconds.');
function drawHistory(p){
  const c=frameGraph.getContext('2d'),n=Math.min(p.count,300);
  c.clearRect(0,0,300,40);c.fillStyle='#88d4e6';
  for(let i=0;i<n;i++){
    const height=Math.min(40,Math.round(p.times[(p.count-n+i)%300]*.5));
    c.fillRect(300-n+i,40-height,1,height);
  }
  c.fillStyle='#ff712f';c.fillRect(0,29,300,1);
  $('perf').append(frameGraph);
}
function performanceOverlay(){
  const {width,height,dpr,limited}=viewport;
  const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
  const {calls,triangles}=film.stats,{textures,geometries}=renderer.info.memory;
  const effective=Math.round(100*w/(width*dpr));
  const p=perfWindow,n=p.samples||1;
  const s=frameSummary(p.times.subarray(0,Math.min(p.count,p.times.length)));
  const low=p.count>=100?s.low.toFixed(1):'…';
  const gpu=gpuClock.ms!=null?gpuClock.ms.toFixed(1)+' ms':gpuClock.ext?'…':'n/a';
  const fall=living.fall;
  let particles=trails.points.visible?trails.points.geometry.drawRange.count:0;
  if(fall.group.visible){
    if(fall.rain.visible)particles+=fall.rain.geometry.drawRange.count/2;
    if(fall.snow.visible)particles+=fall.snow.geometry.drawRange.count;
    particles+=fall.mist.mesh.count;
  }
  const people=living.people.group.visible?living.people.activeCount||0:0;
  $('perf').textContent=[
    `${$('quality').value}  ·  ${fps.toFixed(1)} FPS  ·  ${(1000/fps).toFixed(1)} ms`,
    `1% low ${low} FPS  ·  p95 ${s.p95.toFixed(1)} ms`,
    `CPU work ${(p.totalCPU/n).toFixed(1)} ms  ·  GPU ${gpu}`,
    `${w}×${h} internal  ·  ${effective}% native`,
    `${width}×${height} CSS  ·  DPR ${dpr.toFixed(2)}`,
    `Dynamic ${graphics.dynamic&&!roadTest.active?'on':'off'}  ·  ${$('resolution').value}% ${graphics.dynamic&&!roadTest.active?'max':'set'}${limited||w!==canvas.width||h!==canvas.height?' (limited)':''}`,
    `Main ${calls} calls · ${triangles} triangles`,
    `Probe ${p.faces} faces · ${Math.round(p.probeCalls/n)} calls/frame`,
    `AI + weather ${(p.ai/n).toFixed(2)} · physics ${(p.physics/n).toFixed(2)} · rivals ${(p.race/n).toFixed(2)} ms`,
    `${roadTest.active?0:living.traffic.cars.length} traffic · ${people} pedestrians`,
    `${stream.active.size} chunks  ·  ${stream.queue.length} queued`,
    `Build ${(p.totalBuild/n).toFixed(1)} ms avg · ${p.peakBuild.toFixed(1)} peak`,
    `${particles} particles · ${textures} textures · ${geometries} geom`+(performance.memory?`\nHeap ${Math.round(performance.memory.usedJSHeapSize/1048576)} MB`:'')
  ].join('\n');
  drawHistory(p);p.ai=p.race=p.physics=p.faces=p.probeCalls=0;
  p.totalCPU=p.totalBuild=p.peakBuild=p.samples=0;
}
