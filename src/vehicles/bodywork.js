// Author rigid panels in source units. Each recipe is re-sampled at its own
// control lines, so even the coarsest mesh retains openings and panel breaks.
function bodyTools(level){
  const high=level===2,near=level>0;
  const count=(n,min=1)=>Math.max(min,Math.round(n*[.19,.53,1][level]));
  function part(parent,name){
    const g=new T.Group();g.name=name;parent.add(g);return g;
  }
  // Winding is dv × du. Reverse the parameter, not the finished mesh, for
  // mirrored panels so tangents, smooth normals and shadow culling agree.
  function panel(parent,mat,n,m,fn,reverse=false){
    return mesh(parent,grid(n,m,(i,j)=>fn(i/n,reverse?1-j/m:j/m,i,reverse?m-j:j)),mat);
  }
  function strip(parent,mat,n,edgeA,edgeB,reverse=false){
    return panel(parent,mat,n,1,(u,v)=>(v?edgeB:edgeA)(u),reverse);
  }
  function line(parent,mat,r,points,sides=high?6:4){
    const path=new T.CatmullRomCurve3(points.map(p=>new V(...p)));
    return mesh(parent,new T.TubeGeometry(path,count(points.length*2,points.length),r,sides),mat);
  }
  function sample(n,fn){return Array.from({length:n+1},(_,i)=>fn(i/n))}
  function finish(root){
    // Batch by material within each attachment, never across moving joints.
    root.traverse(o=>{if(o.isGroup)batchCar(o)});
    root.traverse(o=>{
      if(o.isMesh&&!o.name)o.name=o.parent.name+'/'+(o.material.name||o.material.type)+'-'+o.parent.children.indexOf(o);
    });
  }
  return {high,near,count,part,panel,strip,line,sample,finish};
}

// Use measured hub centres for the reference frame. This works in arbitrary
// source units and also corrects pitched or Z-up authoring coordinates.
function axleFrame(p,centres,radius){
  const [fl,fr,rl,rr]=centres.map(x=>new V(...x));
  const front=fl.clone().lerp(fr,.5),back=rl.clone().lerp(rr,.5);
  const z=back.clone().sub(front),scale=p.wheelbase/z.length();
  const x=fr.clone().sub(fl).add(rr).sub(rl).normalize();
  const y=z.normalize().clone().cross(x).normalize();
  if(!Number.isFinite(scale)||y.lengthSq()<.99||!(radius>0))throw Error('Invalid axle frame');
  x.crossVectors(y,z);
  const origin=front.lerp(back,.5).addScaledVector(y,-radius);
  return new T.Matrix4().makeBasis(x,y,z).setPosition(origin).invert().premultiply(
    new T.Matrix4().makeScale(scale,scale,scale));
}

