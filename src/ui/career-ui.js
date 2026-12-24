const sheet=$('sheet');
function page(title,kicker='HorizonWeb',wide=false){
  sheet.replaceChildren();sheet.classList.toggle('wide',wide);
  const x=workButton(sheet,'',()=>sheet.close());x.className='icon';x.innerHTML='<svg><use href="#close"/></svg>';x.setAttribute('aria-label','Close');
  workElement(sheet,'div',kicker,'tag');
  workElement(sheet,'h2',title).id='sheetTitle';
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=0;
  return sheet;
}
function choice(parent,label,fn,primary=false){
  const b=workButton(parent,label,()=>{
    try{fn()}catch(e){reportProblem(e)}
  });
  if(primary)b.className='primary';
  return b;
}
function reportProblem(e){
  if(!sheet.open)page('Could not save');
  $('problem')?.remove();
  const el=workElement(sheet,'p',e.message,'problem');el.id='problem';el.setAttribute('role','alert');el.scrollIntoView();
}
function verify(title,detail,action,accept){
  page(title,'Review');workElement(sheet,'p',detail);
  choice(sheet,action,()=>{accept();sheet.close()},true);
  choice(sheet,'Cancel',()=>sheet.close()).focus();
}
let noticeTimer;
function notice(message){
  const el=$('notice');el.textContent=message;el.hidden=false;
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.hidden=true,3600);
}
function wallet(){
  $('wallet').hidden=!journey.career;
  $('wallet').textContent=credits(journey.data.balance);
}
function titleOptions(){
  $('continueCareer').hidden=!journey.read(journey.key);
  const line=$('careerLine');line.hidden=true;
  if(!$('continueCareer').hidden)try{
    const s=checkProfile(journey.read(journey.key));line.hidden=false;
    packs.load(s.selected,1);   // Ready by the time Continue is pressed.
    line.textContent=vehicles[s.selected].name+'   ·   '+credits(s.balance)+'   ·   '+Object.keys(s.records).length+' / '+eventList.length+' events';
  }catch{line.hidden=false;line.textContent='Career save needs attention. Open Career saves.'}
  $('newCareer').className=$('continueCareer').hidden?'primary':'secondary';
  // A preview map is for free driving. The career waits, unchanged, in Caledon.
  if(world.preview){
    for(const id of ['continueCareer','newCareer','manageSave'])$(id).hidden=true;
    line.hidden=false;line.textContent='Your career, cars and builds are kept. Career events are in the British Countryside.';$('sandbox').className='go primary';
  }
}
function loadMode(career){
  if(career){
    const raw=journey.read(journey.key);
    journey.data=checkProfile(raw);journey.raw=raw;
  }else journey.init();
  journey.career=career;
  library.clear();
  document.body.classList.toggle('career',career);
  const id=career?journey.data.selected:journey.read('horizon.vehicle');
  selectedVehicle=installedCar(Object.hasOwn(vehicles,id)?vehicles[id]:vehicles.kestrel);
  fitCar(selectedVehicle);reflections.bindMaterials();reflections.invalid=true;
  sim=new Drive(selectedVehicle);reset(world.home);timer.reset();trails.clear();time=driveTime=0;view=0;
  Object.assign(nav,{enabled:true,zoom:1,goal:null,route:null,travel:null,resume:false});
  restoreNavigation();settings();selectedBadge();wallet();
}
// One screen, skippable, and available again from the title and pause menus.
function guide(first=false){
  page(first?'Your first drive':'How to play',first?'Career   /   Stadt R   /   '+credits(journey.data.balance):'HorizonWeb',true);
  const box=workElement(sheet,'div','','guideGrid'),k=keyLabel;
  for(const [title,text] of [
    ['Drive',driveKeys()+' or the arrow keys. '+k('Space')+' is the handbrake, '+k('KeyC')+' changes the view and '+k('KeyR')+' puts you back on the road.'],
    ['Race',k('KeyJ')+' opens the calendar. Pick an event and choose Start, or drive to its marker. Start with Westford Launch or Run to the Quay.'],
    ['Earn','Every finish pays credits and a win pays more. Drifts, speed and clean driving build skill chains. A crash loses the chain.'],
    ['Upgrade',k('KeyK')+' opens the garage. Try any part first. You pay only when you confirm the total.'],
    ['Buy cars','Pause and open Dealership, or visit it in '+world.dealerName+'. You keep every car you buy.'],
    ['Difficulty','Set rivals from Beginner to Professional in the calendar. Harder rivals pay more.'],
    ['Sandbox','Every car and part is free there. It never changes your career.'],
    ['Settings','Graphics presets, assists, keys and display size. Auto tune picks a preset for this computer.']
  ]){const d=workElement(box,'div');workElement(d,'h3',title);workElement(d,'p',text)}
  choice(sheet,first?'Start driving':'Close',()=>{sheet.close();if(first)play()},true).focus();
}
$('howTo').onclick=$('pauseHelp').onclick=()=>guide();

