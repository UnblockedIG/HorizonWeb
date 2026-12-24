// Roads drawn as splines by a map file. Retain the routing graph and sparse
// contact index independently of meshes.
const classes={
  motorway:[4.2,2,70,true],ramp:[3.25,1,40,true],main:[4.45,2,60],country:[3.45,2,50],
  town:[4.8,2,30],circle:[4.1,1,20,true],pass:[3.65,2,40],race:[6,2,0],
  dirt:[3,1,0],gravel:[3.7,1,0],bridge:[5,2,50],over:[4.5,2,40],access:[4,2,20]
};
const routes=[],loops=[],hubs=new Map(),roadsByTile=new Map(),spans=new Map(),vertices=[];
const banking=new Map(),bankTiles=new Set();
// The circuit and pass bend the terrain as well as the road. Interpolate the
// crossfall across each span and blend it out beyond the shoulder.
function camber(x,z){
  const nearby=banking.get(key(x,z));
  if(!nearby)return 0;
  let best=Infinity,bank=0;
  for(const p of nearby){
    const u=x-p.x,v=z-p.z,t=clamp((u*p.dx+v*p.dz)/(p.len*p.len),0,1);
    const d=(u-t*p.dx)**2+(v-t*p.dz)**2;
    if(d>=best)continue;
    best=d;
    const q=p.line.pts[p.i+1];
    const cross=mix(u*Math.cos(p.angle)+v*Math.sin(p.angle),
      (x-q.x)*Math.cos(q.angle)+(z-q.z)*Math.sin(q.angle),t);
    bank=cross*mix(p.bank,q.bank,t)*smooth((p.line.width+7-Math.sqrt(d))/7);
  }
  return bank;
}
function node(x,z){
  const id=pointId(x,z);
  if(!hubs.has(id)){
    const n={x,z,edges:[],id:vertices.length};
    hubs.set(id,n);vertices.push(n);
  }
  return hubs.get(id);
}
function connect(a,b,shape,oneWay){
  if(a===b)return;
  const cost=shape.at(-1).s-shape[0].s;
  a.edges.push({to:b,cost,shape});
  if(!oneWay)b.edges.push({to:a,cost,shape:shape.slice().reverse()});
}
function registerSegment(p,q,line){
  p.line=line;p.dx=q.x-p.x;p.dz=q.z-p.z;p.len=Math.hypot(p.dx,p.dz);
  p.a=Math.atan2(p.dx,-p.dz);q.s=p.s+p.len;
  insert(spans,p,line.width+5+p.len);
  const id=tileKey(p.x,p.z);
  if(!roadsByTile.has(id))roadsByTile.set(id,[]);
  roadsByTile.get(id).push(p);
}
function road(kind,name,...anchors){
  const [width,lanes,speed,oneWay=false]=classes[kind];
  const loop=anchors[0][0]===anchors.at(-1)[0]&&anchors[0][1]===anchors.at(-1)[1];
  const pts=[],line={kind,name,width,lanes,speed,oneWay,pts,loop};
  line.order=routes.length;routes.push(line);
  const at=i=>anchors[loop?(i+anchors.length-1)%(anchors.length-1):clamp(i,0,anchors.length-1)];
  for(let i=0;i<anchors.length-1;i++){
    const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
    const len=Math.hypot(c[0]-b[0],c[1]-b[1]);
    const count=Math.ceil(len/(kind==='race'||kind==='pass'?1.8:2.7));
    const start=pts.length?pts.length-1:0;
    // Unit tangent Hermite spline keeps short hairpins from overshooting.
    const tangent=(u,v)=>Math.min(.8,len/Math.max(1,Math.hypot(v[0]-u[0],v[1]-u[1])));
    const m=tangent(a,c),n=tangent(b,d);
    for(let j=pts.length?1:0;j<=count;j++){
      const t=j/count;
      const coord=k=>mix(b[k],c[k],smooth(t))+t*(1-t)*((1-t)*m*(c[k]-a[k])-t*n*(d[k]-b[k]));
      const p={x:coord(0),z:coord(1),s:0,i:pts.length,line};
      if(pts.length)registerSegment(pts.at(-1),p,line);
      pts.push(p);
    }
    const from=node(...b),to=node(...c);
    pts[start].node=from;pts.at(-1).node=to;
    connect(from,to,pts.slice(start),oneWay);
  }
  pts.at(-1).a=pts.at(-2).a;
  for(let i=0;i<pts.length;i++){
    const p=pts[i],a=pts[i-1]||(loop?pts.at(-2):p),b=pts[i+1]||(loop?pts[1]:p);
    p.angle=Math.atan2(b.x-a.x,a.z-b.z);
    p.offset=oneWay?(lanes===2?1.9:0):width*.46;
  }
  if(kind==='race'||kind==='pass')for(const p of pts){
    const a=pts[Math.max(0,p.i-10)],b=pts[Math.min(pts.length-1,p.i+10)];
    const turn=b.angle-a.angle;
    p.bank=clamp(-1.7*Math.atan2(Math.sin(turn),Math.cos(turn))/(b.s-a.s),-.048,.048)*
      smooth(Math.min(p.s,pts.at(-1).s-p.s)/35);
    if(p.len)insert(banking,p,width+12);
    for(const dx of [-20,20])for(const dz of [-20,20])bankTiles.add(tileKey(p.x+dx,p.z+dz));
  }
}
for(const build of builders)build({road,
  yard:(id,x,z,w,d)=>pads.push({id,x,z,w,d}),
  place:(id,name,description,x,z,on)=>destinations.push({id,name,description,x,z,on})
});
world.finishRoads?.();
function segmentDist2(p,x,z){
  const u=x-p.x,v=z-p.z,t=clamp((u*p.dx+v*p.dz)/(p.len*p.len),0,1);
  return (u-t*p.dx)**2+(v-t*p.dz)**2;
}
// A map can widen the outside of a slip road where two carriageways meet.
function leftVerge(p){return world.verge?world.verge(p):-p.line.width}
function spanWidth(p,x,z){
  return p.line.kind==='ramp'&&(x-p.x)*Math.cos(p.angle)+(z-p.z)*Math.sin(p.angle)<0?-leftVerge(p):p.line.width;
}
// Distance to the nearest road edge, as if every road were nine metres wide.
function splineRoadDist(x,z){
  let d=world.nearRoad?world.nearRoad(x,z):1e5;
  const nearby=spans.get(key(x,z));
  if(nearby)for(const p of nearby)d=Math.min(d,Math.sqrt(segmentDist2(p,x,z))+4.5-spanWidth(p,x,z));
  return d;
}
// Search the local road tiles first. Far off-road searches can stop once
// the closest point is inside the scanned square's inscribed radius.
const snapTiles=new Map();
for(const line of [...loops,...routes])for(const p of line.pts){
  const id=tileKey(p.x,p.z);
  if(!snapTiles.has(id))snapTiles.set(id,[]);
  snapTiles.get(id).push(p);
}
function closestRoad(x,z,filter){
  if(world.closestRoad)return world.closestRoad(x,z,filter);
  let result=world.home,distance=Infinity;
  const b=bounds();
  const u=Math.floor(clamp(x,b.west,b.east)/tileSize),v=Math.floor(clamp(z,b.north,b.south)/tileSize);
  const limit=Math.max(b.east-b.west,b.south-b.north)/tileSize+1;
  function scan(i,j){
    const points=snapTiles.get(cellId(i,j));
    if(!points)return;
    for(const p of points){
      const d=(x-p.x)**2+(z-p.z)**2;
      if(d<distance&&(!filter||filter(p.line))){result=p;distance=d}
    }
  }
  scan(u,v);
  for(let r=1;r<=limit;r++){
    if(distance<((r-1)*tileSize)**2)break;
    for(let k=-r;k<=r;k++){scan(u+k,v-r);scan(u+k,v+r)}
    for(let k=1-r;k<r;k++){scan(u-r,v+k);scan(u+r,v+k)}
  }
  return result;
}

