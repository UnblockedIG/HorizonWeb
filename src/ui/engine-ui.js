// The garage engine inspection and the bonnet hint on the road.
let bayHint=0;
function engineHint(){
  const el=$('bonnetHint'),still=!engineBay.refusal();
  bayHint=still?bayHint||time:0;
  // The first seconds belong to the driving keys and the event prompt.
  el.hidden=!(still&&(engineBay.target||$('hint').hidden&&time-bayHint>1.1));
  if(el.hidden)return;
  const text=engineBay.target?'Close '+engineBay.bay.cover+(engineView.on?'   ·   Drag to look, scroll to zoom':''):'Open '+engineBay.bay.cover;
  if(el.lastElementChild.textContent!==text)el.lastElementChild.textContent=text;
}
function inspectEngine(open=!engineBay.target){
  if(open&&!engineBay.fits()){engineMessage(engineBay.refusal());return}
  if(displayBay.cabin)inspectCar(false);
  if(open)setRotation(false);
  displayBay.engine=open;displayBay.last=0;
  engineBay.toggle(open).then(()=>{if(panel==='fleet'){if(open&&displayBay.part)engineView.look(displayBay.part);drawFleet()}});
  enginePanel();
}
function engineMessage(text){
  const box=$('enginePanel');box.hidden=false;box.replaceChildren();workElement(box,'p',text);
  setTimeout(()=>{if(!displayBay.engine)box.hidden=true},2600);
}
// Browse a part: raise the bonnet, go to the component and describe it.
function inspectPart(k){
  displayBay.part=k;
  if(!displayBay.engine){if(engineBay.fits())inspectEngine(true);return}
  engineView.look(k);enginePanel();
}
function enginePanel(){
  const box=$('enginePanel'),b=displayBay,bay=engineBay.bay;
  $('bayButton').setAttribute('aria-pressed',!!b.engine);$('bayButton').disabled=!engineBays[model.id];
  $('spin').disabled=!!b.engine||b.cabin;
  box.hidden=!b.engine||!bay;
  if(box.hidden){if(!b.engine)b.part='';return}
  const stock=vehicles[model.id],build=model.build||{},fitted=buildRecord(stock).active,k=b.part;
  const had=box.contains(document.activeElement)?document.activeElement.dataset.go:'';
  box.replaceChildren();
  workElement(box,'div',bay.code,'tag');
  if(k){
    const n=build[k]||0,options=partOptions(stock,k),same=(fitted[k]||0)===n;
    workElement(box,'h3',componentName(stock,build,k));
    workElement(box,'p',partList(k)+'   ·   '+options[n],'part');
    const owned=journey.career&&(!n||journey.data.cars[stock.id]?.owned.includes(itemKey(k,n)));
    const chips=workElement(box,'div','','chips');
    workElement(chips,'b',same?'Installed':'Preview',same?'fitted':'draft');
    if(owned&&!same)workElement(chips,'b','Owned');
    // Some parts can't be seen from above on the real car either. Say so.
    const cut=seenThrough(stock,build,k);
    if(cut)workElement(chips,'b','Cutaway view');
    workElement(chips,'span',!n?'Factory part':journey.career?(owned?'No charge':priceLabel(stock,k,n)):credits(partPrice(k,n))+' in Career, free here');
    const gains=n?partEffects(stock,build,k,n):[];
    workElement(box,'p',gains.length?gains.join('\n'):n?'No change to the measured figures.':'Choose an upgrade to compare it with this part.',gains.length?'gains':'part');
    const seen=partGroupsInView(stock,build,k).length,changed=partChange(stock,build,k,n).length;
    workElement(box,'small',!seen?(n&&engineBays[stock.id].slots[k]?'Nothing to see at this level.':'Internal part. It has no visible change.'):n&&!changed?'This level looks the same from outside.':cut?'This part sits below the engine, out of sight on the real car. The parts in front of it are see-through here.':partsInTheWay(stock,build,k).size?'Shown in the engine bay. Parts above it are faded.':'Shown in the engine bay.');
    const row=workElement(box,'div','','workLine');
    const step=(label,to,go)=>{const e=workButton(row,label,()=>{editBuild({...build,[k]:to})});e.disabled=to<0||to>=options.length;e.dataset.go=go;return e};
    step('‹ Previous',n-1,'prev');step('Next ›',n+1,'next');
    const undo=workButton(row,'Cancel preview',()=>editBuild({...build,[k]:fitted[k]||0}));undo.disabled=same;undo.dataset.go='undo';
  }else workElement(box,'p','Drag to look around. Scroll to zoom. Choose a component to inspect it.');
  const list=workElement(box,'div','','parts');
  const brace=build.suspension?[{key:'suspension',label:'Strut brace',option:partOptions(stock,'suspension')[build.suspension],visible:true,level:build.suspension}]:[];
  for(const p of [...engineReport(stock,build),...brace]){
    const e=workButton(list,p.label,()=>inspectPart(p.key));e.dataset.go=p.key;
    e.setAttribute('aria-pressed',p.key===k);
    workElement(e,'span',p.option+((fitted[p.key]||0)===p.level?'':' *'));
    e.title=p.visible?'Visible in the engine bay':'Internal';e.className=p.visible?'seen':'';
  }
  workElement(box,'small','●  visible part    ○  internal part'+(journey.career?'\nNothing is fitted or charged until you confirm.':'\nApply & drive keeps the preview.'));
  if(had)box.querySelector('[data-go="'+had+'"]:enabled')?.focus({preventScroll:true});
}
$('bayButton').onclick=()=>inspectEngine();
