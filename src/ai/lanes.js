// Distances along directed paths are metres. Speeds here and in the driver are m/s.
function turnAngle(a){return Math.atan2(Math.sin(a),Math.cos(a))}
function pathData(points){
  let length=0;
  for(let i=0;i<points.length;i++){
    const p=points[i],q=points[i-1]||p,r=points[i+1]||p;
    length+=Math.hypot(p.x-q.x,p.z-q.z);
    p.distance=length;p.a=Math.atan2(r.x-q.x,q.z-r.z);
  }
  return {points,length};
}
function lanePose(path,d,out={}){
  const list=path.points;
  let l=0,r=list.length-1;
  while(r-l>1){
    const i=(l+r)>>1;
    if(list[i].distance>d)r=i;else l=i;
  }
  const a=list[l],b=list[r],t=clamp((d-a.distance)/(b.distance-a.distance||1),0,1);
  out.x=mix(a.x,b.x,t);out.z=mix(a.z,b.z,t);out.a=a.a+turnAngle(b.a-a.a)*t;
  // Lanes of a layered map carry their own height.
  if(a.y!==undefined){out.laneY=mix(a.y,b.y,t);out.grade=(b.y-a.y)/(b.distance-a.distance||1)}
  return out;
}
function makeLanes(){
  const lanes=[],tiles=new Map(),byNode=vertices.map(()=>[]),incoming=vertices.map(()=>[]);
  for(const from of vertices)for(const edge of from.edges){
    const {to,shape}=edge,line=shape[0].line;
    if(!world.civil(line))continue;
    for(let index=0;index<(line.kind==='motorway'?2:1);index++){
      const offset=line.oneWay?line.lanes===2?index*3.8-1.9:0:-line.width*.46;
      const lane={from,to,index,line,offset,next:[],speed:(line.speed||40)*.44704,edge};
      const reverse=shape[0].s>shape.at(-1).s;
      const points=shape.map((p,i)=>{
        const q=shape[i-1]||p,r=shape[i+1]||p;
        const a=line.kind==='loop'?Math.atan2(r.x-q.x,q.z-r.z):p.angle+(reverse?Math.PI:0);
        const slip=world.slip(p);
        return {x:p.x+(offset+slip)*Math.cos(a),z:p.z+(offset+slip)*Math.sin(a)};
      });
      Object.assign(lane,pathData(points));
      const siblings=byNode[from.id];
      if(index){lane.other=siblings.at(-1);lane.other.other=lane}
      siblings.push(lane);incoming[to.id].push(lane);lanes.push(lane);
    }
  }
  const circle=n=>byNode[n.id].some(l=>l.line.kind==='circle');
  const junction=n=>n.edges.length>2||circle(n)&&byNode[n.id].length>1||byNode[n.id].length+incoming[n.id].length>4;
  for(const l of lanes){
    const trim=n=>Math.min(l.length*.36,l.line.kind==='circle'?2:l.line.kind==='ramp'&&(byNode[n.id].some(q=>q.other)||incoming[n.id].some(q=>q.other))?34:circle(n)?7:l.other?14:junction(n)?9:3.2);
    const a=trim(l.from),b=l.length-trim(l.to);
    Object.assign(l,pathData([lanePose(l,a),...l.points.filter(p=>p.distance>a+.05&&p.distance<b-.05),lanePose(l,b)]));
    const n=l.to,town=l.line.kind==='town',east=Math.abs(Math.sin(l.points.at(-1).a))>.7;
    l.axis=east?0:1;
    l.control=l.line.kind==='circle'?'ring':circle(n)?'yield':
      l.line.kind==='ramp'&&byNode[n.id].some(o=>o.other)?'merge':l.other?'free':
      world.signal(n,l.line)?'signal':
      town&&junction(n)&&!east?(n.z===0?'stop':'yield'):
      junction(n)&&['country','ramp'].includes(l.line.kind)?'yield':'free';
    l.cross=junction(n)&&!l.other&&l.control!=='ring';
    for(let d=10;d<l.length-12;d+=29){
      const p=lanePose(l,d),key=tileKey(p.x,p.z);
      if(!tiles.has(key))tiles.set(key,[]);
      tiles.get(key).push({...p,lane:l,d});
    }
  }
  for(const l of lanes)for(const next of byNode[l.to.id]){
    if(next.to===l.from||next.index!==l.index&&(l.other||next.other))continue;
    const a=l.points.at(-1),b=next.points[0],angle=turnAngle(b.a-a.a);
    if(Math.abs(angle)>2.85)continue;
    const k=Math.max(.2,Math.hypot(b.x-a.x,b.z-a.z)*(.34+.11*Math.abs(angle)));
    const pts=[];
    for(let j=0;j<=12;j++){
      const t=j/12,u=1-t;
      pts.push({x:mix(a.x,b.x,smooth(t))+3*k*t*u*(u*Math.sin(a.a)-t*Math.sin(b.a)),
        z:mix(a.z,b.z,smooth(t))-3*k*t*u*(u*Math.cos(a.a)-t*Math.cos(b.a))});
    }
    const link=pathData(pts);
    l.next.push({...link,next,angle,speed:Math.min(next.speed,l.speed,Math.sqrt(3.9*link.length/(.01+Math.abs(angle))))});
  }
  // The passing lane ends before the single-lane terminal junctions.
  for(const l of lanes)if(!l.next.length&&l.other?.next.length)l.mustMerge=true;
  return {lanes,tiles,byNode,incoming};
}
const laneGraph=world.chunks?chunkLanes:makeLanes();
// 12 s green, 3 s amber, 2 s clearance, red + amber for the final second.
function signalAt(lane,seconds){
  const t=(seconds+17*lane.axis+(lane.phase??(lane.to.x+1150)/30))%34;
  return t<12?'green':t<15?'amber':t>=33?'ready':'red';
}
