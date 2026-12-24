// The opening bonnet and the engine bay below it. Everything here is display
// only. The drive model never reads it, and a closed bonnet costs nothing.
let bayPalette,bayGhost;
function bayMaterial(name){
  if(!bayPalette){
    // Depth inside the bay darkens each corner, see assemble().
    const own=(color,rough,metal,extra={})=>std(color,rough,metal,{vertexColors:true,...extra});
    const grain=(base,spread,n)=>{const m=microFinish(base,spread);m.repeat.set(n,n);return m};
    const sand=grain(205,70,9),fine=grain(226,38,14);
    const weave=tex(64,(c,n)=>{
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const over=(x+y)%4<2,g=c.createLinearGradient(x*8,y*8,x*8+(over?0:8),y*8+(over?8:0));
        g.addColorStop(0,over?'#8c8c90':'#3a3a3e');g.addColorStop(.5,over?'#d2d2d6':'#5c5c60');g.addColorStop(1,over?'#8c8c90':'#3a3a3e');
        c.fillStyle=g;c.fillRect(x*8,y*8,8,8);
      }
    });
    weave.repeat.set(38,38);weave.anisotropy=8;
    const carbon=new T.MeshPhysicalMaterial({color:0x4b4c50,map:weave,roughness:.42,metalness:.25,clearcoat:1,clearcoatRoughness:.05,vertexColors:true});
    bayPalette={
      cast:own(0xa3a6a8,.62,.78,{roughnessMap:sand}),alloy:own(0xd3d6d9,.30,.94,{roughnessMap:fine}),titan:own(0x9a8fb0,.32,.96,{roughnessMap:fine}),
      zinc:own(0xbdb594,.42,.88),chrome:own(0xd5dadf,.14,.95),gold:own(0xc9a04a,.36,.9,{roughnessMap:fine}),
      crimson:own(0x74090f,.46,.28,{roughnessMap:sand}),red:own(0xb3121a,.42,.12),blue:own(0x1746a8,.44,.05),
      plastic:own(0x1d1e21,.66,.03,{roughnessMap:sand}),shroud:own(0x1a1b1e,.72,.03,{roughnessMap:sand}),hose:own(0x141416,.74,.02),
      liner:own(0x26272a,.96,0,{roughnessMap:sand,bumpMap:sand,bumpScale:.6}),gloss:own(0x08090b,.15,.05),tank:own(0xd6cfae,.44,0),braid:own(0x9c9ea2,.46,.82,{roughnessMap:sand}),
      core:own(0x8b8f93,.58,.72,{roughnessMap:sand}),cap:own(0xd8401c,.5,.02),label:own(0xf0c22d,.6,0),carbon,seal:own(0x101215,.6,.05),paint
    };
    // Structure behind the panels carries the body colour without the varnish.
    bayPalette.inner=own(0xffffff,.44,.25);
    for(const [k,m] of Object.entries(bayPalette))if(m!==paint)m.name='bay '+k;
  }
  if(name==='inner')bayPalette.inner.color.copy(paint.color).multiplyScalar(.62);
  return bayPalette[name]||bayPalette.plastic;
}
const engineBay={
  lift:0,target:0,kit:null,wait:0,idle:0,ready:false,
  get id(){return model?.id},
  get bay(){return engineBays[this.id]},
  fits(){return !!this.bay&&!vehicleArt.active},
  get moving(){return this.lift!==this.target},
  get head(){return coachPack[this.id+'-bay'].head},
  // Why the bonnet has to stay shut just now, or nothing.
  refusal(){
    if(!this.fits())return 'No engine bay is modelled for this car yet';
    if(panel==='fleet')return '';
    if(race||roadTest.active||worldTrial.active)return 'The '+this.bay.cover+' stays shut during an event';
    if(state!=='drive')return 'Drive first';
    if(Math.hypot(sim.u,sim.v)>.6)return 'Stop the car to open the '+this.bay.cover;
    return '';
  },
  async toggle(open=!this.target){
    if(!open){this.target=0;engineView.leave();return true}
    const no=this.refusal();
    if(no){if(panel!=='fleet')notice(no);return false}
    const car=model;
    this.target=1;engineView.enter();
    packs.hold('bay',[this.id+'-bay']);
    if(!await packs.load(this.id+'-bay',3)){
      if(model===car)this.shut();
      notice('The engine bay file is missing');return false;
    }
    if(model===car&&this.target)this.assemble();
    return true;
  },
  // At once, for travel, a race start, another car or the way out.
  shut(){
    this.lift=this.target=0;engineView.leave(true);this.release();this.pose();
  },
  // The driver has asked to move. Close first, then hand over the controls.
  guard(input){
    if(!this.lift&&!this.target)return;
    if(this.refusal()){this.target=0;engineView.leave()}
    if(input.up||input.down){this.target=0;engineView.leave()}
    if(Math.hypot(sim.u,sim.v)>.6)return;
    input.up=input.down=0;input.hand=true;
  },
  step(dt){
    if(this.target&&!this.kit&&!coachBodies.has(this.id+'-bay'))return;   // Still loading.
    if(this.lift!==this.target){
      const d=dt/(this.target?1.25:.8);
      this.lift=this.target>this.lift?Math.min(1,this.lift+d):Math.max(0,this.lift-d);
      this.idle=0;this.pose();
    }else if(!this.lift&&this.kit&&(this.idle+=dt)>6)this.release();
    engineView.step(dt);
  },
  // Join the visible parts by material, so a full bay is about 20 draws.
  assemble(){
    if(!this.fits()||!coachBodies.has(this.id+'-bay'))return;
    const shown=engineParts(vehicles[this.id],model.build),faint=partsInTheWay(vehicles[this.id],model.build,engineView.part);
    const key=[...shown,'/',engineView.part].join();
    if(this.kit?.key===key&&this.kit.model===model)return;
    this.release();
    const kit=this.kit={key,model,shown,root:new T.Group(),lid:new T.Group(),struts:[]};
    kit.root.name='engine-bay';kit.lid.name='lid';kit.root.add(kit.lid);exterior.add(kit.root);
    const chosen=new Set(engineView.part?partGroupsInView(vehicles[this.id],model.build,engineView.part):[]);
    const fill=(parent,pick,shade)=>{
      const lots=new Map();
      for(const s of coachBodies.pick(this.id+'-bay',0,pick)){
        if(!lots.has(s.material))lots.set(s.material,[]);
        lots.get(s.material).push(s);
      }
      for(const [name,list] of lots){
        const m=mesh(parent,joinParts(list,shade),bayMaterial(name));
        m.name='bay/'+name;m.castShadow=name==='paint';
      }
    };
    bayGhost||=new T.MeshStandardMaterial({color:0x9fb6c6,roughness:.8,envMapIntensity:.3,transparent:true,opacity:.05,depthWrite:false,name:'bay ghost'});
    if(faint.size){
      const list=coachBodies.pick(this.id+'-bay',0,g=>faint.has(g));
      mesh(kit.root,joinParts(list,()=>1),bayGhost).name='bay/faded';
    }
    // Less light reaches low parts. The one being inspected keeps its own.
    fill(kit.root,g=>shown.has(g)&&!faint.has(g),(y,g)=>chosen.has(g)?1:.30+.70*smooth((y-.36)/.44));
    fill(kit.lid,g=>g==='lid',()=>.8);
    if(engineView.part&&seenThrough(vehicles[this.id],model.build,engineView.part)){this.cutaway(true);kit.lid.traverse(o=>{if(o.isMesh)o.material=bayGhost})}
    // The bonnet option covers the front panel, not a rear engine lid.
    const cover=this.bay.panel==='hood'&&[null,fascia,black][model.build?.hood||0];
    if(cover)kit.lid.traverse(o=>{if(o.material===paint)o.material=cover});
    const bar=(r,sides,name)=>{
      const m=mesh(kit.root,new T.CylinderGeometry(r,r,1,sides),bayMaterial(name));
      m.geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(m.geometry.attributes.position.count*3).fill(.85),3));return m;
    };
    if(this.head.struts.stow)kit.prop=[bar(.0042,10,'zinc'),bar(.0072,10,'hose')];
    else for(const s of [-1,1])kit.struts.push({s,tube:bar(.0095,12,'hose'),rod:bar(.0045,8,'chrome')});
    this.dress();this.pose();
    if(engineView.part)engineView.look(engineView.part);
  },
  dress(){
    // Match the paint already on the car, in the garage or on the road.
    const env=paint.envMap;
    reflections.bindMaterials();
    if(panel==='fleet')for(const m of reflections.materials)if(m.envMap!==env){m.envMap=env;m.needsUpdate=true}
    if(panel!=='fleet')warm.request();
  },
  // Parts below the engine show through the bodywork. Every panel borrows the
  // see-through material and gets its own back afterwards.
  cutaway(on){
    const roots=[];
    for(const set of bodyLevels.sets)if(set)for(const [n,g] of set.parts)if(n!=='exhaust')roots.push(g);
    for(const g of roots)g.traverse(o=>{
      if(!o.isMesh||on===!!o.userData.solid)return;
      if(on){o.userData.solid=[o.material,o.castShadow];o.material=bayGhost;o.castShadow=false}
      else{[o.material,o.castShadow]=o.userData.solid;delete o.userData.solid}
    });
  },
  release(){
    const kit=this.kit;this.kit=null;this.idle=0;packs.hold('bay',[]);
    if(kit)this.cutaway(false);
    if(!kit)return;
    kit.root.traverse(o=>o.geometry?.dispose());kit.root.removeFromParent();
  },
  // A new chassis or a new build of the same car.
  refit(same){
    this.kit=null;   // discardCar has freed it.
    if(!same||!this.fits()){this.lift=this.target=0;engineView.leave(true)}
    if(!this.bay||!coachBodies.has(this.id+'-bay')){this.pose();return}
    if(this.lift||this.target)this.assemble();
    this.pose();
  },
  angle(){return this.lift&&this.head?this.head.swing*Math.PI/180*this.lift*this.lift*(3-2*this.lift):0},
  swing(g,a){
    const [y,z]=this.head.pivot,c=Math.cos(a),s=Math.sin(a);
    g.rotation.x=a;g.position.set(0,y-(y*c-z*s),z-(y*s+z*c));
  },
  pose(){
    const kit=this.kit,loaded=coachBodies.has(this.id+'-bay');
    if(!loaded)return;
    // Until the bay exists the outer panel stays down, so nothing shows a hole.
    const a=kit?this.angle():0,moves=this.bay?.panel;
    for(const set of bodyLevels.sets)if(set?.parts.has(moves+'Gap')){
      this.swing(set.parts.get(moves),a);
      for(const n of this.bay.carries||[])if(set.parts.has(n))this.swing(set.parts.get(n),a);   // A wing bolted to the lid.
      for(const o of set.parts.get(moves+'Gap').children)o.visible=!a;
    }
    const inside=moves==='hood'&&interior.getObjectByName('bonnet');if(inside)this.swing(inside,a);
    if(!kit)return;
    kit.root.visible=a!==0;this.swing(kit.lid,a);
    const {low,high,stow}=this.head.struts,[py,pz]=this.head.pivot,y=high[1]-py,z=high[2]-pz;
    const held=(x,a)=>new V(x,py+y*Math.cos(a)-z*Math.sin(a),pz+y*Math.sin(a)+z*Math.cos(a));
    const lay=(m,p,d,from,to)=>{m.scale.set(1,to-from,1);m.position.copy(p).addScaledVector(d,(from+to)/2);m.quaternion.setFromUnitVectors(upAxis,d)};
    if(kit.prop){
      // A prop rod lifts out of its clip as the panel nears the top.
      const p=new V(...low),full=held(high[0],this.head.swing*Math.PI/180).sub(p),long=full.length(),t=smooth(clamp(this.lift*1.7-.7,0,1));
      const d=new V(...stow).sub(p).normalize().lerp(full.divideScalar(long),t).normalize();
      lay(kit.prop[0],p,d,0,long);lay(kit.prop[1],p,d,long*.52,long*.72);
    }
    for(const {s,tube,rod} of kit.struts){
      const p=new V(s*low[0],low[1],low[2]),d=held(s*high[0],a).sub(p),l=d.length();
      d.divideScalar(l);lay(tube,p,d,0,Math.min(.37,l-.03));lay(rod,p,d,.05,l);
    }
  }
};
function joinParts(list,shade){
  let n=0,m=0;for(const s of list){n+=s.pos.length/3;m+=s.index.length}
  const pos=new Float32Array(n*3),nor=new Float32Array(n*3),uv=new Float32Array(n*2),col=new Float32Array(n*3),idx=new (n>65535?Uint32Array:Uint16Array)(m);
  let a=0,b=0;
  for(const s of list){
    pos.set(s.pos,a*3);nor.set(s.nor,a*3);uv.set(s.uv,a*2);
    for(let i=0;i<s.index.length;i++)idx[b+i]=s.index[i]+a;
    a+=s.pos.length/3;b+=s.index.length;
  }
  a=0;
  for(const s of list)for(const end=a+s.pos.length/3;a<end;a++)col.fill(shade(pos[a*3+1],s.group),a*3,a*3+3);
  const g=new T.BufferGeometry();
  for(const [k,v,w] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['color',col,3]])g.setAttribute(k,new T.BufferAttribute(v,w));
  g.setIndex(new T.BufferAttribute(idx,1));return g;
}

