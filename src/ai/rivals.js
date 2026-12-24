// Fixed-step longitudinal dynamics on a road-relative racing line. Speed is
// integrated from wheel torque, tyre limits, braking, grade and resistance.
const rivalNames=['Iona','Ross','Ailsa','Euan','Isla','Lewis','Skye'];
const rivalPaint=[0x00adbc,0xf2ba22,0x8748c3,0x255ef7,0xdf2653,0xdeebee,0x57c131];
function courseCurvature(e){
  if(e.bends)return e.bends;
  const a=e.path.points,n=a.length-1;
  const angle=i=>a[e.laps>1?(i+n)%n:clamp(i,0,n)].a;
  e.bends=a.map((p,i)=>turnAngle(angle(i+2)-angle(i-2))/(4*e.length/n));
  return e.bends;
}
// Match opponents on overall rating: grip, braking and gearing count as well
// as power. A slower model may arrive with ordinary catalogue parts, bought
// at the same tiers the player can fit. Nobody gets hidden power or grip.
const rivalParts=['intake','exhaust','ecu','cams','transmission','weight','suspension','brakes'];
const rivalBuilds=new Map();
function rivalOptions(p){
  if(!rivalBuilds.has(p.id))rivalBuilds.set(p.id,[0,1,2,3].flatMap(tier=>
    (tier?[4,rivalParts.length]:[0]).map(n=>{
      const car=n?compileBuild(p,Object.fromEntries(rivalParts.slice(0,n).map(k=>[k,k==='suspension'?Math.min(tier,2):tier]))):p;
      return {car,rating:buildStats(car).rating};
    })));
  return rivalBuilds.get(p.id);
}
function matchRivals(car,grade){
  const goal=buildStats(car).rating,cap=grade==='X'?Infinity:grades.indexOf(grade)*100+400;
  const gap=o=>Math.abs(o.rating-goal);
  const field=Object.values(vehicles).map(p=>rivalOptions(p).filter(o=>o.rating<=cap)
    .sort((a,b)=>gap(a)-gap(b))[0]).filter(Boolean).sort((a,b)=>gap(a)-gap(b));
  const close=field.filter(o=>gap(o)<=60&&o.car.id!==car.id).slice(0,6);
  // Without two fair opponents this becomes a one-make grid in mixed tune.
  if(close.length<2)close.push(...rivalOptions(vehicles[car.id]).filter(o=>o.rating<=cap&&gap(o)<=60));
  return close.length?close.map(o=>o.car):[car];
}
function makeField(run,car,count){
  const {e,level}=run,skill=level/5;
  const choices=matchRivals(car,e.grade);
  courseCurvature(e);
  const rivals=[];
  for(let i=0;i<Math.min(e.grid,count);i++){
    const p=i===0?car:choices[(i-1)%choices.length]||car;
    const d=gridRow(e,i-i%2),side=e.type==='Drag'?3:(i%2?1:-1)*1.32;
    const pose=racePose(e,d,side);
    const type=p.id==='stadt'?0:p.id==='boreal'?1:6;
    const spec={...civilianSpecs[type],length:p.length,width:p.width,height:p.height};
    const b={...racer(e,pose),...pose,name:rivalNames[i],type,spec,car:p,paint:rivalPaint[i],d,side,
      lane:{line:{kind:e.kind},speed:p.top/3.6},speed:0,spin:0,steer:0,accel:0,gear:1,shift:0,braking:false,
      want:side,lateral:0,pace:clamp(.54+.43*skill+.035*Math.cos(4*i),.48,.99),
      reaction:.72-skill*.56+.085*(i%4),hold:0,tick:i,stuck:0,skill,index:i,
      surface:e.kind==='gravel'||e.kind==='dirt'?'gravel':'asphalt',dirt:e.kind==='dirt'};
    b.y=roadHeight(b,b.x,b.z);b.progress=d;rivals.push(b);
  }
  return rivals;
}
function planRival(b,r,player,weather){
  const {e}=r,p=b.car,n=e.bends.length-1,speed=b.speed;
  const index=Math.round(Math.max(0,b.d)*n/e.length);
  b.long=speed;
  b.grip=gravity*p.tire.peak*contactWeather(b,weather,p.build?.compound||0)*
    (b.surface==='asphalt'?1:1-.83*p.tire.looseLoss);
  const room=Math.min(2.45,e.width-p.width/2-.32);
  const error=Math.sin(r.t*.76+b.index*5);
  let target=p.top/3.6*(.81+.19*b.pace);
  const caution=1-(1-b.skill)*.13*Math.max(0,Math.sin(r.t*.84+b.index)-.15);
  // Work backwards from upcoming bends using available braking distance.
  for(let k=0;k<175;k+=3){
    let i=index+k;if(i>n){if(b.lap>=e.laps)break;i%=n}
    const curve=Math.abs(e.bends[i]);
    if(curve<.0001)continue;
    const dist=Math.max(0,k*e.length/n-speed*(.15+.42*(1-b.skill)));
    target=Math.min(target,Math.sqrt(b.grip*(b.pace*caution/curve+1.32*dist)));
  }
  const next=e.bends[Math.min(n,index+8)]||0;
  let line=clamp(next*34,-1,1)*room*.6+error*(1-b.skill)*.52;
  if(e.type==='Drag')line=3;
  else{
    let front=Infinity,lead=null,behind=null,left=true,right=true;
    const watch=(x,z,v)=>{
      const dx=x-b.x,dz=z-b.z,sa=Math.sin(b.a),ca=Math.cos(b.a);
      const along=dx*sa-dz*ca,side=dx*ca+dz*sa+b.side;
      if(Math.abs(side)>e.width+1)return;
      if(along>0&&along<front&&along<32&&Math.abs(b.side-side)<2.3){front=along;lead={v,side}}
      if(along<0&&along>-15&&v>speed)behind=side;
      if(along>-6&&along<9){if(side<.4)left=false;if(side>-.4)right=false}
    };
    for(const q of r.bots)if(q!==b&&!q.finish)watch(q.x,q.z,q.speed);
    watch(player.x,player.z,player.u);
    if(lead){
      const pass=(lead.side>=0&&left||!right&&left)?-room:right?room:0;
      if(pass&&Math.abs(pass-lead.side)>2.05&&front<14+16*b.skill)line=pass;
      if(front<7+speed*.31||!pass)target=Math.min(target,Math.max(0,lead.v+(front-6)*1.3));
    }else if(behind!=null&&b.skill>.45)line=mix(line,behind,.36);
    if((line<0&&!left||line>0&&!right)&&Math.abs(b.side)>1)line=b.side;
  }
  b.want=e.type==='Drag'?3:clamp(line,-room,room);
  b.target=target;b.throttle=b.pace*caution;
}
function moveRival(b,r,player,weather){
  if(b.finish||r.t<b.reaction)return;
  const {e}=r,p=b.car,h=STEP;
  if(b.target==null||++b.tick%9===0)planRival(b,r,player,weather);
  const v=b.speed,gear=p.ratios[b.gear]*p.finalDrive;
  const rpm=v*gear*toRPM/p.radius;
  if(b.shift<=0){
    if(rpm>p.upshift&&b.gear<p.ratios.length-1){b.gear++;b.shift=p.shiftTime}
    else if(b.gear>1&&rpm*p.ratios[b.gear-1]/p.ratios[b.gear]<p.upshift*.81){b.gear--;b.shift=p.shiftTime}
  }
  b.shift-=h;b.hold-=h;
  const rev=clamp(Math.max(b.gear===1?p.launch:p.idle,rpm),p.idle,p.limit);
  const thrust=b.shift>0||rpm>p.limit?0:engineTorque(p,rev)*gear*p.efficiency/p.radius/p.mass;
  const drive=Math.min(thrust,b.grip*(p.frontShare===0?.65:p.frontShare===1?.55:.94));
  const resistance=(p.drag*v*v/p.mass+gravity*(.014+b.dragLoss+(b.surface==='gravel'?.03:0)));
  const throttle=clamp((b.target-v)*.6,0,b.throttle);
  const brake=clamp((v-b.target)*1.7,0,b.grip*.9);
  const slope=clamp(b.slope||0,-.12,.12);
  b.accel=(b.hold>0?-2:drive*throttle-brake)-resistance-gravity*slope;
  b.speed=clamp(v+b.accel*h,0,p.top/3.6);
  b.braking=b.accel< -1;b.spin+=b.speed*h/p.radius;
  // Use the same speed budget for lateral manoeuvres. Respect the inner
  // and outer radii when converting actual travel to centreline metres.
  const limit=Math.min(b.speed*.21,3.5);
  b.lateral+=clamp(clamp((b.want-b.side)*2,-limit,limit)-b.lateral,-h*b.grip*.48,h*b.grip*.48);
  b.lateral=clamp(b.lateral,-limit,limit);
  const oldSide=b.side;
  b.side+=b.lateral*h;
  const k=e.bends[clamp(Math.round(b.d/e.length*(e.bends.length-1)),0,e.bends.length-1)];
  b.d+=h*Math.sqrt(Math.max(0,b.speed*b.speed-b.lateral*b.lateral))/clamp(1-k*b.side,.8,1.2);
  // Reserve the space between adjacent doors during a pass. A trailing
  // driver yields when there is no lateral room, including across lap zero.
  for(const other of r.bots){
    if(other===b||other.finish)continue;
    let gap=other.d-b.d;
    if(e.laps>1)gap-=Math.round(gap/e.length)*e.length;
    if(Math.abs(gap)>8)continue;
    const separation=(other.spec.width+b.spec.width)*.5+.64;
    if(Math.abs(oldSide-other.side)>=separation-.001){
      if(Math.abs(b.side-other.side)<separation){
        b.side=oldSide;b.lateral=0;
      }
    }else if(gap>=0){
      const safe=(other.spec.length+b.spec.length)*.5+1.2+Math.min(1.8,Math.abs(k)*22);
      if(gap<safe){
        b.d-=safe-gap;b.speed=Math.min(b.speed,other.speed);b.braking=true;
      }
    }
  }
  const q=racePose(e,Math.min(e.length,b.d),b.side);
  if(b.d>=e.length){q.x+=Math.sin(q.a)*(b.d-e.length+.01);q.z-=Math.cos(q.a)*(b.d-e.length+.01)}
  b.x=q.x;b.z=q.z;b.steer=Math.atan(k*p.wheelbase);
  b.a=q.a+Math.asin(b.lateral/Math.max(.1,b.speed));b.u=b.speed;
  const y=roadHeight(b,b.x,b.z);
  if(b.speed>3)b.slope=mix(b.slope||0,(y-b.y)/(h*b.speed),.045);
  b.y=y;
  const crossed=advanceRace(e,b,b,r.t);
  if(crossed==='lap')b.d-=e.length;
  if(b.d<0)b.progress=b.d;
  b.stuck=b.speed<.25?b.stuck+h:0;
  if(!b.finish&&(b.miss||b.d>e.gates[b.gate].d+3||b.stuck>4)){
    b.d=b.gate?e.gates[b.gate-1].d:0;b.side=0;b.speed=0;
    const p=racePose(e,b.d);b.x=b.lastX=p.x;b.z=b.lastZ=p.z;b.a=p.a;
    b.target=null;b.miss=false;b.stuck=0;b.hold=.4;
  }
}
function stepField(r,p,weather){
  for(const b of r.bots){
    moveRival(b,r,p,weather);
    if(b.finish||r.t<0)continue;
    // Civilians stop after contact. Racers keep their foot in, otherwise a
    // light push from behind would leave both cars crawling.
    const {hold,braking}=b;trafficContact(p,b);b.hold=hold;b.braking=braking;
  }
}
