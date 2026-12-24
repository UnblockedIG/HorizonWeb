// Metric. Curves sample full boost torque at 1000 RPM intervals, starting at zero.
// The component builders are independent so a variant can replace any one package.
const vehicles={};
function chassis(mass,bias,wheelbase,track,cg,length,width,height,spring,damping,drag,downforce,lock){
  const size=mass*(length*length+width*width);
  return {mass,bias,wheelbase,track,cg,length,width,height,spring,damping,drag,downforce,lock,
    yawInertia:size*.071,rollInertia:mass*width*width*.14,pitchInertia:size*.064};
}
function motor(layout,litres,induction,hp,idle,limit,launch,response,boostFraction,spool,torque){
  return {layout,litres,induction,hp,idle,limit,launch,response,boostFraction,spool,torque,
    cylinders:Number(layout.match(/\d+$/)[0]),turbo:induction.includes('turbo'),
    engine:litres.toFixed(1)+'L '+layout};
}
function gearbox(type,ratios,reverse,finalDrive,shiftTime,upshift,frontShare,preload,rate,power,coast){
  return {type,ratios:[0,...ratios],reverse,finalDrive,shiftTime,upshift,frontShare,
    efficiency:frontShare?.87:.91,diff:{preload,rate,power,coast}};
}
function runningGear(radius,front,rear,rimInches,peak,slide,cornerFront,cornerRear,looseLoss,brakeFront,brakeRear,optimal){
  const scale=(front+rear)/520;
  return {radius,front,rear,rimInches,brakeFront,brakeRear,parking:brakeRear*2.8,
    wheelInertia:1.52*scale*(radius/.338)**2,reflectedInertia:4*scale,
    tire:{peak,slide,stiffness:12.8,cornerFront,cornerRear,looseLoss,thermalMass:10800*scale,optimal}};
}
function register(id,name,body,placement,paintColor,description,sprint,top,frame,engine,transmission,gear){
  vehicles[id]={id,name,body,placement,paintColor,description,sprint,top,
    ...frame,...engine,...transmission,...gear};
}
register('kestrel','Kestrel R6','Sport coupé','Front',0xee4906,
  'A broad surge of turbo torque and a neutral chassis. Meter the throttle to balance a long slide.',5.1,298,
  {...chassis(1510,.50,2.64,1.646,.46,4.44,1.94,1.34,39500,3800,.405,.04,.56),yawInertia:2460,rollInertia:750,pitchInertia:2200},
  motor('I6',3,'turbo',382,850,7350,2630,13,.35,7,[250,345,482,500,500,490,445,390,240]),
  gearbox('MT',[3.82,2.26,1.64,1.28,1,.82],-3.38,3.46,.18,6700,0,46,43,.27,.09),
  runningGear(.338,255,275,19,1.16,.76,9.7,11.2,.48,2260,1020,78));
register('raijin','Raijin VX','Grand tourer','Front',0x9bafc6,
  'Twin turbos feed a rear-biased all-wheel drive system. Get on the power early out of tight bends.',3.6,309,
  chassis(1784,.54,2.78,1.60,.49,4.71,1.90,1.37,54800,4600,.37,.13,.53),
  motor('V6',3.8,'twin turbo',565,850,7100,3900,14,.47,5,[225,332,485,618,633,630,618,582,410]),
  gearbox('DCT',[4.056,2.301,1.595,1.248,1.001,.796],-3.383,3.7,.095,6840,.37,66,51,.29,.13),
  runningGear(.355,255,285,20,1.21,.82,10.8,11.7,.5,2950,1400,80));
register('rhein','Rhein 32S','Club coupé','Front',0xe0b82e,
  'A free-breathing straight six with a sharp top end. Even axle loads make transitions easy to catch.',5.7,280,
  chassis(1560,.505,2.73,1.52,.49,4.49,1.78,1.37,35800,3480,.405,.015,.59),
  motor('I6',3.2,'NA',333,820,8050,3200,20,0,0,[150,214,260,295,328,355,343,330,297,230]),
  gearbox('MT',[4.23,2.53,1.67,1.23,1,.83],-3.75,3.62,.24,7800,0,40,32,.23,.1),
  runningGear(.327,225,255,18,1.08,.79,9.6,10.2,.46,2160,970,70));
register('redwood','Redwood GT','Fastback','Front',0x1766cc,
  'A long nose, a cross-plane V8 and a short final drive. Switch off traction control for a smoky launch.',5.2,301,
  chassis(1759,.54,2.72,1.60,.51,4.78,1.92,1.38,43000,4050,.462,.045,.56),
  motor('V8',5,'NA',460,790,7450,3050,16,0,0,[222,330,435,496,548,569,535,510,468,372]),
  gearbox('MT',[3.24,2.10,1.42,1,.81,.62],-3.32,3.73,.25,7180,0,59,39,.29,.07),
  runningGear(.347,255,275,19,1.19,.74,9.9,10.4,.49,2620,1090,75));
register('strata','Strata RS','Track special','Rear',0xc7e62c,
  'Rear-engine traction and a high wing reward precise turn-in. Keep the flat six singing to nine thousand.',3.6,319,
  chassis(1462,.395,2.46,1.59,.43,4.57,1.86,1.28,64200,4390,.43,.32,.55),
  motor('Flat 6',4,'NA',502,960,9000,5250,24,0,0,[195,234,302,363,403,443,469,458,447,385,286]),
  gearbox('DCT',[3.75,2.38,1.72,1.34,1.11,.96,.84],-3.42,4.19,.078,8790,0,61,53,.32,.16),
  runningGear(.35,255,315,20,1.35,.82,12.9,13.8,.56,2570,1620,86));
