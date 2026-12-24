// Positive u is forward. Positive v, steer and yaw point right.
// The contact solver balances wheel torque and combined tyre forces at 120 Hz.
const gravity=9.81, toRPM=30/Math.PI;
function boostTarget(p,rpm,gas=1){
  return p.turbo?gas*smooth((rpm-p.idle)/(p.rise||1550)):p.boostFraction?gas:0;
}
function engineTorque(spec,rpm){
  const t=clamp(rpm/1000,0,spec.torque.length-1),i=Math.min(Math.floor(t),spec.torque.length-2);
  return Math.min(mix(spec.torque[i],spec.torque[i+1],t-i),spec.hp*745.7*toRPM/Math.max(1,rpm));
}
function differential(left,right,torque,diff){
  // Clutch ramps add capacity under power. Equal and opposite reactions conserve axle torque.
  const capacity=diff.preload+Math.abs(torque)*(torque*(left.omega+right.omega)>=0?diff.power:diff.coast);
  const transfer=clamp((left.omega-right.omega)*diff.rate,-capacity,capacity);
  left.drive=torque*.5-transfer;
  right.drive=torque*.5+transfer;
}
function wheelContact(w,spec,drive,braking,h){
  const tire=spec.tire,r=spec.radius;
  const base=Math.max(3,Math.abs(w.long));
  // Solve the stiff, near-rolling region implicitly. A free wheel approaches
  // rolling speed without jumping past it, even on the last step before rest.
  const invI=h/(spec.wheelInertia+spec.reflectedInertia*w.share);
  const free=w.omega+drive*invI;
  const stop=braking*invI;
  const stiffness=tire.stiffness*w.capacity/base;
  const brake=clamp(free/invI+r*stiffness*w.long,-braking,braking);
  const want=(free-brake*invI)*r-w.long;
  const fx0=want*stiffness/(1+invI*r*r*stiffness);
  const fy0=-w.lat*w.capacity*(w.f>0?tire.cornerFront:tire.cornerRear)/base;
  const demand=Math.hypot(fx0,tire.lateral?fy0/tire.lateral:fy0);
  const fraction=demand/Math.max(1,w.capacity);
  const limit=w.capacity*mix(1,tire.slide,smooth((fraction-1)/3));
  const scale=Math.min(1,limit/Math.max(.001,demand));
  let fx=fx0*scale;
  // Static brake torque can take any value up to the pressure limit.
  const held=Math.abs(free-fx*r*invI)<=stop && stop>0;
  if(held)fx=clamp(-w.long*stiffness,-limit,limit);
  const reserve=Math.sqrt(Math.max(0,limit*limit-fx*fx));
  const fy=clamp(fy0*scale,-reserve,reserve);
  const next=free-fx*r*invI;
  w.omega=next-clamp(next,-stop,stop);
  w.prevSpin=w.spin;w.spin+=w.omega*h;
  w.fx=fx;w.fy=fy;
  w.slipSpeed=w.omega*r-w.long;
  w.slip=w.slipSpeed/base;
  w.scrub=Math.hypot(w.slipSpeed,w.lat);
  w.slide=w.load>100?smooth((w.scrub-.65)/3.8)*smooth((Math.hypot(w.slip,w.lat/base)-.105)/.18):0;
  const heat=Math.abs(fx*w.slipSpeed)+Math.abs(fy*w.lat);
  w.temp=clamp(w.temp+h*(heat/tire.thermalMass-(w.temp-18)*(.012+.0015*Math.abs(w.long))),18,185);
}
class Drive {
  // `land` answers for the surface: the loaded map, or a flat test bench.
  constructor(spec=selectedVehicle,land=world){
    this.spec=spec;this.land=land;
    this.wheels=[];
    for(const axle of [1,-1])for(const side of [-1,1]){
      const share=axle>0?spec.frontShare:1-spec.frontShare;
      this.wheels.push({axle:axle>0?spec.F:spec.R,r:side*spec.track/2,f:(axle>0?1-spec.bias:-spec.bias)*spec.wheelbase,share,
        weight:(axle>0?spec.bias:1-spec.bias)/2,width:axle>0?spec.front:spec.rear});
    }
    this.manual=false;this.tcs=true;this.abs=true;this.esc=true;this.assist=true;
    this.reset(land.home);
  }
  reset(p=this.land.waypoint(this.x,this.z)){
    this.a=p.a;this.y=this.land.startHeight(p);this.stuck=0;
    this.x=p.x-(p.offset??2.15)*Math.cos(p.a);this.z=p.z-(p.offset??2.15)*Math.sin(p.a);
    this.u=this.v=this.yaw=this.steer=this.shift=this.ax=this.ay=0;
    this.heave=this.rollRate=this.pitchRate=this.skid=this.throttle=this.brake=this.hit=0;
    this.tcCut=this.absCut=this.escCut=this.off=this.reverseWait=this.load=0;
    this.boost=this.correction=0;this.gear=1;this.rpm=this.spec.idle;
    this.land.barrier(this);
    this.epoch=(this.epoch||0)+1;
    let y=0,roll=0,pitch=0;
    for(const w of this.wheels){
      this.probe(w);
      w.temp=25;w.pressure=1;w.grip=1;w.load=this.spec.mass*gravity*w.weight;
      w.omega=w.spin=w.prevSpin=w.slide=w.scrub=w.slipSpeed=w.slip=w.drive=w.long=w.lat=w.angle=w.fx=w.fy=0;
      y+=w.y*w.weight;roll+=w.y*w.weight/w.r;pitch+=Math.sign(w.f)*w.y/(2*this.spec.wheelbase);
    }
    this.y=y;this.roll=roll;this.pitch=pitch;
  }
  probe(w){
    const c=Math.cos(this.a),s=Math.sin(this.a);
    w.x=this.x+w.r*c+w.f*s;w.z=this.z+w.r*s-w.f*c;
    this.land.contact(w,this.y);
  }
  change(dir){
    if(this.shift>0)return;
    const p=this.spec,gear=clamp(this.gear+dir,-1,p.ratios.length-1);
    if((gear<=0 && Math.abs(this.u)>1.5) || (gear>0 && this.u*p.ratios[gear]*p.finalDrive*toRPM/p.radius>p.limit))return;
    if(gear!==this.gear){this.gear=gear;this.shift=p.shiftTime}
  }
  powertrain(input,h){
    const p=this.spec,speed=Math.abs(this.u),w=this.wheels;
    this.shift=Math.max(0,this.shift-h);
    if(!this.manual){
      if(input.down>.05 && !input.up && speed<.35){
        if((this.reverseWait+=h)>.33)this.gear=-1;
      }else this.reverseWait=0;
      if(this.gear===-1 && input.up && this.u>-.4)this.gear=1;
      if(this.gear>0 && !this.shift){
        const roadRPM=speed*p.ratios[this.gear]*p.finalDrive*toRPM/p.radius;
        if(roadRPM>p.upshift*.94 && this.rpm>p.upshift)this.change(1);
        else if(this.gear>1 && roadRPM<2050+1200*input.up &&
          (!p.build?.transmission||roadRPM*p.ratios[this.gear-1]/p.ratios[this.gear]<p.upshift*.9))this.change(-1);
      }
    }
    const backward=this.gear<0&&!this.manual;
    const gas=backward?input.down:input.up;
    this.brake=backward?input.up:input.down;
    this.throttle=mix(this.throttle,gas,1-Math.exp(-p.response*h));
    const ratio=(this.gear<0?p.reverse:p.ratios[this.gear])*p.finalDrive;
    let shaft=0,excess=0;
    for(const t of w)if(t.share){
      shaft+=t.omega*t.share*.5;
      excess=Math.max(excess,t.slip*Math.sign(ratio));
    }
    const coupled=Math.max(0,shaft*ratio*toRPM);
    const clutchRPM=p.idle+this.throttle*(ratio?p.launch-p.idle:p.limit-p.idle);
    const target=this.shift>p.shiftTime*.4?mix(this.rpm,coupled,.3):Math.max(coupled,clutchRPM);
    this.rpm=mix(this.rpm,Math.min(p.limit+120,target),1-Math.exp(-h*(p.responseRPM||17)));
    const tc=this.tcs&&gas?clamp((excess-.063)*7.2,0,.98):0;
    this.tcCut=this.tcs?mix(this.tcCut,tc,tc>this.tcCut?.5:.12):0;
    const requested=this.steer*this.u/p.wheelbase;
    const maxYaw=10/Math.max(5,speed);
    const error=clamp(requested,-maxYaw,maxYaw)-this.yaw+this.v/Math.max(5,speed)*1.7;
    this.correction=this.esc&&!input.hand&&this.u>3?Math.sign(error)*smooth((Math.abs(error)-.09)/.73):0;
    this.escCut=Math.abs(this.correction);
    const limiter=1-smooth((Math.max(coupled,this.rpm)-p.limit+330)/340);
    this.load=this.throttle*(1-this.tcCut)*(1-.73*this.escCut)*limiter*(this.shift>.04?0:1);
    // The torque map is already at rated boost. A belt-driven blower responds
    // directly, while the turbine carries shaft speed across short changes.
    const demand=boostTarget(p,this.rpm,this.throttle);
    this.boost=p.turbo?mix(this.boost,demand,1-Math.exp(-h*p.spool)):p.boostFraction?this.throttle:0;
    const filling=1-p.boostFraction*(1-this.boost);
    const drag=p.litres*(3.6+5*this.rpm/p.limit)*(1-this.throttle)*clamp((coupled-p.idle)/1100,0,1);
    const torque=(engineTorque(p,this.rpm)*filling*this.load-drag)*ratio*p.efficiency;
    if(p.frontShare)differential(w[0],w[1],torque*p.frontShare,p.frontDiff||p.diff);
    if(p.frontShare<1)differential(w[2],w[3],torque*(1-p.frontShare),p.diff);
  }
  step(input,h=STEP){
    if(this.land.unsafe(this.x,this.z,this.y)||!Number.isFinite(this.a+this.u+this.v)||Math.abs(this.roll)>1.42||Math.abs(this.pitch)>1.42){this.reset();return}
    const p=this.spec,mass=p.mass,speed=Math.abs(this.u);
    this.hit=Math.max(0,this.hit-h*3);
    const steerMax=.055+(p.lock-.055)/(1+(speed/12)**1.76);
    const counter=this.assist?clamp(this.v/Math.max(6,speed)*.46,-.24,.24)*smooth(speed/6):0;
    const target=clamp(input.turn*steerMax+counter,-p.lock,p.lock);
    this.steer=mix(this.steer,target,1-Math.exp(-h*(this.steer*target<0?14:input.turn?8:11)));
    this.powertrain(input,h);
    let lon=0,lat=0,moment=0,lift=-mass*gravity-p.downforce*speed*speed,twist=-this.ay*mass*p.cg,nod=this.ax*mass*p.cg;
    if(p.aeroMoment)nod-=p.aeroMoment*speed*speed;
    let off=0,slip=0,hold=0;
    // Sample the opposite wheel before either spring uses the roll bar.
    if(p.travel)for(const w of this.wheels){w.lastY=w.y;this.probe(w)}
    this.absCut=0;
    for(const w of this.wheels){
      const a=w.axle,prev=p.travel?w.lastY:w.y;
      if(!p.travel)this.probe(w);
      off+=w.rough/4;
      const compression=w.y-this.y-w.r*this.roll-w.f*this.pitch;
      const rate=clamp((w.y-prev)/h,-3,3)-this.heave-w.r*this.rollRate-w.f*this.pitchRate;
      let reaction=compression*p.spring+rate*p.damping;
      if(p.travel){
        const other=this.wheels[(w.f>0?0:2)+(w.r<0?1:0)];
        const roll=a.bar*(w.y-other.y-2*w.r*this.roll);
        const stop=Math.sign(compression)*Math.max(0,Math.abs(compression)-p.travel)*a.spring*1.6;
        reaction=a.spring*compression+rate*(rate>0?p.bump:p.rebound)+roll+stop;
      }
      const load=w.load=clamp(mass*gravity*w.weight+reaction,0,mass*10);
      lift+=load;twist+=load*w.r;nod+=load*w.f;
      const front=w.f>0;
      w.angle=front?Math.atan(Math.tan(this.steer)/(1-w.r*Math.tan(this.steer)/p.wheelbase)):0;
      if(a?.toe)w.angle-=Math.sign(w.r)*a.toe;
      const ca=Math.cos(w.angle),sa=Math.sin(w.angle);
      const vx=this.v+this.yaw*w.f,vz=this.u-this.yaw*w.r;
      w.long=vz*ca+vx*sa;w.lat=vx*ca-vz*sa;
      const hot=w.temp-p.tire.optimal;
      const thermal=1-(hot<0?.000022:.000039)*hot*hot;
      w.grip=p.tire.peak*thermal*(1-p.tire.looseLoss*w.rough)*clamp(1-.09*(load/(mass*gravity*w.weight)*((p.front+p.rear)*.5/w.width)-1),.8,1.12);
      if(a){
        const camber=-a.camber*180/Math.PI;
        const lateral=clamp(Math.abs(w.lat)/Math.max(3,Math.abs(w.long))*8,0,1);
        const outside=clamp(load/(mass*gravity*w.weight)-1,0,.72);
        w.grip*=a.grip*(1-.004*camber**2+.056*lateral*outside*camber);
      }
      if(this.climate)w.grip*=contactWeather(w,this.climate,p.build?.compound||0);
      else{w.dragLoss=0;w.condition=w.surface}
      w.capacity=load*w.grip;
      const lock=-w.slip*Math.sign(w.long);
      const hand=!front&&input.hand;
      if(this.abs&&this.brake&&Math.abs(w.long)>2&&!hand){
        w.pressure=clamp(w.pressure+h*(lock>.14?-17:lock<.085?6:0),.07,1);
        this.absCut=Math.max(this.absCut,1-w.pressure);
      }else w.pressure=1;
      const stability=w.r*this.correction>0?this.escCut*(front?680:170):0;
      const brake=this.brake*w.pressure*(front?p.brakeFront:p.brakeRear)+stability+(hand?p.parking:0);
      wheelContact(w,p,w.drive,brake,h);
      if(Math.abs(w.omega)<.02)hold+=Math.min(w.capacity,Math.max(0,brake-Math.abs(w.drive))/p.radius);
      const resistance=Math.tanh(w.long*3)*load*((a?.resistance??.014)+w.rough*.082+w.dragLoss);
      const side=w.fy*ca+(w.fx-resistance)*sa,forward=(w.fx-resistance)*ca-w.fy*sa;
      lat+=side;lon+=forward;moment+=side*w.f-forward*w.r;
      slip=Math.max(slip,w.slide);
    }
    this.skid=slip;this.off=off;
    this.heave+=lift/mass*h;
    this.rollRate+=twist/p.rollInertia*h;this.pitchRate+=nod/p.pitchInertia*h;
    this.y+=this.heave*h;this.roll+=this.rollRate*h;this.pitch+=this.pitchRate*h;
    // At rest a locked contact can hold the other axle's thrust up to its friction limit.
    if(speed<.09&&Math.abs(this.v)<.09&&Math.abs(this.yaw)<.04&&
       (Math.hypot(lon-mass*gravity*this.pitch,lat-mass*gravity*this.roll)<hold||
       (!this.throttle&&!this.u&&!this.v))){
      this.u=this.v=this.yaw=this.ax=this.ay=0;
      return;
    }
    this.ax=lon/mass;this.ay=lat/mass;
    this.yaw=clamp(this.yaw+moment/p.yawInertia*h,-4,4);
    const old=this.u;
    this.u+=(this.ax-p.drag*this.u*speed/mass-gravity*this.pitch+this.v*this.yaw)*h;
    this.v+=(this.ay-gravity*this.roll-old*this.yaw)*h;
    this.a+=this.yaw*h;
    const s=Math.sin(this.a),c=Math.cos(this.a);
    this.x+=(this.u*s+this.v*c)*h;this.z+=(-this.u*c+this.v*s)*h;
    this.collide(s,c);
    this.stuck=input.up>.8&&!input.down&&!input.hand&&this.gear>0&&speed<.32&&this.wheels.every(w=>Math.abs(w.omega)<10)?this.stuck+h:0;
    if(this.land.unsafe(this.x,this.z,this.y)||this.stuck>4)this.reset();
  }
  collide(s,c){
    const obstacles=barriers.get(key(this.x,this.z));
    if(!obstacles)return this.land.barrier(this);
    for(const p of obstacles){
      if(p.y!==undefined&&Math.abs(this.y-p.y)>3.6)continue;
      const radius=this.spec.width*.47,half=this.spec.length/2-radius;
      const centre=(.5-this.spec.bias)*this.spec.wheelbase;
      const x=this.x-p.x,z=this.z-p.z,f=clamp(-x*s+z*c,centre-half,centre+half);
      const dx=x+f*s,dz=z-f*c,dist=Math.hypot(dx,dz)||.0001;
      if(dist>=radius+p.r)continue;
      const nx=dx/dist,nz=dz/dist;
      this.x+=nx*(radius+p.r-dist); this.z+=nz*(radius+p.r-dist);
      const forward=s*nx-c*nz,side=c*nx+s*nz;
      const impulse=Math.max(0,-1.18*(this.u*forward+this.v*side));
      this.u+=impulse*forward;this.v+=impulse*side;
      this.hit=Math.max(this.hit,Math.min(1,impulse/10));
    }
    this.land.barrier(this);
  }
}
