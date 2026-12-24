// Presets are explicit combinations of the same controls used by Custom.
const profiles=[
  {detailFilter:0,materials:0,shadowDistance:1,reflectionRate:0,post:true,resolution:70,shadows:0,textures:0,aa:0,reflections:0,plants:0,terrain:0,distance:0,effects:1,ao:false,bloom:false},
  {detailFilter:1,materials:1,shadowDistance:1,reflectionRate:0,post:true,resolution:90,shadows:1,textures:1,aa:1,reflections:1,plants:1,terrain:1,distance:1,effects:2,ao:false,bloom:false},
  {detailFilter:2,materials:2,shadowDistance:1,reflectionRate:0,post:true,resolution:100,shadows:2,textures:2,aa:2,reflections:2,plants:2,terrain:2,distance:2,effects:2,ao:true,bloom:true},
  {detailFilter:2,materials:2,shadowDistance:1,reflectionRate:0,post:true,resolution:125,shadows:3,textures:3,aa:2,reflections:3,plants:3,terrain:3,distance:3,effects:3,ao:true,bloom:true}
];
const graphicsOptions=[...Object.keys(profiles[0]),'hour','ev','cap','dynamic','finish'];
const graphics={level:-1,ceiling:1,limit:0,nextDraw:0,clock:-1,dynamic:true,elapsed:0,elapsedFrame:0,
  measuring:false,infoUntil:-1};
function preset(n){
  $('dynamic').checked=n<2;
  for(const [id,v] of Object.entries(profiles[n])){
    const el=$(id);
    if(el.type==='checkbox')el.checked=v;
    else if(el.tagName==='SELECT')el.selectedIndex=v;
    else el.value=v;
  }
}
function clockText(value){
  const minutes=Math.round(value*60)%1440;
  return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
}
function applyGraphics(source){
  const n=$('quality').selectedIndex;
  if(n<4&&n>=0&&(graphics.level!==n||source==='quality')){
    const restored=graphics.level===-1?graphics.savedDynamic:undefined;
    preset(n);
    if(restored!==undefined)$('dynamic').checked=restored;
  }
  if(source in profiles[0])$('quality').selectedIndex=4;
  graphics.level=$('quality').selectedIndex;
  if(source==="cap")graphics.nextDraw=0;
  graphics.limit=Number($('cap').value);
  const ceiling=Number($('resolution').value)/100;
  if(ceiling!==graphics.ceiling||graphics.dynamic!==$('dynamic').checked||!last||
    (source==='quality'&&n<4&&scale!==ceiling)){
    scale=graphics.ceiling=ceiling;graphics.dynamic=$('dynamic').checked;slow=0;
  }
  const shadow=$('shadows').selectedIndex;
  configureSun([0,1024,2048,3072][shadow],Number($("shadowDistance").value));
  $('shadowDistance').disabled=!shadow;
  const distance=$('distance').selectedIndex;
  camera.far=[480,700,1100,1500][distance];
  scene.fog.density=[.0048,.0035,.00262,.0023][distance];
  graphics.fog=scene.fog.density;
  const hour=graphics.clock>=0&&source!=='hour'?graphics.clock:Number($('hour').value);
  if(source==="hour"||graphics.clock<0){
    if(state!=="drive")graphics.transition=hour;
    if(graphics.transition===hour){daylight(hour);reflections.invalid=true}
    graphics.clock=hour;
    $('tod').textContent=$('clockLabel').value=clockText(hour);
  }
  $('resolutionLabel').value=Math.round(ceiling*100)+'%';
  displayPixels();
  $('evLabel').value=Number($('ev').value).toFixed(1);
  renderer.toneMappingExposure=Math.pow(2,Number($('ev').value));
  const post=$('post').checked;
  $('ao').disabled=$('bloom').disabled=!post;
  film.configure($("aa").selectedIndex,post&&$('ao').checked,post&&$('bloom').checked);
  reflections.configure($('reflections').selectedIndex);
  reflections.interval=Number($('reflectionRate').value);
  applyFinish(model);
  surfaces.set($("textures").selectedIndex);
  finishes.set(surfaces.level,$("materials").selectedIndex,$("detailFilter").selectedIndex);
  vehicleArt.refresh();
  graphics.terrain=$("terrain").selectedIndex;
  const density=$('plants').selectedIndex;
  setPlants(density,shadow);
  if(trails.level!==$('effects').selectedIndex)trails.quality($('effects').selectedIndex);
}
function adaptive(fps){
  if(!graphics.dynamic||graphics.measuring||roadTest.active)return;
  const ceiling=graphics.ceiling,goal=Math.min(60,graphics.limit||60);
  slow=fps<goal*.72?Math.max(slow,0)+1:fps>goal*.93?Math.min(slow,0)-1:0;
  if(slow>=2||slow<=-5){
    const next=clamp(Math.round((scale+(slow>0?-.1:.05))*100)/100,Math.min(ceiling,.5),ceiling);slow=0;
    if(Math.abs(next-scale)>.001)scale=next;
  }
}
$('autoTune').onclick=()=>{
  graphics.measuring=true;graphics.elapsed=0;graphics.samples=0;
  $('quality').selectedIndex=1;settings('quality');play();
};
function sampleFrames(dt){
  if(!graphics.measuring){$('tuning').hidden=time>graphics.infoUntil;return}
  graphics.elapsed+=dt;
  if(graphics.elapsed>.65)graphics.samples++;
  $('tuning').hidden=false;
  $('tuning').textContent='Measuring performance · '+Math.ceil(4.65-graphics.elapsed)+' s';
  if(graphics.elapsed<4.65)return;
  const rate=graphics.samples/(graphics.elapsed-.65);
  const level=rate>=86?3:rate>=55?2:rate>=37?1:0;
  graphics.measuring=false;graphics.infoUntil=time+4;
  $('quality').selectedIndex=level;settings('quality');save();
  $('tuning').textContent=Math.round(rate)+' FPS on Medium · '+$('quality').value+' selected';
  $('advice').textContent=$('tuning').textContent;
}

