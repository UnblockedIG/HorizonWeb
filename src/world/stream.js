// Streaming for maps made of tiles. A chunked map uses chunk-view.js instead.
const tileStream={
  active:new Map(),pool:[],queue:[],x:Infinity,z:Infinity,lastLook:0,opened:0,released:0,
  plan(p,speed,a){
    const reach=Math.min(camera.far,2.18/scene.fog.density)+185,lead=clamp(speed*2,-145,145);
    const aheadX=p.x+Math.sin(a)*lead,aheadZ=p.z-Math.cos(a)*lead;
    const desired=new Set(),tasks=[];
    const extent=reach+Math.abs(lead);
    for(let i=Math.floor((p.x-extent)/tileSize);i<=Math.floor((p.x+extent)/tileSize);i++)
      for(let j=Math.floor((p.z-extent)/tileSize);j<=Math.floor((p.z+extent)/tileSize);j++){
        const id=cellId(i,j),x=i*tileSize,z=j*tileSize,cx=x+tileSize/2,cz=z+tileSize/2;
        const d=Math.hypot(p.x-cx,p.z-cz);
        const near=Math.min(d,Math.hypot(aheadX-cx,aheadZ-cz));
        const tile=this.active.get(id);
        if(near>reach+(tile?95:0))continue;
        desired.add(id);
        const high=[195,240,295,380][graphics.terrain];
        const lod=near<high+(tile?.lod===2?50:0)?2:near<500+(tile?.lod===1?70:0)?1:0;
        if(tile?.pending&&tile.pending.level!==lod)tile.pending=null;
        const objects=!!regionAt(cx,cz)&&near<Math.min(reach,495+graphics.terrain*85);
        if(!tile||tile.lod!==lod||objects&&!tile.objects)tasks.push({id,x,z,d,near,lod,objects});
        tile?.visible(d);
      }
    for(const [id,t] of this.active)if(!desired.has(id)){
      this.active.delete(id);t.close();this.pool.push(t);this.released++;
    }
    // Never defer a contact tile behind a speculative look-ahead job.
    // Fill the outer ring before spending the spare budget on detail.
    // At 10 updates/s even a fast A82 approach must retain full coverage.
    const priority=job=>job.d<=255?-2:!this.active.has(job.id)?-1:job.near;
    this.queue=tasks.sort((a,b)=>priority(b)-priority(a));
    this.x=p.x;this.z=p.z;this.lastLook=a;this.far=camera.far;this.quality=graphics.terrain;this.density=plantLevel;this.lead=lead;
  },
  update(p,speed,a){
    const moved=Math.hypot(this.x-p.x,this.z-p.z),jump=moved>180;
    if(moved>20||this.far!==camera.far||this.quality!==graphics.terrain||this.density!==plantLevel||
      Math.abs(clamp(speed*2,-145,145)-this.lead)>28||Math.abs(a-this.lastLook)>.4)this.plan(p,speed,a);
    const start=performance.now(),deferred=jump?[]:null;
    this.buildMs=0;
    while(this.queue.length){
      const job=this.queue.at(-1);
      // Nearby terrain and contacts are mandatory, especially after fast travel.
      const urgent=jump||job.d<=255;
      if(!urgent&&performance.now()>=start+2.5)break;
      this.queue.pop();
      let tile=this.active.get(job.id);
      if(!tile){
        tile=this.pool.pop()||new WorldTile();tile.open(job);this.active.set(job.id,tile);this.opened++;
      }
      if(jump&&job.near>=400&&state!=='home'&&job.lod>0&&!tile.land&&!tile.core){
        tile.rebuild(0,Infinity);tile.visible(job.d);deferred.push(job);continue;
      }
      if(!tile.rebuild(job.lod,urgent||!tile.land?Infinity:start+2.5)){
        this.queue.push(job);break;
      }
      if(job.objects){
        if(jump&&job.near>=400&&state!=='home')deferred.push(job);
        else if(!tile.populate(urgent?Infinity:start+2.5)){
          this.queue.push(job);tile.visible(job.d);break;
        }
      }
      tile.visible(job.d);
    }
    if(deferred?.length)this.queue=deferred.reverse();
    this.buildMs=performance.now()-start;
  }
};
const stream=world.chunks?chunkStream:tileStream;
