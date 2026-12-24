// Streaming and drawing of a chunked map: a quadtree of squares around the
// car. Level 0 is one chunk in full detail. Each level above covers twice the
// width with plain volumes. A coarse square stays loaded below its detailed
// ones, so it can take over at once, and it is shown until all four are ready.
// Meshes arrive from a worker as typed arrays. Their upload is rationed.
const chunkLook=world.chunks?(()=>{
  const night={value:0};
  // Windows come from the wall's metre coordinates, so a tower costs no more
  // triangles than a shed. They fade to their average before they can shimmer.
  const mass=diffuse(0xffffff,{vertexColors:true});
  mass.customProgramCacheKey=()=>'chunk-facade';
  mass.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{skyState,skyGlow:{value:haze}});
    s.vertexShader='attribute vec4 more;varying vec4 vMore;varying vec3 vWall;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vMore=more;vWall=vec3(uv,normal.y);`);
    s.fragmentShader='uniform vec3 skyState,skyGlow;varying vec4 vMore;varying vec3 vWall;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float pane=0.,lamp=0.;vec3 lampTint=vec3(1.,.74,.44);
      if(vWall.z<.5&&vMore.x<8.5){
        float kind=floor(vMore.x+.5),seed=vMore.y/255.;
        float storey=kind<.5?2.75:kind<1.5?2.9:kind<2.5?3.7:3.4;
        float bay=kind<.5?3.6:kind<1.5?3.2+seed:kind<2.5?1.5+seed*1.6:2.6+seed;
        vec2 open=kind<.5?vec2(.36,.42):kind<1.5?vec2(.62,.6):kind<2.5?vec2(.86,.62):vec2(.7,.5);
        vec2 at=vec2(vWall.x/bay,vWall.y/storey),spread=fwidth(at),room=floor(at);
        if(kind>1.5&&vWall.y<storey)open=vec2(.92,.74);
        vec2 edge=smoothstep(open*.5+spread*.6,open*.5-spread*.6,abs(fract(at)-vec2(.5,.52)));
        float far=smoothstep(.35,.95,max(spread.x,spread.y)),inside=step(0.,vWall.y)*step(vWall.y,vMore.z-.7);
        float average=open.x*open.y;
        pane=mix(edge.x*edge.y,average,far)*inside;
        float dice=fract(sin(dot(room+seed*91.,vec2(12.9898,78.233)))*43758.5453);
        float share=kind>1.5&&vWall.y<storey?.9:kind>1.5?.52:.34;
        lamp=mix(edge.x*edge.y*step(dice,share),average*share,far)*inside*skyState.y;
        lampTint=mix(lampTint,vec3(.8,.92,1.),step(.55,fract(dice*7.3+seed))*step(1.5,kind));
        diffuseColor.rgb*=1.-.16*smoothstep(.06,.0,fract(at.y))*(1.-far);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.036,.045)*(.7+.9*dice*(1.-far)),pane*.93);
        // A lit sign above each shop.
        if(kind>2.5&&vWall.y>2.75&&vWall.y<3.45){
          float part=vWall.x/4.4,pick=fract(sin(floor(part)*12.99+seed*78.2)*43758.5);
          vec3 paintwork=pick<.36?vec3(.62,.61,.57):pick<.5?vec3(.42,.06,.05):pick<.63?vec3(.06,.13,.31):pick<.79?vec3(.09,.1,.11):pick<.9?vec3(.6,.42,.09):vec3(.07,.25,.14);
          paintwork=mix(paintwork,vec3(.34,.3,.28),smoothstep(.1,.5,fwidth(part)));
          float board=mix(step(.03,fract(part))*step(fract(part),.97),.94,far);
          diffuseColor.rgb=mix(diffuseColor.rgb*.7,paintwork,board);pane=0.;lamp=.75*skyState.y*board;lampTint=paintwork*1.5+.05;
        }
      }`).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=lamp*lampTint*.95;`).replace('#include <opaque_fragment>',`
      if(pane>0.)outgoingLight+=skyGlow*pane*(.05+.5*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.));
      #include <opaque_fragment>`);
  };
  const body=diffuse(0xffffff,{vertexColors:true}),land=diffuse(0xffffff,{vertexColors:true});
  const glow=new T.MeshBasicMaterial({vertexColors:true});
  // Greens and still water of surveyed squares.
  const grass=diffuse(0xffffff,{vertexColors:true}),water=std(0x31474b,.16,.05);
  if(!world.surveyed)return {night,mass,body,land,glow,grass,water,road:roadSurfaces[1],walk:kerbFinish,paint:roadPaint};
  // Their streets have no single direction, so the asphalt is laid in metres.
  const street=std(0x8f9296,.95,0,{map:roadSurfaces[1].map,side:T.DoubleSide});
  street.onBeforeCompile=s=>{
    s.uniforms.fieldNoise={value:skyTex};
    s.vertexShader='varying vec2 ribbon,ground;\n'+s.vertexShader.replace('#include <begin_vertex>','ribbon=vec2(.5,0.);ground=uv*9.;\n#include <begin_vertex>');
    s.fragmentShader='varying vec2 ribbon,ground;uniform sampler2D fieldNoise;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
      // Two turned copies of the scan hide where it repeats.
      vec3 grit=mix(texture2D(map,vMapUv).rgb,texture2D(map,mat2(.8,.6,-.6,.8)*vMapUv*.43+.37).rgb,.5);
      diffuseColor.rgb*=grit;
      #endif
      // Renewed stretches and years of traffic, in broad soft patches.
      float worn=texture2D(fieldNoise,ground*.0009).r,spots=texture2D(fieldNoise,ground*.011).r,tracks=.6;
      diffuseColor.rgb*=.80+.30*worn+.16*(spots-.5);`);
  };
  scanned(surfaceUV(street,'uv*2.6'),'asphalt_02',{road:true,strength:.34,tint:0xe6e9f0});
  const paving=scanned(surfaceUV(std(0x9c9b98,.96,0,{side:T.DoubleSide}),'uv*vec2(2.,2.)'),'brushed_concrete',{road:true,tint:0xa9b4c4,gain:1.5});
  // Road signs share one picture of letters in one channel. The ground's and the
  // letters' colours come with each plate. Signs throw headlamps back at night.
  const sign=std(0xffffff,.55,0,{vertexColors:true}),sheet=mapData[world.id]?.signs;
  if(sheet){
    const page=sign.map=new T.Texture();page.format=T.RedFormat;page.flipY=false;page.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    page.image=new Image();page.image.onload=()=>{page.needsUpdate=true};page.image.src=sheet.src;
    sign.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{skyState,pageSize:{value:new T.Vector2(sheet.w,sheet.h)}});
      s.vertexShader='attribute vec4 more;varying vec3 vInk;uniform vec2 pageSize;\n'+s.vertexShader.replace('#include <uv_vertex>','vInk=pow(more.rgb/255.,vec3(2.2));vMapUv=uv/pageSize;');
      s.fragmentShader='varying vec3 vInk;uniform vec3 skyState;\n'+s.fragmentShader.replace('#include <map_fragment>','').replace('#include <color_fragment>','diffuseColor.rgb=mix(vColor.rgb,vInk,texture2D(map,vMapUv,-.4).r);')
        .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*skyState.y*.3;');
    };
  }
  return {night,mass,body,land,glow,grass,water,sign,road:street,walk:paving,paint:roadPaint};
})():null;

const chunkStream={
  active:new Map(),pool:[],queue:[],ready:[],opened:0,released:0,buildMs:0,
  x:Infinity,z:Infinity,bytes:0,uploaded:0,late:0,failed:0,cancelled:0,workMs:0,workPeak:0,jobs:0,peakBytes:0,
  // Settings a map may replace through world.streaming: the ration per frame,
  // the widest square, and how far (by terrain setting) squares of one chunk
  // and of twice that reach before a coarser one takes over.
  budget:{bytes:640*1024,ms:2.5},widest:1024,full:[240,300,360,430],plain:[560,680,820,950],
  look:3.2,ahead:230,
  get top(){return Math.max(0,Math.round(Math.log2(this.widest/world.tile)))},
  lead(speed){return clamp(speed*this.look,-80,this.ahead)},
  plan(p,speed,a){
    const reach=Math.min(camera.far,2.18/scene.fog.density)+60,lead=this.lead(speed),top=this.top;
    const u=p.x+Math.sin(a)*lead,v=p.z-Math.cos(a)*lead,wanted=new Set(),q=graphics.terrain??2;
    // A square is divided while anything nearer than this needs finer parts.
    const near=level=>level>1&&world.tile<<level>512?this.plain[q]:this.full[q];
    const visit=(level,i,j)=>{
      const size=world.tile<<level,x=i*size,z=j*size;
      if(!regionAt(x+size/2,z+size/2))return;
      const key=level+'/'+i+'/'+j,old=this.active.get(key);
      const gap=(px,pz)=>Math.hypot(Math.max(x-px,px-x-size,0),Math.max(z-pz,pz-z-size,0));
      const here=gap(p.x,p.z),d=Math.min(here,gap(u,v));
      if(level===top&&d>reach*(old?1.12:1))return;
      const split=level>0&&d<near(level)*(old?.split?1.1:1);
      const t=old||{key,level,i,j,x,z,size,state:'new',fails:0,solids:[],meshes:[],bytes:0};
      if(!old){this.active.set(key,t);this.opened++}
      t.split=split;t.d=d;t.here=here;
      // Ground under and ahead of the car first, then what is in view, then
      // the coarse squares kept below finer ones.
      t.rank=level===0&&here<96?-1e4+here:split?900+d:d+level*40;
      wanted.add(key);
      if(split)for(const [m,n] of [[0,0],[1,0],[0,1],[1,1]])visit(level-1,i*2+m,j*2+n);
    };
    const wide=world.tile<<top;
    for(let i=Math.floor((p.x-reach)/wide)-1;i<=Math.floor((p.x+reach)/wide)+1;i++)
      for(let j=Math.floor((p.z-reach)/wide)-1;j<=Math.floor((p.z+reach)/wide)+1;j++)visit(top,i,j);
    for(const [key,t] of this.active)if(!wanted.has(key))this.close(t);
    this.x=p.x;this.z=p.z;this.heading=a;this.leading=lead;this.far=camera.far;this.quality=graphics.terrain;
    this.sort();this.cover();
  },
  sort(){
    const now=performance.now();
    this.queue=[...this.active.values()].filter(t=>t.state==='new'&&!(t.retry>now)).sort((a,b)=>b.rank-a.rank);
  },
  close(t){
    this.active.delete(t.key);this.released++;
    if(t.state==='asked')this.cancelled++;
    t.state='closed';
    if(t.group){
      for(const m of t.meshes){m.geometry.dispose();m.dispose?.()}
      t.group.clear();scene.remove(t.group);
    }
    this.bytes-=t.bytes;t.bytes=0;if(t.things?.length)chunkProps.changed++;
    if(t.land){chunkLand.remove(t.land);chunkLanes.remove(t.land);world.onChunk?.(t.land,false)}
  },
  // Ask for the most urgent squares. Two at a time keeps the worker busy and
  // leaves the rest free to be dropped or reordered as the car turns.
  pump(){
    const w=this.worker??=new ChunkWorker('chunks');
    if(world.kits&&!w.dressed){w.outfit??=this.dress(w);return}
    while(this.worker.busy<2&&this.queue.length){
      const t=this.queue.pop();if(t.state!=='new')continue;
      t.state='asked';this.jobs++;
      this.fetch(t).then(m=>{
        if(t.state!=='asked')return;                        // Closed while it was made.
        if(m.error){
          t.state='new';t.fails++;this.failed++;
          t.retry=performance.now()+Math.min(20000,400*2**t.fails);
          if(t.fails===1)console.warn('Chunk '+t.key+': '+m.error);
          return;
        }
        this.workMs+=m.ms||0;this.workPeak=Math.max(this.workPeak,m.ms||0);
        if(m.empty){t.state='ready';this.cover();return}
        if(m.land){
          t.land={i:t.i,j:t.j,x:t.x+t.size/2,z:t.z+t.size/2,data:m.land,index:m.contact};
          chunkLand.install(t.land);chunkLanes.add(t.land);world.onChunk?.(t.land,true);
        }
        t.state='loading';t.parts=m.meshes;t.trees=m.trees;t.things=m.things;this.ready.push(t);
      });
    }
  },
  // Street objects come first, so that every square is made with them. If
  // their file is missing, plain posts take their place.
  async dress(worker){
    const head=await (this.models??=chunkProps.load(world.kits));
    const r=head?await worker.ask('kits',{head}):{error:'could not load '+world.kits};
    if(r.error)console.warn('Street objects: '+r.error);
    worker.dressed=true;
  },
  async fetch(t){
    const job={level:t.level,i:t.i,j:t.j},{pack}=world.source;
    const m=await this.worker.ask('tile',job);
    if(!pack||!m.error?.startsWith('No data'))return m;
    const path=pack((t.i<<t.level)>>2,(t.j<<t.level)>>2);
    if(!path)return {empty:true};
    const text=await chunkFiles.get(path);
    if(text===null)return {error:'could not load '+path};
    if(t.state!=='asked')return m;
    return this.worker.ask('tile',{...job,pack:text});
  },
  // Hand an array straight to the graphics card and keep no copy.
  upload(array,size,normalized,index){
    const target=index?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER,buffer=gl.createBuffer();
    gl.bindBuffer(target,buffer);gl.bufferData(target,array,gl.STATIC_DRAW);
    const type=array instanceof Float32Array?gl.FLOAT:array instanceof Int8Array?gl.BYTE:array instanceof Uint8Array?gl.UNSIGNED_BYTE:array instanceof Uint16Array?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT;
    const a=new T.GLBufferAttribute(buffer,type,size,array.BYTES_PER_ELEMENT,array.length/size);
    a.normalized=normalized;return a;
  },
  build(t,part){
    const g=new T.BufferGeometry(),bytes=['pos','nor','uv','col','more','idx'].reduce((n,k)=>n+(part[k]?.byteLength||0),0);
    // Index buffers attach to the bound vertex array. Step out of three's.
    const vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING);gl.bindVertexArray(null);
    g.setAttribute('position',this.upload(part.pos,3));g.setAttribute('normal',this.upload(part.nor,4,true));
    g.setAttribute('uv',this.upload(part.uv,2));
    if(part.col)g.setAttribute('color',this.upload(part.col,4,true));
    if(part.more)g.setAttribute('more',this.upload(part.more,4));
    g.setIndex(this.upload(part.idx,1,false,true));
    gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindVertexArray(vao);
    g.boundingSphere=new T.Sphere(new V(part.sphere[0],part.sphere[1],part.sphere[2]),part.sphere[3]);
    const m=mesh(t.group,g,part.name==='pool'?lightPool:chunkLook[part.name]);
    m.castShadow=!t.level&&(part.name==='mass'||part.name==='body');m.matrixAutoUpdate=false;
    if(part.name==='pool')m.renderOrder=3;
    t.meshes.push(m);t.bytes+=bytes;this.bytes+=bytes;this.uploaded+=bytes;this.peakBytes=Math.max(this.peakBytes,this.bytes);
    return bytes;
  },
  plant(t){
    const list=t.trees,items=[],greens=[0x7d8b41,0x6d7f3d,0x87964c,0x5f7440];
    for(let k=0;k<list.length;k+=5){
      const h=6.2*list[k+3],w=h*.72,c=greens[list[k+4]&3],a=list[k+4];
      for(const turn of [0,1.57])items.push([list[k],list[k+1]+h*.49,list[k+2],w,h,1,a+turn,c]);
    }
    if(!items.length)return;
    const m=batch(plantPlane,treeMaterials[0],items,true);m.computeBoundingSphere();
    t.group.add(m);t.meshes.push(m);t.bytes+=items.length*76;this.bytes+=items.length*76;
  },
  // Upload finished squares, most urgent first, within this frame's ration.
  install(unlimited){
    const start=performance.now();let spent=0;
    this.ready=this.ready.filter(t=>t.state==='loading').sort((a,b)=>b.rank-a.rank);
    while(this.ready.length){
      const t=this.ready.at(-1);
      if(!t.group){t.group=new T.Group();t.group.position.set(t.x+t.size/2,0,t.z+t.size/2);t.group.visible=false;scene.add(t.group)}
      while(t.parts.length){
        if(!unlimited&&spent&&(spent>this.budget.bytes||performance.now()-start>this.budget.ms))return spent;
        spent+=this.build(t,t.parts.pop());
      }
      if(t.trees?.length)this.plant(t);
      t.trees=null;t.state='ready';this.ready.pop();this.changed=true;
    }
    return spent;
  },
  // Show the finest complete set. A square whose parts are still on their way
  // stands in with its own coarse shape.
  cover(){
    chunkProps.changed++;
    const kids=t=>[[0,0],[1,0],[0,1],[1,1]].map(([m,n])=>this.active.get(t.level-1+'/'+(t.i*2+m)+'/'+(t.j*2+n))).filter(Boolean);
    const set=(t,on)=>{if(t.group)t.group.visible=on};
    const hide=t=>{set(t,false);if(t.level)kids(t).forEach(hide)};
    const whole=t=>t.split?kids(t).every(whole)||t.state==='ready':t.state==='ready';
    const show=t=>{
      if(t.split&&(kids(t).every(whole)||t.state!=='ready')){set(t,false);kids(t).forEach(show)}
      else{if(t.level)kids(t).forEach(hide);set(t,t.state==='ready')}
    };
    const top=this.top;for(const t of this.active.values())if(t.level===top)show(t);
  },
  update(p,speed,a){
    const start=performance.now();
    if(this.hold)p=this.hold;
    const moved=Math.hypot(this.x-p.x,this.z-p.z);
    if(moved>16||this.far!==camera.far||this.quality!==graphics.terrain||Math.abs(this.lead(speed)-this.leading)>40||Math.abs(a-this.heading)>.4)this.plan(p,speed,a);
    else if(!this.queue.length&&this.worker?.busy===0)this.sort();       // Retries that are due.
    this.pump();this.install(!!this.hold);
    if(this.changed){this.changed=false;this.cover()}
    if(world.kits)chunkProps.draw(this.active.values());
    if(chunkLook)chunkLook.glow.color.setScalar(.32+1.5*skyState.value.y);
    if(world.surveyed)skyDip.value=Math.max(2,camera.position.y-farGround(p.x,p.z))/600;
    // The car on ground that is not yet drawn in full counts as late.
    if(!this.hold&&(state==='drive'||state==='trial')&&this.active.get('0/'+Math.floor(p.x/world.tile)+'/'+Math.floor(p.z/world.tile))?.group?.visible!==true)this.late++;
    this.buildMs=performance.now()-start;
  },
  get waiting(){let n=0;for(const t of this.active.values())if(t.state!=='ready')n++;return n},
  // Load everything around a point before the car is put there.
  async prepare(p,progress){
    this.hold={x:p.x,z:p.z};this.x=Infinity;
    const began=performance.now(),need=()=>[...this.active.values()].filter(t=>t.state!=='ready'&&!(t.fails>3));
    try{
      do{
        this.update(this.hold,0,p.a||0);
        const left=need().length;progress?.(1-left/Math.max(1,this.active.size));
        if(!left)break;
        await new Promise(r=>setTimeout(r,8));
      }while(performance.now()-began<60000);
    }finally{this.hold=null}
    return performance.now()-began;
  }
};
if(world.chunks)Object.assign(chunkStream,world.streaming);
if(world.chunks)world.prepare=(p,progress)=>chunkStream.prepare(p,progress);
