// Imported art never owns the Drive or its pivots. Keep the procedural car
// available throughout loading, on a failed import and after cancellation.
const vehicleArt={
  active:null,
  clear(){
    const art=this.active;
    if(!art)return;
    this.active=null;
    for(const lease of art.leases)lease.release();
    for(const group of art.groups)group.removeFromParent();
    reflections.bindMaterials();
    for(const side of [-1,1]){
      const pod=mounts.get('pod'+side);
      if(pod)pod.visible=true;
    }
  },
  refresh(){
    const spec=assetManifest.vehicles[model.id],level=surfaces.level;
    if(!spec||level<0)return;
    if(this.active?.spec===spec&&this.active.level===level)return;
    this.clear();
    const art=this.active={spec,level,leases:[],groups:[],wheels:[],sockets:new Map()};
    const body=spec.lods?.[level]||spec.body;
    if(body)this.install(art,'body',body);
    if(spec.cabin)this.install(art,'cabin',spec.cabin);
  },
  async install(art,slot,id){
    const lease=assets.acquire(id,art.level);
    art.leases.push(lease);
    const asset=await lease.ready;
    if(this.active!==art||!asset)return;
    const spec=art.spec;
    try{
      const group=asset.clone();
      for(const name of spec.exclude||[])group.getObjectByName(name)?.removeFromParent();
      if(spec.frame){
        group.applyMatrix4(axleFrame(model,spec.frame.centres,spec.frame.radius));
      }else{
        const factor=spec.sourceLength?model.length/spec.sourceLength:(spec.scale??1);
        if(!Number.isFinite(factor)||factor<=0)throw Error('Invalid vehicle scale');
        group.scale.setScalar(factor);
        if(spec.offset)group.position.fromArray(spec.offset);
        if(spec.yaw)group.rotation.y=spec.yaw;
      }
      group.updateMatrixWorld(true);
      const bindings={paint,tail,led,white,rubber,glass,chrome,rim,rotor,brakeRed,seat,fascia};
      group.traverse(part=>{
        if(!part.isMesh)return;
        const role=spec.materials?.[part.material.name];
        if(Object.hasOwn(bindings,role))part.material=bindings[role];
      });
      if(slot==='body'){
        const joints=[];
        if(spec.wheels){
          const nodes=spec.wheels.map(name=>group.getObjectByName(name));
          if(nodes.length!==4||nodes.includes(undefined)||new Set(nodes).size!==4)throw Error('Invalid wheel nodes');
          for(const [i,node] of nodes.entries()){
            const pivot=new T.Group(),hub=new T.Group();
            pivot.add(hub);
            const name=spec.calipers?.[i];
            if(name){
              const brake=group.getObjectByName(name);
              if(!brake||nodes.includes(brake))throw Error('Invalid caliper node');
              pivot.attach(brake);
              brake.position.sub(node.getWorldPosition(new V()));
            }
            hub.attach(node);
            node.position.set(0,0,0);
            joints.push({pivot,hub});
          }
        }
        for(const [key,name] of Object.entries(spec.sockets||{})){
          const anchor=group.getObjectByName(name);
          if(anchor)art.sockets.set(key,anchor);
        }
        art.wheels=joints;
        for(const joint of joints)art.groups.push(joint.pivot);
      }
      art[slot]=group;
      art.groups.push(group);
      car.add(...art.groups.filter(item=>!item.parent));
    }catch(error){
      console.warn('Using built-in '+slot,error.message);
      lease.release();return;
    }
    reflections.bindMaterials();
    if(panel==='fleet')drawFleet();
    else if(state==='home')titleView();
  },
  sync(cockpit,showWheels){
    const art=this.active;
    exterior.visible=!cockpit&&!art?.body;
    interior.visible=cockpit&&!art?.cabin;
    if(art?.body)art.body.visible=!cockpit;
    if(art?.cabin)art.cabin.visible=cockpit;
    if(model.id==='minnow')for(const s of [-1,1])mounts.get('pod'+s).visible=!art?.body;
    for(const [i,stock] of wheels.entries()){
      const joint=art?.wheels[i];
      stock.pivot.visible=showWheels&&!joint;
      if(!joint)continue;
      joint.pivot.visible=showWheels;
      joint.pivot.position.copy(stock.pivot.position);
      joint.pivot.rotation.copy(stock.pivot.rotation);
      joint.hub.rotation.copy(stock.hub.rotation);
    }
  }
};