// Keep presentation pacing independent from the 120 Hz driving clock.
// Advance the deadline in exact intervals so jitter cannot double the cap.
function dueFrame(now){
  if(graphics.measuring||roadTest.active||!graphics.limit){graphics.nextDraw=0;return true}
  if(now+.35<graphics.nextDraw)return false;
  const interval=1000/graphics.limit;
  if(!graphics.nextDraw||now-graphics.nextDraw>interval)graphics.nextDraw=now;
  graphics.nextDraw+=interval;
  return true;
}

// Only commit size changes immediately before drawing. Writing even the
// same canvas dimensions clears its pixels, including during capped frames.
const maxViewport=gl.getParameter(gl.MAX_VIEWPORT_DIMS);
const maxSide=Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),renderer.capabilities.maxTextureSize);
const viewport={dirty:true,width:0,height:0,dpr:0,scale:0,limited:false};
function pixelRatio(width,height,requested){
  return Math.min(requested,maxSide/Math.max(width,height),maxViewport[0]/width,maxViewport[1]/height);
}
function displayPixels(){
  const dpr=window.devicePixelRatio||1,requested=dpr*graphics.ceiling;
  const ratio=pixelRatio(innerWidth,innerHeight,requested);
  const w=Math.floor(innerWidth*ratio),h=Math.floor(innerHeight*ratio);
  $('renderPixels').textContent=w+' × '+h+(graphics.dynamic?' max':' selected')+' · DPR '+dpr.toFixed(2)+
    (ratio<requested?' · device limit':w*h>4000000?' · high GPU load':'');
}
function resize(){
  const dpr=window.devicePixelRatio||1;
  if(!viewport.dirty&&viewport.scale===scale&&viewport.dpr===dpr)return;
  const width=Math.max(1,innerWidth),height=Math.max(1,innerHeight);
  const ratio=pixelRatio(width,height,dpr*scale);
  const w=Math.max(1,Math.floor(width*ratio)),h=Math.max(1,Math.floor(height*ratio));
  Object.assign(viewport,{dirty:false,width,height,dpr,scale,limited:ratio<dpr*scale});
  camera.aspect=width/height;
  if(canvas.width!==w||canvas.height!==h)renderer.setDrawingBufferSize(width,height,ratio);
}
