// Free-look chase camera. It follows like the chase view. Holding the right
// mouse button swings it anywhere around the car. The mouse never steers.
const FREE_LOOK=5;
const freeLook={
  held:false,yaw:0,tilt:.19,wantYaw:0,wantTilt:.19,rest:.19,distance:0,since:9,
  sense:1,flipX:1,flipY:1,recentre:true,reach:1,smoothing:.5,
  configure(){
    for(const id of ['lookSense','lookDistance','lookSmooth'])$(id+'Label').value=$(id).value+'%';
    this.sense=$('lookSense').value/100;this.reach=$('lookDistance').value/100;this.smoothing=$('lookSmooth').value/100;
    this.flipX=$('lookFlipX').checked?-1:1;this.flipY=$('lookFlipY').checked?-1:1;this.recentre=$('lookCentre').checked;
  },
  turn(dx,dy){
    this.wantYaw+=dx*.0055*this.sense*this.flipX;
    this.wantTilt=clamp(this.wantTilt+dy*.004*this.sense*this.flipY,-.06,1.28);
    this.since=0;
  },
  release(){this.held=false;canvas.style.cursor=''},
  reset(){
    this.release();this.wantYaw=this.yaw=0;this.wantTilt=this.tilt=this.rest;this.distance=0;this.since=9;
  },
  step(dt){
    this.since+=dt;
    if(!this.held&&this.recentre&&this.since>.25){
      // Unwind by the shorter way round.
      const turns=Math.round(this.wantYaw/tau)*tau;
      this.wantYaw-=turns;this.yaw-=turns;this.wantYaw=0;this.wantTilt=this.rest;
    }
    const k=1-Math.exp(-dt*(this.held||this.since<.25?mix(42,6,this.smoothing):mix(9,2.6,this.smoothing)));
    this.yaw=mix(this.yaw,this.wantYaw,k);this.tilt=mix(this.tilt,this.wantTilt,k);
  },
  place(dt,boost){
    this.step(dt);
    const p=car.position,far=(5.95+boost*.67+(model.length-4.44)*.5)*this.reach;
    const a=chaseAngle+this.yaw,c=Math.cos(this.tilt),behind=1-smooth(clamp(Math.abs(this.yaw)/.7,0,1));
    lookFrom.set(p.x,p.y+1.08,p.z);
    lookAlong.set(-Math.sin(a)*c,Math.sin(this.tilt),Math.cos(a)*c);
    const open=clearDistance(lookFrom,lookAlong,far,sightBlocks.near(p));
    // Pull in promptly, never far past a wall. Drift back out slowly.
    if(!this.distance)this.distance=open;
    this.distance=open<this.distance?Math.min(open+.2,mix(this.distance,open,1-Math.exp(-dt*18))):mix(this.distance,open,1-Math.exp(-dt*3.2));
    const d=this.distance;
    camera.position.copy(lookFrom).addScaledVector(lookAlong,d);
    // Squeezed against the car, look over the roof instead of through it.
    camera.position.y+=smooth(clamp((3.1-d)/2,0,1))*.9;
    camera.position.y=Math.max(camera.position.y,deck(camera.position.x,camera.position.z,p.y)+.38);
    const lead=3.6*behind;
    aim.set(p.x+Math.sin(sim.a)*lead,p.y+mix(.78,.62,behind),p.z-Math.cos(sim.a)*lead);
  }
};
const lookFrom=new V(),lookAlong=new V();