// One active chassis. Additional levels are built only on demand, then freed
// together by discardCar. Spin, steer and heave live above the level switch.
const bodyLevels={
  active:-1,sets:[],
  reset(){
    // Popup housings travel with the chassis even in the cockpit view.
    for(const set of this.sets)if(set)for(const pod of set.pods)exterior.add(pod);
    this.active=-1;this.sets=[];
  },
  select(level){
    if(level===this.active)return;
    const previous=this.sets[this.active];
    if(previous)for(const g of previous.groups)g.visible=false;
    let set=this.sets[level];
    if(!set){
      const tools=bodyTools(level),shell=tools.part(exterior,model.id+'-'+level);
      set=this.sets[level]={groups:[shell],parts:new Map(),pods:[]};
      const attach=name=>{
        const g=tools.part(shell,name);set.parts.set(name,g);return g;
      };
      if(model.id==='raijin'&&!coachBodies.has('raijin'))buildRaijin(model,tools,attach);
      else if(coachBodies.has(model.id))buildCoachedCar(model,tools,attach);
      else buildSeriesCar(model,tools,attach);
      styleParts(model,set.parts);
      tools.finish(shell);
      if(model.id==='minnow')for(const s of [-1,1]){
        const pod=set.parts.get('pod'+s);
        car.add(pod);set.pods.push(pod);set.groups.push(pod);
      }
      for(const w of wheels){
        const rolling=tools.part(w.hub,'rotating-'+level),fixed=tools.part(w.pivot,'upright-'+level);
        set.groups.push(rolling,fixed);
        roadWheel(model,tools,w,rolling,fixed);
        tools.finish(rolling);tools.finish(fixed);
      }
    }
    for(const g of set.groups)g.visible=true;
    for(const [i,pod] of set.pods.entries())pod.rotation.x=previous?.pods[i].rotation.x||0;
    mounts.clear();
    for(const [name,g] of set.parts)mounts.set(name,g);
    this.active=level;
    engineBay.pose();
  }
};
function fitBody(p){
  for(const f of [1,-1])for(const s of [-1,1]){
    const pivot=new T.Group(),hub=new T.Group();
    pivot.name=(f>0?'front':'rear')+(s>0?'Right':'Left');hub.name='hub';
    // Display only: one track figure serves both axles, so a wide rear tyre
    // can pass the arch. Draw it closer in, by less than the eye can place.
    const q=vehicles[p.id]||p,over=clamp(q.track/2+(f>0?q.front:q.rear)/2000-q.width/2-.002,0,.012);
    pivot.position.set(s*(p.track/2-over),p.radius,-f*p.wheelbase/2);
    pivot.rotation.z=-s*(f>0?p.F:p.R)?.camber||0;
    pivot.rotation.order="YXZ";
    car.add(pivot);pivot.add(hub);
    wheels.push({pivot,hub,side:s,front:f>0});
  }
  bodyLevels.select(2);
}
// The tyre bead and rim share a datum. Only the upright carries the caliper.
function roadWheel(p,t,w,rolling,fixed){
  const {count,part,high,near,panel}=t,{satin,seal}=vxMaterials();
  const {side:s,front}=w,h=(front?p.front:p.rear)/2000,r=p.radius,b=p.rimInches*.0127;
  const n=count(72,16),alloy=part(rolling,'wheel'),tire=part(rolling,'tyre'),disc=part(rolling,'rotor');
  const lathe=(g,mat,profile)=>{
    const shape=profile.map(([r,x])=>new T.Vector2(r,x));
    mesh(g,new T.LatheGeometry(shape,n),mat).rotation.z=-s*Math.PI/2;
  };
  const wall=[[b,-.921],[b+.024,-1],[r-.033,-.98],[r-.009,-.885],[r,-.731]];
  const profile=high?wall:[wall[0],wall[2],wall[4]];
  lathe(tire,rubber,[...profile,...profile.slice().reverse().map(([a,x])=>[a,-x])].map(([a,x])=>[a,x*h]));
  lathe(alloy,rim,[[b-.017,h-.01],[b-.016,-h*.87],[b,-h*.9],[b+.007,h*.88],[b,h-.01]]);
  lathe(alloy,satin,[[b-.015,h-.011],[b-.01,h-.005],[b,h-.006],[b+.006,h-.017]]);
  if(high)lathe(tire,rubber,[[b+.036,h-.002],[b+.039,h],[b+.042,h-.002]]);
  if(factoryWheel(p,t,w,h,b,{wheel:alloy,rotor:disc,caliper:fixed}))return;
  const design=rimStyles[p.build?.wheel]||coachDesigns[p.id]?.wheel;
  const [spokes,split,sweep,face,bolts]=design||[5,.146,.047,.011,5];
  const brakeScale=b/.254,rotorR=(front?.194:.19)*brakeScale;
  const plane=(g,mat,r,x,y=0,z=0,k=n)=>{
    mesh(g,new T.CircleGeometry(r,k),mat,x*s,y,z).rotation.y=s*Math.PI/2;
  };
  plane(disc,rotor,rotorR,h-.063);
  plane(disc,graphite,.104*brakeScale,h-.061);
  const cyl=(mat,d,w,x,y,z,k)=>{
    mesh(alloy,new T.CylinderGeometry(d,d,w,k),mat,s*x,y,z).rotation.z=Math.PI/2;
  };
  cyl(rim,.067,.055,h-.047,0,0,count(34,10));
  plane(alloy,seal,.031,h-.017,0,0,count(26,8));
  if(near){
    const brake=soft(fixed,brakeRed,.064,.192,.067,s*(h-.063),.016,front?.159:-.159,.025);
    brake.scale.set(1,brakeScale,brakeScale);brake.position.z*=brakeScale;
    brake.rotation.x=front?.12:-.12;
  }
  if(high)for(let i=0;i<bolts;i++){
    const a=i*tau/bolts;
    cyl(satin,.009,.015,h-.019,.047*Math.cos(a),.047*Math.sin(a),6);
  }
  for(let i=0;i<spokes;i++){
    const a=i*tau/spokes;
    for(const dir of split?[-1,1]:[0]){
      // Bevelled, concave split spokes fan out into the inner rim barrel.
      const section=near?[[1,-.023],[1,-.005],[.71,0],[-.71,0],[-1,-.005],[-1,-.023],[1,-.023]]:[[1,-.004],[-1,-.004]];
      panel(alloy,near?rim:satin,count(9,2),section.length-1,(u,v,k,j)=>{
        const [edge,depth]=section[j],R=mix(.051,b-.011,u),angle=a+dir*(.084+split*u**1.48)+sweep*u;
        const width=face+.004*(1-u)**4+.005*u**6,x=edge*width;
        return [s*(h-.024+.022*Math.sin(u*2.36)+depth),R*Math.cos(angle)-x*Math.sin(angle),R*Math.sin(angle)+x*Math.cos(angle)];
      },s<0);
    }
    if(high&&i<5)for(let j=0;j<4;j++)for(let k=0;k<3;k++){
      const angle=i*tau/5+j*tau/20+k*.094,R=(.127+.021*k)*brakeScale;
      plane(disc,seal,.0038,h-.062,R*Math.cos(angle),R*Math.sin(angle),6);
    }
  }
}

