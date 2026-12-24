const car=new T.Group();scene.add(car);
const paint= new T.MeshPhysicalMaterial({color:0xee4906,roughness:.206,metalness:.59,clearcoat:1,clearcoatRoughness:.09,envMapIntensity:1.6,side:T.DoubleSide});
const rubber=std(0x242428,.81), graphite=std(0x22272c,.32,.48),black=std(0x101319,.51,.16);
const chrome=std(0xc5cdd4,.18,.9),rim=std(0x515661,.24,.8),seat=std(0x252527,.79);
const glass=new T.MeshPhysicalMaterial({color:0x222e34,roughness:.095,metalness:.09,clearcoat:.63,clearcoatRoughness:.078,side:T.DoubleSide,envMapIntensity:1.08,transparent:true,opacity:.94,depthWrite:false});
const tail=std(0x900006,.21,.3,{emissive:0xff1000,emissiveIntensity:1.65});
const led=unlit(0xfff9df),white=unlit(0xbfc5d4),lens=std(0x450407,.2,.53);
// Fine metallic flake, brushed brake rotors and upholstery have independent
// roughness. Small variations live in the base coat under the clear varnish.
function microFinish(base,variation,brush=false){
  const random=seeded(353);
  const map=tex(256,(c,n)=>{
    const img=c.createImageData(n,n);
    for(let i=0;i<n*n;i++){
      const r=Math.hypot(i%n-128,Math.floor(i/n)-128);
      img.data[i*4+1]=base+variation*(random()-.5)+(brush?Math.sin(r*3.7)*25:0);
      img.data[i*4+3]=255;
    }
    c.putImageData(img,0,0);
  });
  map.colorSpace=T.NoColorSpace;
  map.repeat.set(brush?1:5,brush?1:5);
  return map;
}
paint.roughnessMap=microFinish(225,48);
seat.roughnessMap=microFinish(216,63);
rubber.roughnessMap=microFinish(220,54);
const rotor=std(0x878989,.49,.83,{roughnessMap:microFinish(199,48,true)});
const exhaustSteel=std(0xb4ab9d,.28,.94);
const mirrorSilver=std(0xdde5e9,.055,.97);
// The lathe's horizontal UV wraps around the tyre. Rubber ribs, sipes and
// raised lettering stay attached to the rolling carcass across all ten cars.
const tread=tex(1024,(c,n,h)=>{
  c.fillStyle='#b7b7b7';c.fillRect(0,0,n,h);
  c.fillStyle='#555';for(const k of [.37,.455,.545,.63])c.fillRect(0,k*h,n,4);
  c.strokeStyle='#727272';c.lineWidth=3;
  for(let i=0;i<64;i++)for(const side of [-1,1]){
    c.beginPath();c.moveTo(i*16,h*.5);c.lineTo(i*16+9,h*(.5+side*.14));
    c.lineTo(i*16+9,h*(.5+side*.19));c.stroke();
  }
  c.fillStyle='#ededed';c.font='bold 19px sans-serif';
  for(const y of [62,h-48])for(let j=0;j<4;j++)c.fillText('CALEDON   //   SPORT',j*256+12,y);
},true,384);
rubber.map=surfaces.add(tread);rubber.color.setHex(0x353539);
const fascia=std(0x303438,.41,.43,{map:tex(256,(c,n)=>{
  for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4){
    c.fillStyle=((x+y*2)%16)<8?'#d7d7d7':'#787878';c.fillRect(x,y,4,4);
  }
})});
fascia.map.repeat.set(8,2);
black.roughnessMap=microFinish(235,31);
exhaustSteel.roughnessMap=microFinish(220,45,true);
glass.color.setHex(0x253238);glass.clearcoatRoughness=.065;
scanned(seat,'brown_leather',{detailOnly:true,strength:.49});
scanned(exhaustSteel,'metal_plate',{metal:true,detailOnly:true,strength:.16});
const exterior=new T.Group(),interior=new T.Group();
car.add(exterior,interior);
car.renderOrder=exterior.renderOrder=interior.renderOrder=-10;
function soft(parent,material,w,h,d,x,y,z,r){
  const g=new T.BoxGeometry(w,h,d,5,4,4),p=g.attributes.position;
  const v=new V(),b=new V(),normal=new V();
  r=Math.min(r,w*.499,h*.499,d*.499);
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    b.set(clamp(v.x,-w/2+r,w/2-r),clamp(v.y,-h/2+r,h/2-r),clamp(v.z,-d/2+r,d/2-r));
    normal.subVectors(v,b).normalize();v.copy(b).addScaledVector(normal,r);
    p.setXYZ(i,v.x,v.y,v.z);g.attributes.normal.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return mesh(parent,g,material,x,y,z);
}
function pipe(parent,mat,rad,coords,sides=6){
  const points=coords.map(p=>new V(...p));
  const path=new T.CatmullRomCurve3(points);
  return mesh(parent,new T.TubeGeometry(path,Math.max(6,points.length*3),rad,sides,false),mat);
}
function ring(parent,mat,r,t,x,y,z){
  return mesh(parent,new T.TorusGeometry(r,t,t<.008?4:8,r<.1?20:44),mat,x,y,z);
}
function decal(parent,w,h,x,y,z,draw){
  const map=tex(512,draw,false,128);
  const material=new T.MeshBasicMaterial({map,transparent:true});
  material.userData.decal=true;
  return mesh(parent,new T.PlaneGeometry(w,h),material,x,y,z);
}
// Longitudinal stations define width, belt line and centre height.
function loft(stations,z){
  let i=0;
  while(i<stations.length-2 && z>stations[i+1][0])i++;
  const p=stations[i],q=stations[i+1],a=stations[Math.max(0,i-1)],b=stations[Math.min(stations.length-1,i+2)];
  const d=q[0]-p[0],t=clamp((z-p[0])/d,0,1);
  return p.map((v,k)=>mix(v,q[k],smooth(t))+d*t*(1-t)*((1-t)*(q[k]-a[k])/(q[0]-a[0])-t*(b[k]-v)/(b[0]-p[0])));
}
const exhaustBlack=unlit(0x040404);
const brakeRed=std(0xe21c06,.32,.37);
const wheels=[];
const shadowMap=tex(256,(c,n)=>{
  const grad=c.createRadialGradient(128,128,29,128,128,128);
  grad.addColorStop(0,'rgba(0,0,0,.98)');grad.addColorStop(.66,'rgba(0,0,0,.78)');grad.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=grad;c.fillRect(0,0,n,n);
},false);
const blob=mesh(scene,new T.PlaneGeometry(3.09,6.53),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}));
blob.rotation.x=-Math.PI/2;
const contactPads=[0,1,2,3].map(()=>{
  const pad=mesh(scene,new T.PlaneGeometry(.71,.93),blob.material);pad.rotation.x=-Math.PI/2;return pad;
});
const beams=[];
for(const s of [-1,1]){
  const light=new T.SpotLight(0xffefcd,340,74,.37,.55,1.26);
  light.position.set(s*.64,.59,-2.21);light.target.position.set(s*2,-.75,-22);light.visible=false;
  car.add(light,light.target);beams.push(light);
}
function batchCar(group){
  const batches=new Map();
  for(const part of group.children){
    if(!part.isMesh || part.material.transparent || !part.geometry.index)continue;
    const id=part.material.id+'-'+part.castShadow;
    if(!batches.has(id))batches.set(id,[]);
    batches.get(id).push(part);
  }
  for(const parts of batches.values())combineParts(group,parts);
}
const mounts=new Map();
let model=null;
function discardCar(){
  bodyLevels.reset();
  const released=new Set();
  for(const group of [exterior,interior,...wheels.map(w=>w.pivot)]){
    group.traverse(o=>{
      if(o.geometry&&o.geometry!==cubeGeo&&!released.has(o.geometry)){
        o.geometry.dispose();released.add(o.geometry);
      }
      if(o.material?.userData.decal){o.material.map.dispose();o.material.dispose()}
    });
    if(group!==interior&&group!==exterior)car.remove(group);
    group.clear();
  }
  steering.clear();mounts.clear();wheels.length=0;
}
function fitCar(p){
  if(p===model)return;
  const same=model?.id===p.id;
  vehicleArt.clear();
  if(model)discardCar();
  model=p;
  paint.color.setHex(p.paintColor);
  const style=patterns[p.id];
  rim.color.setHex(style.alloy);
  brakeRed.color.setHex(style.caliper);
  if(p.build?.alloy)rim.color.set(p.build.alloy);
  if(p.build?.caliper)brakeRed.color.set(p.build.caliper);
  vxMaterials().tint.opacity=[.62,.37,.78,.94][p.build?.tint||0];
  applyFinish(p);
  tyreMarkings(p);
  fitBody(p);
  blob.scale.set(p.width/1.94,p.length/4.44,1);
  beams.forEach((light,i)=>light.position.set((i?1:-1)*p.width*.33,style.head,-p.length*.5-.07));
  buildCabin(p);
  for(const group of [exterior,interior,steering])batchCar(group);
  vehicleArt.refresh();engineBay.refit(same);coachBodies.retain(p.id);
  packs.hold('player',[p.id]);
  // Menus wait for the file. If it is still missing, the simpler built-in body
  // stands in and gives way when the file arrives.
  if(!packs.ready(p.id))packs.load(p.id,3).then(ok=>{
    if(!ok||model!==p)return;
    discardCar();model=null;fitCar(p);reflections.bindMaterials();
    if(panel==='fleet')drawFleet();else if(state==='home')titleView();
  });
}
// Before the menu: the car last driven, the people and the traffic.
function bootPacks(){
  let id;try{id=storage.getItem('horizon.vehicle')}catch{}
  return [Object.hasOwn(vehicles,id)?id:selectedVehicle.id,'people','wheel',...civilianSpecs.map((_,i)=>'civil'+i)];
}
function vehicleDetail(full){bodyLevels.select(full?2:1)}
