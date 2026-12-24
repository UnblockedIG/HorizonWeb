// Body surfaces modelled in Blender (tools/blender) and stored as plain local
// scripts. Positions use 16 bits across the car and normals 8. Decoded on
// first use. Every surface uses the shared game materials, so paint, tint and
// workshop options keep working.
const coachBodies={
  cache:new Map(),
  has:id=>Object.hasOwn(coachPack,id),
  recent:[],
  // A decoded car and its bay take 10 to 13 MB. Keep the car in use and the one
  // before it, so looking back and forth stays quick. Rivals hold their own copy.
  retain(id){
    const last=this.recent=[id,...this.recent.filter(v=>v!==id)].slice(0,2);
    for(const k of this.cache.keys()){
      const of=k.replace(/-(bay|wheel)$/,'');
      if(Object.hasOwn(vehicles,of)&&(!last.includes(of)||k.endsWith('-bay')&&of!==id))this.cache.delete(k);
    }
  },
  forget(id){for(const k of [id,id+'-bay',id+'-wheel'])this.cache.delete(k)},
  open(id){
    let e=this.cache.get(id);
    if(!e){
      const {head,data}=coachPack[id],text=atob(data);let bytes=new Uint8Array(text.length);
      for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);
      if(head.packed)bytes=inflate(bytes,head.packed);
      this.cache.set(id,e={head,bytes,buffer:bytes.buffer,rows:head.sets.map(()=>[])});
    }
    return e;
  },
  // Player cars store differences between neighbours, low bytes first and high
  // bytes after. It is lossless and about a quarter of the size.
  undo(e,at,count,width,rows){
    const out=new (width===1?Int8Array:width===2?Uint16Array:Uint32Array)(count*rows.stride),b=e.bytes,n=count*rows.axes;
    for(let a=0,i=0;a<rows.axes;a++)for(let k=0,v=0;k<count;k++,i++){
      let d=b[at+i];
      if(width>1)d|=b[at+n+i]<<8;
      if(width>2)d+=b[at+n*2+i]*65536+b[at+n*3+i]*16777216;
      v+=d&1?-(d+1)/2:d/2;out[k*rows.stride+a]=v;
    }
    return out;
  },
  read(id,level){return this.pick(id,level,()=>true)},
  // Decode only the groups asked for. An engine bay holds every variant.
  pick(id,level,wanted){
    const e=this.open(id),rows=e.rows[level];
    return e.head.sets[level].flatMap(([group,material,p,n,i,count,size,wide],k)=>{
      if(!wanted(group))return [];
      if(rows[k])return [rows[k]];
      const zip=e.head.packed,q=zip?this.undo(e,p,count,2,{axes:3,stride:3}):new Uint16Array(e.buffer,p,count*3);
      const m=zip?this.undo(e,n,count,1,{axes:3,stride:4}):new Int8Array(e.buffer,n,count*4);
      const index=zip?this.undo(e,i,size,wide?4:2,{axes:1,stride:1}):new (wide?Uint32Array:Uint16Array)(e.buffer,i,size);
      const pos=new Float32Array(count*3),nor=new Float32Array(count*3),uv=new Float32Array(count*2);
      const grain=material==='exhaust'?.02:1;   // Tips are too small for the plate pattern.
      for(let k=0;k<count;k++){
        for(let a=0;a<3;a++){
          pos[k*3+a]=e.head.low[a]+q[k*3+a]*e.head.span/65535;nor[k*3+a]=m[k*4+a]/127;
        }
        // Project the fine finish maps along the strongest axis, in metres.
        const x=Math.abs(nor[k*3]),y=Math.abs(nor[k*3+1]),z=Math.abs(nor[k*3+2]);
        const [a,b]=x>y&&x>z?[2,1]:y>z?[0,2]:[0,1];
        uv[k*2]=pos[k*3+a]*grain;uv[k*2+1]=pos[k*3+b]*grain;
      }
      return [rows[k]={group,material,pos,nor,uv,index}];
    });
  },
  geometry(s){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(s.pos,3));g.setAttribute('normal',new T.BufferAttribute(s.nor,3));
    g.setAttribute('uv',new T.BufferAttribute(s.uv,2));g.setIndex(new T.BufferAttribute(s.index,1));
    return g;
  },
  // Points along an exported outline, u from one end to the other.
  line(id,name){
    const p=coachPack[id].head.lines[name],n=p.length-1;
    return u=>{const f=clamp(u,0,1)*n,i=Math.min(n-1,Math.floor(f));return p[i].map((v,k)=>mix(v,p[i+1][k],f-i))};
  }
};
// The car's own name in plain bright letters.
const carMark=text=>(c,w,h)=>{
  c.clearRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';
  let n=h*.72;do c.font='italic 700 '+(n-=2)+'px sans-serif';while(c.measureText(text).width>w*.94);
  const g=c.createLinearGradient(0,h*.2,0,h*.8);g.addColorStop(0,'#fbfcfd');g.addColorStop(.5,'#b9c0c6');g.addColorStop(1,'#eef1f3');
  c.lineWidth=h*.10;c.strokeStyle='#23272b';c.lineJoin='round';c.strokeText(text,w/2,h*.52);c.fillStyle=g;c.fillText(text,w/2,h*.52);
};
let coachMaterials,pianoBlack;
const glossBlack=()=>pianoBlack||=new T.MeshPhysicalMaterial({color:0x07080a,roughness:.16,metalness:0,clearcoat:.8,clearcoatRoughness:.06,name:'gloss black'});
function coachMaterial(name){
  if(!coachMaterials){
    const v=vxMaterials();
    const red=v.clear.clone();red.color.setHex(0x8e0a0c);red.opacity=.55;
    coachMaterials={paint,seal:v.seal,black:exhaustBlack,housing:std(0x14171b,.35,.4),mesh:v.meshwork,satin:v.satin,
      glass:v.tint,clear:v.clear,led,lens,tail,graphite,fascia,chrome,exhaust:exhaustSteel,bore:exhaustBlack,
      mirror:mirrorSilver,optic:v.projector,seat,suede:v.suede,amber:std(0xc26a12,.3,.1),plate:std(0xe9b93c,.5),
      cavity:v.seal,tintred:red,white,driving:v.driving,gloss:glossBlack(),reflector:chrome,
      rim,rotor,caliper:brakeRed,cooler:std(0x4d5154,.55,.7),zinc:v.satin,braid:v.satin,alloy:v.satin,rubber};
  }
  return coachMaterials[name];
}
// Modelled factory wheels and brakes. Drawn for the right side with the caliper
// behind the axle, then mirrored. The tyre and barrel come from roadWheel.
function factoryWheel(p,t,w,h,b,groups){
  const id=p.id+'-wheel';
  if(!t.near||p.build?.wheel||!coachBodies.has(id))return false;
  const scale=b/(coachPack[id].head.rim||.254);   // A larger rim option enlarges the design.
  for(const s of coachBodies.read(id,t.high?1:0)){
    const lead=s.group==='caliper'&&w.front?-1:1,flip=w.side*lead<0,g=coachBodies.geometry({...s,pos:s.pos.slice(),nor:s.nor.slice(),index:s.index.slice()});
    const q=g.attributes.position.array,n=g.attributes.normal.array,x=g.index.array;
    for(let i=0;i<q.length;i+=3){
      q[i]=w.side*(q[i]+h-.012);q[i+1]*=scale;q[i+2]*=scale*lead;n[i]*=w.side;n[i+2]*=lead;
    }
    if(flip)for(let i=0;i<x.length;i+=3)[x[i],x[i+1]]=[x[i+1],x[i]];
    mesh(groups[s.group],g,coachMaterial(s.material));
  }
  return true;
}
function buildCoachedCar(p,t,attach){
  const id=p.id,head=coachPack[id].head,level=t.high?2:t.near?1:0;
  const parts={};
  const groups=['shell','hood','frontBumper','rearBumper','wing','trim','windows','exhaust','skirts','decals','furnishings'];
  // A car with an engine bay adds its moving panel and the gap round it.
  for(const s of head.sets[level])if(!groups.includes(s[0]))groups.push(s[0]);
  if(engineBays[id]&&!groups.includes(engineBays[id].panel+'Gap'))groups.push(engineBays[id].panel+'Gap');
  for(const n of groups)parts[n]=attach(n);
  // The intercooler shows through the lower grille, and only on a boosted car.
  const stage=p.build?.intercooler||0;
  coachMaterial('cooler').color.setHex(p.induction==='NA'?0x0b0c0d:[0x4d5154,0x7c8185,0xb4babf,0xc9ced3][stage]);
  // Lamps that lift out of the nose turn about their hinge.
  const pod=n=>head.pods&&n.startsWith('pod');
  for(const n of groups)if(pod(n))parts[n].position.set(0,...head.pods);
  for(const s of coachBodies.read(id,level)){
    const lamp=pod(s.group),g=coachBodies.geometry(lamp?{...s,pos:s.pos.slice(),nor:s.nor.slice()}:s);
    if(lamp)g.translate(0,-head.pods[0],-head.pods[1]);
    const m=mesh(parts[s.group],g,coachMaterial(s.material));
    m.castShadow=s.material==='paint';
  }
  const front=coachBodies.line(id,'front'),rear=coachBodies.line(id,'rear');
  fitLip(p,t,parts.frontBumper,front,false);fitLip(p,t,parts.rearBumper,rear,true);
  for(const s of [-1,1])fitSkirt(p,t,parts.skirts,s,coachBodies.line(id,s<0?'skirt-1':'skirt+1'));
  const R=p.length/2,deck=head.deck;
  const top=(z,u)=>{
    const f=clamp(Math.abs(u)*p.width/2/.1,0,7.99),i=Math.floor(f);
    return [u*p.width/2,mix(deck[0][i],deck[0][i+1],f-i),z];
  };
  fitSpoiler({p,R,W:p.width/2,wing:parts.wing,top,sides:[-1,1],...t});
  if(t.near){
    const [y,tag,z]=head.plate;
    decal(parts.decals,.445,.102,0,y,z+.004,(c,w,h)=>{
      c.fillStyle='#f9c64e';c.fillRect(0,0,w,h);
      c.fillStyle='#14181e';c.textAlign='center';c.font='bold 99px sans-serif';c.fillText(tag,w/2,99);
    });
    // Own badges only. The nose badge faces forward.
    const {marks}=head,draw=head.mark?carMark(head.mark):vxMark;
    if(marks?.front){
      const [x,y,front]=marks.front;
      decal(parts.decals,.15,.0375,x,y,front-(head.mark?.004:.028),draw).rotation.y=Math.PI;
    }
    if(marks?.rear){
      const [x,y,z,turn=0]=marks.rear,badge=decal(parts.decals,.17,.0425,x,y,z,draw);
      badge.position.z+=.004;badge.rotation.y=turn;
    }
  }
}
