// Where chunks come from. Work runs in workers started from this page's own
// source text, because a page opened from disk may not load a worker file.
// Without workers the same functions run on the page, a little at a time.
//   world.source={make,args}   a generator function, for tests
//   world.source={pack(i,j),graph}   paths of script files for real maps: one
//                              per 4 x 4 chunks, and one for the street graph
// This function is the worker. It must not name anything outside itself.
function chunkHost(tools,router,made,send){
  const kept=new Map(),packs=new Map();let kits=null,roads=null,graph=null;
  const remember=(map,key,value,most)=>{map.delete(key);map.set(key,value);if(map.size>most)map.delete(map.keys().next().value);return value};
  async function unpack(text){
    const raw=Uint8Array.from(atob(text),c=>c.charCodeAt(0));
    const stream=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Response(stream).arrayBuffer();
  }
  // Pack: u32 count, then i32 i, i32 j, u32 offset, u32 bytes for each chunk.
  async function chunk(i,j,pack){
    const key=i+','+j,old=kept.get(key);if(old)return remember(kept,key,old,96);
    let data;
    if(made)data=tools.decode(tools.encode(made.chunk(i,j)));
    else{
      const name=(i>>2)+','+(j>>2);let p=packs.get(name);
      if(!p){
        if(!pack)throw Error('No data for chunk '+key);
        p=new Map();const buffer=await unpack(pack),v=new DataView(buffer);
        for(let k=0,n=v.getUint32(0,true);k<n;k++){
          const at=4+k*16,o=v.getUint32(at+8,true);
          p.set(v.getInt32(at,true)+','+v.getInt32(at+4,true),buffer.slice(o,o+v.getUint32(at+12,true)));
        }
      }
      remember(packs,name,p,24);
      if(!p.has(key))return null;                 // Open water, or beyond the edge.
      data=tools.decode(p.get(key));
    }
    return remember(kept,key,data,96);
  }
  const land=d=>({version:d.version,tile:d.tile,ground:d.ground,terrain:d.terrain,nodes:d.nodes,roads:d.roads,turns:d.turns,buildings:d.buildings.length,heads:d.heads,
    decks:d.decks?.map(o=>({kind:o.kind===1?1:2,covered:o.kind===3,level:o.level,cls:o.cls,edge:o.edge,walk:0}))});
  const work={
    // One pack covers any tile up to level 2.
    async tile({level,i,j,pack}){
      const began=performance.now();
      if(!level){
        const d=await chunk(i,j,pack);if(!d)return [{empty:true}];
        const contact=tools.index(d,kits),{meshes,trees,things}=tools.detail(d,kits);
        return [{land:land(d),contact,meshes,trees,things,ms:performance.now()-began},[...tools.buffersOf(meshes,contact),trees.buffer,things.buffer]];
      }
      const n=1<<level,list=[];
      for(let a=0;a<n;a++)for(let b=0;b<n;b++){const d=await chunk(i*n+a,j*n+b,pack);if(d)list.push(d)}
      if(!list.length)return [{empty:true}];
      const size=list[0].tile*n,{meshes}=tools.massing(list,size>512?2:1,(i+.5)*size,(j+.5)*size);
      return [{meshes,ms:performance.now()-began},tools.buffersOf(meshes)];
    },
    // The outlines of street objects. Their models stay on the page.
    async kits({head}){kits=[];for(const o of head.items)kits[o.id]={solid:o.solid};return [{}]},
    async graph({pack}){graph=tools.decodeGraph(await unpack(pack));roads=null;return [{}]},
    async directions({from,to}){
      const began=performance.now();
      if(!roads){graph??=made?.graph();if(!graph)return [{path:null}];roads=router(graph)}
      const ready=performance.now(),r=roads.find(from,to);
      return [{...r,path:r?.path||null,ms:performance.now()-ready,setup:ready-began,bytes:roads.bytes},r?[r.path.buffer]:[]];
    },
    async overview({least}){
      if(!roads){graph??=made?.graph();if(!graph)return [{lines:null}];roads=router(graph)}
      const lines=roads.overview(least);return [{lines,nodes:roads.nodes,edges:roads.edges,bytes:roads.bytes},[lines.buffer]];
    }
  };
  let turn=Promise.resolve();
  return job=>{turn=turn.then(async()=>{
    try{const [value,moved]=await work[job.kind](job);send({id:job.id,...value},moved||[])}
    catch(e){send({id:job.id,error:String(e?.message||e)},[])}
  })};
}
class ChunkWorker{
  constructor(name){
    this.name=name;this.waiting=new Map();this.next=1;this.busy=0;
    const {source}=world,answer=m=>{const done=this.waiting.get(m.id);this.waiting.delete(m.id);this.busy--;done?.(m)};
    try{
      const text='const tools=('+addStreets+')(('+makeChunkTools+')());const made='+(source?.make?'('+source.make+')(...'+JSON.stringify(source.args||[])+')':'null')+
        ';const host=('+chunkHost+')(tools,'+makeRouter+',made,(m,moved)=>postMessage(m,moved));onmessage=e=>host(e.data);';
      const url=URL.createObjectURL(new Blob([text],{type:'text/javascript'}));
      this.worker=new Worker(url,{name});this.worker.onmessage=e=>answer(e.data);
      this.worker.onerror=e=>{console.error('Chunk worker: '+e.message);for(const [id] of [...this.waiting])answer({id,error:e.message})};
    }catch{
      // Slower, but complete.
      const host=chunkHost(chunkTools,makeRouter,source?.make?.(...source.args||[]),m=>answer(m));
      this.worker={postMessage:m=>setTimeout(()=>host(m),0)};this.inline=true;
    }
  }
  ask(kind,job={}){
    return new Promise(done=>{const id=this.next++;this.waiting.set(id,done);this.busy++;this.worker.postMessage({...job,id,kind})});
  }
}
// Pack files are plain scripts, which a page opened from disk may load. Each
// calls chunkPack(name, text). Recent texts are kept, so moving back and forth
// costs nothing.
const chunkFiles={
  texts:new Map(),jobs:new Map(),limit:6*1048576,bytes:0,loads:0,failed:new Map(),
  get(path){
    const old=this.texts.get(path);
    if(old!==undefined){this.texts.delete(path);this.texts.set(path,old);return Promise.resolve(old)}
    let job=this.jobs.get(path);
    if(!job){
      job=new Promise(done=>{
        const node=document.createElement('script');
        node.onload=node.onerror=e=>{
          node.remove();this.jobs.delete(path);const text=node.pack??null;
          if(text===null)this.failed.set(path,(this.failed.get(path)||0)+1);
          else{
            this.failed.delete(path);this.texts.set(path,text);this.bytes+=text.length;this.loads++;
            for(const [k,t] of this.texts){if(this.bytes<=this.limit||k===path)break;this.texts.delete(k);this.bytes-=t.length}
          }
          done(text);
        };
        node.src=path;document.head.append(node);
      });
      this.jobs.set(path,job);
    }
    return job;
  }
};
function chunkPack(name,text){if(document.currentScript)document.currentScript.pack=text}
