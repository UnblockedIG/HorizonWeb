const $=id=>document.getElementById(id);
const inputOptions=['device','layout','steerDead','pedalDead','wheelAxis','invert','gasAxis','brakeAxis'];
const padConfig={},analog={};
let buttons=[],deviceId='',lastPadUpdate=0;
// Gamepad button to action. The Controller tab edits this map.
const defaultPad={0:'Space',1:'',2:'KeyR',3:'KeyC',4:'KeyQ',5:'KeyE',8:'KeyK',9:'Escape',12:'KeyL',13:'',14:'',15:'Tab'};
const codes={...defaultPad};
for(let i=0;i<16;i++){
  $('wheelAxis').add(new Option('Axis '+i,i));
  for(const id of ['gasAxis','brakeAxis']){
    for(const [symbol,text] of [['r','1 to −1'],['f','−1 to 1'],['+','0 to 1'],['-','0 to −1']]){
      $(id).add(new Option('Axis '+i+' · '+text,symbol+i));
    }
    $(id).add(new Option('Button '+i,'b'+i));
  }
}
$('gasAxis').value='r1';$('brakeAxis').value='r2';
function configurePad(){
  padConfig.wheel=$('layout').selectedIndex===1;
  $('axes').hidden=!padConfig.wheel;$('padButtons').hidden=padConfig.wheel;
  padConfig.device=Number($('device').value);
  padConfig.axis=Number($('wheelAxis').value);
  padConfig.invert=$('invert').checked;
  padConfig.gas=$('gasAxis').value;padConfig.brake=$('brakeAxis').value;
  for(const key of ['steerDead','pedalDead']){
    padConfig[key]=Number($(key).value)/100;
    $(key+'Label').value=$(key).value+'%';
  }
}
const pressed=(a,b)=>Number(keys.has(a)||keys.has(b));
const eased={turn:0,up:0,down:0};
function controls(dt=1){
  eased.turn=input.turn=ramp(eased.turn,pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft'),comfort.steer,dt);
  eased.up=input.up=ramp(eased.up,pressed('KeyW','ArrowUp'),comfort.gas,dt);
  eased.down=input.down=ramp(eased.down,pressed('KeyS','ArrowDown'),comfort.brake,dt);
  input.hand=keys.has('Space');
  let pad;
  try{
    const pads=navigator.getGamepads?.();
    if(pads)pad=padConfig.device<0?Array.prototype.find.call(pads,Boolean):pads[padConfig.device];
  }catch{}
  if(pad){
    analogInput(pad,padConfig,analog);
    analog.turn=respond(analog.turn,comfort.steer);analog.up=respond(analog.up,comfort.gas);analog.down=respond(analog.down,comfort.brake);
  }
  if(panel==='settings'&&performance.now()-lastPadUpdate>90){
    lastPadUpdate=performance.now();
    $('deviceInfo').textContent=pad?'#'+pad.index+' · '+pad.id+'\n'+
      'Steer '+analog.turn.toFixed(2)+'   Gas '+analog.up.toFixed(2)+'   Brake '+analog.down.toFixed(2)+'\n'+
      pad.axes.map((a,i)=>i+' ['+a.toFixed(2)+']').join('  '):'No input detected. Press a controller button to connect.';
  }
  if(deviceId!==pad?.id){deviceId=pad?.id;buttons=[]}
  if(!pad)return;
  if(analog.turn)input.turn=analog.turn;
  input.up=Math.max(input.up,analog.up);input.down=Math.max(input.down,analog.down);
  if(padConfig.wheel)return;
  if(state==='drive'&&!panel){
    // Right stick: look around in the free-look view, or circle the engine.
    const [x,y]=[pad.axes[2]||0,pad.axes[3]||0].map(v=>Math.abs(v)<.14?0:v);
    if(x||y){if(engineView.on)engineView.drag(x*330*dt,y*260*dt);else if(view===FREE_LOOK)freeLook.turn(x*560*dt,y*420*dt)}
  }
  const menu=menuRoot();
  if(!menu)for(const i in codes)if(codes[i]==='Space'&&pad.buttons[i]?.pressed)input.hand=true;
  for(const i of [0,1,2,3,4,5,8,9,12,13,14,15]){
    const down=pad.buttons[i]?.pressed;
    if(down&&!buttons[i]){
      if(panel==='fleet')garagePad(i);
      else if(menu)menuPad(menu,i);
      else if(codes[i]&&codes[i]!=='Space')action(codes[i]);
    }
    buttons[i]=down;
  }
}
function garageControls(){
  return [...$('fleet').querySelectorAll('button:enabled,select:enabled,input:enabled,[tabindex="0"]')].filter(e=>e.getClientRects().length);
}
function garagePad(i){
  const list=garageControls(),el=document.activeElement,index=list.indexOf(el);
  if(i===0)el.click();
  if(i===1||i===8)closeFleet(false);
  if(i===9)closeFleet(true);
  if(i===2)setRotation(!displayBay.auto&&!displayBay.cabin);
  if(i===3)inspectCar(!displayBay.cabin);
  if(i===4||i===5)cycleCar(i===4?-1:1);
  if(i===12||i===13)list[(index+(i===12?-1:1)+list.length)%list.length]?.focus();
  if(i===14||i===15){
    const dir=i===14?-1:1;
    if(el.tagName==='SELECT')el.selectedIndex=clamp(el.selectedIndex+dir,0,el.options.length-1);
    else if(el.type==='range')el.value=Number(el.value)+dir*Number(el.step);
    else if(el===$('turntable')){setRotation(false);displayBay.angle+=dir*.18;drawFleet();return}
    else{list[(index+dir+list.length)%list.length]?.focus();return}
    el.dispatchEvent(new Event('change'));
  }
}
// D-pad and A / B work in every menu, so a controller never needs the mouse.
function menuRoot(){
  if($('sheet').open)return $('sheet');
  if(panel==='fleet')return $('fleet');
  if(panel)return document.querySelector('#overlay section');
  return state==='home'?$('home'):null;
}
function menuPad(root,i){
  const list=[...root.querySelectorAll('button:enabled,select:enabled,input:enabled,a[href]')].filter(e=>e.getClientRects().length);
  const el=document.activeElement,at=list.indexOf(el);
  if(i===1||i===9){
    if($('sheet').open)$('sheet').close();else if(panel)back();
    return;
  }
  if(i===0){if(at>=0){if(el.tagName!=='SELECT')el.click()}else list[0]?.focus();return}
  if(i<12)return;
  const dir=i===12||i===14?-1:1;
  if(i>13&&at>=0&&(el.tagName==='SELECT'||el.type==='range')){
    if(el.type==='range')el.value=Number(el.value)+dir*Number(el.step||1);
    else el.selectedIndex=clamp(el.selectedIndex+dir,0,el.options.length-1);
    el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return;
  }
  // Start on the main button instead of the close icon.
  (at<0||el.id==='back'&&dir>0?list.find(e=>e.classList.contains('primary'))||list[0]:list[(at+dir+list.length)%list.length])?.focus();
}
