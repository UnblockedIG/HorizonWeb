// Key labels, rebinding, comfort settings, setting explanations and faults.
function labelKeys(){
  for(const el of document.querySelectorAll('[data-key]'))el.textContent=keyLabel(el.dataset.key);
  $('driveKeys').textContent=driveKeys();
}
const driveKeys=()=>{const k=["KeyW","KeyA","KeyS","KeyD"].map(keyLabel);return k.join(k.every(x=>x.length===1)?"":" ")};
function keyboardList(){
  const box=$('keyList');box.replaceChildren();
  for(const [title,list] of keyActions){
    const group=workElement(box,'div');workElement(group,'h3',title);
    for(const [code,name] of list){
      const row=workElement(group,'div',name,'row'),b=workButton(row,keyLabel(code),()=>{
        const again=keymap.listening===code;
        stopListening();if(again)return;
        keymap.listening=code;b.textContent='Press a key';b.classList.add('listening');
      });
      b.className='bind';b.setAttribute('aria-label',name+', '+keyLabel(code)+'. Change key');
      if(keymap.of[code]!==code)b.classList.add('changed');
      b.dataset.bind=code;
    }
  }
}
function stopListening(){
  if(!keymap.listening)return;
  const code=keymap.listening;keymap.listening=null;keyboardList();
  document.querySelector('[data-bind="'+code+'"]')?.focus({preventScroll:true});
}
for(const b of document.querySelectorAll("[data-tab]"))b.addEventListener("click",()=>$("settingNote").textContent=b.dataset.tab==="bench"?"":"Point at a setting to see what it does.");
window.addEventListener('keydown',e=>{
  if(!keymap.listening)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.repeat)return;
  if(e.code!=='Escape'){
    if(!keymap.assign(keymap.listening,e.code)){$('keyNote').textContent='That key is reserved. Choose another, or press Esc to cancel.';return}
    keys.clear();save();labelKeys();
  }
  $('keyNote').textContent='';stopListening();
},true);
$('resetKeys').onclick=()=>{keymap.load();keys.clear();save();labelKeys();keyboardList();$('keyNote').textContent='Default keys restored.'};

// Buttons any standard gamepad reports. Triggers and the left stick stay on driving.
const padActions=[['','None'],['Space','Handbrake'],['KeyR','Reset / recover'],['KeyC','Camera'],['KeyO','Bonnet'],['KeyQ','Shift down'],['KeyE','Shift up'],
  ['KeyK','Garage'],['KeyJ','Events'],['Tab','World map'],['KeyL','Headlights'],['KeyM','Automatic / manual'],['Escape','Pause']];
const padButtons=[[0,'A / Cross'],[1,'B / Circle'],[2,'X / Square'],[3,'Y / Triangle'],[4,'Left bumper'],[5,'Right bumper'],
  [8,'View / Share'],[9,'Menu / Options'],[12,'D-pad up'],[13,'D-pad down'],[14,'D-pad left'],[15,'D-pad right']];
function gamepadList(){
  const box=$('padMap');box.replaceChildren();
  for(const [i,name] of padButtons){
    const select=workElement(workElement(box,'label',name),'select');select.setAttribute('aria-label',name);
    for(const [code,text] of padActions)select.add(new Option(text,code));
    select.value=codes[i]||'';
    select.onchange=()=>{codes[i]=select.value;save()};
  }
}

