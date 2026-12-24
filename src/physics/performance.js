// A disposable Drive runs on the same strip at 120 Hz. The stock and
// preview cars never share wheel state, heat, timing gates or assists.
// A map without a strip lends a flat bench instead.
const bench={home:{x:0,z:211,a:0,offset:0},startHeight:()=>0,waypoint:()=>bench.home,unsafe:()=>false,barrier(){},
  contact(w){w.y=0;w.rough=0;w.dirt=false;w.surface='asphalt'}};
function stripSample(p,seconds=24){
  const land=world.strip?world:bench,line=starts.drag||bench.home;
  const d=new Drive(p,land),gas={up:1,down:0,turn:0},brake={...gas,up:0,down:1};
  d.reset(line);
  const epoch=d.epoch,res={peak:0},start=d.z;
  for(let i=1;i<=seconds/STEP;i++){
    const before=d.u,z=d.z;
    d.step(gas);
    if(d.epoch!==epoch)break;
    const crossing=v=>STEP*(i-1+clamp((v-before)/Math.max(.00001,d.u-before),0,1));
    if(!res.sixty&&d.u>=26.8224)res.sixty=crossing(26.8224);
    if(!res.sprint&&d.u>=100/3.6){res.sprint=crossing(100/3.6);res.steps=i}
    if(!res.hundred&&d.u>=44.704)res.hundred=crossing(44.704);
    if(!res.quarter&&start-d.z>=402.336){
      const f=clamp((402.336-start+z)/Math.max(.001,z-d.z),0,1);
      res.quarter=(i-1+f)*STEP;res.trap=3.6*mix(before,d.u,f);
    }
    res.peak=Math.max(res.peak,d.u*3.6);
    if(d.z< -207)d.z=160;
  }
  if(res.steps){
    d.reset(line);
    for(let i=0;i<res.steps;i++)d.step(gas);
    const z=d.z;
    for(let i=0;i<1500&&d.u>.1;i++)d.step(brake);
    if(d.u<=.1)res.stop=z-d.z;
  }
  return res;
}
function dynoPoint(p,rpm){
  const boost=boostTarget(p,rpm);
  const torque=engineTorque(p,rpm)*(1-p.boostFraction*(1-boost));
  return {rpm,torque,hp:torque*rpm/(745.7*toRPM),boost:manifold(p)*boost};
}
function gearSpeed(p,i){return 3.6*p.limit*p.radius/(toRPM*p.ratios[i]*p.finalDrive)}
const performanceCache=new WeakMap();
function buildStats(p){
  if(performanceCache.has(p))return performanceCache.get(p);
  const stats=stripSample(p,Math.max(8,p.sprint+3));
  let top=0,torque=0;
  for(let r=p.idle;r<=p.limit;r+=20){
    const point=dynoPoint(p,r);
    torque=Math.max(torque,point.torque);
    for(let i=1;i<p.ratios.length;i++){
      const ratio=p.ratios[i]*p.finalDrive,v=r*p.radius/(ratio*toRPM);
      const force=point.torque*ratio*p.efficiency/p.radius;
      if(force>p.drag*v*v+p.mass*gravity*.014)top=Math.max(top,v*3.6);
    }
  }
  const grip=p.tire.peak*(p.tire.lateral||1),braking=40/(stats.stop||65);
  const handling=grip*(1+p.downforce*2400/(p.mass*gravity))*Math.sqrt(p.track/(3.25*p.cg));
  const rating=Math.round(clamp(190+660*p.hp/p.mass+85*grip+97*braking+
    95*handling+440/(stats.sprint||15)+.44*(top-200)-65,100,1100));
  const grade=['D','C','B','A','S1','S2','X'][clamp(Math.floor((rating-301)/100),0,6)];
  Object.assign(stats,{top:Math.round(top),torque:Math.round(torque),rating,grade});
  performanceCache.set(p,stats);return stats;
}