function beginCareer(intro=false){
  try{
    loadMode(true);play();
    if(intro){
      pause();guide(true);
    }
  }catch(e){reportProblem(e)}
}
function replaceProfile(raw){
  checkProfile(raw);
  const old=journey.read(journey.key);
  if(old)storage.setItem(journey.key+'.previous',old);
  storage.setItem(journey.key,raw);
  titleOptions();
}
$('continueCareer').onclick=()=>beginCareer();
$('newCareer').onclick=()=>{
  const start=()=>{replaceProfile(JSON.stringify(newProfile()));sheet.close();beginCareer(true)};
  try{
    if(journey.read(journey.key)){
      verify('Replace your career?','This resets your cars, credits, builds and results. Export a copy first. Sandbox is unaffected.','Reset career',()=>{replaceProfile(JSON.stringify(newProfile()));setTimeout(()=>beginCareer(true),0)});
    }else start();
  }catch(e){reportProblem(e)}
};
$('credits').onclick=()=>{
  page('Credits','HorizonWeb   /   '+world.name);
  // The data of a real place comes first, with its licences.
  if(world.credits?.length){
    workElement(sheet,'h3','Map data');
    for(const c of world.credits){const p=workElement(sheet,'p',c.data+'\n'+c.source+'\n'+c.licence+'\n');const a=workElement(p,'a',c.url.replace(/^https:\/\//,''));a.href=c.url;a.target='_blank';a.rel='noreferrer'}
    if(world.creditNote)workElement(sheet,'p',world.creditNote);
    workElement(sheet,'h3','Game');
  }
  workElement(sheet,'p','Original vehicles, environments, sound design and racing by the HorizonWeb project. Project direction and testing by the owner, with ChatGPT, OpenAI Codex and Claude Code.');
  workElement(sheet,'p','Three.js • MIT\nBarlow by Jeremy Tribby • SIL Open Font License\nMaterial scans • Poly Haven and credited CC0 contributors');
  const link=workElement(sheet,'a','Asset credits and licenses');link.href='ASSET_LICENSES.md';link.target='_blank';
  if($('licenses')){link.remove();workElement(sheet,'pre',$('licenses').textContent)}
};
$('manageSave').onclick=()=>{
  page('Career saves');
  workElement(sheet,'p','Clearing browser data can erase progress. Export a copy before changing devices, files or browsers. Only import a backup you trust.');
  for(const [suffix,label] of [['','Export career'],['.previous','Export previous career']]){
    const raw=journey.read(journey.key+suffix);
    if(raw)choice(sheet,label,()=>{
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
      a.download='HorizonWeb-career'+suffix+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
    });
  }
  const old=journey.read(journey.key+'.previous');
  if(old)try{
    const s=checkProfile(old);
    choice(sheet,'Restore previous career',()=>verify('Restore previous career?',Object.keys(s.cars).length+' cars · '+credits(s.balance)+'\nYour current career takes its place and can be restored the same way.','Restore career',()=>replaceProfile(old)));
  }catch{}
  const picker=workElement(sheet,'input');picker.type='file';picker.accept='.json';picker.hidden=true;
  choice(sheet,'Import backup',()=>picker.click());
  picker.onchange=async()=>{
    const file=picker.files[0];if(!file)return;
    try{
      if(file.size>2000000)throw Error('Save exceeds 2 MB.');
      const raw=await file.text(),s=checkProfile(raw);
      verify('Replace career?',Object.keys(s.cars).length+' cars · '+credits(s.balance),'Import career',()=>replaceProfile(raw));
    }catch(e){reportProblem(e)}
  };
};
function skillStep(){
  try{
    const r=skills.step(sim,STEP,living.traffic.cars);
    if(!r?.cash)return;
    cues.play('bank');wallet();
    notice('Skill chain   ·   '+(journey.career?'+'+credits(r.cash):r.cash+' pts'));
  }catch(e){notice(e.message)}
}
function pauseSummary(){
  $('careerStatus').textContent=journey.career?'Career   /   '+credits(journey.data.balance):'Sandbox   /   All cars unlocked';
}
$('dealer').onclick=()=>openFleet(true);
$('recordBook').onclick=()=>{
  const s=journey.data;
  page('Driver record',journey.career?'Career':'Sandbox');
  if(journey.career)workElement(sheet,'p',credits(s.earned)+' earned   ·   '+credits(s.spent)+' spent\n'+Object.keys(s.cars).length+' / 10 cars   ·   '+s.parts+' parts   ·   '+s.skills+' skill chains\nDriver level '+driverLevel(s).level+'   ·   '+credits(driverLevel(s).next-s.earned)+' of earnings to the next');
  workElement(sheet,'p',s.starts+' starts   ·   '+s.finishes+' finishes   ·   '+s.wins+' wins   ·   '+Object.keys(s.records).length+' / '+eventList.length+' events');
  for(const c of cupList)if(s.cups[c.id]?.count)workElement(workElement(sheet,'div',c.name,'row'),'span','Best #'+s.cups[c.id].best+'   ·   '+s.cups[c.id].count+' completed');
  for(const e of eventList){
    const r=s.records[e.id];
    if(r)workElement(workElement(sheet,'div',e.name,'row'),'span',e.targets?r.score.toFixed(1)+(e.type==='Trap'?' km/h':' pts'):'#'+r.place+'   ·   '+raceTime(r.time));
  }
};
function priceLabel(p,k,v){
  return journey.data.cars[p.id]?.owned.includes(itemKey(k,v))?'Owned':credits(economy.part(p,k,v));
}
function showInvoice(){
  const s=journey.data,p=model,c=s.cars[p.id],box=$('invoice'),take=$('takeCar');
  box.hidden=!journey.career;take.disabled=false;
  $('bayName').textContent=displayBay.dealer?world.dealerName+'   /   Dealership':'Westford Motor Works';
  if(!journey.career){take.textContent='Apply & drive';return}
  for(const [i,q] of lineup.entries()){
    const el=$('roster').children[i];
    el.dataset.price=s.cars[q.id]?'Owned':credits(economy.prices[q.id]);
    el.title=q.name+' · '+el.dataset.price;
  }
  const cost=c?journey.quote(p).total:economy.prices[p.id];
  const before=buildStats(installedCar(vehicles[p.id])),after=buildStats(p);
  const grade=a=>a.grade+' '+a.rating;
  box.textContent=credits(s.balance)+' available   ·   '+(c?'Owned':'Factory car')+'   ·   '+grade(before)+' → '+grade(after);
  take.disabled=cost>s.balance;
  take.textContent=take.disabled?'Need '+credits(cost-s.balance):!c?'Buy stock · '+credits(cost):cost?'Fit · '+credits(cost):'Apply & drive';
  if(take.disabled)box.textContent+='   /   '+credits(cost)+' total';
}
function checkout(destination){
  try{
    const id=model.id,s=journey.data,c=s.cars[id];
    if(!c){
      const cost=economy.prices[id];if(cost>s.balance)return;
      verify('Buy '+model.name+'?',credits(cost)+' for the stock car. Any preview parts are separate.\nBalance after purchase   '+credits(s.balance-cost),'Purchase',()=>{
        journey.buy(id);cues.play('buy');library.delete(id);wallet();showCar(displayBay.index);
      });
      return;
    }
    const {total,items}=journey.quote(model);
    if(total>s.balance)return;
    const apply=()=>{
      journey.install(model);if(total)cues.play('buy');library.delete(id);wallet();closeFleet(true,true);
      if(destination)travel(destination);
    };
    if(!total){apply();return}
    verify('Fit parts · '+credits(total),items.map(o=>o.name+'    '+credits(o.cost)).join('\n')+'\n\nBalance after purchase   '+credits(s.balance-total),'Buy & install',apply);
  }catch(e){reportProblem(e)}
}
