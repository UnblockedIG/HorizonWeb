// Shared, fixed-capacity instance streams. Local -Z points along a car's lane.
// Instance matrices are 32-bit numbers on the graphics card. Far from the
// middle of a large map they would round to whole millimetres, so instance
// streams are drawn relative to a nearby point. It stays at zero on small maps.
const nearOrigin=new V();
function shiftOrigin(p){
  const far=Math.max(Math.abs(p.x),Math.abs(p.z))>4096;
  const x=far?Math.round(p.x/1024)*1024:0,z=far?Math.round(p.z/1024)*1024:0;
  if(x===nearOrigin.x&&z===nearOrigin.z)return false;
  nearOrigin.set(x,0,z);return true;
}
class StreetBatch{
  constructor(group,geo,material,capacity){
    const m=this.mesh=new T.InstancedMesh(geo,material,capacity);
    m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.setColorAt(0,new T.Color());m.instanceColor.setUsage(T.DynamicDrawUsage);
    group.add(m);this.local=new T.Object3D();this.tint=new T.Color();
  }
  add(base,color,x,y,z,w=1,h=1,d=1,yaw=0,pitch=0,roll=0){
    const o=this.local,m=this.mesh;
    if(m.count>=m.instanceMatrix.count)return;
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(pitch,yaw,roll,'YXZ');o.updateMatrix();
    if(base)o.matrix.premultiply(base);
    const e=o.matrix.elements;e[12]-=nearOrigin.x;e[14]-=nearOrigin.z;m.position.copy(nearOrigin);
    m.setMatrixAt(m.count,o.matrix);m.setColorAt(m.count++,this.tint.set(color));
  }
  flush(){
    const m=this.mesh;m.visible=m.count>0;
    if(m.visible)for(const a of [m.instanceMatrix,m.instanceColor]){
      a.clearUpdateRanges();a.addUpdateRange(0,m.count*a.itemSize);a.needsUpdate=true;
    }
  }
}
// Traffic uses the modelled bodies in assets/models. Everything except paint
// and lamps shares one mesh per car, with its colours baked into the corners.
const fittingColours={seal:0x0e1013,black:0x050505,housing:0x14171b,mesh:0x0b0c0e,satin:0xa9adb0,glass:0x1c2830,clear:0x9fb0ba,
  graphite:0x22262b,fascia:0x1d2023,chrome:0xb9c0c6,exhaust:0x8d877d,bore:0x030303,mirror:0x8fa0ab,seat:0x1a1a1c,suede:0x18181b,
  amber:0xe08a18,plate:0xffb631,cavity:0x07080a,tintred:0x5a0709,tyre:0x141516,rim:0x565b60,alloy:0x9ba0a5,
  shade:0x9a9a9a,sole:0x77777c,lip:0xc08a86,eye:0x181614,brow:0x40342e};
