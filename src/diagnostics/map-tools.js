// Inspection of a surveyed map: overlays of its data, and a report of the place
// where the player sees a problem. The page loads this file the first time the
// developer tools open on such a map, so play never pays for it.
window.mapTools={
  shown:{},made:{},squares:new Map(),labels:new Map(),group:null,ways:null,faults:null,key:'horizon.mapReports',
  kinds:[['centre','Street middle lines',0x5ad1ff],['ids','Street numbers',0x5ad1ff],['heights','Road heights',0xffe08a],['paint','Painted lines',0xffffff],['graph','Links between lanes',0x9cf07c],
    ['walls','Walls the car hits',0xff7a45],['squares','Map squares',0x6fe9d4],['blocks','Building outlines',0xd79bff],['decks','Bridges and tunnels',0xff5fa8],['faults','Problems found by the checks',0xff3030]],
  attach(box,tools){
    this.tools=tools;
    const g=workElement(box,'fieldset');workElement(g,'legend','Map inspection');box.insertBefore(g,tools.read);
    for(const [k,label] of this.kinds){
      const c=workElement(workElement(g,'label',label),'input');c.type='checkbox';c.dataset.overlay=k;
      c.onchange=()=>{this.shown[k]=c.checked;c.blur();if(!c.checked)this.hide(k);this.at=null;tools.next=0};
    }
    const r=workElement(box,'fieldset');workElement(r,'legend','Report a map problem');box.insertBefore(r,g);
    this.note=workElement(r,'input');this.note.placeholder='What is wrong here? (optional)';this.note.maxLength=300;this.note.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')this.report()};
    workButton(r,'Report this place',()=>this.report());workButton(r,'Copy all reports',()=>this.copy(this.saved().map(x=>x.text).join('\n\n')));
    this.text=workElement(r,'textarea');this.text.readOnly=true;this.text.hidden=true;this.text.rows=12;this.text.onkeydown=e=>e.stopPropagation();
  },
  saved(){try{const l=JSON.parse(localStorage.getItem(this.key));return Array.isArray(l)?l:[]}catch{return []}},
  // OSM numbers of the street parts, for reports and labels.
  async way(id){
    this.ways??=(async()=>{const t=await chunkFiles.get(world.source.graph.replace('graph.js','ways.js'));return t?new Uint32Array(await this.unpack(t)):null})();
    return (await this.ways)?.[id-1]||null;
  },
  async unpack(text){return new Response(new Blob([Uint8Array.from(atob(text),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()},
  nearest(x,z,y){
    let best=60*60,found=null;
    for(const c of chunkLand.around(x,z)){
      const {segs}=c.index;
      for(let o=0;o<segs.length;o+=9){
        const dx=segs[o+3],dz=segs[o+5],u=x-c.x-segs[o],v=z-c.z-segs[o+2],t=clamp((u*dx+v*dz)/(dx*dx+dz*dz||1),0,1),h=segs[o+1]+t*segs[o+4]-y,d=(u-t*dx)**2+(v-t*dz)**2+h*h*4;
        if(d<best){best=d;found={road:c.data.roads[segs[o+8]],height:h+y,grade:segs[o+4]/(Math.hypot(dx,dz)||1)*100,away:Math.hypot(u-t*dx,v-t*dz)}}
      }
    }
    return found;
  },
  async describe(note=''){
    const n=v=>+v.toFixed(2),s=sim,near=this.nearest(s.x,s.z,s.y),on=chunkLand.surface(s.x,s.z,s.y+.5,{}),earth=world.projection.toEarth(s.x,s.z),i=Math.floor(s.x/chunkLand.tile),j=Math.floor(s.z/chunkLand.tile);
    const r=near?.road,kinds=['','lane or service road','side street','main street','expressway ramp','expressway'],way=r?await this.way(r.id):null,name=chunkLand.nearName(s.x,s.z,s.y),names=mapData[world.id].names;
    const drawn=[...stream.active.values()].find(t=>t.level===0&&t.i===i&&t.j===j),fault=(await this.list()).map(f=>({f,d:Math.hypot(f[2]-s.x,f[3]-s.z)})).filter(q=>q.d<25).sort((a,b)=>a.d-b.d).slice(0,3);
    const dir=new T.Vector3();camera.getWorldDirection(dir);
    return ['HorizonWeb map problem report',
      'Note          '+(note||'(none)'),
      'Map           '+world.id+' ('+world.status+'), game '+(release.version+' '+release.label),
      'Place         x '+n(s.x)+', z '+n(s.z)+', height '+n(s.y)+' m',
      'Earth         '+earth.lat.toFixed(6)+', '+earth.lon.toFixed(6),
      'District      '+world.district(s.x,s.z),
      'Nearest road  '+(r?'part '+r.id+', OSM way '+(way||'unknown')+', '+(names[name-1]?.[0]||'no name')+', '+kinds[r.cls]+', level '+r.level+', '+n(near.away)+' m from its middle, height '+n(near.height)+', slope '+n(near.grade)+' %':'none within 60 m'),
      'Under the car '+(on.road?(on.road.level?'raised or sunken road, level '+on.road.level:'street level, surface '+(on.kind||0)):'no road')+', height '+n(on.y),
      'Car           '+selectedVehicle.id+', heading '+n((s.a*180/Math.PI%360+360)%360)+' deg, '+n(Math.abs(s.speed??s.u)*3.6)+' km/h',
      'Camera        x '+n(camera.position.x)+', y '+n(camera.position.y)+', z '+n(camera.position.z)+', looking '+[dir.x,dir.y,dir.z].map(n).join(' ')+', view '+view,
      'Map square    '+i+','+j+' ('+(drawn?.state||'not loaded')+'), pack '+(i>>2)+'_'+(j>>2)+'.js, '+stream.active.size+' active, '+stream.queue.length+' waiting',
      'Known here    '+(fault.map(q=>q.f[1]+' '+q.f[0]+' at '+n(q.d)+' m').join('; ')||'nothing in the check report'),
      'Graphics      '+Object.entries(graphics).filter(([,v])=>typeof v!=='object'&&typeof v!=='function').map(([k,v])=>k+' '+v).join(', '),
      'Screen        '+canvas.width+' x '+canvas.height+', hour '+n(graphics.clock)+', weather '+$('front').selectedOptions?.[0]?.text,
      'Date          '+new Date().toISOString()].join('\n');
  },
  async report(){
    const text=await this.describe(this.note.value.trim()),all=this.saved();all.push({x:sim.x,z:sim.z,text});this.note.value='';this.note.blur();
    try{localStorage.setItem(this.key,JSON.stringify(all.slice(-50)))}catch{}
    this.text.hidden=false;this.text.value=text;await this.copy(text);return text;
  },
  async copy(text){
    if(!text)return notice('There are no reports yet.');
    let ok=false;try{await navigator.clipboard.writeText(text);ok=true}catch{this.text.hidden=false;this.text.value=text;this.text.select();try{ok=document.execCommand('copy')}catch{}this.text.blur()}
    notice(ok?'Report copied. Paste it into the chat.':'Select the text in the tools panel to copy it.');
  },
  async list(){
    this.faults??=(async()=>{const t=await chunkFiles.get(world.source.graph.replace('graph.js','faults.js'));return t?JSON.parse(new TextDecoder().decode(await this.unpack(t))):[]})();
    return this.faults;
  },
  hide(k){const m=this.made[k];if(m)m.visible=false;for(const [n,l] of [...this.labels])if(n.startsWith(k))this.drop(n,l)},
  drop(n,l){this.labels.delete(n);l.removeFromParent();l.material.map.dispose();l.material.dispose()},
  draw(k,points){
    if(!this.group){this.group=new T.Group();scene.add(this.group);reflections.hidden.push(this.group)}
    let l=this.made[k];
    if(!l){l=this.made[k]=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:this.kinds.find(q=>q[0]===k)[2],depthTest:false,transparent:true,opacity:.9,fog:false}));l.frustumCulled=false;l.renderOrder=61;this.group.add(l)}
    l.geometry.dispose();l.geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3));l.visible=points.length>0;
  },
  label(n,text,x,y,z,color){
    let l=this.labels.get(n);
    if(!l){
      const c=document.createElement('canvas'),g=c.getContext('2d');g.font='28px monospace';c.width=Math.ceil(g.measureText(text).width)+12;c.height=36;g.font='28px monospace';g.fillStyle='#0b1219d0';g.fillRect(0,0,c.width,36);g.fillStyle=color;g.fillText(text,6,27);
      const map=new T.CanvasTexture(c);l=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,transparent:true,fog:false,toneMapped:false,sizeAttenuation:false}));l.scale.set(c.width/36*.028,.028,1);l.renderOrder=62;this.group.add(l);this.labels.set(n,l);
    }
    l.position.set(x,y,z);l.used=this.round;
  },
  // Full data of one square. The game keeps only what driving needs.
  async square(i,j){
    const key=i+','+j,old=this.squares.get(key);if(old!==undefined){this.squares.delete(key);this.squares.set(key,old);return old}
    const path=world.source.pack(i>>2,j>>2),text=path&&await chunkFiles.get(path);let d=null;
    if(text){
      const b=await this.unpack(text),v=new DataView(b);
      for(let k=0;k<v.getUint32(0,true);k++){const a=4+k*16;if(v.getInt32(a,true)===i&&v.getInt32(a+4,true)===j){const o=v.getUint32(a+8,true);d=chunkTools.decode(b.slice(o,o+v.getUint32(a+12,true)))}}
    }
    this.squares.set(key,d);while(this.squares.size>9)this.squares.delete(this.squares.keys().next().value);return d;
  },
  off(){if(this.group)this.group.visible=false},
  // Called a few times a second, only while the panel is open.
  async frame(){
    if(this.busy)return;const on=this.kinds.some(([k])=>this.shown[k]);if(!on){this.off();return}
    if(this.at&&Math.hypot(this.at[0]-sim.x,this.at[1]-sim.z)<6&&this.at[2]===chunkLand.version){if(this.group)this.group.visible=true;return}
    this.busy=true;
    try{
      this.at=[sim.x,sim.z,chunkLand.version];this.round=(this.round||0)+1;
      const {x:X,z:Z}=sim,tile=chunkLand.tile,reach=150,near=(x,z)=>Math.abs(x-X)<reach&&Math.abs(z-Z)<reach,s=this.shown,P={},put=(k,...v)=>(P[k]??=[]).push(...v),chunks=chunkLand.around(X,Z).slice();
      this.draw('squares',[]);this.group.visible=true;
      for(const c of chunks){
        if(s.squares){const h=tile/2,y=sim.y+.4;for(const [a,b,e,f] of [[-h,-h,h,-h],[h,-h,h,h],[h,h,-h,h],[-h,h,-h,-h]])put('squares',c.x+a,y,c.z+b,c.x+e,y,c.z+f,c.x+a,y-15,c.z+b,c.x+a,y+15,c.z+b)}
        if(s.centre||s.ids||s.heights)for(const r of c.data.roads){
          const p=r.pts;if(s.centre)for(let k=0;k+5<p.length;k+=3)if(near(c.x+p[k],c.z+p[k+2]))put('centre',c.x+p[k],p[k+1]+.3,c.z+p[k+2],c.x+p[k+3],p[k+4]+.3,c.z+p[k+5]);
          const m=(p.length/6|0)*3,x=c.x+p[m],z=c.z+p[m+2];
          if(s.ids&&Math.hypot(x-X,z-Z)<110)this.label('ids'+r.id,'#'+r.id+(r.level?' L'+r.level:''),x,p[m+1]+1.6,z,'#5ad1ff');
          if(s.heights)for(const o of [0,p.length-3]){const u=c.x+p[o],w=c.z+p[o+2];if(Math.hypot(u-X,w-Z)<90)this.label('heights'+r.id+'/'+o,p[o+1].toFixed(2),u,p[o+1]+.9,w,'#ffe08a')}
        }
        if(s.walls){const w=c.index.walls;for(let o=0;o<w.length;o+=7){const x=c.x+w[o],z=c.z+w[o+1];if(!near(x,z))continue;for(const y of [Math.max(w[o+4],sim.y-8),Math.min(w[o+5],sim.y+12)])put('walls',x,y,z,x+w[o+2],y,z+w[o+3])}}
      }
      if(s.graph)for(const l of chunkLanes.lanes){
        const a=l.points[0],b=l.points.at(-1);if(!near(a.x,a.z)&&!near(b.x,b.z))continue;
        for(let k=1;k<l.points.length;k++){const p=l.points[k-1],q=l.points[k];put('graph',p.x,p.y+.35,p.z,q.x,q.y+.35,q.z)}
        // An arrow in the direction of travel, then the ways on.
        const m=l.points[l.points.length>>1];for(const t of [2.6,-2.6])put('graph',m.x,m.y+.35,m.z,m.x-Math.sin(m.a+t*.2)*2,m.y+.35,m.z+Math.cos(m.a+t*.2)*2);
        for(const n of l.next)for(let k=1;k<n.points.length;k++){const p=n.points[k-1],q=n.points[k];put('graph',p.x,p.y+.35,p.z,q.x,q.y+.35,q.z)}
      }
      if(s.paint||s.blocks||s.decks){
        const list=await Promise.all(chunks.map(c=>this.square(c.i,c.j)));
        list.forEach((d,n)=>{
          const c=chunks[n];if(!d)return;
          if(s.paint)for(const m of d.marks)for(let k=1;k<m.pts.length;k++){const [a,b]=[m.pts[k-1],m.pts[k]];if(near(c.x+a[0],c.z+a[1]))put('paint',c.x+a[0],(a[2]??chunkTools.terrainAt(d,a[0],a[1]))+.08,c.z+a[1],c.x+b[0],(b[2]??chunkTools.terrainAt(d,b[0],b[1]))+.08,c.z+b[1])}
          if(s.blocks)for(const b of d.buildings){const p=b.pts;if(!near(c.x+p[0],c.z+p[1]))continue;for(let k=0;k<p.length;k+=2){const q=(k+2)%p.length;for(const y of [b.base+.3,b.base+b.height])put('blocks',c.x+p[k],y,c.z+p[k+1],c.x+p[q],y,c.z+p[q+1])}}
          if(s.decks)for(const o of d.decks)for(let k=1;k<o.line.length;k++){const a=o.line[k-1],b=o.line[k];if(!near(c.x+a.x,c.z+a.z))continue;for(const e of [-1,1]){const f=p=>[c.x+p.x+p.nx*e*(e<0?p.l:p.r),p.y+.1,c.z+p.z+p.nz*e*(e<0?p.l:p.r)];put('decks',...f(a),...f(b))}}
        });
      }
      if(s.faults)for(const f of await this.list())if(near(f[2],f[3])){const [k,sev,x,z,y]=f,small=sev==='small',h=small?1.2:9;put('faults',x,y,z,x,y+h,z,x-1.5,y+.3,z,x+1.5,y+.3,z,x,y+.3,z-1.5,x,y+.3,z+1.5);if(!small)this.label('faults'+x+'/'+z+k,sev+': '+k,x,y+9.5,z,'#ff7070')}      // Small ones get a low cross without words, or they would hide the rest.
      for(const [k] of this.kinds)if(s[k]&&P[k])this.draw(k,P[k]);else if(this.made[k])this.made[k].visible=false;
      for(const [n,l] of [...this.labels])if(l.used!==this.round)this.drop(n,l);
    }finally{this.busy=false}
  }
};
