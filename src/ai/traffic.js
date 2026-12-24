// Lane followers use a fixed-step longitudinal model. Decision frequency and
// pose sampling fall with distance. No scene objects enter the simulation.
const trafficBudget=[0,10,22,36,52];
const civilianPaint=[0xdddcd7,0xbcc2c2,0xe4e7e2,0x353c45,0x132f53,0x607789,0x98262b,0x296159,0x897566,0x383334,0x487595,0xaeb3b6,0xb7893b];
function roadHeight(c,x,z){
  return world.laneHeight(c,x,z);
}
const trafficCell=(x,z)=>cellId(Math.floor(x/64),Math.floor(z/64));
function chooseTurn(l,rng){
  if(l.next.length<=1)return l.next[0];
  const straight=l.next.find(m=>m.next.line.kind===l.line.kind&&Math.abs(m.angle)<.35);
  if(straight&&rng()<.44)return straight;
  return l.next[Math.floor(rng()*l.next.length)];
}
function carPose(c){
  const turn=c.d>c.lane.length;
  lanePose(turn?c.turn:c.lane,c.d-(turn?c.lane.length:0),c);
  if(c.change){
    const offset=c.change*smooth(c.blend);
    c.x+=Math.cos(c.a)*offset;c.z+=Math.sin(c.a)*offset;
    c.a-=Math.atan2(c.change*6*c.blend*(1-c.blend),Math.max(8,c.speed*3));
  }
  c.y=roadHeight(c,c.x,c.z);
}
function trafficContact(p,b){
  if(Math.abs(p.y-b.y)>2.3||Math.abs(p.x-b.x)>6||Math.abs(p.z-b.z)>6)return;
  // Four separating axes for two oriented rectangles. Resolve the shallowest
  // overlap, bleed closing velocity and keep suspension out of the impulse.
  const s=Math.sin(p.a),c=Math.cos(p.a),u=Math.sin(b.a),v=Math.cos(b.a);
  const offset=(.5-p.spec.bias)*p.spec.wheelbase;
  const dx=p.x+s*offset-b.x,dz=p.z-c*offset-b.z;
  let depth=Infinity,nx,nz;
  for(const [x,z] of [[s,-c],[c,s],[u,-v],[v,u]]){
    const d=dx*x+dz*z;
    const overlap=.5*(Math.abs(x*s-z*c)*p.spec.length+Math.abs(x*c+z*s)*p.spec.width+
      Math.abs(x*u-z*v)*b.spec.length+Math.abs(x*v+z*u)*b.spec.width)-Math.abs(d);
    if(overlap<=0)return;
    if(overlap<depth){depth=overlap;nx=d<0?-x:x;nz=d<0?-z:z}
  }
  const f=s*nx-c*nz,r=c*nx+s*nz,k=u*nx-v*nz;
  const closing=Math.max(0,b.speed*k-p.u*f-p.v*r);
  const impulse=closing*1.025/(1+.46*k*k);
  p.x+=nx*(depth+.002);p.z+=nz*(depth+.002);
  p.u+=impulse*f;p.v+=impulse*r;p.hit=Math.max(p.hit,Math.min(1,impulse/9));
  p.yaw=clamp(p.yaw*.91+clamp((r*(dx*s-dz*c)-f*(dx*c+dz*s))*impulse*.015,-.28,.28),-2,2);
  b.speed=clamp(b.speed-impulse*.46*k,0,Math.min(b.speed+5,b.lane.speed));
  b.hold=.95;b.braking=true;
  return true;
}
class Traffic {
  constructor(){
    this.cars=[];this.pool=[];this.grid=new Map();this.claims=new Map();this.time=this.tick=0;
    this.density=2;this.random=seeded(708);this.neighbours=[];this.sample={};
  }
  restart(p){
    this.pool.push(...this.cars);this.cars.length=0;this.claims.clear();this.grid.clear();
    this.x=p.x;this.z=p.z;this.random=seeded(708);this.populate(p,true);
  }
  populate(p,initial){
    const limit=(world.traffic||trafficBudget)[this.density],cars=this.cars;
    for(let i=cars.length-1;i>=0;i--){
      const b=cars[i],d=Math.hypot(b.x-p.x,b.z-p.z);
      if(!limit||d>560||((d>365||cars.length>limit||b.wait>40)&&this.outside?.(b))){
        this.release(b);this.pool.push(...cars.splice(i,1));
      }
    }
    if(cars.length>=limit)return;
    const reach=clamp(p.u*3,-90,180),cx=p.x+Math.sin(p.a)*reach,cz=p.z-Math.cos(p.a)*reach;
    const candidates=[];
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      const list=laneGraph.tiles.get(tileKey(cx+i*tileSize,cz+j*tileSize));
      if(list)for(const pt of list){
        const d=Math.hypot(pt.x-p.x,pt.z-p.z);
        if(d>465||d<(initial?17:110)||pt.lane.mustMerge||!pt.lane.next.length)continue;
        if(!initial&&this.outside&&!this.outside(pt))continue;
        const score=Math.hypot(pt.x-cx,pt.z-cz)*(1+this.random()*4)*(pt.lane.index?1.6:1);
        candidates.push({pt,score});
      }
    }
    candidates.sort((a,b)=>a.score-b.score);
    let added=0;
    for(const {pt} of candidates){
      if(cars.length>=limit||(!initial&&added>=3))break;
      const l=pt.lane,freeway=!!l.other;
      if(cars.some(c=>Math.hypot(pt.x-c.x,pt.z-c.z)<(freeway?33:17)))continue;
      const type=this.random()<.045&&l.line.kind==='country'?7:
        [0,0,0,1,1,1,2,2,3,3,4,4,5,6][Math.floor(this.random()*14)];
      const b=this.pool.pop()||{},spec=civilianSpecs[type];
      Object.assign(b,{lane:l,turn:chooseTurn(l,this.random),d:pt.d,spec,type,
        paint:type===7?0x496c39:type===4?0xeeeae1:civilianPaint[Math.floor(this.random()*civilianPaint.length)],
        spin:0,speed:Math.min(l.speed*.66,spec.cap,Math.sqrt(6*(l.length-pt.d-3))),
        cruise:.78+this.random()*.21,accel:0,target:0,hold:0,wait:0,change:0,blend:0,steer:0,
        braking:false,signal:0,stop:0,permit:false,claim:null,clear:0,age:0});
      carPose(b);cars.push(b);added++;
    }
  }
  // Streets that left with their chunk, and junctions that changed.
  drop(lanes){
    const gone=new Set(lanes);
    for(let i=this.cars.length-1;i>=0;i--){
      const b=this.cars[i];
      if(gone.has(b.lane)||b.d>b.lane.length&&gone.has(b.turn?.next)){this.release(b);this.pool.push(...this.cars.splice(i,1))}
      else if(gone.has(b.turn?.next))b.turn=chooseTurn(b.lane,this.random);
    }
  }
  relink(lanes){
    const near=new Set(lanes);
    for(const b of this.cars)if(near.has(b.lane)&&b.d<=b.lane.length&&!b.permit)b.turn=chooseTurn(b.lane,this.random);
  }
  release(b){
    if(b.claim&&this.claims.get(b.claim)===b)this.claims.delete(b.claim);
    b.claim=null;
  }
  index(){
    for(const a of this.grid.values())a.length=0;
    for(const b of this.cars){
      const k=trafficCell(b.x,b.z);
      if(!this.grid.has(k))this.grid.set(k,[]);
      this.grid.get(k).push(b);
    }
  }
  nearby(b){
    const id=trafficCell(b.x,b.z),out=this.neighbours;out.length=0;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const group=this.grid.get(id+i*32768+j);
      if(group)for(const q of group)if(q!==b&&Math.abs(q.y-b.y)<3)out.push(q);
    }
    return out;
  }
  decide(b,p,factor){
    const l=b.lane,remaining=l.length-b.d,turn=b.turn;
    b.gap=Infinity;
    const near=this.nearby(b),s=Math.sin(b.a),c=Math.cos(b.a);
    const crossing=remaining<0,stopAt=remaining-b.spec.length*.5-.5;
    let speed=Math.min(l.speed*b.cruise,b.spec.cap)*factor,blocked=false,front=false;
    if(turn){
      speed=Math.min(speed,Math.sqrt((turn.speed*factor)**2+5*Math.max(0,stopAt)));
      // Curvature preview on winding lanes, including the pass switchbacks.
      for(let dist=7;dist<Math.min(remaining,58);dist+=9){
        const a=lanePose(l,b.d+dist,this.sample).a;
        speed=Math.min(speed,Math.sqrt(3.1*dist/(.001+Math.abs(turnAngle(a-b.a)))+4*(dist-7)));
      }
    }
    b.signal=turn&&remaining<Math.max(22,b.speed*3)&&Math.abs(turn.angle)>.42?Math.sign(turn.angle):0;
    if(l.control==='ring'&&turn?.next.control!=='ring')b.signal=-1;
    if(l.control==='merge')b.signal=1;
    if(l.other&&turn&&turn.next.line.kind==='ramp'&&remaining<100)b.signal=-1;
    if(Math.abs(p.y-b.y)<3)near.push(p);
    let free=true,priority=true,exit=true;
    for(const q of near){
      const x=q.x-b.x,z=q.z-b.z,along=x*s-z*c,across=x*c+z*s;
      const alignment=Math.cos(q.a-b.a),same=q.lane===l&&!b.change&&!q.change;
      const ahead=same?q.d-b.d:along;
      if(l.other&&along>-35&&along<44&&Math.abs(across-(l.other.offset-l.offset))<3.2)free=false;
      const feeder=l.other&&q.lane?.control==='merge'&&!q.permit&&q.lane.length-q.d>6;
      if(!feeder&&ahead>0&&ahead<62&&(same||Math.abs(across)<(Math.abs(alignment)<.65?2.8:2.02)&&
          (q===p||alignment>.65&&(!b.permit||q.permit||q.lane===turn?.next)||along<6&&q.permit&&!b.permit))){
        const lead=Math.max(0,(q===p?q.u:q.speed)*alignment);
        const gap=ahead-(b.spec.length+q.spec.length)*.5;
        const safe=Math.min(Math.sqrt(lead*lead+8*Math.max(0,gap-2)),Math.max(0,(gap-1.8)/1.28));
        if(safe<speed){speed=safe;front=true}
        if(gap<2.2)speed=0;
        if(q!==p&&(same||alignment>.76))b.gap=Math.min(b.gap,Math.max(0,gap-.38));
      }
      // Reserve room where the feeder and main lane draw together.
      if(l.control==='merge'&&q.lane?.other&&!q.lane.index&&alignment>.8&&along> -62&&along<14&&remaining<94&&!b.permit){
        priority=false;
      }
      if(l.cross&&remaining<62&&!b.permit){
        const d=Math.hypot(q.x-l.to.x,q.z-l.to.z);
        if(turn&&Math.hypot(q.x-turn.next.points[0].x,q.z-turn.next.points[0].z)<6&&(q===p||q.lane===turn.next))exit=false;
        // At a signal the other green lanes flow alongside. Only a right turn
        // waits, for oncoming traffic.
        if(l.phased&&q!==p&&q.lane.phased&&q.lane.to===l.to&&q.lane.axis===l.axis){
          if(turn?.angle>.42&&alignment<-.5&&!(q.turn?.angle>.42)&&d<Math.max(16,q.speed*3.2)&&
            (q.x-l.to.x)*Math.sin(q.a)-(q.z-l.to.z)*Math.cos(q.a)<4)priority=false;
        }else if(q===p?d<6||d<Math.abs(p.u)*1.55&&(p.x-l.to.x)*Math.sin(p.a)-(p.z-l.to.z)*Math.cos(p.a)<0:
          q.lane!==l&&(d<5||q.lane.to===l.to&&d<Math.max(12,q.speed*2.3)&&
          (q.permit||q.lane.control==='free'&&l.control!=='free'&&q.speed>1&&b.wait<9)||
          q.lane.line.kind==='circle'&&l.control==='yield'&&
          (d<11||d<37&&(q.x-l.to.x)*Math.sin(q.a)-(q.z-l.to.z)*Math.cos(q.a)<0)))priority=false;
      }
    }
    if(l.other){
      const compulsory=l.mustMerge||turn?.next.mustMerge;
      if(!b.change&&free&&(compulsory||remaining>105&&(l.index||front&&b.speed>8))){
        const previous=l.offset;b.lane=l.other;b.d*=b.lane.length/l.length;
        b.turn=chooseTurn(b.lane,this.random);b.change=previous-b.lane.offset;b.blend=1;
      }else if(l.mustMerge&&!b.change)speed=Math.min(speed,Math.sqrt(7*Math.max(0,stopAt)));
      if(b.change)b.signal=-Math.sign(b.change);
    }
    if(l.cross&&!crossing&&!b.permit&&remaining<58){
      const phase=signalAt(l,this.time);
      const red=l.control==='signal'&&phase!=='green'&&!(phase==='amber'&&stopAt<b.speed*b.speed/8);
      const stop=l.control==='stop'&&b.stop<.8;
      const claim=l.phased?l:l.to;
      blocked=red||stop||!exit||!priority||this.claims.has(claim);
      if(!blocked&&!front&&stopAt<Math.max(2,b.speed*.65)){
        b.claim=claim;this.claims.set(claim,b);b.permit=true;
      }
      if(front&&!b.permit)blocked=true;
      if(blocked)speed=Math.min(speed,Math.sqrt(7.2*Math.max(0,stopAt)));
    }
    b.target=speed;b.blocked=blocked;
  }
  step(p,h,contact=true,factor=1){
    this.time+=h;this.tick++;
    if(Math.hypot(this.x-p.x,this.z-p.z)>185)this.restart(p);
    if(this.tick%36===1){this.x=p.x;this.z=p.z;this.populate(p,false)}
    if(!this.cars.length)return;
    if(this.tick%6===1)this.index();
    for(let i=0;i<this.cars.length;i++){
      const b=this.cars[i],d2=(b.x-p.x)**2+(b.z-p.z)**2;
      const rate=d2<130**2?6:d2<250**2?18:36;
      if(!b.age||this.tick%rate===i%rate)this.decide(b,p,factor);
      b.age+=h;b.hold=Math.max(0,b.hold-h);
      const target=b.hold?0:b.target;
      const wanted=clamp((target-b.speed)*2.8,-7,b.type===4?1.45:2.15);
      b.accel+=clamp(wanted-b.accel,-h*(wanted< -4?45:12),8*h);
      b.speed=Math.max(0,b.speed+b.accel*h);
      let travel=b.speed*h;
      if(travel>b.gap){travel=b.gap;b.speed=0}
      b.gap-=travel;
      const stopAt=b.lane.length-b.d-b.spec.length*.5-.5;
      if((b.blocked||!b.turn)&&travel>stopAt){travel=Math.max(0,stopAt);b.speed=0}
      if(stopAt<.6&&b.speed<.15)b.stop+=h;
      b.wait=b.speed<.2?b.wait+h:0;
      b.braking=b.accel<-.78||b.speed<.25||b.hold>0;
      b.d+=travel;b.spin+=travel/.33;
      if(b.change){b.blend=Math.max(0,b.blend-h/3);if(!b.blend)b.change=0}
      if(b.claim&&b.clear>0&&(b.clear-=travel)<=0)this.release(b);
      if(b.turn&&b.d>=b.lane.length+b.turn.length){
        b.d-=b.lane.length+b.turn.length;b.lane=b.turn.next;b.turn=chooseTurn(b.lane,this.random);
        b.permit=b.blocked=false;b.stop=0;if(b.claim)b.clear=3;
      }
      if(d2<130**2||this.tick%(rate/6)===0){
        const a=b.a;carPose(b);
        b.steer=mix(b.steer,clamp(turnAngle(b.a-a)*2.7/Math.max(.02,travel),-.55,.55),.2);
      }
      if(contact&&d2<48&&trafficContact(p,b))p.collide(Math.sin(p.a),Math.cos(p.a));
    }
  }
}
