let race=null;
const difficultyNames=['Beginner','Easy','Normal','Hard','Expert','Professional'];
const raceTime=t=>Math.floor(t/60)+':'+(t%60).toFixed(3).padStart(6,'0');
const raceColor={Sprint:'#72ebd1',Circuit:'#ffc352',Street:'#ff8d78',Rally:'#eeb788',Drag:'#87c5ff',Drift:'#e9a6ff',Trap:'#ecff85'};
function eventIcon(c,x,y,e,r){
  c.save();c.translate(x,y);c.fillStyle=raceColor[e.type];c.beginPath();c.arc(0,0,r,0,tau);c.fill();
  c.strokeStyle='#091520';c.lineWidth=2;c.stroke();c.fillStyle='#091520';c.textAlign='center';c.textBaseline='middle';
  c.font='bold '+Math.round(r*1.45)+'px Barlow,sans-serif';c.fillText(e.type[0],0,0);c.restore();
}
function eventRadar(c,s){
  c.save();c.translate(200,200);c.rotate(-sim.a);
  if(race){
    const {e,player}=race,g=e.gates[player.gate];
    c.lineWidth=6;c.strokeStyle=raceColor[e.type];
    if(!e.outline){e.outline=new Path2D();for(const p of e.path.points)e.outline.lineTo(p.x,p.z)}
    c.save();c.scale(s,s);c.translate(-sim.x,-sim.z);c.lineWidth=6/s;c.stroke(e.outline);c.restore();
    marker(c,(g.x-sim.x)*s,(g.z-sim.z)*s,13,0,false,true);
    for(const b of race.bots)marker(c,(b.x-sim.x)*s,(b.z-sim.z)*s,8,0,false,false);
  }else if(!roadTest.active&&!worldTrial.active)for(const e of eventList){
    const x=(e.origin.x-sim.x)*s,z=(e.origin.z-sim.z)*s;
    if(x*x+z*z<41500){c.save();c.translate(x,z);c.rotate(sim.a);eventIcon(c,0,0,e,16);c.restore()}
  }
  c.restore();
}
function previewRoute(parent,e){
  const el=workElement(parent,'canvas');el.width=800;el.height=282;el.className='routeCard';
  const c=el.getContext('2d'),pts=e.path.points;
  const xs=pts.map(p=>p.x),zs=pts.map(p=>p.z),x=Math.min(...xs),z=Math.min(...zs);
  const w=Math.max(...xs)-x,h=Math.max(...zs)-z,k=Math.min(700/(w||1),205/(h||1));
  const xy=p=>[400+(p.x-x-w/2)*k,141+(p.z-z-h/2)*k];
  c.strokeStyle='#253748';c.lineWidth=2;
  for(let i=0;i<800;i+=40){c.strokeRect(i,0,40,282);if(i<282)c.strokeRect(0,i,800,40)}
  c.lineJoin='round';
  for(const path of [...world.outlines(),{pts}]){
    c.strokeStyle=path.pts===pts?raceColor[e.type]:'#435769';c.lineWidth=path.pts===pts?7:3;
    c.beginPath();for(const p of path.pts)c.lineTo(...xy(p));c.stroke();
  }
  for(const p of [e.finish,e.origin]){
    c.beginPath();c.arc(...xy(p),12,0,tau);c.fillStyle=p===e.origin?'#ff6429':'white';c.fill();
  }
}
function eventMenu(){
  if(state==='drive')pause();
  page('Event calendar',journey.career?credits(journey.data.balance):'Sandbox',true);
  const s=journey.data;
  const row=workElement(sheet,'div','','raceOptions');
  for(const [label,k,options] of [['Difficulty','difficulty',difficultyNames],['Grid','grid',[1,2,3,4,5,6,7].map(n=>n+' rivals')]]){
    const select=workSelect(workElement(row,'label',label),label,options,s[k]-(k==='grid'?1:0),i=>{
      try{journey.commit(next=>next[k]=i+(k==='grid'?1:0));eventMenu()}catch(e){reportProblem(e)}
    });
    select.id='race'+k;
  }
  const done=Object.keys(s.records).length;
  workElement(sheet,'p',done+' / '+eventList.length+' events finished'+(journey.career?'   ·   Driver level '+driverLevel(s).level:''));
  workElement(sheet,'h3','Championships');
  const cups=workElement(sheet,'div','','calendar');
  for(const c of cupList){
    const p=s.cups[c.id],b=choice(cups,'',()=>previewCup(c));
    b.style.setProperty('--route','#ffd76a');b.classList.toggle('locked',!!cupLocked(c,s));
    workElement(b,'small','3 rounds   /   '+c.grid+' rivals');workElement(b,'strong',c.name);
    workElement(b,'span',cupLocked(c,s)||(p?.stage?'Round '+(p.stage+1)+' of 3   ·   '+p.points+' pts':p?.best?'Best #'+p.best:'New'));
  }
  workElement(sheet,'h3','Events');
  const list=workElement(sheet,'div','','calendar');
  for(const [e,locked] of eventList.map(e=>[e,eligible(e,selectedVehicle,s)]).sort((a,b)=>!!a[1]-!!b[1])){
    const b=choice(list,'',()=>previewEvent(e));
    b.style.setProperty('--route',raceColor[e.type]);b.classList.toggle('locked',!!locked);
    workElement(b,'small',e.type+'   /   '+distanceText(e.length*e.laps));
    workElement(b,'strong',e.name);
    workElement(b,'span',locked||(s.records[e.id]?'Best #'+s.records[e.id].place:'New')+'   ·   '+(e.grade==='X'?'Open class':'Up to '+e.grade));
  }
}
function previewCup(c){
  if(state==='drive')pause();
  const s=journey.data,p=s.cups[c.id],stage=p?.stage||0,locked=cupLocked(c,s);
  page(c.name,'Championship   /   Round '+(stage+1)+' of 3');
  workElement(sheet,'p',c.description+'\n'+difficultyNames[stage?p.level:s.difficulty]+'   ·   '+c.grid+' rivals   ·   10-8-6-5-4-3-2-1 points');
  if(journey.career)workElement(sheet,'p','Title purse   '+credits(cupPurse(c,1,stage?p.level:s.difficulty,p?.count>0))+'   plus event prizes');
  c.rounds.forEach((e,i)=>{
    const row=workElement(sheet,'div',(i+1)+'   '+e.name,'row');
    workElement(row,'span',i<stage?'Done':e.type+'   ·   '+distanceText(e.length*e.laps)+'   ·   '+(e.grade==='X'?'Open':'Up to '+e.grade));
  });
  const e=c.rounds[stage],block=locked||eligible(e,selectedVehicle,s,c);
  if(stage)workElement(sheet,'p','You have '+p.points+' points. Best rival '+Math.max(...p.rivals)+'.');
  if(!block)packs.all(fieldPacks(e,c),1);
  const start=choice(sheet,block||'Start round '+(stage+1),()=>enterRace(e,c,start),true);start.disabled=!!block;
  if(stage)choice(sheet,'Withdraw',()=>verify('Withdraw from '+c.name+'?','Points from this attempt are cleared. Event prizes stay.','Withdraw',()=>leaveCup(c)));
  choice(sheet,'All events',eventMenu);
}
function previewEvent(e){
  if(state==='drive')pause();
  const s=journey.data;
  page(e.name,e.type+'   /   '+distanceText(e.length*e.laps));
  previewRoute(sheet,e);
  if(e.targets)workElement(sheet,'p','Bronze  /  Silver  /  Gold     '+e.targets.join('  ·  ')+(e.type==='Trap'?' km/h':' pts'));
  const count=Math.min(e.grid,s.grid),record=s.records[e.id],locked=eligible(e,selectedVehicle,s);
  workElement(sheet,'p',e.description+'\n'+difficultyNames[s.difficulty]+'   ·   '+count+' rivals   ·   '+e.laps+' lap'+(e.laps===1?'':'s')+'\n'+seasonNames[e.season]+'   /   '+weatherNames[e.weather]+'   /   '+clockText(e.hour));
  workElement(sheet,'p',selectedVehicle.name+'   ·   '+buildStats(selectedVehicle).grade+'   /   '+(e.grade==='X'?'All classes':e.grade+' or lower')+
    (record?'\nPersonal best   '+raceTime(record.time)+'   ·   #'+record.place:'')+
    (journey.career?'\nWin up to '+credits(prize(e,1,s.difficulty,record?.count||0)):''));
  if(!locked)packs.all(fieldPacks(e),1);
  const start=choice(sheet,locked||'Start event',()=>enterRace(e,null,start),true);start.disabled=!!locked;
  choice(sheet,'Route to start',()=>{
    sheet.close();nav.resume=false;
    chooseGoal({...e.origin,name:e.name,region:regionAt(e.origin.x,e.origin.z).id});
    play();
  });
  choice(sheet,'All events',eventMenu);
}
// Cars a field will use. They load while the event page is open.
function fieldPacks(e,cup){
  const count=cup?cup.grid:Math.min(e.grid,journey.data.grid),list=matchRivals(selectedVehicle,e.grade);
  return [...new Set([selectedVehicle.id,...Array.from({length:Math.max(0,count-1)},(_,i)=>list[i%list.length].id)])];
}
// Wait for them, but never longer than a few seconds. A rival whose file is
// late drives with a traffic body until it arrives.
async function enterRace(e,cup,button){
  const ids=fieldPacks(e,cup);
  if(!ids.every(id=>packs.ready(id))){
    button.disabled=true;button.textContent='Loading the field';
    await Promise.race([packs.all(ids,3),new Promise(r=>setTimeout(r,6000))]);
    if(!button.isConnected||!sheet.open)return;
  }
  try{
    if(cup)beginCup(cup);
    startRace(e,cup);
  }catch(problem){reportProblem(problem)}
}
function startRace(e,cup){
  if(eligible(e,selectedVehicle,journey.data,cup))return;
  journey.commit(s=>s.starts++);
  sheet.close();
  if(race)leaveRace();
  const saved={sim,weather:living.weather,traffic:living.traffic,rate:living.rate,clock:graphics.clock,
    transition:graphics.transition,nav:{...nav},view};
  sim=new Drive(selectedVehicle);living.weather=new Climate();living.traffic=new Traffic();
  living.scenario(0,e.weather,e.season,e.hour);view=0;
  Object.assign(nav,{goal:null,route:null,enabled:true,zoom:1});
  const field=cup?cup.grid:Math.min(e.grid,journey.data.grid),line=gridRow(e,field);
  reset(racePose(e,line,e.type==='Drag'?-3:0));settings();trails.clear();timer.reset();
  race={e,saved,line,player:racer(e,sim),bots:[],t:-3,level:journey.data.difficulty,epoch:sim.epoch,
    reference:journey.data.records[e.id]?.splits,delta:'',deltaUntil:0};
  race.player.splits=[];
  if(cup){
    const c=journey.data.cups[cup.id];
    race.cup={cup,stage:c.stage};race.level=c.level;
  }
  race.player.progress=line;
  race.bots=makeField(race,selectedVehicle,field);
  packs.hold('race',race.bots.map(b=>b.car.id));
  race.field={cars:race.bots,time:0};
  document.body.classList.add('racing');$('raceHUD').hidden=false;$('countdown').hidden=false;
  play();
}
function leaveRace(){
  const s=race.saved;race=null;packs.hold('race',[]);
  sim=s.sim;view=s.view;
  Object.assign(living,{weather:s.weather,traffic:s.traffic,rate:s.rate});
  Object.assign(graphics,{clock:s.clock,transition:s.transition});Object.assign(nav,s.nav);
  living.people.last=-1;reflections.invalid=true;trails.clear();timer.reset();remember();chaseAngle=sim.a;acc=0;
  $('raceHUD').hidden=$('countdown').hidden=true;gateGroup.visible=false;
  document.body.classList.remove('racing');wallet();living.sync();
}
function recoverGate(){
  const {e,player:p}=race;
  const d=p.gate?e.gates[p.gate-1].d:p.lap>1?0:race.line;
  sim.reset(racePose(e,d,e.type==='Drag'?-3:0));remember();chaseAngle=sim.a;
  p.lastX=sim.x;p.lastZ=sim.z;p.miss=p.wrong=false;race.epoch=sim.epoch;
}
function raceStep(){
  const r=race,p=r.player;
  if(r.t<0){
    const before=Math.ceil(-r.t);
    r.t=r.t+STEP> -1e-6?0:r.t+STEP;
    if(!r.t)cues.play('go');else if(Math.ceil(-r.t)<before||!r.counted)cues.play('count');
    r.counted=true;return;
  }
  r.t+=STEP;
  if(sim.epoch!==r.epoch){recoverGate();return}
  if(p.reaction==null&&input.up>.15)p.reaction=r.t-STEP;
  r.field.time=r.t;stepField(r,sim,living.weather);
  const missed=p.miss,crossed=advanceRace(r.e,p,sim,r.t);
  if(p.miss&&!missed)cues.play('miss');
  if(crossed){
    const split=Math.round(p.lastSplit*1000)/1000,old=r.reference?.[p.splits.length];
    p.splits.push(split);
    r.delta=old?(split<old?'−':'+')+Math.abs(split-old).toFixed(2)+' PB':raceTime(split);r.deltaUntil=r.t+2.4;
    if(crossed!=='finish')cues.play(crossed);
  }
  if(r.e.type==='Drift')scoreSlide(r,sim);
  if(crossed==='finish'){finishRace();return true}
}
function finishRace(){
  const r=race;
  if(!r||!r.player.finish||r.settled)return;
  pause();
  let result;
  try{result=settleRace(r)}catch(err){
    page('Result pending');reportProblem(err);choice(sheet,'Retry saving',finishRace);return;
  }
  if(r.e.type==='Drag'){
    // Run the other lane to the beam for comparison when the player wins.
    const b=r.bots[0];
    for(let i=0;b&&!b.finish&&i<3600;i++){r.t+=STEP;moveRival(b,r,sim,living.weather)}
  }
  leaveRace();show('paused');
  cues.play(result.stars===0||!r.e.targets&&result.place>3?'end':'finish');
  const p=r.player;
  page(r.e.targets?['Below target','Bronze','Silver','Gold'][result.stars]:'Finish  /  #'+result.place,r.e.name);
  if(r.e.targets)workElement(sheet,'h3',p.score.toFixed(1)+(r.e.type==='Trap'?' km/h':' points'),'payout');
  workElement(sheet,'p',raceTime(p.finish)+' total'+(r.e.laps>1?'   ·   '+raceTime(p.best)+' best lap':'')+'\nPersonal best   '+(r.e.targets?(journey.data.records[r.e.id]?.score.toFixed(1)||'—'):raceTime(journey.data.records[r.e.id].time)));
  if(r.e.type==='Drag')workElement(sheet,'p','Reaction   '+(p.reaction||0).toFixed(3)+' s\nQuarter mile   '+(p.finish-(p.reaction||0)).toFixed(3)+' s   ·   '+p.trap.toFixed(1)+' km/h');
  for(const b of r.bots.slice().sort((a,b)=>b.progress-a.progress||a.finish-b.finish)){
    const row=workElement(sheet,'div',b.name+'  ·  '+b.car.name,'row');
    workElement(row,'span',b.finish?raceTime(b.finish):Math.floor(100*b.progress/(r.e.length*r.e.laps))+'% at flag');
  }
  workElement(sheet,'h3',journey.career?'+'+credits(result.cash)+(result.first&&result.cash?'   ·   First finish included':''):'Sandbox   /   Time recorded','payout');
  if(result.cup){
    const {cup}=r.cup,k=result.cup;
    workElement(sheet,'h3',k.place?cup.name+'   ·   #'+k.place+' overall':cup.name+'   ·   After round '+k.stage);
    k.table.forEach((row,i)=>workElement(workElement(sheet,'div',(i+1)+'   '+row.name,'row'),'span',row.points+' pts'));
    if(k.cash)workElement(sheet,'h3','Championship purse   +'+credits(k.cash),'payout');
    if(!k.place)choice(sheet,'Next round',()=>previewCup(cup),true);
  }
  choice(sheet,'Continue driving',()=>{sheet.close();play()},!result.cup||!!result.cup.place);
  if(!result.cup)choice(sheet,'Restart',()=>startRace(r.e));choice(sheet,'Event calendar',eventMenu);
}
const gateGroup=new T.Group();scene.add(gateGroup);gateGroup.visible=false;
reflections.hidden.push(gateGroup);
const gateBars=new StreetBatch(gateGroup,cubeGeo,unlit(0xffffff),12);
function gates(e,g){
  gateGroup.visible=true;gateBars.mesh.count=0;
  for(const side of [-1,1]){
    const x=g.x+side*g.half*Math.cos(g.a),z=g.z+side*g.half*Math.sin(g.a),y=deck(x,z,sim.y);
    for(let i=0;i<5;i++)gateBars.add(null,i%2?0x102130:raceColor[e.type],x,y+.5+i,z,.52,1,.52,-g.a);
    gateBars.add(null,0xffffff,x,y+5,z,1.2,.25,.6,-g.a);
  }
  gateBars.flush();
}
let nearby=null;
function raceDraw(){
  gateGroup.visible=false;nearby=null;
  const prompt=$('eventHint');prompt.hidden=true;
  const chain=$('skill');chain.hidden=true;
  if(roadTest.active||worldTrial.active)return;
  if(!race){
    if(skills.value>=50){
      chain.hidden=false;
      chain.textContent=skills.label+'   ×'+skills.factor.toFixed(2)+'   '+(journey.career?credits(skills.value):skills.value+' pts');
    }
    let min=110;
    for(const e of eventList){
      const d=Math.hypot(sim.x-e.origin.x,sim.z-e.origin.z);
      if(d<min){min=d;nearby=e}
    }
    if(nearby)gates(nearby,{...nearby.origin,half:nearby.width+1});
    if(min>25)nearby=null;
    if(world.dealer&&Math.hypot(sim.x-world.dealer.x,sim.z-world.dealer.z)<42)nearby='dealer';
    if(nearby){prompt.hidden=false;prompt.textContent=keyLabel('KeyJ')+'   /   '+(nearby==='dealer'?'Dealership':nearby.name)}
    return;
  }
  const {e,t,player:p,bots}=race,g=e.gates[p.gate];
  gates(e,g);
  const delta=turnAngle(Math.atan2(g.x-sim.x,sim.z-g.z)-sim.a);
  $('countdown').hidden=t>1;
  // The strip shows three staging lamps before the green.
  const wait=Math.ceil(-t);
  $('countdown').textContent=t>=0?'GO':e.type==='Drag'?'●'.repeat(4-wait)+'○'.repeat(wait-1):wait;
  $('countdown').classList.toggle('lamps',e.type==='Drag'&&t<0);
  $('raceText').textContent=(e.targets?(e.type==='Trap'?(sim.u*3.6).toFixed(1)+' km/h':Math.floor(p.score)+' pts'):'#'+racePlace(race)+' / '+(bots.length+1))+'    LAP '+p.lap+'/'+e.laps+'    '+raceTime(Math.max(t,0))+
    '\n'+(p.miss?'MISSED  ·  '+keyLabel('KeyR')+' to recover':p.wrong?'WRONG WAY':(p.gate===e.gates.length-1?'LINE':'GATE '+(p.gate+1)+'/'+e.gates.length)+'   '+Math.round(Math.hypot(g.x-sim.x,g.z-sim.z))+' m')+
    '   ·   '+Math.max(0,Math.floor(100*p.progress/(e.length*e.laps)))+'%'+(p.best?'   BEST LAP '+raceTime(p.best):'')+(t<race.deltaUntil?'   '+race.delta:'');
  $('raceArrow').style.transform='rotate('+delta+'rad)';
}
function openEvents(){
  if(nearby==='dealer'){openFleet(true);return}
  if(nearby)previewEvent(nearby);else eventMenu();
}
$('calendar').onclick=eventMenu;
$('restartRace').onclick=()=>startRace(race.e,race.cup?.cup);
$('abandonRace').onclick=()=>{leaveRace();play()};
$('eventHint').onclick=openEvents;
