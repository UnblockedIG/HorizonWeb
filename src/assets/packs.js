// Model packs are plain local scripts that add one entry to coachPack. That
// form also loads when the game is opened from disk, where fetch is refused.
// assets/packs.js lists every pack with its size and what it depends on.
// The portable edition carries the same scripts as inert text.
const packs={
  limit:14*1048576,        // Text of packs nobody holds is dropped above this.
  jobs:new Map(),queue:[],running:0,slots:3,holders:new Map(),used:new Map(),
  bytes:0,loads:0,dropped:0,cancelled:0,failed:new Set(),
  has(id){return Object.hasOwn(coachPack,id)},
  // A pack and everything it needs, dependencies first.
  chain(id,seen=new Set()){
    if(seen.has(id))return seen;
    for(const n of packList[id]?.needs||[])this.chain(n,seen);
    return seen.add(id);
  },
  ready(id){for(const k of this.chain(id))if(!this.has(k))return false;return true},
  // Higher priorities start first. Asking again can only raise a waiting job.
  load(id,priority=1){
    const wait=[];
    for(const k of this.chain(id)){
      this.used.delete(k);this.used.set(k,1);
      if(this.has(k))continue;
      let job=this.jobs.get(k);
      if(!job){
        job={id:k,priority,state:'waiting'};
        job.done=new Promise(r=>job.finish=r);
        this.jobs.set(k,job);this.queue.push(job);
      }else job.priority=Math.max(job.priority,priority);
      wait.push(job.done);
    }
    this.pump();
    return Promise.all(wait).then(list=>list.every(Boolean));
  },
  all(ids,priority){return Promise.all(ids.map(id=>this.load(id,priority))).then(l=>l.every(Boolean))},
  pump(){
    while(this.running<this.slots&&this.queue.length){
      let best=0;
      for(let i=1;i<this.queue.length;i++)if(this.queue[i].priority>this.queue[best].priority)best=i;
      this.start(this.queue.splice(best,1)[0]);
    }
  },
  start(job){
    const {id}=job,node=document.createElement('script'),held=document.getElementById('pack/'+id);
    job.state='loading';this.running++;
    const end=()=>{
      node.remove();this.running--;this.jobs.delete(id);
      const ok=this.has(id);
      if(ok){this.loads++;this.bytes+=packList[id]?.bytes||0;this.trim()}else this.failed.add(id);
      job.finish(ok);this.pump();
    };
    if(held){node.textContent=held.textContent;document.head.append(node);end();return}
    node.onload=node.onerror=()=>end();
    node.src='assets/'+(packList[id]?.path||'models/'+id+'.js');document.head.append(node);
  },
  // Forget requests that have not started. One already on its way finishes.
  cancel(ids){
    for(const id of ids){
      const job=this.jobs.get(id);
      if(job?.state!=='waiting')continue;
      this.queue.splice(this.queue.indexOf(job),1);this.jobs.delete(id);this.cancelled++;job.finish(false);
    }
  },
  // A named user of packs, such as the player's car or a race. Holding a new
  // set releases the old one. Unheld packs may be dropped, oldest use first.
  hold(name,ids){
    const set=new Set();for(const id of ids)this.chain(id,set);
    this.holders.set(name,set);this.trim();
  },
  held(id){for(const s of this.holders.values())if(s.has(id))return true;return false},
  trim(){
    if(this.bytes<=this.limit)return;
    for(const id of [...this.used.keys()]){
      if(this.bytes<=this.limit)break;
      if(!this.has(id)||this.held(id)||packList[id]?.keep)continue;
      delete coachPack[id];this.used.delete(id);this.bytes-=packList[id]?.bytes||0;this.dropped++;
    }
  },
  // Runs while the page is parsed. The menu needs the chosen car, and the map
  // needs its traffic and people. Everything else waits until it is wanted.
  boot(ids){
    const list=window.eagerPacks?Object.keys(packList).filter(k=>!packList[k].late):[...ids.reduce((s,id)=>this.chain(id,s),new Set())];
    for(const id of list){
      const held=document.getElementById('pack/'+id);
      if(held){const node=document.createElement('script');node.textContent=held.textContent;document.head.append(node);node.remove()}
      else document.write('<script src="assets/'+packList[id].path+'"></'+'script>');
      this.used.set(id,1);this.bytes+=packList[id].bytes;
    }
    this.hold('boot',window.eagerPacks?list:[]);
  }
};
