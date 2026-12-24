// The showroom borrows the single live chassis. The Drive, route, clock,
// contacts and stored selection stay untouched until the driver confirms.
const lineup=Object.values(vehicles);
const driveLayout=p=>p.frontShare===0?'RWD':p.frontShare===1?'FWD':'AWD';
const displayBay={index:0,angle:.91,auto:true,drag:null,last:0};
// Bake the light cards once, on first preview. The live outdoor probe
// stays intact and bindMaterials restores it on exit or a model change.
function studioCards(){
  const room=new T.Scene();
  room.background=new T.Color(0x343c49);
  for(const [x,y,z,w,h,power] of [[0,5,0,7,3,3],[5,2,1,8,.86,5],[-4,1.7,-1,7,.6,4],
      [0,2,5,4,2,1.65],[1,2,-5,5,.9,2.4],[0,-4,0,16,16,.095]]){
    const card=new T.Mesh(new T.PlaneGeometry(w,h),unlit(0xffffff));
    card.position.set(x,y,z);card.lookAt(0,0,0);
    card.material.color.multiplyScalar(power);room.add(card);
  }
  const result=reflections.prefilter.fromScene(room,.015,.1,24);
  for(const card of room.children){card.geometry.dispose();card.material.dispose()}
  return result;
}
function studio(){
  const world=new T.Scene(),lens=new T.PerspectiveCamera(32,1,.1,90);
  // No background colour here: it would stop the depth pass, see drawFleet.
  world.fog=new T.FogExp2(0x444e5a,.058);
  world.add(new T.HemisphereLight(0xe4eeff,0xb7a292,1.61));
  function lamp(color,intensity,x,y,z){
    const light=new T.DirectionalLight(color,intensity);
    light.position.set(x,y,z);world.add(light);
  }
  lamp(0xfff7ec,3.9,3,6,-4);lamp(0xb9daff,3.1,-4,3,5);
  const shade=mesh(world,new T.PlaneGeometry(3.61,6.66),blob.material);
  shade.rotation.x=-Math.PI/2;
  const foot=[];
  for(let i=0;i<4;i++){
    const pad=mesh(world,new T.PlaneGeometry(.67,.86),blob.material);
    pad.rotation.x=-Math.PI/2;foot.push(pad);
  }
  return {world,lens,shade,foot,walls:workshop(world)};
}
function openFleet(dealer=false){
  displayBay.dealer=journey.career&&dealer===true;
  const b=displayBay;
  b.returnTo=state;b.tab='Car';b.mirror=null;
  b.drafts=new Map([[selectedVehicle.id,selectedVehicle]]);
  for(const [i,p] of lineup.entries()){
    const paint=buildRecord(p).active.paint||'#'+p.paintColor.toString(16).padStart(6,'0');
    $('roster').children[i].style.setProperty('--swatch',paint);
  }
  if(state==='drive')pause();
  show();panel='fleet';$('home').hidden=true;$('fleet').hidden=false;
  b.stage??=studio();b.stage.world.add(car);
  engineBay.shut();b.engine=false;b.part='';
  perfWindow.reset();reflections.facesDrawn=reflections.sceneCalls=stream.buildMs=0;
  b.angle=.83;b.zoom=b.targetZoom=1;b.tilt=.14;b.cabin=false;b.last=0;b.drag=null;
  setRotation(!comfort.calm);
  $('inspect').textContent='Cockpit';$('spin').disabled=false;
  showCar(lineup.indexOf(vehicles[selectedVehicle.id]));
  $('still').hidden=true;$('takeCar').focus({preventScroll:true});
}
function showCar(index){
  const b=displayBay;
  b.index=(index+lineup.length)%lineup.length;
  const stock=lineup[b.index];
  // The last car stays on the turntable while the next one loads.
  if(!packs.ready(stock.id)&&!packs.failed.has(stock.id)){
    b.waiting=stock.id;$('carWait').textContent='Loading '+stock.name;$('carWait').hidden=false;$('takeCar').disabled=true;
    packs.load(stock.id,3).then(()=>{if(panel==='fleet'&&b.waiting===stock.id)showCar(b.index)});
    return;
  }
  if(b.waiting)$('takeCar').disabled=false;
  b.waiting=null;$('carWait').hidden=true;
  const p=b.drafts.get(stock.id)||installedCar(stock);
  const changed=model?.id!==p.id;
  if(changed){$('workScroll').scrollTop=0;b.engine=false;b.part=''}
  b.drafts.set(stock.id,p);
  fitCar(p);reflections.bindMaterials();
  if(reflections.prefilter&&reflections.filtered){
    const map=b.stage.cards??=studioCards();
    for(const m of reflections.materials){m.envMap=map.texture;m.needsUpdate=true}
  }
  car.position.set(0,0,0);car.rotation.set(0,0,0);applyStance(p);
  car.visible=exterior.visible=true;interior.visible=false;
  vehicleDetail(true);
  for(const [i,wheel] of wheels.entries()){
    wheel.pivot.visible=true;wheel.hub.rotation.x=0;
    wheel.pivot.position.y=p.radius-((i<2?p.F:p.R)?.ride||0);
    wheel.pivot.rotation.y=(i<2?-.18:0)+wheel.side*((i<2?p.F:p.R)?.toe||0);
    const q=wheel.pivot.position;b.stage.foot[i].position.set(q.x,.004,q.z);
  }
  b.stage.shade.scale.set(p.width/1.94,p.length/4.44,1);
  for(const beam of beams)beam.visible=false;
  tail.emissiveIntensity=1.5;white.color.setHex(0x796e6c);led.color.setHex(0xfffee6);
  liftLights(true,0);
  showSummary();renderEditor();showInvoice();enginePanel();
  for(const [i,button] of Array.from($('roster').children).entries()){
    button.setAttribute('aria-pressed',i===b.index);
    if(i===b.index)button.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  if(changed)browseEngine();
  drawFleet();
  // Fetch the neighbours next, and drop requests for cars already passed.
  const near=[1,-1].map(d=>lineup[(b.index+d+lineup.length)%lineup.length].id);
  packs.cancel(lineup.flatMap(q=>near.includes(q.id)?[]:[q.id,q.id+'-wheel']));
  for(const id of near)packs.load(id,0);
}
function drawFleet(){
  const {angle,tilt,cabin,pan,zoom,stage:{lens,world,walls}}=displayBay;
  vehicleArt.sync(cabin,!cabin);
  resize();
  const w=innerWidth,h=innerHeight,r=$('turntable').getBoundingClientRect();
  const aspect=r.width/r.height;
  lens.clearViewOffset();
  lens.near=cabin ? .033 : .1;
  lens.fov=cabin?clamp(78/zoom,44,94):32;
  // Offset the optical centre without stretching the selected car.
  const scale=h/r.height;
  const factor=cabin?h/r.height*(aspect<1.15?1.19:1):Math.max(scale/2,h/r.width*1.6);
  lens.setViewOffset(w,h,w*.5-(r.left+r.width*.5)*factor,h*.5-(r.top+r.height*.5)*factor,w*factor,h*factor);
  if(cabin){
    if(model.id==='raijin')lens.position.set(.367,cabins.raijin[6],.228);
    else lens.position.set(.367,1.152,.219).multiply(interior.scale);
    lens.position.applyQuaternion(car.quaternion).add(car.position);
    lens.rotation.set(-.126+displayBay.look,-pan,0,'YXZ');
    steering.rotation.z=0;instruments(0,model.idle,1,'111');
  }else{
    const distance=model.length*1.34/zoom;
    lens.position.set(Math.sin(angle)*distance,.67+distance*tilt,-Math.cos(angle)*distance);
    lens.lookAt(0,model.height*.43,0);
    if(engineView.blend){lens.near=.05;car.updateMatrixWorld();engineView.apply(lens,car,36)}
  }
  for(const g of walls)g.visible=lens.position.x*Math.sin(g.rotation.y)+lens.position.z*Math.cos(g.rotation.y)>-4.7;
  world.fog.density=.019;
  renderer.setClearColor(0x444e5a);
  if(cabin&&displayBay.mirror!==model){mirrorFrame=0;updateMirrors(world);displayBay.mirror=model}
  // Depth first while a bay is fitted: the raised panel, the engine and the bay
  // floor all overlap. A closed car hides too little for the extra pass to pay.
  const watch=!$('perf').hidden;if(watch)gpuClock.begin();
  const deep=prepass.enabled;prepass.enabled=deep&&!!engineBay.kit;
  film.draw(world,lens);
  prepass.enabled=deep;
  renderer.setClearColor(0);
  if(watch)gpuClock.end();
}
function animateFleet(now){
  const b=displayBay;
  // 30 a second. The margin lets a 60 Hz screen use every second refresh.
  const gap=now-b.last;
  if(document.hidden||gap<1000/30-4)return;
  const dt=Math.min(90,gap),began=performance.now();b.last=now;
  engineBay.step(dt/1000);
  const moving=engineBay.moving||!engineView.settled||engineView.blend!==b.shownBlend;
  b.shownBlend=engineView.blend;
  if(!b.auto&&b.zoom===b.targetZoom&&!moving&&!b.turned)return;
  b.turned=false;
  if(b.auto)b.angle+=dt*.00029;
  b.zoom=mix(b.zoom,b.targetZoom,1-Math.exp(-dt*.014));
  if(Math.abs(b.zoom-b.targetZoom)<.002)b.zoom=b.targetZoom;
  drawFleet();
  if($('perf').hidden||gap>1000)return;
  // The overlay reads the garage's own frames, not the last one on the road.
  perfWindow.work+=performance.now()-began;perfWindow.add(gap);
  b.frames=(b.frames||0)+1;b.spent=(b.spent||0)+gap;
  if(b.spent>=1000){fps=b.frames*1000/b.spent;performanceOverlay();b.frames=b.spent=0}
}
function garageZoom(n){
  const b=displayBay;
  if(b.engine){engineView.wheel(Math.sign(n));return}
  b.targetZoom=clamp(b.targetZoom+n,.84,b.cabin?1.75:2.25);
}
function inspectCar(cabin){
  if(displayBay.engine)inspectEngine(false);
  if(cabin)engineBay.shut();
  Object.assign(displayBay,{cabin,pan:0,look:0,zoom:1,targetZoom:1});
  $('inspect').textContent=cabin?'Exterior':'Cockpit';
  $('spin').disabled=cabin;
  if(cabin)setRotation(false);
  drawFleet();
}
$('zoomOut').onclick=()=>garageZoom(-.16);
$('zoomIn').onclick=()=>garageZoom(.16);
$('inspect').onclick=()=>inspectCar(!displayBay.cabin);
$('turntable').onwheel=e=>{e.preventDefault();garageZoom(-.1*Math.sign(e.deltaY))};
function cycleCar(dir){showCar(displayBay.index+dir)}
function setRotation(enabled){
  displayBay.auto=enabled;$('spin').setAttribute('aria-pressed',enabled);
}
function closeFleet(confirm,paid=false){
  if(confirm&&journey.career&&!paid)return checkout();
  const {returnTo}=displayBay;
  $('fleet').hidden=true;panel='';displayBay.waiting=null;$('carWait').hidden=true;$('takeCar').disabled=false;engineBay.shut();displayBay.engine=false;$('enginePanel').hidden=true;
  scene.add(car);perfWindow.reset();
  releaseStudio(displayBay.stage);displayBay.stage=null;displayBay.mirror=null;
  displayBay.drafts.clear();editor.replaceChildren();
  if(confirm&&!journey.career){
    buildRecord(model).active=model.build||{};
    const saved=persistBuild(model);
    try{storage.setItem('horizon.vehicle',model.id)}catch{}
    if(!saved)$('storageWarn').hidden=false;
  }
  if(confirm&&model!==selectedVehicle){
    const parked={x:sim.x,z:sim.z,deckY:sim.y,a:sim.a,offset:0};
    selectedVehicle=model;
    sim=new Drive(model);reset(parked);timer.reset();timer.epoch=null;
    trails.clear();settings();selectedBadge();
  }else fitCar(selectedVehicle);
  reflections.bindMaterials();mirrorFrame=0;
  vehicleArt.sync(false,true);
  if(confirm||returnTo==='drive')play();
  else if(returnTo==='home'){titleView();show()}
  else{render(1,0);sound.mute();show('paused')}
  return true;
}
for(const b of document.querySelectorAll('.chooseCar'))b.onclick=openFleet;
for(const [index,p] of lineup.entries()){
  const b=document.createElement('button');
  b.style.setProperty('--swatch','#'+p.paintColor.toString(16).padStart(6,'0'));
  b.textContent=p.name;b.onclick=()=>showCar(index);$('roster').append(b);
}
$('takeCar').onclick=()=>closeFleet(true);
$('leaveFleet').onclick=()=>closeFleet(false);
$('carPrev').onclick=()=>cycleCar(-1);
$('carNext').onclick=()=>cycleCar(1);
$('spin').onclick=()=>setRotation(!displayBay.auto);
$('turntable').onpointerdown=e=>{
  e.currentTarget.setPointerCapture(e.pointerId);displayBay.drag=e.clientX;displayBay.dragY=e.clientY;setRotation(false);
};
$('turntable').onpointermove=e=>{
  if(displayBay.drag===null)return;
  const b=displayBay,dx=(e.clientX-b.drag)*comfort.camera,dy=(e.clientY-b.dragY)*comfort.camera;
  if(b.engine)engineView.drag(dx,dy);
  else if(b.cabin){b.pan=clamp(b.pan-dx*.004,-.72,.72);b.look=clamp(b.look+dy*.004,-.36,.25)}
  else{b.angle+=dx*.011;b.tilt=clamp(b.tilt+dy*.003,-.049,.58)}
  b.drag=e.clientX;b.dragY=e.clientY;b.turned=true;   // One draw per frame, however fast the mouse reports.
};
$('turntable').onlostpointercapture=()=>{displayBay.drag=null};
