// Pure mappings can be exercised with synthetic Gamepad snapshots.
function deadZone(value,dead){
  return Math.sign(value)*clamp((Math.abs(value)-dead)/(1-dead),0,1);
}
function pedalValue(pad,binding){
  const i=Number(binding.slice(1)),axis=pad.axes[i];
  if(binding[0]==='b')return pad.buttons[i]?.value||0;
  if(!Number.isFinite(axis))return 0;
  switch(binding[0]){
    case 'r':return (1-axis)/2;
    case 'f':return (axis+1)/2;
    case '+':return Math.max(0,axis);
    case '-':return Math.max(0,-axis);
    default:return 0;
  }
}
function analogInput(pad,config,out){
  const wheel=config.wheel;
  const steering=deadZone(pad.axes[wheel?config.axis:0]||0,config.steerDead);
  out.turn=wheel?steering*(config.invert?-1:1):Math.sign(steering)*Math.abs(steering)**1.45;
  out.up=deadZone(pedalValue(pad,wheel?config.gas:'b7'),config.pedalDead);
  out.down=deadZone(pedalValue(pad,wheel?config.brake:'b6'),config.pedalDead);
}
