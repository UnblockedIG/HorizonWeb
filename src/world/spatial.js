// Spatial buckets for tyre queries and obstacle broad phase.
// One exact integer per cell. Text keys here cost more than the terrain maths.
// Sixteen thousand cells each way: 12 m cells reach 196 km from the origin.
const cellId=(i,j)=>(i+16384)*32768+j+16384;
const pointId=(x,z)=>x+","+z;
const barriers=new Map();
const key=(x,z)=>cellId(Math.floor(x/12),Math.floor(z/12));
function insert(map,p,r){
  for(let x=Math.floor((p.x-r)/12);x<=Math.floor((p.x+r)/12);x++)
    for(let z=Math.floor((p.z-r)/12);z<=Math.floor((p.z+r)/12);z++){
      let id=cellId(x,z);
      if(!map.has(id))map.set(id,[]);
      map.get(id).push(p);
    }
}
function withdraw(map,p,r){
  for(let i=Math.floor((p.x-r)/12);i<=Math.floor((p.x+r)/12);i++)
    for(let j=Math.floor((p.z-r)/12);j<=Math.floor((p.z+r)/12);j++){
      const id=cellId(i,j),list=map.get(id);
      if(!list)continue;
      const k=list.indexOf(p);if(k>=0)list.splice(k,1);
      if(!list.length)map.delete(id);
    }
}