// The inspection camera. It circles a component in car space and stays clear
// of the bodywork and the raised panel. Yaw 0 looks at the bay from outside.
const engineView={
  on:false,blend:0,part:'',yaw:.5,tilt:.7,zoom:1,reach:1.9,centre:new V(0,.74,-1.45),
  // 1 for an engine in front. -1 stands the camera behind the car.
  get face(){return engineBay.bay?.view.facing||1},
  goal:{yaw:.5,tilt:.7,zoom:1,reach:1.9,centre:new V(0,.74,-1.45)},
  enter(){
    this.on=true;this.reset();
    if(!this.blend){for(const k of ['yaw','tilt','zoom','reach'])this[k]=this.goal[k];this.centre.copy(this.goal.centre)}
  },
  leave(now=false){this.on=false;const faded=this.part;this.part='';if(faded&&engineBay.kit)engineBay.assemble();if(now)this.blend=0},
  reset(){
    const {centre,reach,yaw=.5,tilt=.7}=engineBay.bay?.view||{centre:[0,.74,-1.45],reach:1.9};
    this.part='';Object.assign(this.goal,{yaw,tilt,zoom:1,reach});this.goal.centre.fromArray(centre);
  },
  // Centre on one part. Paired parts use the one nearest the camera.
  look(k){
    const again=this.part===k;this.part=k;
    if(!again&&engineBay.kit)engineBay.assemble();
    const groups=new Set(partGroupsInView(vehicles[model.id],model.build,k));
    if(!groups.size||!coachBodies.has(model.id+'-bay')){this.reset();this.part=k;return}
    const {pairs=[],view:{reach}}=engineBay.bay;
    const side=this.goal.yaw*this.face<0?-1:1,box=new T.Box3(),whole=new T.Box3(),p=new V();
    for(const s of coachBodies.pick(model.id+'-bay',0,g=>groups.has(g)))for(let i=0;i<s.pos.length;i+=3){
      p.fromArray(s.pos,i);whole.expandByPoint(p);if(p.x*side>.06)box.expandByPoint(p);
    }
    const b=pairs.includes(slotOf([...groups][0]))&&!box.isEmpty()?box:whole,size=b.getSize(p).length();
    b.getCenter(this.goal.centre);this.goal.reach=clamp(size*2.2,.85,reach);
    if(again)return;      // Another option of the same part keeps the driver's angle.
    Object.assign(this.goal,{yaw:clamp(this.goal.centre.x*this.face*1.1,-.7,.7)||.35,tilt:this.goal.centre.y<.6?1.02:.78,zoom:1});
    if(seenThrough(vehicles[model.id],model.build,k))Object.assign(this.goal,{yaw:.5,tilt:.22});   // From behind, through the bumper.
  },
  drag(dx,dy){
    const g=this.goal;
    g.yaw=clamp(g.yaw+dx*.007,-1.9,1.9);g.tilt=clamp(g.tilt+dy*.005,.1,1.25);
  },
  wheel(n){this.goal.zoom=clamp(this.goal.zoom*Math.exp(n*.12),.62,2.4)},
  step(dt){
    const k=1-Math.exp(-dt*9),g=this.goal;
    for(const v of ['yaw','tilt','zoom','reach'])this[v]=Math.abs(this[v]-g[v])<1e-4?g[v]:mix(this[v],g[v],k);
    if(this.centre.distanceToSquared(g.centre)>1e-8)this.centre.lerp(g.centre,k);else this.centre.copy(g.centre);
    const to=+this.on;
    this.blend=to?Math.min(1,this.blend+dt/.95):Math.max(0,this.blend-dt/.75);
  },
  get settled(){
    const g=this.goal;
    return this.blend===+this.on&&['yaw','tilt','zoom','reach'].every(v=>this[v]===g[v])&&this.centre.equals(g.centre);
  },
  // Camera position in car space.
  spot(out,yaw=this.yaw,tilt=this.tilt,d=this.reach/this.zoom){
    const c=Math.cos(tilt)*d*this.face;
    out.set(Math.sin(yaw)*c,Math.sin(tilt)*d,-Math.cos(yaw)*c).add(this.centre);
    return this.clear(out);
  },
  clear(p){
    const f=this.face,w=model.width/2+.12,l=model.length/2+.12,a=engineBay.angle()*f;
    p.y=Math.max(p.y,Math.abs(p.x)<w&&Math.abs(p.z)<l?engineBay.bay?.view.deck||1.06:.24);
    if(a>.05&&engineBay.head){
      // Stay on the engine side of the raised panel.
      const [y,z]=engineBay.head.pivot,top=y+1.4*Math.sin(a)+.1,limit=z*f-(p.y-y)/Math.tan(a)-.16;
      if(Math.abs(p.x)<.98&&p.y<top&&p.z*f>limit)p.z=limit*f;
    }
    return p;
  },
  // Move a camera from its usual place to the inspection. Travel goes round
  // the car, never through it.
  apply(cam,at,fov){
    if(!this.blend)return;
    const t=smooth(this.blend),p=this.spot(eye);
    offset.copy(cam.position);at.worldToLocal(offset);
    const a0=Math.atan2(offset.x,-offset.z),r0=Math.hypot(offset.x,offset.z),a1=Math.atan2(p.x,-p.z),r1=Math.hypot(p.x,p.z);
    const turn=smooth(clamp(this.blend*1.25,0,1)),near=smooth(clamp(this.blend*1.35-.35,0,1));
    const a=a0+Math.atan2(Math.sin(a1-a0),Math.cos(a1-a0))*turn,r=mix(r0,r1,near);
    // Keep looking at the car on the way: from its present aim to the part.
    cam.getWorldDirection(aim);bayFrom.copy(at.position).sub(cam.position);
    aim.multiplyScalar(Math.max(1,bayFrom.dot(aim))).add(cam.position);at.worldToLocal(aim);aim.lerp(this.centre,t);
    cam.position.set(Math.sin(a)*r,mix(offset.y,p.y,t),-Math.cos(a)*r);at.localToWorld(cam.position);
    at.localToWorld(aim);cam.up.copy(upAxis);cam.lookAt(aim);
    cam.fov=mix(cam.fov,fov,t);cam.updateProjectionMatrix();
  }
};
const bayFrom=new V();
