// Maps and routes for a chunked world. Near the car the streets come from the
// loaded chunks. Everything beyond comes from the street graph, which lives in
// a worker of its own and is built the first time it is needed.
if(world.chunks){
  world.roadWidths={lane:2.7,street:4.2,avenue:7.4,ramp:2.7,motorway:4};
  const atlasRoads=new Map();
  let guide=null,asked=0,pending=null,read=null;
  // The worker reads the street graph before its first answer.
  const ask=async(kind,job)=>{
    guide??=new ChunkWorker('routes');
    const {graph}=world.source;
    if(graph){
      read??=chunkFiles.get(graph).then(pack=>pack?guide.ask('graph',{pack}):{error:'could not load '+graph}).then(r=>{if(r.error){console.warn('Street graph: '+r.error);read=null}});
      await read;
    }
    return guide.ask(kind,job);
  };
  world.routes={last:null,get worker(){return guide}};
  // A chunk came or went: the round map needs its streets.
  world.onChunk=(c,here)=>{
    const id=cellId(c.i,c.j);
    if(here){
      const layers=new Map();
      for(const r of c.data.roads){
        const k=chunkLanes.kinds[r.cls]||'street';if(!layers.has(k))layers.set(k,new Path2D());
        const path=layers.get(k);
        for(let i=0;i<r.pts.length;i+=3)path[i?'lineTo':'moveTo'](c.x+r.pts[i],c.z+r.pts[i+2]);
      }
      mapRoads.set(id,layers);
    }else mapRoads.delete(id);
    if(Math.hypot(c.x-sim.x,c.z-sim.z)<560)roadLayer.scale=0;
  };
  // Directions arrive a moment later. Until then the old line stays.
  world.plotRoute=()=>{
    const goal=nav.goal,n=++asked;nav.check=time+3;
    const level=chunkLand.surface(sim.x,sim.z,sim.y).road?.level||0;
    ask('directions',{from:{x:sim.x,z:sim.z,a:sim.a,level},to:{x:goal.x,z:goal.z}}).then(r=>{
      if(n!==asked||nav.goal!==goal)return;
      world.routes.last=r;
      if(!r.path){nav.route=null;drawMap();return}
      const path=[];
      for(let i=0;i<r.path.length;i+=2){
        const x=r.path[i],z=r.path[i+1],p=path.at(-1);
        if(p){const u=p.x,v=p.z,k=Math.ceil(Math.hypot(x-u,z-v)/18);for(let j=1;j<k;j++)path.push({x:mix(u,x,j/k),z:mix(v,z,j/k)})}
        path.push({x,z});
      }
      const rest=new Float64Array(path.length);
      for(let i=path.length-2;i>=0;i--)rest[i]=rest[i+1]+Math.hypot(path[i].x-path[i+1].x,path[i].z-path[i+1].z);
      nav.route={path,rest,cursor:0};drawMap();
    });
  };
  // Avenues and expressways of the whole map, for the full-screen map.
  world.atlasRoads=()=>{
    if(!pending)pending=ask('overview',{least:3}).then(({lines})=>{
      for(let i=0;i<(lines?.length||0);i+=5){
        const k=chunkLanes.kinds[lines[i+4]];if(!atlasRoads.has(k))atlasRoads.set(k,new Path2D());
        const p=atlasRoads.get(k);p.moveTo(lines[i],lines[i+1]);p.lineTo(lines[i+2],lines[i+3]);
      }
      drawMap();
    });
    return atlasRoads;
  };
  // Surveyed maps bring a picture of the whole area, drawn by tools/geo from
  // the same shapes as the squares, and names with a rank: 3 for sights,
  // 2 for quarters, 1 for neighbourhoods and 0 for stations when zoomed in.
  if(world.atlas){
    const {atlas}=world,image=atlas.image=new Image();image.onload=()=>{atlas.ready=true;drawMap()};
    // Asked for with the first look at the map, not at the start.
    const open=openMap;openMap=()=>{image.src||=atlas.src;open()};
    // Some systems have no Japanese font. Then every letter is the same box.
    const both=(()=>{const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),ink=t=>{c.clearRect(0,0,40,40);c.font='30px sans-serif';c.fillText(t,2,32);return c.getImageData(0,0,40,40).data.join()};return ink('渋')!==ink('谷')})();
    const names=[...world.names].sort((a,b)=>b[4]-a[4]);
    world.drawLabels=c=>{
      const zoom=chartView.zoom,used=[];
      for(const [ja,en,x,z,rank] of names){
        if(zoom<[4,2.4,1,1][rank])continue;
        const [u,v]=projectMap(x,z);if(u<-60||v<-20||u>chartView.w+60||v>chartView.h+20)continue;
        const w=en.length*(rank>1?3.9:3.2)+6;if(used.some(q=>Math.abs(q[0]-u)<q[2]+w&&Math.abs(q[1]-v)<(both?25:14)))continue;used.push([u,v,w]);
        c.font=(rank>1?'700 12.5px':'600 11px')+' Barlow,sans-serif';c.fillStyle=rank>2?'#ffd9a0':rank?'#f8faf2':'#bfe3f4';c.strokeText(en,u,v);c.fillText(en,u,v);
        if(both&&ja!==en){c.font='10px sans-serif';c.fillStyle='#d5dedd';c.strokeText(ja,u,v+12);c.fillText(ja,u,v+12)}
      }
    };
    const note=$('mapCredit');note.hidden=false;note.textContent='Map data: '+world.creditLine;
  }
}
