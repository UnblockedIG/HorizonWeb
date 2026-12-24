// The preview lives only for this visit. A named save is an explicit copy,
// and Apply commits just the car currently on the turntable.
const garageTabs=['Car','Parts','Style','Tune','Dyno','Builds'];
const editor=$('editor');
function workElement(parent,tag,label='',cls=''){
  const e=document.createElement(tag);
  e.className=cls;e.textContent=label;parent.append(e);return e;
}
function workButton(parent,text,click){
  const el=workElement(parent,'button',text);el.onclick=click;return el;
}
function workNote(text){return workElement(editor,'p',text,'workNote')}
function workLine(){return workElement(editor,'div','','workLine')}
function workSelect(parent,label,options,i,change){
  const select=workElement(parent,'select');
  select.setAttribute('aria-label',label);
  options.forEach((name,index)=>select.add(new Option(name,index)));
  select.selectedIndex=i;
  select.onchange=()=>change(select.selectedIndex);
  return select;
}
function garageTab(name){
  displayBay.tab=name;
  $('workScroll').scrollTop=0;
  renderEditor();browseEngine();
}
// The engine pages raise the bonnet. Any other page closes it again.
function browseEngine(){
  const b=displayBay,wanted=b.tab==='Parts'&&['Engine','Induction'].includes(b.PartsPage||'Engine');
  if(wanted&&!b.engine&&engineBay.fits())inspectEngine(true);
  else if(!wanted&&b.engine)inspectEngine(false);
}
for(const tab of garageTabs)workButton($('workTabs'),tab,()=>garageTab(tab));
function editBuild(data){
  const b=displayBay,stock=vehicles[model.id],next=compileBuild(stock,data);
  const old=$('workScroll').scrollTop,key=document.activeElement.dataset.field;
  b.drafts.set(stock.id,next);
  showCar(b.index);
  $('workScroll').scrollTop=old;
  if(key)editor.querySelector('[data-field="'+key+'"]')?.focus({preventScroll:true});
}
function resetDraft(){editBuild(buildRecord(model).active)}
$('revert').onclick=resetDraft;
function showSummary(){
  const p=model,base=vehicles[p.id],stats=buildStats(p),b=p.build||{};
  $('carClass').textContent=String(displayBay.index+1).padStart(2,'0')+' / 10    ·    '+p.body;
  $('carName').textContent=p.name;
  $('grade').textContent=stats.grade+'  '+stats.rating;
  $('carEngine').textContent=p.placement+'  /  '+p.engine+'  ·  '+(p.induction==='NA'?'Naturally aspirated':p.induction);
  $('carBio').textContent=p.build?'Factory profile · '+base.description:p.description;
  $('carStats').replaceChildren();
  for(const [label,value] of [
    ['Power',p.hp+' hp'],['Peak torque',stats.torque+' Nm'],['Weight',p.mass+' kg'],
    ['Power / t',Math.round(1000*p.hp/p.mass)+' hp'],['Gearbox',(p.ratios.length-1)+' '+p.type],['Drive',driveLayout(p)],
    ['0–100 km/h',stats.sprint?stats.sprint.toFixed(2)+' s':'—'],['100–0 km/h',stats.stop?stats.stop.toFixed(1)+' m':'—'],['Top speed',stats.top+' km/h'],
    ['Tyres',compounds[b.compound||0]],['Boost',manifold(p)?manifold(p)+' kPa':'N/A'],['Redline',p.limit+' rpm']
  ])workElement(workElement($('carStats'),'div',label),'strong',value);
  workElement($('carStats'),'small','Simulated launch & braking · Estimated top speed & class');
  const signed=v=>(v>0?'+':'')+v;
  const read=$('previewRead'),changed=JSON.stringify(buildRecord(p).active)!==JSON.stringify(b);
  read.textContent=changed?'Preview':p.build?'Installed':'Stock';
  workElement(read,'span',p.hp+' hp  ('+signed(p.hp-base.hp)+')');
  workElement(read,'span',p.mass+' kg  ('+signed(p.mass-base.mass)+')');
  $('revert').disabled=!changed;
  $('roster').children[displayBay.index].style.setProperty('--swatch','#'+p.paintColor.toString(16).padStart(6,'0'));
}
function category(names,type){
  const key=type+'Page',b=displayBay;
  const current=names.includes(b[key])?b[key]:names[0];
  const select=workSelect(workLine(),type+' category',names,names.indexOf(current),i=>{
    b[key]=names[i];garageTab(type);
    editor.querySelector('select')?.focus({preventScroll:true});
  });
  select.dataset.field='category';
  return current;
}
function renderEditor(){
  const tab=displayBay.tab,p=model,b=p.build||{},stock=vehicles[p.id];
  for(const el of $('workTabs').children)el.setAttribute('aria-pressed',el.textContent===tab);
  $('carBio').hidden=$('carStats').hidden=tab!=='Car';
  editor.replaceChildren();
  if(journey.career&&!journey.data.cars[p.id]&&tab==='Builds'){
    workNote('Purchase this car to keep named builds.');return;
  }
  if(tab==='Car'){
    const row=workLine();
    workButton(row,'Upgrade parts',()=>garageTab('Parts'));
    workButton(row,'Compare on dyno',()=>garageTab('Dyno'));
    if(journey.career&&!journey.data.cars[p.id])workNote('Preview any finish or upgrade. Your purchase includes the factory car. Apply your draft separately after purchase.');
    else workNote('Drag to look around. Scroll to zoom. Choose a car below or use ← and →. Apply to drive this car. Save other previews in Builds before leaving.');
    if(world.garage&&Math.hypot(sim.x-world.garage.x,sim.z-world.garage.z)<60)workNote(world.garageName+'  /  Service bay');
  }else if(tab==='Parts'||tab==='Style'){
    const group=category(Object.keys(partGroups).slice(...(tab==='Parts'?[0,6]:[6])),tab);
    const forced=inductionType(stock,b)!=='NA';
    for(const k of partGroups[group]){
      if(!forced&&(k==='charger'||k==='intercooler'))continue;
      const [label,,,note]=catalogue[k],row=workElement(editor,'div','','workRow');
      if((group==='Engine'||group==='Induction')&&engineBays[p.id])row.onpointerdown=row.onfocusin=()=>{if(displayBay.part!==k)inspectPart(k)};
      const head=workElement(row,'div',label);
      if(note)workElement(head,'small',note);
      const update=v=>{if(displayBay.engine)displayBay.part=k;editBuild({...b,[k]:v})};
      if(colourKeys.includes(k)){
        const colour=workElement(row,'input');
        if(journey.career)workElement(head,'small',priceLabel(p,k,b[k]||'#ffffff'));
        colour.type='color';colour.value=b[k]||'#'+(k==='paint'?stock.paintColor:patterns[p.id][k]).toString(16).padStart(6,'0');
        colour.dataset.field=k;colour.setAttribute('aria-label',label);
        colour.onchange=()=>update(colour.value);
        workButton(row,'Reset',()=>update(null));
      }else{
        const options=partOptions(stock,k);
        const labels=journey.career?options.map((name,i)=>name+(i?' · '+priceLabel(p,k,i):'')):options;
        workSelect(row,label,labels,b[k]||0,update).dataset.field=k;
      }
      if(k==='paint'){
        const palette=workLine();
        for(const [name,hex] of Object.entries({Polar:'#eceae5',Onyx:'#222933',Indigo:'#392787',Atlantic:'#0e609f',Lagoon:'#00b693',Lime:'#bdd82d',Amber:'#ff9b10',Vermilion:'#ef3824',Rose:'#c82260'})){
          const swatch=workButton(palette,'',()=>update(hex));
          swatch.style.background=hex;swatch.title=name;swatch.setAttribute('aria-label',name);
          swatch.setAttribute('aria-pressed',b.paint===hex);
        }
      }
    }
    const cost=Object.keys(catalogue).reduce((sum,k)=>sum+partPrice(k,b[k]),0);
    if(journey.career)workNote('Tune settings are free. Purchased components stay with this vehicle.');
    else workNote('Development mode · All parts unlocked. Build value '+cost.toLocaleString('en-GB')+' CR. No charge.');
    workButton(workLine(),'Reset '+group.toLowerCase(),()=>editBuild({...b,...Object.fromEntries(partGroups[group].map(k=>[k,0]))}));
  }else if(tab==='Tune'){
    const fields=tuneFields(stock,b);
    const group=category([...new Set(Object.values(fields).map(f=>f.group))],tab);
    for(const [k,f] of Object.entries(fields)){
      if(f.group!==group)continue;
      const row=workElement(editor,'div','','workRow');
      const label=workElement(row,'label',f.name);
      const output=workElement(label,'output');
      const slider=workElement(label,'input');
      slider.dataset.field=k;slider.type='range';
      Object.assign(slider,{min:f.min,max:f.max,step:f.step,value:b.tune?.[k]??f.value});
      slider.setAttribute('aria-label',f.name);
      slider.oninput=()=>{output.value=slider.value+' '+f.unit};
      slider.oninput();
      const update=v=>editBuild({...b,tune:{...b.tune,[k]:v}});
      slider.onchange=()=>update(+slider.value);
      workElement(label,'small',f.help+' Default '+f.value+' '+f.unit+'.');
      workButton(row,'Reset',()=>update(f.value));
    }
    workButton(workLine(),'Reset all tuning',()=>editBuild({...b,tune:{}}));
    workNote('Fit suspension, brakes, a gearbox or a Sport differential to unlock their settings. Adjustable aero, an ECU and a compressor unlock load, rev limit and boost controls.');
  }else if(tab==='Dyno')renderDyno(stock,p);
  else renderBuilds(stock,b);
}
function renderBuilds(stock,b){
  const record=buildRecord(stock);
  workNote('Up to 12 named builds for '+stock.name+'. A name already in use updates that slot. Apply & drive installs the preview.');
  const line=workLine(),name=workElement(line,'input');
  name.type='text';name.placeholder='Build name';name.maxLength=32;name.setAttribute('aria-label','Build name');
  const message=workNote('');message.setAttribute('role','status');
  const report=()=>{const ok=persistBuild(stock);renderEditor();editor.querySelector('[role=status]').textContent=ok?'Saved locally.':'Storage unavailable. Export a copy before closing.'};
  const saveSlot=()=>{
    const label=name.value.trim();
    if(!label){message.textContent='Enter a name first.';name.focus();return}
    const old=record.slots.find(s=>s.name===label);
    if(old)old.build=b;
    else if(record.slots.length<12)record.slots.push({name:label,build:b});
    else{message.textContent='All slots are full.';return}
    report();
  };
  workButton(line,'Save',saveSlot);
  name.onkeydown=e=>{if(e.key==='Enter')saveSlot()};
  for(const [i,s] of record.slots.entries()){
    const row=workElement(editor,'div','','workRow');
    const label=workElement(row,'div',s.name);label.style.overflowWrap='anywhere';
    workButton(row,'Load',()=>editBuild(s.build));
    const del=workButton(row,'Delete',()=>{
      if(del.textContent==='Delete'){del.textContent='Confirm';return}
      record.slots.splice(i,1);report();
    });
  }
  const row=workLine(),picker=workElement(editor,'input');
  picker.type='file';picker.accept='.json,application/json';picker.hidden=true;
  picker.onchange=async()=>{
    const file=picker.files[0];
    if(!file)return;
    try{
      if(file.size>32768)throw Error('Build exceeds 32 KB');
      const data=decodeBuild(stock,await file.text());
      if(message.isConnected&&model.id===stock.id)editBuild(data);
    }catch(error){message.textContent=error.message}
    picker.value='';
  };
  workButton(row,'Import JSON',()=>picker.click());
  workButton(row,'Export JSON',()=>{
    const blob=new Blob([JSON.stringify({version:1,id:stock.id,build:b},null,2)],{type:'application/json'});
    const a=document.createElement('a');a.download=stock.id+'-build.json';a.href=URL.createObjectURL(blob);a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  });
  workButton(workLine(),'Restore factory car',()=>editBuild({}));
  workNote('Restoring the car keeps your named builds. JSON files load as previews. Storage is local to this browser and site.');
}