register('fulmine','Fulmine V10','Supercar','Mid',0x14b778,
  'Short overhangs frame a mid-mounted V10. Rapid shifts and four driven wheels deliver relentless thrust.',3.2,323,
  chassis(1641,.43,2.62,1.64,.43,4.52,1.94,1.17,60700,4700,.448,.18,.51),
  motor('V10',5.2,'NA',631,920,8550,4800,22,0,0,[220,309,386,447,494,544,591,600,562,431]),
  gearbox('DCT',[3.133,2.15,1.62,1.29,1.06,.882,.738],-2.81,4.458,.085,8360,.29,72,55,.3,.14),
  runningGear(.346,245,305,20,1.28,.81,12.2,13.4,.53,2770,1650,84));
register('minnow','Minnow 16','Roadster','Front',0xd91824,
  'Light, narrow and open to the sky. Carry speed through the bends and try the pop-up lights with L.',9.8,196,
  chassis(1002,.515,2.27,1.42,.425,3.97,1.67,1.23,20500,2100,.414,0,.635),
  motor('I4',1.6,'NA',116,860,7200,3250,18,0,0,[55,81,101,111,122,134,136,119,85]),
  gearbox('MT',[3.136,1.888,1.33,1,.814],-3.758,4.3,.29,6850,0,13,15,.1,.04),
  runningGear(.288,185,185,14,.99,.83,8.7,9.1,.44,1240,610,60));
register('boreal','Boreal RX','Rally saloon','Front',0x2043b7,
  'A late hit of boost, compliant suspension and loose-surface tyres. Use the centre drive to pull out of gravel slides.',5.2,260,
  chassis(1538,.59,2.65,1.54,.54,4.595,1.80,1.475,35400,3900,.466,.09,.57),
  motor('Flat 4',2.5,'turbo',310,840,6850,4150,14,.49,4.4,[145,199,239,317,393,389,368,299]),
  gearbox('MT',[3.636,2.375,1.761,1.346,.971,.756],-3.545,3.9,.22,6490,.41,62,48,.31,.15),
  runningGear(.333,245,245,19,1.08,.82,10.3,10.6,.29,2390,1030,67));
register('titan','Titan 620','Muscle coupé','Front',0x8025ae,
  'Two tonnes and instant supercharger boost. Brake in a straight line and unwind the steering before opening up.',5.2,313,
  chassis(2036,.57,2.95,1.62,.55,5.03,1.93,1.45,46100,4430,.46,.035,.54),
  motor('V8',6.2,'supercharged',707,740,6350,2400,12,.36,0,[330,454,676,803,881,849,840,540]),
  gearbox('AT',[4.71,3.14,2.1,1.67,1.29,1,.84,.67],-3.3,2.62,.145,6150,0,82,44,.34,.09),
  runningGear(.364,275,275,20,1.25,.71,9.2,10.1,.51,3410,1310,76));
register('stadt','Stadt R','Hot hatch','Front',0xe2e8ee,
  'A short turbo four in a compact five-door body. Front-biased drive and close ratios suit fast back roads.',5.1,260,
  chassis(1525,.60,2.63,1.53,.535,4.28,1.80,1.44,36900,3560,.413,.01,.6),
  motor('I4',2,'turbo',292,810,6800,3350,15,.47,8,[145,222,371,380,380,380,347,277]),
  gearbox('DCT',[3.56,2.32,1.58,1.16,.91,.726,.585],-3.9,4.17,.112,6450,.54,34,27,.17,.08),
  runningGear(.322,235,235,19,1.11,.8,10.5,10.9,.45,2210,940,71));
let selectedVehicle=vehicles.kestrel;

// Fictional development calibration. Factory gauge pressure (kPa), upper
// build pressure, breathing response, mass removable (kg), maximum lift (mm).
const buildLimits={
  kestrel:[85,155,1.03,183,44],raijin:[92,158,.92,238,36],
  rhein:[0,94,1.09,186,46],redwood:[0,112,1.12,220,45],
  strata:[0,68,.71,126,31],fulmine:[0,82,.81,172,28],
  minnow:[0,103,1.22,109,54],boreal:[108,169,1.14,176,68],
  titan:[82,133,.96,235,47],stadt:[110,161,1.07,162,48]
};

// Civilian body envelope and greenhouse proportions. Nose is local -Z.
// Length, width, roof height, windscreen base, rear glass base, roof rake, cruise cap.
const civilianSpecs=[
 ['Hatchback',4.04,1.77,1.49,-.29,.47,.12,31],
 ['Saloon',4.69,1.81,1.43,-.29,.33,.145,32],
 ['Estate',4.83,1.84,1.52,-.30,.49,.115,31],
 ['SUV',4.55,1.92,1.74,-.30,.48,.105,30],
 ['Panel van',5.28,1.99,2.32,-.38,.49,.09,25],
 ['Pickup',5.32,1.96,1.81,-.28,.12,.085,26],
 ['Coupé',4.41,1.88,1.29,-.34,.38,.18,33],
 ['Farm utility',4.07,1.85,1.97,-.25,.08,.045,15]
].map(([name,length,width,height,front,rear,rake,cap])=>({name,length,width,height,front,rear,rake,cap}));