function coachPart(id,level,pick,colours=false){
  const list=coachBodies.read(id,level).filter(pick);
  if(!list.length)return null;
  let n=0,m=0;for(const s of list){n+=s.pos.length/3;m+=s.index.length}
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=colours?new Float32Array(n*3):null;
  const idx=new (n>65535?Uint32Array:Uint16Array)(m),c=new T.Color();let a=0,b=0;
  for(const s of list){
    const count=s.pos.length/3;
    pos.set(s.pos,a*3);nor.set(s.nor,a*3);
    if(col){
      // Eye whites sit on tinted skin, so they are brighter than white.
      if(s.material==='white')c.setRGB(1.7,1.8,1.9);else c.set(fittingColours[s.material]??0xffffff);
      for(let i=0;i<count;i++)c.toArray(col,(a+i)*3);
    }
    for(let i=0;i<s.index.length;i++)idx[b+i]=s.index[i]+a;
    a+=count;b+=s.index.length;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));
  if(col)g.setAttribute('color',new T.BufferAttribute(col,3));
  g.setIndex(new T.BufferAttribute(idx,1));return g;
}
const headLamps=new Set(['led','optic']),lampParts=new Set(['led','optic','tail','lens']);
class Streets{
  constructor(){
    this.group=new T.Group();scene.add(this.group);
    this.layers=[];this.root=new T.Object3D();this.models=new Map();
    this.finish={paint:std(0xffffff,.27,.3),fittings:std(0xffffff,.22,.12,{vertexColors:true}),lamp:unlit(0xffffff)};
    this.trim=this.add(cubeGeo,diffuse(0xffffff),300);
    this.lenses=this.add(cubeGeo,unlit(0xffffff),200);
    const tyre=std(0xffffff,.55,.2,{vertexColors:true});
    this.wheels=[0,1].map(l=>this.add(coachPart('wheel',l,()=>true,true),tyre,240));
    this.shadow=this.add(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:tex(64,c=>{
      const g=c.createRadialGradient(32,32,8,32,32,32);
      g.addColorStop(0,'#000c');g.addColorStop(.68,'#0009');g.addColorStop(1,'#0000');
      c.fillStyle=g;c.fillRect(0,0,64,64);
    },false),transparent:true,depthWrite:false}),60);
    this.projection=new T.Frustum();this.matrix=new T.Matrix4();this.sphere=new T.Sphere(new V(),7);
  }
  add(g,m,n){const b=new StreetBatch(this.group,g,m,n);this.layers.push(b);return b}
  // A body whose file is still on its way borrows one that is here.
  body(id,type){
    if(this.models.has(id+'/0')||packs.has(id))return id;
    if(!packs.failed.has(id))packs.load(id,2);
    return packs.has('civil'+type)?'civil'+type:'civil0';
  }
  // Batches for one body at one distance, created when it is first seen.
  model(id,level){
    const key=id+'/'+level;let m=this.models.get(key);
    if(m)return m;
    const signal=s=>s.group==='signal-1'||s.group==='signal1',{paint,fittings,lamp}=this.finish;
    const layer=(pick,mat,colours)=>{const g=coachPart(id,level,pick,colours);return g&&this.add(g,mat,60)};
    m={head:coachPack[id].head,
      paint:layer(s=>s.material==='paint',paint),
      fittings:layer(s=>s.material!=='paint'&&!lampParts.has(s.material)&&!signal(s),fittings,true),
      front:layer(s=>headLamps.has(s.material),lamp),
      rear:layer(s=>s.material==='tail'||s.material==='lens',lamp),
      signals:new Map([-1,1].map(k=>[k,layer(s=>s.group==='signal'+k,lamp)]))};
    // The merged copy above is all a rival needs.
    if(Object.hasOwn(vehicles,id)&&id!==model?.id)coachBodies.forget(id);
    this.models.set(key,m);return m;
  }
  outside(b){
    this.sphere.center.set(b.x,b.y??roadHeight(b,b.x,b.z),b.z);
    return !this.projection.intersectsSphere(this.sphere);
  }
  draw(traffic,night){
    this.group.visible=true;
    camera.updateMatrixWorld();
    this.projection.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const l of this.layers)l.mesh.count=0;
    for(const b of traffic.cars){
      if(b.finish)continue;
      const distance=Math.hypot(camera.position.x-b.x,camera.position.z-b.z);
      // A queueing car can stop around the chase camera and hide the player.
      if(distance<2.4&&camera.position.y<(b.y??0)+b.spec.height+.9||distance>520||this.outside(b))continue;
      const {length:L,width:W,height:H}=b.spec;
      const root=this.root,dx=Math.sin(b.a),dz=-Math.cos(b.a);
      const height=(r,f)=>roadHeight(b,b.x-dz*r+dx*f,b.z+dx*r+dz*f);
      root.position.set(b.x,b.y,b.z);
      root.rotation.set((height(0,1.3)-height(0,-1.3))/2.6,-b.a,(height(.8,0)-height(-.8,0))/1.6,'YXZ');
      root.updateMatrix();const m=root.matrix;
      const id=this.body(b.car?b.car.id:'civil'+b.type,b.type);
      const o=this.model(id,!b.car&&distance<42?1:0),[l,wide,tall]=o.head.size,w=W/wide,v=H/tall,k=L/l;
      const put=(layer,color)=>layer?.add(m,color,0,0,0,w,v,k);
      put(o.paint,b.paint);put(o.fittings,0xffffff);
      put(o.front,night?0xfff7ce:0xb4c2c8);put(o.rear,b.braking?0xff300c:night?0xd01205:0x8e0d0a);
      const blink=traffic.time%1<.49;
      for(const side of [-1,1])put(o.signals.get(side),b.signal===side&&blink?0xff9b0a:0x7a4a12);
      if(distance<160)this.shadow.add(m,0xffffff,0,.039,0,W*1.57,L*1.38,1,0,-Math.PI/2);
      if(distance>=230)continue;
      const radius=b.car?b.car.radius:o.head.radius,base=(b.car?b.car.wheelbase:o.head.base)/2,track=b.car?b.car.track/2:W/2-.125;
      for(const side of [-1,1])for(const end of [-1,1]){
        const steer=end<0?-b.steer:0;
        this.wheels[distance<42?1:0].add(m,0xffffff,side*track,radius,end*base,radius,radius,radius,steer+(side<0?Math.PI:0),side*-b.spin);
      }
    }
    this.signals(traffic.time);
    for(const l of this.layers)l.flush();
  }
  signals(t){
    const hung=laneGraph.heads?.(camera.position);
    if(hung?.length)return this.lights(hung,t);
    for(const l of laneGraph.near?laneGraph.near(camera.position):laneGraph.lanes){
      if(l.control!=='signal'||Math.hypot(l.to.x-camera.position.x,l.to.z-camera.position.z)>325)continue;
      const p=l.points.at(-1),s=Math.sin(p.a),c=Math.cos(p.a),o=this.root;
      o.position.set(p.x-3.54*c,p.y??10,p.z-3.54*s);o.rotation.set(0,-p.a,0);o.updateMatrix();
      const m=o.matrix,phase=signalAt(l,t);
      this.trim.add(m,0x30393f,0,1.42,0,.119,2.84,.119);
      this.trim.add(m,0x10181d,0,3,0,.54,1.44,.24);
      for(let i=0;i<3;i++){
        const lit=phase===['red','amber','green'][i]||phase==='ready'&&i<2;
        this.lenses.add(m,lit?[0xff1b00,0xffb51a,0x32ff9c][i]:0x263032,0,3.42-i*.42,.143,.285,.303,.072);
        this.trim.add(m,0x15191b,0,3.608-i*.42,.213,.33,.04,.26);
      }
    }
  }
  // Japanese signals hang flat from an arm: green, amber, red from the kerb.
  lights(list,t){
    for(const h of list){
      if(Math.hypot(h.x-camera.position.x,h.z-camera.position.z)>325)continue;
      const o=this.root;o.position.set(h.x,h.y,h.z);o.rotation.set(0,-h.yaw,0);o.updateMatrix();
      const phase=signalAt({axis:h.axis,phase:h.phase},t);
      for(let i=0;i<3;i++){
        const lit=phase===['green','amber','red'][i]||phase==='ready'&&i;
        this.lenses.add(o.matrix,lit?[0x2effb0,0xffb51a,0xff1b00][i]:0x20282b,(i-1)*.37,0,.17,.3,.3,.07);
      }
    }
  }
}