function recoveryPoint(x,z){
  if(!Number.isFinite(x+z))return world.home;
  return closestRoad(x,z,line=>line.kind!=='access');
}
for(const dest of destinations){
  const pad=pads.find(p=>p.id===dest.id);
  const p=closestRoad(dest.x,dest.z,line=>!dest.on||line.kind===dest.on);
  starts[dest.id]??=pad?{x:pad.x,z:pad.z,a:0,offset:0}:p;
  dest.x=starts[dest.id].x;dest.z=starts[dest.id].z;
  dest.region=regionAt(dest.x,dest.z).id;
}
// A snap point can lie between two graph junctions. Follow legal travel
// directions to the adjacent hubs, including partial first and last edges.
function legs(p,arriving){
  if(p.node)return [{node:p.node,cost:0,path:[p]}];
  const legs=[],line=p.line;
  for(const dir of line.oneWay?[arriving?-1:1]:[-1,1]){
    const path=[p];let cost=0,i=p.i;
    while(!path.at(-1).node){
      i=(i+dir+line.pts.length)%line.pts.length;
      const a=path.at(-1),b=line.pts[i];cost+=Math.hypot(b.x-a.x,b.z-a.z);path.push(b);
    }
    legs.push({node:path.at(-1).node,cost,path:arriving?path.reverse():path});
  }
  return legs;
}
function directions(from,to){
  const open=new Set(),dist=new Map(),prev=new Map();
  let best=Infinity,path;
  if(from.line===to.line&&(!from.line.oneWay||to.i>=from.i)){
    best=Math.abs(from.s-to.s);
    path=from.line.pts.slice(Math.min(from.i,to.i),Math.max(from.i,to.i)+1);
    if(to.i<from.i)path.reverse();
  }
  const ends=legs(to,true);
  function relax(node,cost,via,shape){
    if(cost>=(dist.get(node)??Infinity)||cost>=best)return;
    open.add(node);dist.set(node,cost);prev.set(node,{via,shape});
  }
  for(const leg of legs(from,false))relax(leg.node,leg.cost,null,leg.path);
  while(open.size){
    let current;
    for(const n of open)if(!current||dist.get(n)<dist.get(current))current=n;
    open.delete(current);
    const d=dist.get(current);
    if(d>=best)break;
    for(const e of ends)if(e.node===current&&e.cost+d<best){
      best=e.cost+d;
      const parts=[e.path];
      for(let n=current;n;n=prev.get(n).via)parts.push(prev.get(n).shape);
      path=parts.reverse().flat();
    }
    for(const edge of current.edges)relax(edge.to,d+edge.cost,current,edge.shape);
  }
  if(!path)return null;
  const rest=new Float64Array(path.length);
  for(let i=path.length-2;i>=0;i--)rest[i]=rest[i+1]+Math.hypot(path[i].x-path[i+1].x,path[i].z-path[i+1].z);
  return {path,rest,cursor:0};
}
provide({roadDist:splineRoadDist});
