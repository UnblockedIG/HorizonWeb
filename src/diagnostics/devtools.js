// Optional tools behind the ` key. Nothing here runs or allocates until opened.
// World changes need Sandbox. There is no credit control, and saves are read only.
const tools={
  live:false,box:null,shown:{},next:0,
  allowed(){return !journey.career&&!race},
  build(){
    const box=this.box=document.createElement('div');box.id='tools';box.setAttribute('role','region');box.setAttribute('aria-label','Developer tools');
    const head=workElement(box,'div','','toolHead');workElement(head,'strong','Developer tools');
    workButton(head,'Close',()=>this.toggle());
    this.note=workElement(box,'p');
    const group=title=>{const g=workElement(box,'fieldset');workElement(g,'legend',title);return g};
    const pick=(parent,label,options,fn)=>{
      const s=workElement(workElement(parent,'label',label),'select');
      s.add(new Option('Choose',''));for(const [v,t] of options)s.add(new Option(t,v));
      s.onchange=()=>{const v=s.value;s.selectedIndex=0;s.blur();if(v!=='')fn(v)};return s;
    };
    const mirror=(parent,label,id)=>{
      const real=$(id),copy=real.cloneNode(true);copy.removeAttribute('id');copy.value=real.value;
      workElement(parent,'label',label).append(copy);
      copy.oninput=()=>{real.value=copy.value;settings(id);save()};copy.onchange=()=>copy.blur();
      this.mirrors.push([copy,real]);
    };
    this.mirrors=[];
    const view=group('Show');
    for(const [k,label] of [['chunks','World chunks'],['collision','Collision shapes'],['ai','Traffic and rival paths']]){
      const c=workElement(workElement(view,'label',label),'input');c.type='checkbox';
      c.onchange=()=>{this.shown[k]=c.checked;if(!c.checked&&this.lines?.[k])this.lines[k].visible=false;c.blur();this.next=0};
    }
    for(const [id,label] of [['stats','Performance overlay'],['debug','Vehicle telemetry']]){
      const c=workElement(workElement(view,'label',label),'input');c.type='checkbox';c.checked=$(id).checked;
      c.onchange=()=>{$(id).checked=c.checked;settings(id);save();c.blur()};this.mirrors.push([c,$(id)]);
    }
    const sandbox=this.world=group('Sandbox world');
    pick(sandbox,'Vehicle',lineup.map(p=>[p.id,p.name]),id=>this.vehicle(id));
    pick(sandbox,'Event',eventList.map(e=>[e.id,e.type+' · '+e.name]),id=>{
      const e=eventList.find(e=>e.id===id);
      const locked=eligible(e,selectedVehicle,journey.data);
      if(locked)notice(locked);else startRace(e);
    });
    pick(sandbox,'Travel to',Object.keys(starts).map(k=>[k,k[0].toUpperCase()+k.slice(1)]).concat(eventList.map(e=>['event:'+e.id,'Start of '+e.name])),v=>{
      if(!v.startsWith('event:'))return travel(v);
      const e=eventList.find(e=>e.id===v.slice(6));reset(racePose(e,0));driveTime=0;play();
    });
    // Any place of a streamed map. The car lands on the nearest road, once the
    // ground there is loaded.
    if(world.chunks){
      const spot=workElement(workElement(sandbox,'label','Go to'),'input');spot.placeholder=world.projection?'x, z or latitude, longitude':'x, z in metres';
      spot.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){spot.blur();this.jump(spot.value)}};
    }
    for(const [label,id] of [['Weather','front'],['Season','season'],['Time','hour'],['Time speed','clockRate'],['Traffic','trafficDensity'],['People','peopleDensity']])mirror(sandbox,label,id);
    const more=group('Inspect');
    workButton(more,'Benchmarks',()=>{if(state==='drive')pause();show('settings');openTab('bench')});
    workButton(more,'Save data',()=>this.saves());
    // Engine tests on made-up cities. They cannot save, so nothing is at risk.
    if(!window.onlyMap){
      const cities=[8,16,32].flatMap(k=>[['stress&size='+k,'Test city, '+k+' km'],['stress&size='+k+'&at=far','Test city, '+k+' km, far corner']]).concat([['stress&density=peak','Test city, 8 km, peak density'],['stress&size=32&at=far&density=peak','Test city, 32 km, far corner, peak density']]);
      pick(more,'Test map',[...world.scratch?[['caledon','Back to Caledon']]:[],...cities],v=>{location.search='?map='+v});
    }
    this.read=workElement(box,'pre');
    // Overlays and problem reports for maps read from packs, in a file of their
    // own that loads only now.
    if(world.source?.pack){
      const node=document.createElement('script');node.src='src/diagnostics/map-tools.js';
      node.onload=()=>mapTools.attach(box,this);document.head.append(node);
    }
    document.body.append(box);
  },
  toggle(){
    if(!this.box)this.build();
    this.live=!this.live;this.box.hidden=!this.live;this.next=0;
    if(this.group)this.group.visible=this.live;
    if(this.live)this.frame(performance.now());else window.mapTools?.off();
  },
  async jump(text){
    const [a,b]=text.split(/[,\s]+/).filter(Boolean).map(Number);
    if(!Number.isFinite(a+b))return notice('Write two numbers, such as 2680, -320 or 35.671, 139.765.');
    const earth=world.projection&&Math.abs(a-world.projection.lat)<1&&Math.abs(b-world.projection.lon)<1,p=earth?world.projection.toMap(a,b):{x:a,z:b};
    if(!regionAt(p.x,p.z))return notice('That place is outside the map.');
    if(!this.allowed())return;
    state='travel';$('loading').hidden=false;$('bootText').textContent='Travelling';
    await world.prepare(p,f=>$('bootBar').value=f);
    const road=chunkLand.recover(p.x,p.z);$('loading').hidden=true;arrive({...road,offset:-road.offset});
  },
  async vehicle(id){
    await packs.load(id,3);
    if(!this.allowed())return;
    const parked={x:sim.x,z:sim.z,deckY:sim.y,a:sim.a,offset:0};
    selectedVehicle=installedCar(vehicles[id]);fitCar(selectedVehicle);reflections.bindMaterials();
    sim=new Drive(selectedVehicle);reset(parked);timer.reset();timer.epoch=null;trails.clear();settings();selectedBadge();
    if(state==='drive')play();
  },
  saves(){
    if(state==='drive')pause();
    page('Save data','Read only',true);
    for(const [name,key] of [['Career',journey.key],['Previous career',journey.key+'.previous'],['Sandbox events',journey.sandboxKey],['Settings','horizon.settings']]){
      const raw=journey.read(key);workElement(sheet,'h3',name+(raw?'   ·   '+(raw.length/1024).toFixed(1)+' KB':''));
      let text='Empty';
      if(raw)try{text=JSON.stringify(JSON.parse(raw),null,1)}catch{text='Damaged: '+raw.slice(0,400)}
      workElement(sheet,'pre',text).className='saveDump';
    }
  },
  line(name,points,color){
    if(!this.group){
      this.group=new T.Group();scene.add(this.group);reflections.hidden.push(this.group);this.lines={};
    }
    let l=this.lines[name];
    if(!l){
      l=this.lines[name]=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color,depthTest:false,transparent:true,fog:false}));
      l.frustumCulled=false;l.renderOrder=60;this.group.add(l);
    }
    l.geometry.dispose();l.geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3));
    l.visible=points.length>0;
  },
  frame(now){
    if(now<this.next)return;
    this.next=now+(this.shown.ai?100:400);
    this.world.disabled=!this.allowed();
    this.note.textContent=journey.career?'Career: viewing only. World controls need Sandbox.':race?'World controls return after the event.':'Sandbox: changes never touch a career.';
    for(const [copy,real] of this.mirrors)if(document.activeElement!==copy){copy.value=real.value;copy.checked=real.checked}
    const info=renderer.info,cars=living.traffic.cars,heap=performance.memory;
    const rows=['Position   '+sim.x.toFixed(1)+', '+sim.z.toFixed(1)+'   '+district(sim.x,sim.z),
      'Chunks     '+stream.active.size+' active, '+stream.queue.length+' queued, '+stream.pool.length+' pooled',
      'Opened     '+stream.opened+', released '+stream.released,
      'GPU data   '+info.memory.geometries+' geometries, '+info.memory.textures+' textures, '+info.programs.length+' programs',
      'Heap       '+(heap?(heap.usedJSHeapSize/1048576).toFixed(0)+' MB':'not reported by this browser'),
      'Traffic    '+cars.length+' cars, '+living.traffic.pool.length+' pooled'];
    if(world.chunks)rows.splice(3,0,'Streamed   '+(stream.bytes/1048576).toFixed(1)+' MB now, '+(stream.uploaded/1048576).toFixed(0)+' MB in all, '+stream.late+' late, '+chunkLand.stalls+' waits');
    const list=race?race.bots:cars.slice().sort((a,b)=>Math.hypot(a.x-sim.x,a.z-sim.z)-Math.hypot(b.x-sim.x,b.z-sim.z)).slice(0,6);
    for(const b of list)rows.push((race?b.name:'Car').slice(0,10).padEnd(11)+(b.speed*3.6).toFixed(0).padStart(3)+' km/h   '+
      Math.hypot(b.x-sim.x,b.z-sim.z).toFixed(0).padStart(3)+' m'+(race?'   '+b.car.name:'')+(b.blocked?'   waiting':b.braking?'   braking':''));
    this.read.textContent=rows.join('\n');window.mapTools?.frame();
    if(this.shown.chunks){
      const p=[],y=sim.y+.6;
      for(const t of stream.active.values())if(Math.hypot(t.x-sim.x,t.z-sim.z)<900){
        if(t.size&&!t.group?.visible)continue;             // Squares standing by below finer ones.
        const X=t.x+(t.size||tileSize),Z=t.z+(t.size||tileSize);
        p.push(t.x,y,t.z,X,y,t.z, t.x,y,t.z,t.x,y,Z, X,y,Z,X,y,t.z, X,y,Z,t.x,y,Z);
        if(t.objects)p.push(t.x,y,t.z,X,y,Z);
      }
      this.line('chunks',p,0x6fe9d4);
    }
    if(this.shown.collision){
      const p=[],seen=new Set();
      if(world.chunks)for(const c of chunkLand.around(sim.x,sim.z)){
        const w=c.index.walls;
        for(let o=0;o<w.length;o+=7){
          const x=c.x+w[o],z=c.z+w[o+1];if(Math.hypot(x-sim.x,z-sim.z)>70)continue;
          for(const y of [Math.max(w[o+4],sim.y-6),Math.min(w[o+5],sim.y+8)])p.push(x,y,z,x+w[o+2],y,z+w[o+3]);
        }
      }
      for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)for(const o of barriers.get(key(sim.x+i*12,sim.z+j*12))||[])seen.add(o);
      for(const o of seen)for(const y of [(o.y??sim.y)+.2,(o.y??sim.y)+1.4])for(let k=0;k<12;k++)for(const n of [k,k+1])
        p.push(o.x+Math.cos(n*tau/12)*o.r,y,o.z+Math.sin(n*tau/12)*o.r);
      const block=(x,z,w,d,a,y)=>{
        const c=Math.cos(a),s=Math.sin(a),q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+u*w*c-v*d*s,z+u*w*s+v*d*c]);
        q.forEach((m,k)=>{const n=q[(k+1)%4];p.push(m[0],y,m[1],n[0],y,n[1])});
      };
      for(const z of world.precincts)if(Math.hypot(z.x-sim.x,z.z-sim.z)<150)block(z.x,z.z,z.w/2,z.d/2,0,sim.y+.4);
      for(const b of [sim,...race?race.bots:cars])if(Math.hypot(b.x-sim.x,b.z-sim.z)<90)
        block(b.x,b.z,(b.spec?.width||1.86)/2,(b.spec?.length||4.4)/2,b.a,sim.y+.5);
      this.line('collision',p,0xff7a45);
    }
    if(this.shown.ai){
      const go=[],slow=[];
      for(const b of race?race.bots:cars){
        const l=2+b.speed*1.2,y=deck(b.x,b.z,sim.y)+.9;
        (b.blocked||b.braking?slow:go).push(b.x,y,b.z,b.x+Math.sin(b.a)*l,y,b.z-Math.cos(b.a)*l, b.x,y,b.z,b.x,y+2,b.z);
      }
      this.line('ai',go,0x9cf07c);this.line('aiSlow',slow,0xff4040);
    }else if(this.lines?.aiSlow)this.lines.aiSlow.visible=false;
  }
};