const settingNotes={
  quality:['GPU · CPU · Memory','Sets every graphics option below. Ultra is the full look.'],
  resolution:['GPU','The strongest control over frame rate. 125% draws 56% more pixels than 100% for smoother edges.'],
  dynamic:['GPU','Lowers resolution when the frame rate falls. Off keeps the image fixed.'],
  aa:['GPU','MSAA smooths geometry edges. Edge filter is cheaper and softer.'],
  shadows:['GPU','Sun shadow resolution. Higher values draw sharper edges.'],
  shadowDistance:['GPU','How far sun shadows reach from the car.'],
  reflections:['GPU · CPU','Resolution of the scene reflected in paint and glass.'],
  reflectionRate:['GPU · CPU','How often reflections refresh. Shorter intervals cost more.'],
  textures:['Memory','Surface detail. A small effect on frame rate if the graphics memory is large enough.'],
  materials:['GPU · Memory','Full PBR adds surface relief and roughness to roads, land and buildings.'],
  detailFilter:['GPU','Keeps relief sharp at shallow angles.'],
  plants:['GPU · CPU','Density of trees, hedges and grass.'],
  terrain:['CPU · Memory','Distance at which land switches to simpler geometry.'],
  distance:['GPU · CPU · Memory','How much of the world is built and drawn.'],
  effects:['GPU','Tyre smoke, dust and marks.'],
  post:['GPU','Master switch for ambient occlusion and bloom.'],
  ao:['GPU','Soft contact shading under cars and in corners.'],
  bloom:['GPU','Glow around lamps and bright sky.'],
  cap:['GPU · CPU','A steady limit can feel smoother than a changing rate, and runs cooler.'],
  stats:['CPU','Shows timings while you drive. A very small cost.'],
  ev:['None','Overall image brightness.'],finish:['None','Metallic or matte car paint.'],
  trafficDensity:['CPU · GPU','Number of cars in free roam.'],
  peopleDensity:['CPU · GPU','Number of people in Briarwick.'],
  rainLevel:['GPU','Number of rain streaks and spray.'],snowLevel:['GPU','Number of snowflakes.'],
  particles:['GPU','Rain, snow and spray in the air.'],
  wetReflections:['GPU','Lamps and sky reflected in wet roads.'],
  steerSense:['Input','Above 100% responds sooner around the centre. Full lock is always available.'],
  gasSense:['Input','Above 100% opens the throttle sooner. Below 100% eases in, including on a keyboard.'],
  brakeSense:['Input','Above 100% brakes harder early in the pedal. Below 100% eases in.'],
  camSense:['View','How quickly the chase camera swings behind the car, and how fast the garage view turns.'],
  uiScale:['View','Size of the driving display and menus.'],
  calm:['View','Turns off menu motion, speed zoom, cockpit sway and automatic garage rotation.']
};
for(const [id,[load]] of Object.entries(settingNotes)){
  const label=$(id)?.closest('label');if(!label||/None|Input|View/.test(load))continue;
  const tag=document.createElement('em');tag.className='load';tag.textContent=load;
  label.insertBefore(tag,label.querySelector('kbd,output,select,input'));
}
function explain(e){
  const label=e.target.closest?.('label'),id=label?.querySelector('select,input')?.id,note=settingNotes[id];
  if(!note)return;
  $('settingNote').textContent=note[1]+(/None|Input|View/.test(note[0])?'':'   Mainly affects '+note[0].replace(/ · /g,', ')+'.');
}
$('settings').addEventListener('pointerover',explain);$('settings').addEventListener('focusin',explain);
function openTab(name){document.querySelector('[data-tab="'+name+'"]').click()}

const comfort={steer:100,gas:100,brake:100,camera:1,calm:false,engine:1,cues:1};
function configureComfort(){
  for(const [key,id] of [['steer','steerSense'],['gas','gasSense'],['brake','brakeSense']])comfort[key]=+$(id).value;
  comfort.camera=$('camSense').value/100;comfort.calm=$('calm').checked;
  comfort.engine=$('engineVolume').value/100;comfort.cues=$('cueVolume').value/100;
  for(const id of ['steerSense','gasSense','brakeSense','camSense','uiScale','volume','engineVolume','cueVolume'])
    $(id+'Label').value=$(id).value+'%';
  document.documentElement.style.setProperty('--ui',$('uiScale').value/100);
  document.body.classList.toggle('calm',comfort.calm);
}
function toggleFullscreen(){
  if(document.fullscreenElement)document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(()=>notice('Full screen is unavailable here.'));
}
$('fullscreen').hidden=!document.fullscreenEnabled;
$('fullscreen').onclick=toggleFullscreen;
document.addEventListener('fullscreenchange',()=>{
  $('fullscreen').textContent=document.fullscreenElement?'Leave full screen':'Full screen';
  viewport.dirty=true;
});

// The driver can reset the graphics device at any time. Imported textures and
// compressed maps cannot be rebuilt in place, so stop cleanly and offer a reload.
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();keys.clear();sound.mute();
  const racing=!!race;state='lost';
  showFault('Graphics device reset','The browser lost its connection to the graphics hardware. Your career is saved.'+
    (racing?' The event in progress was not finished, so nothing was charged or awarded.':'')+' Reload to continue.');
});
$('version').textContent='Version '+release.version;
gamepadList();
