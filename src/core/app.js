let sim=new Drive();
const sound=new EngineSound();
const keys=new Set(),input={up:0,down:0,hand:false,turn:0};
const cameras=['Chase','Cockpit','Hood','Bumper','Orbit','Free-look chase'];
let state='home',panel='',view=0,lights=false,scale=1;
let time=0,last=0,acc=0,frames=0,elapsed=0,fps=0,driveTime=0,slow=0;
let booted=false,previous={},chaseAngle=sim.a;
function settings(source=''){
  if(source==='stats')perfWindow.reset();
  sim.manual=$('transmission').selectedIndex===1;
  if(!sim.manual&&sim.gear===0)sim.gear=1;
  for(const id of aids)sim[id]=$(id).checked;
  configurePad();configureComfort();freeLook.configure();
  $('degrees').value=$('fov').value+'°';
  $('perf').hidden=!$('stats').checked;
  applyGraphics(source);living.configure(source,sim);
}
for(const id of opts)$(id).oninput=()=>{settings(id);save()};
function remember(){
  for(const prop of ['x','y','z','pitch','roll','a'])previous[prop]=sim[prop];
}
function headlamps(){return lights||(!roadTest.active&&skyState.value.y>.29)}
function pose(f){
  const interp=prop=>mix(previous[prop],sim[prop],f);
  const a=interp('a'),pitch=interp('pitch'),roll=interp('roll');
  car.position.set(interp('x'),interp('y'),interp('z'));
  car.rotation.set(pitch,-a,roll,'YXZ');
  car.translateZ((sim.spec.bias-.5)*sim.spec.wheelbase);
  applyStance(sim.spec);
  for(let i=0;i<4;i++){
    const w=sim.wheels[i],m=wheels[i];
    m.pivot.position.y=sim.spec.radius-(w.axle?.ride||0)+clamp(w.y-sim.y-w.r*sim.roll-w.f*sim.pitch,-(sim.spec.travel||.12),sim.spec.travel||.12);
    m.pivot.rotation.y=-w.angle;
    m.hub.rotation.x=-mix(w.prevSpin,w.spin,f);
    const pad=contactPads[i];pad.visible=w.load>150;
    pad.position.set(w.x,deck(w.x,w.z,sim.y)+markHeight(w.x,w.z,w.surface)+.012,w.z);
    pad.rotation.set(-Math.PI/2+pitch,-a,roll,"YXZ");
  }
  const c=Math.cos(sim.a),s=Math.sin(sim.a);
  const h=(r,f)=>deck(sim.x+r*c+f*s,sim.z+r*s-f*c,sim.y);
  blob.position.set(car.position.x,h(0,0)+.084,car.position.z);
  blob.rotation.set((h(0,1)-h(0,-1))*.5,-a,(h(1,0)-h(-1,0))*.5,'YXZ');
  blob.rotateX(-Math.PI/2);
  const braking=sim.brake>.04||input.hand;
  tail.emissiveIntensity=braking?4.5:1.4;
  tail.emissive.setHex(braking?0xff2809:0xff0500);
  white.color.setHex(sim.gear===-1?0xffffff:0x796e6c);
  led.color.setHex(headlamps()?0xfffee6:0xadb3c1);beams.forEach(b=>b.visible=headlamps());
  moveSun(car.position.x,car.position.y,car.position.z);
}
function titleView(){
  resize();living.sync();
  if(graphics.transition!==graphics.clock){graphics.transition=graphics.clock;daylight(graphics.clock);reflections.invalid=true}
  living.light(false);
  pose(1);liftLights(headlamps(),0);vehicleDetail(true);
  car.visible=true;
  vehicleArt.sync(false,true);
  const aspect=camera.aspect;
  const narrow=aspect<1.21;
  const factor=narrow?1.15/aspect:Math.max(1,1.7/aspect);
  camera.fov=40;camera.updateProjectionMatrix();
  // In a street the camera turns with the car, so that it never faces a wall.
  const swing=v=>world.streetTitle?v.applyAxisAngle(camera.up,-sim.a):v;
  camera.position.copy(car.position).add(swing(new V(-4.54,1.65,5.95)).multiplyScalar(factor));
  camera.lookAt(car.position.clone().add(swing(narrow?new V(0,-.4,0):new V(-.9,.93,-.71))));
  sky.position.copy(camera.position);
  stream.update(car.position,sim.u,sim.a);
  updateTerrain(car.position.x,car.position.z);
  updateGroundCover(car.position.x,car.position.z);
  $('windscreen').hidden=true;living.fall.group.visible=false;
  living.people.group.visible=living.streets.group.visible=gateGroup.visible=false;
  reflections.update(car.position,0);film.draw();
  // Retain the launch frame so that menus can idle without redrawing the world.
  $('still').src=canvas.toDataURL('image/jpeg',.96);$('still').hidden=false;
}
function hud(){
  diagnostics();
  if(roadTest.active)$("timing").hidden=true;
  else timer.display($("timing"),sim);
  const speed=Math.round(Math.hypot(sim.u,sim.v)*(world.kmh?3.6:2.23694)),gear=sim.gear===-1?'R':sim.gear||'N';
  $('speed').textContent=String(speed).padStart(3,'0');
  const gauge=$('pressureGauge'),boost=manifold(sim.spec);
  gauge.hidden=!boost;
  if(boost){gauge.textContent='BOOST  '+Math.round(sim.boost*boost)+' kPa';gauge.style.background='linear-gradient(90deg,#a83917 '+Math.round(sim.boost*100)+'%,#101a25dc 0)'}
  $('gear').textContent=gear;$('rpm').textContent=Math.round(sim.rpm/10)*10+' RPM';
  $('meter').style.setProperty('--rev',Math.min(100,100*sim.rpm/sim.spec.limit)+'%');
  $("mode").textContent=district(sim.x,sim.z)+" · "+sim.spec.name+" · "+cameras[view]+'  ·  '+(sim.manual?'Manual':'Auto')+(headlamps()?'  ·  Lights':'');
  $('hint').hidden=driveTime>6||view===1||engineBay.target>0;
  engineHint();
  if(view===1){steering.rotation.z=-sim.steer*7.4;instruments(speed,sim.rpm,gear,aids.slice(0,3).map(k=>sim[k]?(lamps[k]>time?2:1):0).join(""))}
  minimap();
}
function render(alpha,dt){
  resize();
  if(graphics.transition!==graphics.clock){
    const delta=(graphics.clock-graphics.transition+36)%24-12;
    graphics.transition=Math.abs(delta)<=dt*.8?graphics.clock:(graphics.transition+24+Math.sign(delta)*dt*.8)%24;
    // The automatic clock catches up on almost every frame. The probe
    // scheduler handles gradual changes without forcing six synchronous views.
  }
  living.light(roadTest.active);
  $('tod').textContent=$('clockLabel').value=clockText(graphics.clock);
  pose(alpha);liftLights(headlamps(),dt);positionCamera(dt);
  if(roadTest.active)trails.points.visible=trails.marks.visible=false;
  else trails.draw();
  skyTime.value=time;
  raceDraw();hud();
  if(tools.live)tools.frame(performance.now());
  stream.update(car.position,sim.u,sim.a);
  updateTerrain(car.position.x,car.position.z);
  updateGroundCover(car.position.x,car.position.z);
  if(roadTest.active||!$('perf').hidden)gpuClock.begin();
  living.draw(roadTest.active);
  if(view===1)updateMirrors();else mirrorFrame=0;
  reflections.update(car.position,dt);film.draw();
  gpuClock.end();
  sound.environment?.update(sim,living.weather,race?.bots||living.traffic.cars,roadTest.active?0:living.volume,view===1);
  sound.update(sim,$('volume').value/100,view===1,dt);
}
function reset(start){
  lean.set(0,0,0);sim.reset(start);if(!roadTest.active)living.restart(sim);remember();chaseAngle=sim.a;acc=0;
  for(const id of aids)lamps[id]=0;
  input.hand=false;keys.clear();freeLook.reset();engineBay.shut();
}
function show(name=''){
  if(name==='paused')pauseSummary();
  panel=name;if(name==='settings')living.sync();
  $('overlay').hidden=!name;
  for(const id of ['paused','settings','controls','destinations','atlas'])$(id).hidden=name!==id;
  $('home').hidden=state!=='home';$('hud').hidden=state!=='drive';
  if(name||state!=='drive')$('windscreen').hidden=true;
  if(name==='controls')keyboardList();else keymap.listening=null;
  if(name==='atlas')openMap();
  if(panel) $("back").focus({preventScroll:true});
  else document.activeElement.blur();
}
function play(){
  perfWindow.reset();
  frames=elapsed=0;
  graphics.nextDraw=graphics.elapsedFrame=0;
  sound.start();state='drive';$('still').hidden=true;show();keys.clear();last=performance.now();
  render(1,0);
}
function pause(){
  freeLook.release();engineView.held=false;
  if(roadTest.active)return roadTest.finish();
  if(graphics.measuring){graphics.measuring=false;graphics.infoUntil=-1;$("advice").textContent="Sampling interrupted. Run Auto tune again to finish.";save()}
  keys.clear();state='paused';sound.mute();show('paused');
}
function back(){
  if(panel==="atlas"){closeMap();return}
  if(panel==='paused')play();
  else if(panel){if(state==="home"&&panel==="settings")titleView();show(state==="paused"?"paused":"")}
  else if(state==='drive')pause();
}
function home(){
  if(journey.career)loadMode(false);
  titleOptions();
  state='home';panel='';sound.mute();driveTime=0;view=0;lights=false;
  trails.clear();reset(world.home);titleView();show();
}
document.querySelectorAll('.go').forEach(b=>b.onclick=play);
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>show(b.dataset.panel));
$('back').onclick=$('done').onclick=back;
$('pause').onclick=pause;$('quit').onclick=home;$('reset').onclick=()=>{reset();play()};
function action(code){
  if($('sheet').open||state==='lost')return;
  if(code==='Backquote'&&!worldTrial.active&&!roadTest.active&&panel!=='fleet'){tools.toggle();return}
  if(worldTrial.active){if(code==='Escape')worldTrial.cancel();return}
  if(roadTest.active){if(code==='Escape')pause();return}
  if(race){
    if(code==='KeyR'&&state==='drive'){recoverGate();return}
    if(['KeyP','KeyK','Tab','BracketLeft','BracketRight'].includes(code))return;
  }
  if(code==='KeyJ'&&state==='drive'&&!race&&!world.preview){openEvents();return}
  if(panel==='fleet'){
    if(code==='Escape'||code==='KeyK')closeFleet(false);
    if(code==='Minus'||code==='Equal')garageZoom(code==='Minus'?-.16:.16);
    if(code==='KeyC')inspectCar(!displayBay.cabin);
    if(code==='KeyO')inspectEngine();
    if(code==='ArrowLeft'||code==='ArrowRight')cycleCar(code==='ArrowLeft'?-1:1);
    return;
  }
  if(code==='KeyK'&&(!panel||panel==='paused')){openFleet();return}
  if(code==="Tab"&&(!panel||panel==="atlas")){toggleAtlas();return}
  if(code==="KeyN"&&(state==="drive"||panel==="atlas")){toggleNavigation();return}
  if((code==="Equal"||code==="Minus")&&(state==="drive"||panel==="atlas")){zoomNav(code==="Equal"?1.35:1/1.35);return}
  if(code==='Escape'){back();return}
  if(state!=='drive')return;
  if(code==='KeyO'){engineBay.toggle();return}
  // Look away from an open bonnet, then back at it.
  if(code==='KeyC'&&engineBay.target){engineView.on?engineView.leave():engineView.enter();return}
  if(code==='KeyC'){view=(view+1)%cameras.length;chaseAngle=sim.a;freeLook.reset()}
  if(code==='KeyR')reset();
  if(code==='KeyP'){pause();show('destinations')}
  if(code==='KeyL')lights=!lights;
  if(code==="BracketLeft"||code==="BracketRight"){
    $("hour").value=(24+graphics.clock+(code==="BracketLeft"?-.25:.25))%24;
    settings("hour");save();
  }
  const id={KeyT:"tcs",KeyB:"abs",KeyG:"esc",KeyH:"assist",KeyF:"stats",KeyV:"debug"}[code];
  if(id){$(id).checked=!$(id).checked;settings(id);save()}
  if(['KeyM','KeyQ','KeyE'].includes(code)){
    sim.manual=code==='KeyM'?!sim.manual:true;
    $('transmission').selectedIndex=sim.manual?1:0;
    if(code!=='KeyM')sim.change(code==='KeyE'?1:-1);
    settings();save();
  }
}
window.addEventListener('keydown',e=>{
  const code=keymap.translate(e.code);
  if($('sheet').open)return;
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(worldTrial.active){if(e.code==='Escape')worldTrial.cancel();return}
  if(panel==='fleet'){
    if(e.code==='Tab'){
      const list=garageControls(),i=list.indexOf(document.activeElement);
      if(e.shiftKey&&i<=0){e.preventDefault();list.at(-1)?.focus()}
      if(!e.shiftKey&&i===list.length-1){e.preventDefault();list[0]?.focus()}
      return;
    }
    if(e.target.matches('input,select')&&e.code!=='Escape')return;
    if(['ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
    if(e.target===$('turntable')&&e.code.startsWith('Arrow')){
      e.preventDefault();setRotation(false);
      const dx=+(e.code==='ArrowRight')-+(e.code==='ArrowLeft'),dy=+(e.code==='ArrowUp')-+(e.code==='ArrowDown');
      if(displayBay.engine){engineView.drag(dx*18,dy*10);return}
      if(displayBay.cabin){displayBay.pan=clamp(displayBay.pan+.07*dx,-.72,.72);displayBay.look=clamp(displayBay.look+.04*dy,-.36,.25)}
      else{displayBay.angle+=dx*.12;displayBay.tilt=clamp(displayBay.tilt+.04*dy,-.049,.58)}
      drawFleet();return;
    }
  }
  // Stop browser shortcuts such as quick find while a bound key drives the car.
  if((code==='Tab'||e.code==='Tab')&&(state==='drive'||panel==='atlas')||state==='drive'&&keymap.action[e.code])e.preventDefault();
  if(!e.repeat && e.code==='Enter' && !panel && state==='home' && document.activeElement===document.body){play();return}
  if(state==='drive'&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
  if(state==='drive')keys.add(code);
  if(!e.repeat)action(code);
});
window.addEventListener('keyup',e=>keys.delete(keymap.translate(e.code)));
window.addEventListener('blur',()=>{keys.clear();if(state==='drive')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='drive')pause()});
window.addEventListener('resize',()=>{
  viewport.dirty=true;
  displayPixels();
  if(panel==='fleet'){drawFleet();return}
  if(state==='home')titleView();else if(state==='paused')render(1,0);
  if(state==='paused')sound.mute();
});
let looping=0;
function restartLoop(){if(performance.now()-looping>600){last=performance.now();requestAnimationFrame(frame)}}
function frame(now){
  looping=now;
  const tracking=state==='drive'&&(roadTest.active||!$('perf').hidden);
  const began=tracking?performance.now():0;
  if(state==='lost')return;
  const wall=Math.max(0,(now-last)/1000),dt=Math.min(.12,wall);last=now;
  if(!roadTest.active&&!worldTrial.active)controls(dt);
  if(state==='drive'){engineBay.guard(input);engineBay.step(dt)}
  if(panel==='fleet')animateFleet(now);
  if(state==='drive'){
    if(!roadTest.active)sim.climate=living.weather;
    graphics.elapsedFrame+=wall;acc+=dt;driveTime+=dt;time+=dt;
    // A streamed map can be behind. Wait for the ground instead of falling.
    if(world.held?.(sim))acc=0;
    while(acc>=STEP){
      if(roadTest.active&&!roadTest.steer()){
        roadTest.finish('Off route. Try the Kestrel R6.');
        requestAnimationFrame(frame);return;
      }
      remember();const epoch=sim.epoch;
      const physicsStart=tracking?performance.now():0;
      if(!race||race.t>=0)sim.step(input);
      const aiStart=tracking?performance.now():0;
      if(tracking)perfWindow.physics+=aiStart-physicsStart;
      if(epoch!==sim.epoch){remember();chaseAngle=sim.a}
      if(!roadTest.active){
        living.step(sim,STEP);
        if(tracking)perfWindow.ai+=performance.now()-aiStart;
        if(race){
          const raceStart=tracking?performance.now():0,over=raceStep();
          if(tracking)perfWindow.race+=performance.now()-raceStart;
          if(over){requestAnimationFrame(frame);return}
        }else{timer.step(sim,STEP);skillStep()}
        trails.step(sim,STEP);
      }
      acc-=STEP;
    }
    if(!dueFrame(now)){
      if(tracking)perfWindow.work+=performance.now()-began;
      requestAnimationFrame(frame);return;
    }
    render(acc/STEP,Math.min(.12,graphics.elapsedFrame));
    if(tracking){
      perfWindow.work+=performance.now()-began;
      perfWindow.add(graphics.elapsedFrame*1000);
    }
    if(!roadTest.active)sampleFrames(wall);
    frames++;elapsed+=graphics.elapsedFrame;graphics.elapsedFrame=0;
    if(elapsed>=1){
      fps=frames/elapsed;
      if(!$('perf').hidden)performanceOverlay();
      adaptive(fps);
      elapsed=frames=0;
    }
    if(roadTest.active)roadTest.tick(now);
  }
  requestAnimationFrame(frame);
}
function selectedBadge(){
  const p=sim.spec,card=document.querySelector('aside');
  card.querySelector('strong').textContent=p.name;
  card.querySelector('small').innerHTML=p.hp+' HP <i></i> '+p.engine+' <i></i> '+driveLayout(p);
}
function begin(){
  journey.init();selectedBadge();restoreNavigation();settings();home();labelKeys();$('loading').hidden=true;booted=true;
  last=performance.now();requestAnimationFrame(frame);
}
// A streamed map loads the ground around the start first.
if(world.prepare)world.prepare(world.home,f=>$('bootBar').value=f).then(begin);else begin();

function travel(place){
  const p=starts[place]||world.home;
  if(!world.prepare)return arrive(p);
  // Too far to have the ground at hand. Cover the wait.
  state='travel';$('loading').hidden=false;$('bootText').textContent='Travelling';
  return world.prepare(p,f=>$('bootBar').value=f).then(()=>{$('loading').hidden=true;arrive(p)});
}
function arrive(p){
  reset(p);
  driveTime=0;if(nav.goal)plotRoute();
  play();
}
for(const button of document.querySelectorAll('[data-place]'))button.onclick=()=>travel(button.dataset.place);