// Distance a camera may travel from a point before something solid. Blocks are
// upright boxes {x,y,z,w,h,d (half sizes),c,s} or drums {x,z,r,y,h}. No meshes.
function clearDistance(from,dir,far,blocks,pad=.34){
  let best=world.clear?world.clear(from,dir,far):far;
  for(const b of blocks){
    const x=from.x-b.x,z=from.z-b.z;
    let lo=0,hi=best;
    if(b.r){
      const A=dir.x*dir.x+dir.z*dir.z,B=x*dir.x+z*dir.z,C=x*x+z*z-(b.r+pad)**2;
      if(C<=0||A<1e-9)continue;      // Already inside: the car is beside it.
      const D=B*B-A*C;if(D<=0)continue;
      const t=(-B-Math.sqrt(D))/A,y=from.y+dir.y*t;
      if(t>0&&t<best&&y>b.y-1&&y<b.y+b.h)best=t;
      continue;
    }
    const P=[x*b.c-z*b.s,from.y-b.y,x*b.s+z*b.c],Q=[dir.x*b.c-dir.z*b.s,dir.y,dir.x*b.s+dir.z*b.c],H=[b.w+pad,b.h+pad,b.d+pad];
    if(Math.abs(P[0])<H[0]&&Math.abs(P[1])<H[1]&&Math.abs(P[2])<H[2])continue;
    for(let i=0;i<3&&lo<=hi;i++){
      if(Math.abs(Q[i])<1e-9){if(Math.abs(P[i])>H[i])hi=-1;continue}
      const u=(-H[i]-P[i])/Q[i],v=(H[i]-P[i])/Q[i];
      lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
    }
    if(lo<=hi&&lo<best)best=lo;
  }
  if(world.clear)return Math.max(1.5,best);
  // Hills and road decks. Under a flyover the deck is a ceiling.
  for(let i=1;i<=7;i++){
    const t=best*i/7,x=from.x+dir.x*t,z=from.z+dir.z*t,y=from.y+dir.y*t;
    if(y<ground(x,z)+.3&&deck(x,z,from.y)<=ground(x,z)+.01){
      // Low angles slide up the slope in place(). Only steep banks shorten the view.
      if(ground(x,z)-from.y>.9){best=best*(i-1)/7;break}
    }
    const over=deck(x,z,20);
    if(over>from.y+2&&y>over-1.7){best=best*(i-1)/7;break}
  }
  return Math.max(1.5,best);
}
// Solid things near the car: building masses, trunks, posts and vehicles.
const sightBlocks={
  still:[],x:Infinity,z:Infinity,tiles:-1,list:[],
  near(p){
    if(Math.hypot(p.x-this.x,p.z-this.z)>3||this.tiles!==stream.opened){
      this.x=p.x;this.z=p.z;this.tiles=stream.opened;this.still.length=0;
      for(const t of stream.active.values()){
        if(Math.abs(p.x-t.x-tileSize/2)>tileSize/2+16||Math.abs(p.z-t.z-tileSize/2)>tileSize/2+16)continue;
        for(const b of t.solids)if(Math.hypot(b.x-p.x,b.z-p.z)<14+Math.hypot(b.w,b.d))this.still.push(b);
      }
      const seen=new Set();
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const o of barriers.get(key(p.x+i*12,p.z+j*12))||[]){
        // Fences and lamp posts are too thin to hide the car.
        if(seen.has(o)||o.r<.14)continue;
        seen.add(o);const y=o.y??ground(o.x,o.z);
        this.still.push({x:o.x,z:o.z,r:o.r,y,h:o.r>1?4.5:o.tree||o.r<.5?6:1.4});
      }
    }
    const list=this.list;list.length=0;list.push(...this.still);
    for(const v of [...living.traffic.cars,...(race?.bots||[])]){
      const x=v.x-p.x,z=v.z-p.z;
      if(x*x+z*z>196)continue;
      const y=v.y??ground(v.x,v.z),spec=v.spec||v;
      list.push({x:v.x,z:v.z,y:y+.75,w:(spec.width||1.9)/2,h:.75,d:(spec.length||4.6)/2,c:Math.cos(v.a),s:-Math.sin(v.a)});
    }
    return list;
  }
};
// The right button belongs to this camera only while the pointer is over the game.
canvas.addEventListener('contextmenu',e=>{if(state==='drive'&&(view===FREE_LOOK||engineView.on))e.preventDefault()});
canvas.addEventListener('pointerdown',e=>{
  if(state!=='drive'||panel)return;
  if(engineView.on)engineView.held=true;
  else if(view===FREE_LOOK&&e.button===2){freeLook.held=true;canvas.style.cursor='none'}
  else return;
  e.preventDefault();canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(engineView.held){if(e.buttons)engineView.drag(e.movementX,e.movementY);else engineView.held=false}
  else if(freeLook.held){if(e.buttons&2)freeLook.turn(e.movementX,e.movementY);else freeLook.release()}
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{engineView.held=false;if(freeLook.held)freeLook.release()});
window.addEventListener('blur',()=>{engineView.held=false;freeLook.release()});
canvas.addEventListener('wheel',e=>{if(state==='drive'&&engineView.on){e.preventDefault();engineView.wheel(-Math.sign(e.deltaY))}},{passive:false});
