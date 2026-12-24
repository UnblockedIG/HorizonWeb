// Fastest route over a whole map's street graph. Self-contained, so the same
// text runs in a worker. States are directions of travel along a street, which
// lets a banned turn block one approach only. The graph is flat arrays: node
// x, z, and from, to, cost (seconds), length (metres) and class per direction.
function makeRouter(g){
  const nodes=g.x.length,edges=g.from.length,top=g.cost.reduce((m,c,i)=>Math.max(m,g.length[i]/c),1);
  // Streets leaving each node, as one list with offsets.
  const start=new Uint32Array(nodes+1),out=new Uint32Array(edges);
  for(const n of g.from)start[n+1]++;
  for(let i=0;i<nodes;i++)start[i+1]+=start[i];
  const fill=start.slice(0,nodes);for(let e=0;e<edges;e++)out[fill[g.from[e]]++]=e;
  const banned=new Set();
  for(let i=0;i<g.bans.length;i+=3)banned.add(g.bans[i]+'>'+g.bans[i+1]+'>'+g.bans[i+2]);
  const gated=new Uint8Array(nodes);for(let i=1;i<g.bans.length;i+=3)gated[g.bans[i]]=1;
  // Nodes by square, for snapping a point to the network.
  const cell=256,squares=new Map(),square=(x,z)=>Math.floor(x/cell)*65536+Math.floor(z/cell);
  for(let n=0;n<nodes;n++){const k=square(g.x[n],g.z[n]);if(!squares.has(k))squares.set(k,[]);squares.get(k).push(n)}
  function closest(x,z,accept){
    let best=-1,found=Infinity;
    for(let r=0;r<40;r++){
      if(best>=0&&found<((r-1)*cell)**2)break;
      for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
        if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;
        for(const n of squares.get(square(x+i*cell,z+j*cell))||[]){
          const d=(g.x[n]-x)**2+(g.z[n]-z)**2;
          if(d<found&&(!accept||accept(n))){found=d;best=n}
        }
      }
    }
    return best;
  }
  const seconds=new Float32Array(edges),previous=new Int32Array(edges),stamp=new Uint32Array(edges);let turn=0;
  // A plain binary heap of [estimate, edge] in two arrays.
  let keys=new Float32Array(4096),items=new Uint32Array(4096),size=0;
  function push(k,v){
    if(size===keys.length){const a=new Float32Array(size*2),b=new Uint32Array(size*2);a.set(keys);b.set(items);keys=a;items=b}
    let i=size++;
    while(i){const p=(i-1)>>1;if(keys[p]<=k)break;keys[i]=keys[p];items[i]=items[p];i=p}
    keys[i]=k;items[i]=v;
  }
  function pop(){
    const v=items[0],k=keys[--size],last=items[size];let i=0;
    for(;;){let c=2*i+1;if(c>=size)break;if(c+1<size&&keys[c+1]<keys[c])c++;if(keys[c]>=k)break;keys[i]=keys[c];items[i]=items[c];i=c}
    keys[i]=k;items[i]=last;return v;
  }
  // from: {x,z,a?,level?}. A heading avoids starting with a turn in the road.
  // Long routes use side streets only near their two ends. That is how people
  // drive, and it keeps the search small on a map of any size.
  const local=1400;
  function find(from,to){
    const far=Math.hypot(from.x-to.x,from.z-to.z)>local*3;
    return far&&search(from,to,true)||search(from,to,false);
  }
  function search(from,to,sparse){
    const level=from.level,s=closest(from.x,from.z,level===undefined?null:n=>g.level[n]===level),t=closest(to.x,to.z);
    if(s<0||t<0)return null;
    if(s===t)return {path:Float64Array.of(g.x[s],g.z[s]),length:0,seconds:0,expanded:0};
    turn++;size=0;let expanded=0,last=-1;
    const guess=n=>Math.hypot(g.x[n]-g.x[t],g.z[n]-g.z[t])/top;
    const reach=(e,cost,via)=>{
      if(stamp[e]===turn&&seconds[e]<=cost)return;
      stamp[e]=turn;seconds[e]=cost;previous[e]=via;push(cost+guess(g.to[e]),e);
    };
    for(let k=start[s];k<start[s+1];k++){
      const e=out[k],dx=g.x[g.to[e]]-g.x[s],dz=g.z[g.to[e]]-g.z[s];
      const back=from.a!==undefined&&(dx*Math.sin(from.a)-dz*Math.cos(from.a))<0;
      reach(e,g.cost[e]+(back?25:0),-1);
    }
    while(size){
      const e=pop(),n=g.to[e];expanded++;
      if(n===t){last=e;break}
      const c=seconds[e],a=g.from[e];
      for(let k=start[n];k<start[n+1];k++){
        const f=out[k],m=g.to[f];
        if(m===a&&start[n+1]-start[n]>1)continue;                 // No turning round in the road.
        if(sparse&&g.cls[f]<3&&(g.x[m]-from.x)**2+(g.z[m]-from.z)**2>local*local&&(g.x[m]-to.x)**2+(g.z[m]-to.z)**2>local*local)continue;
        if(gated[n]&&banned.has(a+'>'+n+'>'+m))continue;
        reach(f,c+g.cost[f],e);
      }
    }
    if(last<0)return null;
    const list=[];let length=0;
    for(let e=last;e>=0;e=previous[e]){list.push(g.to[e]);length+=g.length[e]}
    list.push(s);list.reverse();
    const path=new Float64Array(list.length*2);list.forEach((n,i)=>{path[i*2]=g.x[n];path[i*2+1]=g.z[n]});
    return {path,nodes:list,length,seconds:seconds[last],expanded,sparse};
  }
  // Wider roads as line pieces, for the full map.
  function overview(least){
    const kept=[];for(let e=0;e<edges;e++)if(g.cls[e]>=least)kept.push(e);
    const lines=new Float32Array(kept.length*5);
    kept.forEach((e,i)=>lines.set([g.x[g.from[e]],g.z[g.from[e]],g.x[g.to[e]],g.z[g.to[e]],g.cls[e]],i*5));
    return lines;
  }
  const bytes=[g.x,g.z,g.level,g.from,g.to,g.cost,g.length,g.cls,g.bans,start,out,seconds,previous,stamp].reduce((n,a)=>n+(a?.byteLength||0),0);
  return {find,search,closest,overview,nodes,edges,bytes};
}
