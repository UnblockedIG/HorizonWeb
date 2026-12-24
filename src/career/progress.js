// Championships, free-roam skills and driver level. Rules only, no DOM.
// A cup keeps one difficulty and one named field for its three rounds.
const cupPoints=[10,8,6,5,4,3,2,1];
for(const c of cupList){
  c.rounds=c.events.map(id=>eventList.find(e=>e.id===id));
  c.grid=Math.min(...c.rounds.map(e=>e.grid));
}
function cupLocked(c,s){
  return journey.career&&Object.keys(s.records).length<c.unlock?'Finish '+c.unlock+' different events':'';
}
function cupPurse(c,place,level,repeat){
  const share=[1,.62,.42,.3][place-1]||.2;
  return Math.round(clamp(c.purse*economy.difficulty[level],15000,50000)*share*(repeat?.6:1)/25)*25;
}
function beginCup(c){
  const s=journey.data;
  if(cupLocked(c,s))throw Error(cupLocked(c,s));
  if(s.cups[c.id]?.stage)return;
  journey.commit(n=>{
    const old=n.cups[c.id];
    n.cups[c.id]={count:0,best:0,...old,stage:0,points:0,level:n.difficulty,rivals:Array(c.grid).fill(0)};
  });
}
function leaveCup(c){
  journey.commit(n=>Object.assign(n.cups[c.id],{stage:0,points:0,rivals:Array(c.grid).fill(0)}));
}
// Runs inside the event transaction, so a round, its points and any purse land together.
function scoreCup(s,run,place){
  const {cup,stage}=run.cup,c=s.cups[cup.id];
  if(!c||c.stage!==stage||c.rivals.length!==run.bots.length)throw Error('Championship progress changed. Restart the round.');
  const order=run.bots.map((b,i)=>({i,b})).sort((a,b)=>
    (a.b.finish||Infinity)-(b.b.finish||Infinity)||b.b.progress-a.b.progress);
  order.splice(place-1,0,null);
  order.forEach((o,i)=>{if(o)c.rivals[o.i]+=cupPoints[i];else c.points+=cupPoints[i]});
  const table=[{name:'You',points:c.points,player:true},...run.bots.map((b,i)=>({name:b.name,points:c.rivals[i]}))]
    .sort((a,b)=>b.points-a.points||(b.player?1:0)-(a.player?1:0));
  const result={table,stage:stage+1,cash:0};
  if(++c.stage===3){
    result.place=1+table.findIndex(r=>r.player);
    if(journey.career)journey.award(s,result.cash=cupPurse(cup,result.place,c.level,c.count>0));
    c.count++;c.best=c.best?Math.min(c.best,result.place):result.place;
    c.stage=c.points=0;c.rivals.fill(0);
  }
  return result;
}
function driverLevel(s){
  const level=1+Math.floor(Math.sqrt(s.earned/2500));
  return {level,next:2500*level*level};
}
// A 30 m square of road pays once every five minutes. Circling the same spot,
// reversing over it or parking earns nothing. Contact loses the open chain.
const skills={
  clock:0,cells:new Map(),passed:new WeakSet(),tick:0,
  clear(p){
    this.car=p;this.epoch=p?.epoch;this.points=this.idle=this.clean=0;
    this.kinds=new Set();this.label='';this.fresh=false;this.cell='';
  },
  get factor(){return Math.min(2.5,1+.25*Math.max(0,this.kinds.size-1)+Math.min(.5,this.points/800))},
  get value(){return Math.min(1500,Math.floor(this.points*this.factor/25)*25)},
  add(kind,n){
    this.points+=n;this.kinds.add(kind);this.label=kind;this.idle=0;
  },
  step(p,h,cars){
    this.clock+=h;
    if(p!==this.car||p.epoch!==this.epoch)this.clear(p);
    if(p.hit>.12){this.clear(p);return 'lost'}
    const speed=Math.hypot(p.u,p.v),cell=Math.floor(p.x/30)+','+Math.floor(p.z/30);
    if(cell!==this.cell){
      const seen=this.cells.get(cell);
      this.cell=cell;this.fresh=seen==null||this.clock-seen>300;
      if(this.fresh){this.cells.delete(cell);this.cells.set(cell,this.clock)}
      if(this.cells.size>4000)this.cells.delete(this.cells.keys().next().value);
    }
    this.idle+=h;
    if(this.fresh&&p.u>6){
      const slide=driftValue(p);
      if(slide)this.add('Drift',slide*2*h);
      if(p.off<.2){
        if(speed>45)this.add('Speed',4*speed/45*h);
        if(speed>13&&(this.clean+=speed*h)>1000){this.clean-=1000;this.add('Clean driving',25)}
      }
      if(++this.tick%12===0)this.passes(p,cars||[]);
    }
    if(this.value>=1500||this.idle>4&&this.points)return this.bank(p);
  },
  // Overtaking a slower car in the same direction, with a real gap at the side.
  passes(p,cars){
    const s=Math.sin(p.a),c=Math.cos(p.a);
    for(const b of cars){
      const dx=b.x-p.x,dz=b.z-p.z;
      if(Math.abs(dx)>14||Math.abs(dz)>14||this.passed.has(b))continue;
      const along=dx*s-dz*c,side=Math.abs(dx*c+dz*s);
      if(along<-3&&along>-10&&side>2.1&&side<6&&p.u>b.speed+3&&b.speed>3&&Math.cos(b.a-p.a)>.8){
        this.passed.add(b);this.add('Clean pass',15);
      }
    }
  },
  bank(p){
    const cash=this.value,kinds=this.kinds.size;this.clear(p);
    if(cash<100)return;
    journey.commit(s=>{s.skills++;journey.award(s,cash)});
    return {cash,kinds};
  }
};
skills.clear(null);
