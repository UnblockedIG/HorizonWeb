// Only reviewed files from the built-in manifest may provide script payloads.
// The portable edition stores the same encoded WebPs in inert data blocks.
function surfaceImage(path,signal){
  const embedded=document.getElementById(path);
  if(embedded)return Promise.resolve(embedded.textContent);
  return new Promise((resolve,reject)=>{
    const node=document.createElement('script');
    function done(){
      signal.removeEventListener('abort',done);
      node.onload=node.onerror=null;node.remove();
      if(!signal.aborted&&node.surface)resolve(node.surface);
      else reject(Error('Missing or cancelled surface '+path));
    }
    node.onload=node.onerror=done;
    signal.addEventListener('abort',done,{once:true});
    node.src=assetURL(path).href;
    document.head.append(node);
  });
}

// A material family requests its maps on the first visible draw. Loading a
// complete set before switching avoids half-applied shaders and black maps.
const finishes={
  groups:new Map(),level:-1,detail:-1,waiting:[],active:0,idle:[],filter:-1,
  get ready(){
    return this.active||this.waiting.length?new Promise(r=>this.idle.push(r)):Promise.resolve();
  },
  watch(mat,name,apply,kind=2){
    let group=this.groups.get(name);
    if(!group){
      group={name,bindings:[],kind,used:0,leases:[],next:[]};
      this.groups.set(name,group);
    }
    group.kind=Math.min(kind,group.kind);
    group.bindings.push(apply);
    const prior=mat.onBeforeRender;
    mat.onBeforeRender=function(renderer,scene,camera,geometry,object,part){
      prior.call(this,renderer,scene,camera,geometry,object,part);
      group.used=finishes.clock;
      if(!group.requested)finishes.request(group);
    };
    return mat;
  },
  clock:1,
  tick(){
    this.clock++;
    for(const group of this.groups.values()){
      if(group.used&&this.clock-group.used>15)this.release(group);
    }
  },
  release(group){
    group.used=0;group.requested=false;group.job=null;
    for(const bind of group.bindings)bind(null);
    for(const lease of [...group.next,...group.leases])lease.release();
    group.next=[];group.leases=[];
  },
  set(level,detail,filter){
    if(this.level===level&&this.detail===detail&&this.filter===filter)return;
    this.level=level;this.detail=detail;this.filter=filter;
    this.waiting.length=0;
    for(const group of this.groups.values()){
      for(const lease of group.next)lease.release();
      group.next=[];group.job=null;group.requested=false;
      if(group.used)this.request(group);
    }
  },
  request(group){
    if(this.level<0)return;
    group.requested=true;
    group.job={group,level:this.level,detail:this.detail};
    this.waiting.push(group.job);
    this.pump();
  },
  pump(){
    while(this.active<2&&this.waiting.length){
      const job=this.waiting.shift();
      if(job.group.job!==job)continue;
      this.active++;
      this.load(job).finally(()=>{
        this.active--;this.pump();
        if(!this.active&&!this.waiting.length){
          for(const resolve of this.idle.splice(0))resolve();
          warm.request();
          if(state==='home'&&panel!=='fleet')titleView();
        }
      });
    }
  },
  async load(job){
    const {group,level,detail}=job,{name,kind}=group;
    // Upholstery and steel use the original vehicle dye with scanned relief.
    const tintOnly=name==='metal_plate'||name==='brown_leather';
    const channels=tintOnly?[]:['Diffuse'];
    if(detail>=kind&&assetManifest.files[name+'-arm']){
      channels.push('nor_gl','arm');
      if(name==='asphalt_02'&&detail===2)channels.push('Displacement');
    }
    const leases=group.next=channels.map(ch=>assets.acquire(name+'-'+ch,level));
    const maps=await Promise.all(leases.map(l=>l.ready));
    if(group.job!==job)return;
    maps.forEach((map,i)=>{
      if(!map)return;
      const main=i===0&&kind===1;
      const aniso=Math.min(main?[1,4,8,16][level]:1<<this.filter,renderer.capabilities.getMaxAnisotropy());
      if(map.anisotropy!==aniso)blockTexture.filter(map,aniso);
    });
    const set=maps[0]?Object.fromEntries(channels.map((ch,i)=>[ch,maps[i]])):null;
    for(const bind of group.bindings)bind(set);
    for(const lease of group.leases)lease.release();
    group.leases=leases;group.next=[];
  }
};
// Scripts load in order, so wait for the game state to exist.
addEventListener('load',()=>setInterval(()=>{if(state==='drive')finishes.tick()},1000));

function scanned(mat,name,{tint=0xffffff,gain=1,strength=.42,road=false,detailOnly=false,metal=false,apply=null}={}){
  const keys=['map','normalMap','roughnessMap','aoMap','metalnessMap'];
  const defaults=Object.fromEntries(keys.map(k=>[k,mat[k]])),original=mat.color.clone();
  return finishes.watch(mat,name,set=>{
    Object.assign(mat,defaults);
    mat.color.copy(original);
    if(set){
      if(!detailOnly){mat.map=set.Diffuse;mat.color.setHex(tint).multiplyScalar(gain)}
      if(mat.isMeshStandardMaterial){
        mat.normalMap=set.nor_gl||null;mat.normalScale.setScalar(strength);
        mat.aoMap=set.arm||null;mat.aoMapIntensity=.46;
        // The gravel scan's packed green channel is empty.
        mat.roughnessMap=name==='gravel_road'?null:set.arm||null;
        if(metal)mat.metalnessMap=set.arm||null;
      }
    }
    if(mat.defines){
      if(mat.aoMap&&mat.aoMap===mat.roughnessMap)mat.defines.SHARED_ARM="";
      else delete mat.defines.SHARED_ARM;
    }
    if(apply)apply(set);
    mat.needsUpdate=true;
  },road?1:2);
}

// Apply the same coordinates to all material channels, including shared ORM.
function surfaceUV(mat,expression){
  const channelUV=['Map','NormalMap','RoughnessMap','MetalnessMap','AoMap'].map(k=>
    '#ifdef USE_'+k.toUpperCase()+'\nv'+k+'Uv=surfaceUv;\n#endif').join('\n');
  const previous=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=>expression+previous.toString();
  mat.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nvec2 surfaceUv='+expression+';\n'+channelUV);
  };
  return mat;
}
