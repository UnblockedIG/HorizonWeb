// Keyboard bindings. The game keeps its original key codes as action names, so
// a rebind only translates a physical key before it reaches action() or keys.
// Arrow keys, Enter and Escape stay fixed as a way back from any layout.
const keyActions=[
  ['Driving',[['KeyW','Throttle'],['KeyS','Brake / reverse'],['KeyA','Steer left'],['KeyD','Steer right'],
    ['Space','Handbrake'],['KeyQ','Shift down'],['KeyE','Shift up'],['KeyM','Automatic / manual'],['KeyR','Reset / recover']]],
  ['View and tools',[['KeyC','Change camera'],['KeyO','Open / close bonnet'],['KeyL','Headlights'],['Tab','World map'],['KeyN','Navigation'],
    ['Minus','Map zoom out'],['Equal','Map zoom in'],['KeyJ','Events'],['KeyK','Garage'],['KeyP','Test grounds']]],
  ['Assists and time',[['KeyT','Traction control'],['KeyB','ABS'],['KeyG','Stability control'],['KeyH','Steering assist'],
    ['BracketLeft','15 min earlier'],['BracketRight','15 min later'],['KeyF','Performance'],['KeyV','Telemetry'],['Backquote','Developer tools']]]
];
const boundActions=keyActions.flatMap(g=>g[1].map(a=>a[0]));
const fixedKeys=/^(Arrow|Escape$|Enter$|Numpad|Meta|Control|Alt|OS|ContextMenu$|F\d+$)/;
const keymap={
  of:Object.fromEntries(boundActions.map(a=>[a,a])),action:{},listening:null,
  index(){this.action={};for(const [a,k] of Object.entries(this.of))this.action[k]=a},
  // Unknown codes pass through. A default key that was moved elsewhere goes quiet.
  translate(code){return this.action[code]||(code in this.of?'':code)},
  assign(action,code){
    if(!(action in this.of)||typeof code!=='string'||!/^[A-Z][A-Za-z0-9]{1,24}$/.test(code)||fixedKeys.test(code))return false;
    const other=this.action[code];
    if(other&&other!==action)this.of[other]=this.of[action];
    this.of[action]=code;this.index();return true;
  },
  load(saved){
    this.of=Object.fromEntries(boundActions.map(a=>[a,a]));
    if(saved&&typeof saved==='object')for(const a of boundActions){
      const k=saved[a];
      if(typeof k==='string'&&/^[A-Z][A-Za-z0-9]{1,24}$/.test(k)&&!fixedKeys.test(k))this.of[a]=k;
    }
    // The bonnet key is newer than some saves. It steps aside for older choices.
    if(!saved?.KeyO&&boundActions.some(a=>a!=='KeyO'&&this.of[a]==='KeyO')){
      const used=Object.values(this.of);this.of.KeyO=['KeyU','KeyI','KeyY','KeyX','KeyZ'].find(k=>!used.includes(k));
    }
    // A damaged file could give one key two actions. Fall back to the defaults.
    if(new Set(Object.values(this.of)).size!==boundActions.length)this.of=Object.fromEntries(boundActions.map(a=>[a,a]));
    this.index();
  },
  changes(){return Object.fromEntries(Object.entries(this.of).filter(([a,k])=>a!==k))}
};
keymap.index();
const keyNames={Space:'Space',Minus:'−',Equal:'+',BracketLeft:'[',BracketRight:']',Backquote:'`',Semicolon:';',Quote:"'",
  Comma:',',Period:'.',Slash:'/',Backslash:'\\',ShiftLeft:'L Shift',ShiftRight:'R Shift',CapsLock:'Caps',IntlBackslash:'\\'};
const keyLabel=action=>{const k=keymap.of[action]||action;return keyNames[k]||k.replace(/^(Key|Digit)/,'')};
// Sensitivity bends the response and always leaves full lock reachable.
// 100% returns the input unchanged.
const respond=(v,percent)=>percent===100||!v?v:Math.sign(v)*Math.abs(v)**(100/percent);
// Below 100%, a keyboard press builds up over a fraction of a second.
function ramp(now,target,percent,dt){
  if(percent>=100||Math.abs(target)<Math.abs(now)||target*now<0)return target;
  const step=dt*percent/100*5;
  return Math.abs(target-now)<=step?target:now+Math.sign(target-now)*step;
}
