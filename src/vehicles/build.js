// Renderer-independent parts catalogue and build compiler. The only saved
// inputs are option indices, bounded tuning values in SI units and colours.
const tiers=['Stock','Street','Sport','Race'];
const compounds=['Stock','Street','Sport','Semi-slick','Racing slick','Drift','Rally','Drag','Winter'];
const partGroups={
  Engine:['intake','exhaust','fuel','ignition','cams','valves','pistons','block','cooling','ecu'],
  Induction:['induction','charger','intercooler'],
  Drivetrain:['clutch','transmission','shaft','diff','layout'],
  'Tyres & wheels':['compound','front','rear','rim','offset','wheel'],
  'Brakes & chassis':['brakes','suspension','weight'],
  Aerodynamics:['splitter','wing','diffuser','skirts'],
  'Paint & glass':['paint','finish','alloy','caliper','tint'],
  Bodywork:['hood','tips','skirts','splitter','wing','diffuser']
};
// Label, base price in development credits, options and installation note.
const catalogue={
  intake:['Air intake',280,tiers,'Sharper initial response and freer flow at speed.'],
  exhaust:['Exhaust',610,tiers,'Reduces back pressure and sheds mass.'],
  fuel:['Fuel delivery',410,tiers,'Supports sustained load, especially under boost.'],
  ignition:['Ignition',240,tiers,'Improves response and mid-range torque.'],
  cams:['Camshafts',870,tiers,'Trades some low-speed pull for high RPM power.'],
  valves:['Valvetrain',740,tiers,'Increases breathing and safe engine speed.'],
  pistons:['Pistons',1100,tiers,'Lower inertia and improved cylinder filling.'],
  block:['Block & bore',2100,tiers,'Adds torque throughout the rev range and a little mass.'],
  cooling:['Oil & cooling',480,tiers,'Reduces pumping losses at high speed. Adds cooler mass.'],
  ecu:['ECU',520,tiers,'Changes throttle response and unlocks the limiter.'],
  induction:['System',3150,['Factory','Naturally aspirated','Single turbo','Twin turbo','Supercharger'],'Forced induction adds mass. A blower responds immediately.'],
  charger:['Compressor',1350,['Factory size','Quick response','Sport','High flow'],'Larger units flow more at high RPM but spool later.'],
  intercooler:['Intercooler',470,tiers,'Denser charge under boost, with a small mass cost.'],
  clutch:['Clutch',480,tiers,'Faster engagement and lower rotating inertia.'],
  transmission:['Gearbox',1470,tiers,'Shorter shifts. Sport unlocks individual gears.'],
  shaft:['Driveshaft',540,tiers,'Cuts mass and reduces driveline losses.'],
  diff:['Differential',960,tiers,'Tighter limited-slip coupling. Sport unlocks ramp settings.'],
  layout:['Driven axles',4300,['Factory','Rear drive','All-wheel drive'],'Changes drive torque paths, mass, inertia and losses.'],
  compound:['Compound',710,compounds,'Slicks favour clean asphalt. Rally treads retain grip on loose ground. Winter tyres bite into snow. Drag tyres trade steering for traction.'],
  front:['Front section',260],rear:['Rear section',270],rim:['Rim diameter',630],offset:['Offset',150],
  wheel:['Wheel design',870,['Factory','Six spoke','Split five','Turbine','Mesh']],
  brakes:['Brake kit',790,tiers,'Increases available torque. Grip still limits stopping distance.'],
  suspension:['Suspension',1240,['Factory','Sport','Race coilovers','Drift','Rally'],'Changes ride, damping and travel. Drift also increases steering lock.'],
  weight:['Weight reduction',950,tiers,'Reduces mass and body inertia.'],
  splitter:['Front splitter',520,['Factory','Sport','Adjustable'],'Increases front axle load at speed.'],
  wing:['Rear spoiler',770,['Factory','Sport','Adjustable'],'Adds rear downforce and drag.'],
  diffuser:['Rear diffuser',540,['Factory','Street','Race'],'Adds rear load at speed.'],
  skirts:['Side skirts',390,['Factory','Graphite','Body colour']],
  paint:['Body colour',420],alloy:['Wheel colour',210],caliper:['Caliper colour',160],
  finish:['Paint finish',280,['Display setting','Metallic','Gloss','Matte','Pearlescent']],
  tint:['Glass',220,['Factory','Light smoke','Dark smoke','Privacy']],
  hood:['Bonnet',510,['Factory','Carbon weave','Satin black']],
  tips:['Tailpipes',310,['Factory','Polished','Black ceramic','Burnt titanium']]
};
const colourKeys=['paint','alloy','caliper'];
const inductionNames=['NA','turbo','twin turbo','supercharged'];
function partOptions(p,k){
  if(k==='induction')return catalogue[k][2].filter((v,i)=>!i||inductionNames[i-1]!==p.induction);
  if(k==='layout')return ['Factory',p.frontShare?'Rear drive':'All-wheel drive'];
  if(k==='front'||k==='rear'){
    const width=p[k],room=Math.max(10,Math.min(30,10*Math.floor(((p.width-p.track)*1000-width+12)/10)));
    return Array.from({length:1+room/10},(_,i)=>width+i*10+' mm');
  }
  if(k==='rim')return [0,1,2,-1].filter(i=>p.radius-(p.rimInches+i)*.0127>=.053).map(i=>p.rimInches+i+' in');
  if(k==='offset')return ['Factory','−5 mm','−10 mm','+5 mm','+10 mm'];
  return catalogue[k][2];
}
function partPrice(k,n){
  if(!n)return 0;
  const price=catalogue[k][1];
  return Math.round(price*(catalogue[k][2]===tiers?[0,1,2.25,4.5][n]:1+.18*(Number(n)||1)-.18));
}
function cleanParts(p,data){
  const b={};
  if(!data||typeof data!=='object')return b;
  for(const k of Object.keys(catalogue)){
    const v=data[k];
    if(colourKeys.includes(k)){
      if(typeof v==='string'&&/^#[a-f\d]{6}$/i.test(v))b[k]=v;
    }else if(Number.isInteger(v)&&v>0&&v<partOptions(p,k).length)b[k]=v;
  }
  if(inductionType(p,b)==='NA'){delete b.charger;delete b.intercooler}
  return b;
}
function inductionType(p,b){
  if(!b.induction)return p.induction;
  return inductionNames.filter(v=>v!==p.induction)[b.induction-1];
}
function manifold(p){return p.pressureKpa??buildLimits[p.id][0]}
function buildMotor(p,b){
  const [factory,max,breathing]=buildLimits[p.id];
  const n=k=>(b[k]||0)/3,induction=inductionType(p,b),turbo=induction.includes('turbo');
  const size=b.charger||0,forced=induction!=='NA',twin=induction==='twin turbo';
  const capacity=forced?Math.round(max*(induction==='supercharged'?.86:1)):0;
  const nominal=induction===p.induction?factory:Math.round(capacity*.53);
  const pressure=forced?Math.round(mix(nominal,capacity,[0,.19,.52,1][size])):0;
  const limit=p.limit+Math.round((n('cams')*160+n('valves')*260+n('ecu')*140)/10)*10;
  return {induction,turbo,pressure,capacity,limit,breathing,twin,
    rise:turbo?(induction===p.induction&&!size?1550:Math.round((twin?1570:1810)*[1,.82,1.15,1.58][size]*(1.04-.032*(p.litres-2)))):0};
}
function tuneFields(p,b,m=buildMotor(p,b)){
  const fields={};
  const add=(group,k,name,min,max,step,value,unit,help)=>{
    fields[k]={group,name,min,max,step,value,unit,help};
  };
  for(const s of ['F','R']){
    const f=s==='F',label=f?'Front ':'Rear ';
    add('Tyres','pressure'+s,label+'pressure',145,275,5,220,'kPa','Lower pressure softens response. Extremes cost grip.');
    add('Alignment','camber'+s,label+'camber',-3.5,0,.1,0,'°','Negative camber favours the loaded outside tyre at the expense of straight-line grip.');
    add('Alignment','toe'+s,label+'toe',-.25,.25,.01,0,'°','Positive toe-in calms rotation. Toe adds scrub.');
  }
  if(b.transmission){
    add('Gearing','final','Final drive',2.1,5.5,.01,p.finalDrive,':1','Higher numbers increase wheel torque and shorten every gear.');
    if(b.transmission>=2)p.ratios.forEach((r,i)=>{
      if(!i)return;
      const high=i===1?r*1.22:Math.min(r*1.22,(r+p.ratios[i-1])*.49);
      const low=i===p.ratios.length-1?r*.78:Math.max(r*.78,(r+p.ratios[i+1])*.51);
      add('Gearing','gear'+i,'Gear '+i,+low.toFixed(3),+high.toFixed(3),.001,r,':1','Bounded to keep successive ratios in order.');
    });
  }
  const mode=b.suspension||0;
  if(mode){
    for(const s of ['F','R']){
      const label=s==='F'?'Front ':'Rear ';
      const spring=Math.round(p.spring*[1,1.16,1.32,1.09,.83][mode]/1000);
      add('Springs','spring'+s,label+'spring',Math.round(p.spring*.00072),Math.round(p.spring*.00164),1,spring,'N/mm','Stiffer springs reduce heave and pitch.');
      add('Springs','ride'+s,label+'height',-22,buildLimits[p.id][4],1,[0,-10,-18,-9,25][mode],'mm','Offset from factory height. Changes centre of gravity and rake.');
      add('Roll & damping','bar'+s,label+'anti-roll',0,Math.round(p.spring*.00062),1,Math.round(spring*.17),'N/mm','More stiffness here shifts lateral load transfer to this axle.');
    }
    for(const k of ['bump','rebound'])add('Roll & damping',k,k==='bump'?'Bump':'Rebound',65,150,1,(k==='bump'?89:110)+[0,5,12,4,-8][mode],'%','Percentage of stock damping on '+(k==='bump'?'compression.':'extension.'));
  }
  if(b.brakes){
    add('Brakes','balance','Front bias',50,78,.1,+(100*p.brakeFront/(p.brakeFront+p.brakeRear)).toFixed(1),'%','More front bias resists rear lockup.');
    add('Brakes','force','Line pressure',75,125,1,100,'%','Scales total brake torque before ABS modulation.');
  }
  const awd=b.layout?!p.frontShare:!!p.frontShare;
  if(b.diff>=2){
    for(const s of awd?['F','R']:['R']){
      const label=s==='F'?'Front ':'Rear ';
      add('Differential','lock'+s,label+'power',5,85,1,Math.round(p.diff.power*100+b.diff*7),'%','Clutch ramp under power. High settings resist wheel-speed differences.');
      add('Differential','coast'+s,label+'coast',0,60,1,Math.round(p.diff.coast*100+b.diff*3),'%','Locking on lift-off and engine braking.');
    }
    if(awd)add('Differential','split','Front torque',15,70,1,Math.round(100*(p.frontShare||.34)),'%','Remainder goes to the rear axle.');
  }
  if(b.splitter===2)add('Aero','nose','Front load',60,430,5,235,'N','Additional front load at 200 km/h. Higher angles add drag.');
  if(b.wing===2)add('Aero','tail','Rear load',100,650,5,380,'N','Additional rear load at 200 km/h. Higher angles add drag.');
  if(m.pressure&&(b.charger||b.ecu||b.induction))add('Engine','boost','Boost target',20,m.capacity,1,m.pressure,'kPa','Gauge pressure at full spool. Lower targets ease wheelspin.');
  if(b.ecu)add('Engine','limit','Rev limiter',p.limit-500,m.limit,10,m.limit,'rpm','Also moves the automatic upshift point.');
  return fields;
}
function validatedBuild(stock,data){
  const b=cleanParts(stock,data),fields=tuneFields(stock,b),tune={};
  for(const [k,f] of Object.entries(fields)){
    const v=data?.tune?.[k];
    if(!Number.isFinite(v))continue;
    const x=+clamp(Math.round(v/f.step)*f.step,f.min,f.max).toFixed(4);
    if(x!==f.value)tune[k]=x;
  }
  if(Object.keys(tune).length)b.tune=tune;
  return b;
}
// Relative peak, sliding retention, loose-ground loss, cornering stiffness,
// optimum temperature and longitudinal stiffness. Drag is directional.
const tyreSets=[null,[1.036,.82,.47,1.02,63,1.04],[1.091,.84,.54,1.08,73,1.1],
  [1.16,.86,.63,1.14,82,1.14],[1.245,.89,.72,1.19,94,1.19],
  [.94,.94,.57,.92,71,.91],[.955,.87,.128,.91,52,.96],[1.226,.77,.65,.63,68,1.32],[.957,.85,.32,.955,36,.99]];
function compileBuild(p,data){
  const b=validatedBuild(p,data);
  if(!Object.keys(b).length)return p;
  const m=buildMotor(p,b),fields=tuneFields(p,b,m);
  const t=k=>b.tune?.[k]??fields[k]?.value,n=k=>(b[k]||0)/3;
  const q={...p,build:b,tire:{...p.tire},ratios:p.ratios.slice(),diff:{...p.diff}};
  if(b.paint)q.paintColor=parseInt(b.paint.slice(1),16);
  const engine=[...partGroups.Engine,...partGroups.Induction].some(k=>b[k]);
  if(engine){
    const k=m.breathing,boost=t('boost')??m.pressure,base=manifold(p);
    q.induction=m.induction;q.turbo=m.turbo;q.pressureKpa=boost;
    q.limit=t('limit')??m.limit;q.upshift=q.limit-(p.limit-p.upshift);
    q.response=p.response*(1+k*(.1*n('intake')+.11*n('ignition')+.15*n('ecu')));
    q.responseRPM=17*(1+.19*n('pistons')+.055*n('valves'));
    const newSystem=b.induction||b.charger||boost!==base;
    if(newSystem){
      q.rise=m.rise;
      q.spool=m.turbo?(m.twin?8.3:6.9)*(.89+p.litres*.034)*[1,1.28,.84,.58][b.charger||0]:0;
      q.boostFraction=boost/(boost+138);
    }
    // Estimate the charged curve relative to the original map. A large
    // compressor shifts the useful flow window up the band.
    const charge=(1+boost/138)/(1+base/138);
    const gain=r=>{
      const x=clamp(r/p.limit,0,1.13),mid=4*x*(1-x);
      const flow=(.013+.029*x)*n('intake')+(.024+.032*x)*n('exhaust')+
        (.012+.021*boost/130)*n('fuel')+(.012+.018*mid)*n('ignition')+
        (.128*x-.051)*n('cams')+.044*x*x*n('valves')+.029*n('pistons')+
        .108*n('block')+.023*x*n('cooling')+(.046+.019*mid)*n('ecu')+
        .053*boost/125*n('intercooler');
      return charge*(1+k*flow)*(1+n('charger')*(.083*x-.025));
    };
    q.torque=p.torque.map((v,i)=>v*gain(i*1000));
    q.hp=p.hp*gain(p.limit*.915);
    let peak=0;
    for(let r=p.idle;r<=q.limit;r+=10)peak=Math.max(peak,engineTorque(q,r)*r/(745.7*toRPM));
    q.hp=Math.round(peak);
    const equipment=type=>type==='NA'?0:type==='twin turbo'?36:type==='turbo'?24:31;
    q.mass+=equipment(m.induction)-equipment(p.induction)+n('charger')*5+
      4*n('intercooler')+5*n('cooling')+6*n('block')-7*n('exhaust')-2*n('intake');
  }
  q.mass-=buildLimits[p.id][3]*n('weight')+4*n('shaft')+3*n('clutch')+5*n('brakes');
  q.reflectedInertia*=1-.22*n('shaft')-.21*n('clutch')-.08*n('pistons');
  q.shiftTime=p.shiftTime*(1-.25*n('clutch')-.36*n('transmission'));
  q.efficiency+=.015*n('shaft')+.009*n('transmission');
  if(b.layout){
    q.frontShare=p.frontShare?0:.34;
    q.mass+=p.frontShare?-62:76;q.efficiency+=p.frontShare ? .04 : -.04;
    q.reflectedInertia*=p.frontShare ? .9 : 1.13;
  }
  q.frontShare=(t('split')??q.frontShare*100)/100;
  q.finalDrive=t('final')??p.finalDrive;
  for(let i=1;i<p.ratios.length;i++)q.ratios[i]=t('gear'+i)??p.ratios[i];
  if(b.diff){
    const ramp=s=>({preload:p.diff.preload+44*n('diff'),rate:p.diff.rate*(1+.85*n('diff')),
      power:(t('lock'+s)??(100*p.diff.power+6))/100,coast:(t('coast'+s)??(100*p.diff.coast+3))/100});
    q.diff=ramp('R');q.frontDiff=ramp('F');
  }
  q.front+=10*(b.front||0);q.rear+=10*(b.rear||0);
  q.rimInches=parseInt(partOptions(p,'rim')[b.rim||0]);
  q.track-=[0,-5,-10,5,10][b.offset||0]*.002;
  const extra=(q.front+q.rear-p.front-p.rear)/10,inches=q.rimInches-p.rimInches;
  q.wheelInertia*=1+extra*.017+.042*inches-(b.wheel ? .045 : 0);
  q.mass+=extra*1.8+3.6*inches-(b.wheel?5:0);
  const tyre=q.tire;
  if(b.compound){
    const [peak,slide,loss,corner,temp,long]=tyreSets[b.compound];
    tyre.peak*=peak;tyre.slide=slide;tyre.looseLoss=loss;tyre.optimal=temp;
    tyre.cornerFront*=corner;tyre.cornerRear*=corner;tyre.stiffness*=long;
    if(b.compound===7)tyre.lateral=.69;
  }
  for(const s of ['F','R']){
    const pressure=(t('pressure'+s)-220)/100,camber=t('camber'+s),toe=t('toe'+s);
    const width=s==='F'?q.front-p.front:q.rear-p.rear;
    q[s]={pressure:t('pressure'+s),camber:camber*Math.PI/180,toe:toe*Math.PI/180,
      grip:(1-.145*pressure**2)*(1+.0011*width),resistance:.014*(1-.32*pressure),
      spring:(t('spring'+s)??p.spring/1000)*1000,bar:(t('bar'+s)||0)*1000,ride:(t('ride'+s)||0)*.001};
    tyre[s==='F'?'cornerFront':'cornerRear']*=1+pressure*.109+inches*.018+width*.001;
  }
  if(b.suspension){
    q.bump=p.damping*t('bump')/100;q.rebound=p.damping*t('rebound')/100;
    q.travel=[.12,.105,.088,.114,.166][b.suspension];
    q.cg+=(q.F.ride+q.R.ride)*.5;
    if(b.suspension===3)q.lock=Math.min(.76,p.lock+.118);
  }
  if(b.brakes){
    const total=(p.brakeFront+p.brakeRear)*(1+.24*n('brakes'))*t('force')/100;
    q.brakeFront=total*t('balance')/100;q.brakeRear=total-q.brakeFront;
  }
  q.mass=Math.round(q.mass);
  for(const k of ['rollInertia','pitchInertia','yawInertia'])q[k]*=q.mass/p.mass;
  const front=t('nose')??(b.splitter?118:0),rear=(t('tail')??(b.wing?189:0))+(b.diffuser||0)*54;
  const ref=(200/3.6)**2;
  q.downforce+=(front+rear)/ref;
  q.aeroMoment=(front*(1-p.bias)-rear*p.bias)*p.wheelbase/ref;
  q.drag+=(front*(.16+front*.00031)+rear*(.21+rear*.00024))/ref;
  return q;
}
