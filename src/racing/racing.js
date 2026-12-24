// Renderer-independent rules shared by the player and opponents.
function racePose(e,d,offset=0){
  const p=d<0?e.approach(d):lanePose(e.path,d);
  return {x:p.x+Math.cos(p.a)*offset,z:p.z+Math.sin(p.a)*offset,a:p.a,offset:0};
}
// Two-abreast rows with the player behind the field.
function gridRow(e,slot){return e.type==='Drag'?0:-5.8*Math.ceil(slot/2)}
function racer(e,p){
  return {x:p.x,z:p.z,lastX:p.x,lastZ:p.z,gate:0,lap:1,d:0,progress:0,lapStart:0,
    lastSplit:0,best:0,finish:0,wrong:false,miss:false,score:0,reaction:null};
}
function advanceRace(e,r,p,t){
  if(r.finish)return;
  const g=e.gates[r.gate],x=p.x-g.x,z=p.z-g.z,s=Math.sin(g.a),c=Math.cos(g.a);
  const ahead=x*s-z*c,prev=(r.lastX-g.x)*s-(r.lastZ-g.z)*c;
  const moved=Math.hypot(p.x-r.lastX,p.z-r.lastZ);
  r.lastX=p.x;r.lastZ=p.z;
  const last=r.gate?e.gates[r.gate-1].d:0;
  r.wrong=p.u>3&&Math.cos(p.a-Math.atan2(-x,z))<-.45;
  if(moved>3){r.miss=true;return}
  // Bound progress between validated gates. A shortcut cannot promote a driver past the next gate.
  // Grid slots sit behind the line, so the opening approach counts below zero.
  r.progress=(r.lap-1)*e.length+clamp(g.d-Math.hypot(x,z),r.gate||r.lap>1?last:-60,g.d);
  if(!(prev<0&&ahead>=0))return;
  if(Math.abs(x*c+z*s)>g.half||Math.cos(p.a-g.a)<.05||p.u<=0){r.miss=true;return}
  r.miss=false;r.lastSplit=t-STEP*ahead/(ahead-prev);r.gate++;
  if(r.gate<e.gates.length)return 'gate';
  const lap=r.lastSplit-r.lapStart;r.lapStart=r.lastSplit;
  r.best=r.best?Math.min(r.best,lap):lap;
  if(r.lap===e.laps){
    r.finish=r.lastSplit;r.trap=Math.hypot(p.u,p.v||0)*3.6;r.progress=e.length*e.laps;
    return 'finish';
  }
  r.gate=0;r.lap++;return 'lap';
}
function racePlace(run){
  const p=run.player;
  return 1+run.bots.filter(b=>b.finish?(!p.finish||b.finish<p.finish):!p.finish&&b.progress>p.progress).length;
}
// A championship supplies its own unlock. Sandbox ignores both restrictions.
function eligible(e,p,s,cup){
  if(!journey.career)return '';
  if(!cup&&Object.keys(s.records).length<e.unlock)return 'Finish '+e.unlock+(e.unlock===1?' event':' different events');
  return grades.indexOf(buildStats(p).grade)>grades.indexOf(e.grade)?'Requires '+e.grade+' or lower':'';
}
// Time on the road carries the most weight. Repeats of one event taper to
// about half of the variable share, so touring the calendar pays better.
function prize(e,place,difficulty,count){
  const [lo,hi]=economy.rewards[e.type];
  const distance=clamp(e.length*e.laps/3300,.14,1);
  const fraction=(.1+distance*.48+.24/place+(count?0:.15))/(1+.15*Math.min(6,count))*economy.difficulty[difficulty]*e.weight;
  return Math.round(mix(lo,hi,clamp(fraction,0,1))/25)*25;
}
function driftValue(p){
  const a=Math.abs(Math.atan2(p.v,p.u));
  if(p.hit>.01||p.u<7||a<.19||a>1.1||Math.abs(p.yaw)>2.5||p.off>.4)return 0;
  return Math.min(40,p.u)*Math.sin(a)*clamp(1.3-Math.abs(p.yaw)*.34,.3,1);
}
function scoreSlide(run,p){
  const r=run.player;
  // Only new distance towards the next gate earns points.
  const dist=clamp(r.progress-(r.furthest||0),0,p.u>0?p.u*STEP*1.4:0);
  r.furthest=Math.max(r.progress,r.furthest||0);
  const value=driftValue(p);
  if(!value||p.hit||r.wrong||r.miss){r.slide=0;return}
  const side=Math.sign(p.v);
  if(r.side&&side!==r.side&&run.t-r.slideTime<1.4&&dist)r.link=run.t+1.5;
  r.side=side;r.slideTime=run.t;r.slide=(r.slide||0)+STEP;
  r.score+=dist*value/p.u*(5+Math.min(3,r.slide*2))*(run.t<r.link?1.35:1);
}
function settleRace(run){
  if(!run.player.finish||run.settled)return;
  const {e,player:p}=run,place=racePlace(run),count=journey.data.records[e.id]?.count||0,first=!count;
  if(e.type==='Trap')p.score=p.trap;
  const stars=e.targets?.filter(n=>p.score>=n).length;
  if(stars===0){run.settled=true;return {place,cash:0,stars,first:false}}
  const cash=journey.career?prize(e,stars?4-stars:place,run.level,count):0;
  let cup;
  journey.commit(s=>{
    const r=s.records[e.id]??={count:0,place:stars?4-stars:place,time:p.finish,score:0,lap:p.best};
    if(p.splits&&(!r.splits||p.finish<r.time))r.splits=p.splits;
    r.count++;r.place=Math.min(r.place,stars?4-stars:place);r.time=Math.min(r.time,p.finish);
    r.lap=Math.min(r.lap,p.best);r.score=Math.max(r.score,p.score);
    s.finishes++;if(stars===3||!stars&&place===1)s.wins++;
    if(cash)journey.award(s,cash);
    if(run.cup)cup=scoreCup(s,run,place);
  });
  run.settled=true;return {place,cash,first,stars,cup};
}
