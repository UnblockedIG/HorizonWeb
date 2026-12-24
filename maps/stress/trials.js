// Benchmark routes through the test city. The same streets exist in the middle
// and in the far corner of every size, so results compare across sizes.
function cityLine(kx,kz,length,{lift=0,lane=5.55,north=false}={}){
  const o=cityAsk.get('at')==='far'?cityFar-(north?0:length):0,p=cityAsk.get('at')==='far'?cityFar:0,at=stressCity.at,pts=[];
  for(let d=0;d<=length;d+=6){
    const x=at(kx)+(north?p:o)+(north?0:d),z=at(kz)+p-(north?d:0),[u,v]=stressCity.warp(x,z);
    pts.push({x:u,y:stressCity.height(u,v)+lift,z:v});
  }
  const line=pathData(pts);
  return pathData(line.points.map(q=>({x:q.x-lane*Math.cos(q.a),y:q.y,z:q.z-lane*Math.sin(q.a)})));
}
const cityRun=(name,speed,traffic,sky,hour,...line)=>[name,0,0,speed,traffic,sky,1,hour,{line:()=>cityLine(...line)}];
defineMap({trials:{
  runs:[
    cityRun('Dense blocks',12,4,0,16.75,1,3,400,{lane:1.35}),
    cityRun('Avenue junctions',16,4,0,16.75,2,0,500),
    cityRun('Under the expressway',16,3,0,16.75,2,8,500),
    cityRun('Underpass',16,3,0,16.75,0,3,500,{north:true}),
    cityRun('Night',16,4,0,23,2,0,500),
    cityRun('Night, heavy rain',16,4,4,23,2,0,500),
    cityRun('Expressway, 274 km/h',76,2,0,16.75,2,8,900,{lift:9.5,lane:2})
  ],extra:[]
}});
