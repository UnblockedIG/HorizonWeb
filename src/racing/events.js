// Each course owns a sampled centreline, a grid approach and ordered gates.
// No mutation of shared road samples. Distance is in metres.
const eventList=[],cupList=[],grades=['D','C','B','A','S1','S2','X'];
function defineEvent(id,name,type,road,description,options={}){
  const e={id,name,type,description,laps:1,grid:5,unlock:0,grade:'X',hour:15,weather:0,season:1,
    spacing:78,level:1,weight:1,...options};
  const line=typeof road==='string'?routes.find(l=>l.name===road):road;
  let pts=line.pts.map(p=>({x:p.x,z:p.z}));
  if(e.reverse)pts.reverse();
  if(e.laps>1){
    if(Math.hypot(pts[0].x-pts.at(-1).x,pts[0].z-pts.at(-1).z)<.01)pts.pop();
    const i=Math.floor(pts.length*(e.rotate||0));
    pts=pts.slice(i).concat(pts.slice(0,i));
    pts.push({...pts[0]});
  }
  const raw=pathData(pts);
  const start=e.laps>1||type==='Drag'?0:e.start??45;
  const end=e.end??raw.length;
  const at=d=>lanePose(raw,d);
  const count=Math.ceil((end-start)/2.5);
  e.path=pathData(Array.from({length:count+1},(_,i)=>at(mix(start,end,i/count))));
  e.length=e.path.length;e.width=line.width;e.kind=line.kind;
  e.origin=e.path.points[0];e.finish=e.path.points.at(-1);
  e.approach=d=>e.laps>1?at(raw.length+d):at(start+d);
  const n=Math.ceil(e.length/e.spacing);
  e.gates=Array.from({length:n},(_,i)=>{
    const d=e.length*(i+1)/n;
    return {...lanePose(e.path,d),d,half:line.width+(type==='Drag'?0:2)};
  });
  eventList.push(e);return e;
}

// Quadratic kerb arcs keep town turns on the paved intersections.
function townCourse(points){
  const pts=[{x:points[0][0],z:points[0][1]}];
  for(let i=1;i<points.length-1;i++){
    const [x,z]=points[i],a=points[i-1],b=points[i+1];
    for(let j=0;j<=12;j++){
      const t=j/12;
      pts.push({x:x+10*((1-t)**2*Math.sign(a[0]-x)+t*t*Math.sign(b[0]-x)),
        z:z+10*((1-t)**2*Math.sign(a[1]-z)+t*t*Math.sign(b[1]-z))});
    }
  }
  pts.push({x:points.at(-1)[0],z:points.at(-1)[1]});
  return {pts,kind:'town',width:4.35};
}
