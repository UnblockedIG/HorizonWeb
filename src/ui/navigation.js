// The mini and full maps use the same physical coordinates and polyline data.
const chart=$('atlasMap'),mini=$('map').getContext('2d');
const nav={enabled:true,zoom:1,goal:null,route:null,travel:null,resume:false,check:0};
const chartView={...bounds(),zoom:1};
const mapRoads=new Map();
const pathEnds=new WeakMap();
function cacheLine(id,p,q){
  if(!mapRoads.has(id))mapRoads.set(id,new Map());
  const layers=mapRoads.get(id),k=p.line.kind;
  if(!layers.has(k))layers.set(k,new Path2D());
  const path=layers.get(k);
  if(pathEnds.get(path)!==p)path.moveTo(p.x,p.z);
  path.lineTo(q.x,q.z);pathEnds.set(path,q);
}
for(const [id,points] of roadsByTile)for(const p of points)cacheLine(id,p,p.line.pts[p.i+1]);
for(const {pts} of loops)for(const p of pts)cacheLine(tileKey(p.x,p.z),p,pts[(p.i+1)%pts.length]);
// The first map keeps the names older saves use.
const navKey=()=>(journey.career?'horizon.career.navigation':'horizon.navigation')+(world.id==='caledon'?'':'.'+world.id);
function saveNav(){
  const {enabled,zoom,goal}=nav;
  try{storage.setItem(navKey(),JSON.stringify({version:1,enabled,zoom,goal}))}catch{}
}
function plotRoute(){
  if(!nav.goal){nav.route=null;return}
  if(world.plotRoute)return world.plotRoute();
  const start=closestRoad(sim.x,sim.z,world.onLevel&&(line=>world.onLevel(line,sim)));
  const end=closestRoad(nav.goal.x,nav.goal.z);
  nav.route=directions(start,end);nav.check=time+.6;
}
function chooseGoal(dest){
  nav.travel=dest?.id||null;
  nav.goal=dest?{x:dest.x,z:dest.z,id:dest.id,region:dest.region,name:dest.name}:null;
  if(dest)nav.enabled=true;
  plotRoute();saveNav();drawMap();
}
function restoreNavigation(){
  try{
    const data=JSON.parse(storage.getItem(navKey()));
    if(data?.version===1){
      nav.enabled=data.enabled!==false;nav.zoom=clamp(Number(data.zoom)||1,.5,3);
      const goal=data.goal;
      if(goal&&Number.isFinite(goal.x+goal.z)&&regionAt(goal.x,goal.z)?.id===goal.region){
        nav.goal=goal;nav.travel=goal.id;plotRoute();
      }
    }
  }catch{}
}
function routeProgress(){
  const r=nav.route;
  if(!r)return;
  let d=Infinity,index=r.cursor;
  for(let i=Math.max(0,r.cursor-15);i<Math.min(r.cursor+64,r.path.length);i++){
    const p=r.path[i],s=(sim.x-p.x)**2+(sim.z-p.z)**2;
    if(s<d){d=s;index=i}
  }
  r.cursor=index;
  if(d>25*25&&time>=nav.check)plotRoute();
}
const distanceText=m=>m>=1000?(m/1000).toFixed(2)+' km':Math.round(m)+' m';
function renderRoadMap(c,x,z,scale,w,h,small,baseOnly=false){
  c.save();c.translate(w/2,h/2);if(small&&!baseOnly)c.rotate(-sim.a);
  c.scale(scale,scale);c.translate(-x,-z);
  const radius=(small?w*.5:Math.hypot(w,h)*.5)/scale+16;
  c.fillStyle=small?'#4887a9':'#316788';
  for(const lake of world.shores||[]){
    c.beginPath();
    for(let j=0;j<96;j++){
      const a=tau*j/96,dx=lake.rx*Math.cos(a),dz=lake.rz*Math.sin(a);
      let r=1;
      if(!small)for(let k=0;k<4;k++)r+=1-lake.radius(lake.x+r*dx,lake.z+r*dz);
      c.lineTo(lake.x+r*dx,lake.z+r*dz);
    }c.fill();
  }
  for(const b of [...world.yards||[],...pads]){
    c.fillStyle=b.loose?'#a07e5b':'#7b8a89';c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
  }
  c.lineJoin=c.lineCap='round';
  // A map picture already shows every street. Up close the lines are sharper.
  if(small||!world.atlas||chartView.zoom>=6)for(const border of [true,false]){
    if(!small&&world.atlasRoads)for(const [kind,path] of world.atlasRoads())streetLine(c,kind,path,border,small,scale);
    for(let i=Math.floor((x-radius)/tileSize);i<=Math.floor((x+radius)/tileSize);i++)
      for(let j=Math.floor((z-radius)/tileSize);j<=Math.floor((z+radius)/tileSize);j++){
        const group=mapRoads.get(cellId(i,j));if(!group)continue;
        for(const [kind,path] of group)streetLine(c,kind,path,border,small,scale);
      }
  }
  if(!baseOnly)routeLine(c,x,z,scale,small,radius);
  c.restore();
}
function streetLine(c,kind,path,border,small,scale){
  const dirt=kind==='dirt'||kind==='gravel',motor=kind==='motorway',half=world.roadWidths?.[kind]??classes[kind]?.[0]??4.5;
  c.strokeStyle=border?'#1b3038':dirt?'#ceaa71':motor?'#ffbe68':'#d9e1dd';
  c.lineWidth=Math.max(half*1.88,(small?5:motor?3:1.85)/scale)+(border?(small?3:1.6)/scale:0);
  c.stroke(path);
}
function routeLine(c,x,z,scale,small,radius){
  if(nav.route){
    const r=nav.route;c.beginPath();
    let line=false;
    for(let i=r.cursor;i<r.path.length;i++){
      const p=r.path[i];
      if(small&&(Math.abs(p.x-x)>radius||Math.abs(p.z-z)>radius)){line=false;continue}
      if(line)c.lineTo(p.x,p.z);else c.moveTo(p.x,p.z);
      line=true;
    }
    c.strokeStyle='#a94113';c.lineWidth=(small?10:6)/scale;c.stroke();
    c.strokeStyle='#ff652a';c.lineWidth=(small?7:4)/scale;c.stroke();
  }
}
// Reproject an overscanned road layer. At 2 samples per map pixel, rotation
// still has subpixel coverage. Route progress and all markers remain live.
const roadLayer={image:$('mapBase'),scale:0};
const markerImages=new Map();
function drawRoadLayer(c,x,z,s){
  const b=roadLayer;
  if(b.scale!==s||Math.abs(b.x-x)*s>86||Math.abs(b.z-z)*s>86){
    const g=b.image.getContext('2d');
    g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,576,576);
    renderRoadMap(g,x,z,s,576,576,true,true);
    b.x=x;b.z=z;b.scale=s;
  }
  b.image.style.transform='rotate('+(-sim.a)+'rad) translate('+((b.x-x)*s/5.76)+'%,'+((b.z-z)*s/5.76)+'%)';
  if(nav.route){
    c.save();c.translate(200,200);c.rotate(-sim.a);
    c.scale(s,s);c.translate(-x,-z);
    routeLine(c,x,z,s,true,200/s+16);c.restore();
  }
}
function marker(c,x,y,r,angle,player,selected){
  if(c===mini&&!angle){
    const key=r*4+(player?2:0)+(selected?1:0);
    let sprite=markerImages.get(key);
    if(!sprite){
      sprite=document.createElement('canvas');sprite.width=sprite.height=2*(r+14);
      marker(sprite.getContext('2d'),r+14,r+14,r,0,player,selected);
      markerImages.set(key,sprite);
    }
    c.drawImage(sprite,x-r-14,y-r-14);
    return;
  }
  c.save();c.translate(x,y);c.rotate(angle);c.beginPath();
  if(player){c.moveTo(0,-r);c.lineTo(r*.79,r);c.lineTo(0,.63*r);c.lineTo(-r*.79,r)}
  else{c.moveTo(0,-r);c.lineTo(r,0);c.lineTo(0,r);c.lineTo(-r,0)}
  c.closePath();c.lineWidth=player?2:1.7;c.strokeStyle='#fff';c.fillStyle=player||selected?'#ff531e':'#22323c';
  c.shadowBlur=4;c.shadowColor='#132128';c.fill();c.stroke();c.restore();
}
const lastMap={};
function minimap(){
  $('miniFrame').hidden=$('map').hidden=$('openAtlas').hidden=!nav.enabled;
  $('guide').hidden=!nav.enabled||!nav.goal;
  if(!nav.enabled)return;
  routeProgress();
  if(lastMap.x===sim.x&&lastMap.z===sim.z&&lastMap.a===sim.a&&lastMap.zoom===nav.zoom&&
    lastMap.goal===nav.goal&&lastMap.route===nav.route&&lastMap.cursor===nav.route?.cursor)return;
  lastMap.x=sim.x;lastMap.z=sim.z;lastMap.a=sim.a;lastMap.zoom=nav.zoom;
  lastMap.goal=nav.goal;lastMap.route=nav.route;lastMap.cursor=nav.route?.cursor;
  const c=mini,s=nav.zoom*1.04;
  c.clearRect(0,0,400,400);c.save();
  drawRoadLayer(c,sim.x,sim.z,s);eventRadar(c,s);
  const cs=Math.cos(sim.a),sn=Math.sin(sim.a);
  for(const dest of destinations){
    const x=dest.x-sim.x,z=dest.z-sim.z;
    if((x*x+z*z)*s*s>220*220)continue;
    marker(c,200+s*(x*cs+z*sn),200+s*(z*cs-x*sn),11,0,false,nav.goal?.id===dest.id);
  }
  if(nav.goal){
    const x=nav.goal.x-sim.x,z=nav.goal.z-sim.z,d=Math.hypot(x,z),f=Math.min(s,166/Math.max(1,d));
    marker(c,200+f*(x*cs+z*sn),200+f*(z*cs-x*sn),16,0,false,true);
    const route=nav.route;
    $('guide').textContent=nav.goal.name+' · '+(d<18?'Arrived':route?distanceText(route.rest[route.cursor]):'No road connection');
  }
  marker(c,200,200,22,0,true);
  c.fillStyle='#fff';c.font='bold 25px sans-serif';c.textAlign='center';c.fillText('N',200-160*sn,209-160*cs);
  c.restore();
}
function projectMap(x,z){
  const v=chartView;
  return [v.w/2+(x-v.x)*v.scale,v.h/2+(z-v.z)*v.scale];
}
function drawMap(){
  if(panel!=='atlas')return;
  const v=chartView,c=chart.getContext('2d'),w=v.w=chart.clientWidth,h=v.h=chart.clientHeight;
  const ratio=Math.min(devicePixelRatio,2);
  chart.width=w*ratio;chart.height=h*ratio;c.scale(ratio,ratio);
  const s=v.scale=.96*v.zoom*Math.min(w/(v.east-v.west),h/(v.south-v.north));
  c.fillStyle='#142329';c.fillRect(0,0,w,h);
  c.save();c.translate(w/2,h/2);c.scale(s,s);c.translate(-v.x,-v.z);
  if(world.atlas){if(world.atlas.ready)c.drawImage(world.atlas.image,v.west,v.north,v.east-v.west,v.south-v.north)}
  else for(const r of regions){
    // A lightweight shaded relief cache per region. Zooming keeps roads vector-sharp.
    if(!r.relief){
      const m=r.relief=document.createElement('canvas');m.width=384;m.height=384;
      const paint=m.getContext('2d'),pixels=paint.createImageData(m.width,m.height);
      for(let j=0;j<m.height;j++)for(let i=0;i<m.width;i++){
        const x=r.west+(r.east-r.west)*i/m.width,z=r.north+(r.south-r.north)*j/m.height;
        const height=farGround(x,z),edge=farGround(x-6,z-8)-height,shade=clamp(1+edge*.09,.67,1.28);
        const rgb=world.relief(x,z,height);
        const light=shade*(.92+height*.0026+(height%10<.85?.08:0));
        pixels.data.set([rgb[0]*light,rgb[1]*light,rgb[2]*light,255],(j*m.width+i)*4);
      }
      paint.putImageData(pixels,0,0);
    }
    c.drawImage(r.relief,r.west,r.north,r.east-r.west,r.south-r.north);
  }
  c.restore();renderRoadMap(c,v.x,v.z,s,w,h,false);
  c.textAlign='center';c.font='700 12px Barlow,sans-serif';c.fillStyle='#f3f5ec';c.strokeStyle='#16282dc9';c.lineWidth=3;
  if(world.drawLabels)world.drawLabels(c);
  else for(const [x,z,label] of world.labels){
    const [u,b]=projectMap(x,z);c.strokeText(label,u,b);c.fillText(label,u,b);
  }
  for(const d of destinations)marker(c,...projectMap(d.x,d.z),6.7,0,false,d.id===nav.travel);
  for(const e of eventList)eventIcon(c,...projectMap(e.origin.x,e.origin.z),e,9);
  if(nav.goal)marker(c,...projectMap(nav.goal.x,nav.goal.z),10,0,false,true);
  marker(c,...projectMap(sim.x,sim.z),10,sim.a,true);
  c.fillText('N',24,24);c.fillRect(23,31,2,18);
  // A line around what is built, and a scale that suits the zoom.
  if(world.atlas){const [x0,z0]=projectMap(v.west,v.north),[x1,z1]=projectMap(v.east,v.south);c.setLineDash([9,6]);c.lineWidth=2;c.strokeStyle='#ff8a55';c.strokeRect(x0,z0,x1-x0,z1-z0);c.setLineDash([])}
  const tick=500/v.zoom;c.fillRect(w-19-tick*s,h-17,tick*s,2);c.fillText(distanceText(tick),w-19-tick*s/2,h-24);
  $('selection').textContent=nav.goal?nav.goal.name+' · '+(nav.route?distanceText(nav.route.rest[nav.route.cursor]):'No road connection'):'Click a road to set a waypoint';
  $('goPlace').disabled=!nav.travel;$('clearRoute').disabled=!nav.goal;
  $('navEnabled').checked=nav.enabled;
  for(const el of $('places').children)el.classList.toggle('chosen',el.dataset.id===nav.travel);
}
function overview(){
  const v=chartView;v.zoom=1;v.x=(v.west+v.east)/2;v.z=(v.north+v.south)/2;drawMap();
}
function openMap(){if(nav.goal)plotRoute();overview()}
function closeMap(){
  if(nav.resume)play();else show(state==='home'?'':'paused');
  nav.resume=false;
}
function toggleAtlas(){
  if(panel==='atlas')return closeMap();
  nav.resume=state==='drive';
  if(nav.resume)pause();
  show('atlas');
}
function toggleNavigation(){nav.enabled=!nav.enabled;saveNav();drawMap()}
function zoomNav(by){
  if(panel==='atlas'){chartView.zoom=clamp(chartView.zoom*by,1,world.atlas?40:12);drawMap()}
  else{nav.zoom=clamp(nav.zoom*by,.5,3);saveNav()}
}
$('navEnabled').oninput=toggleNavigation;
$('openAtlas').onclick=toggleAtlas;
$('more').onclick=()=>zoomNav(1.5);$('less').onclick=()=>zoomNav(1/1.5);
$('overview').onclick=overview;
$('locate').onclick=()=>{Object.assign(chartView,{x:sim.x,z:sim.z,zoom:4});drawMap()};
$('clearRoute').onclick=()=>chooseGoal(null);
$('goPlace').onclick=()=>{
  const id=nav.travel;if(!id)return;nav.resume=false;chooseGoal(null);travel(id);
};
for(const dest of destinations){
  const b=document.createElement('button');b.dataset.id=dest.id;b.textContent=dest.name;
  b.title=dest.description;b.onclick=()=>{chooseGoal(dest);if(chartView.zoom>1){chartView.x=dest.x;chartView.z=dest.z;drawMap()}};
  $('places').appendChild(b);
}
chart.onwheel=e=>{e.preventDefault();zoomNav(e.deltaY<0?1.3:1/1.3)};
let dragMap;
chart.onpointerdown=e=>{chart.setPointerCapture(e.pointerId);dragMap=[e.clientX,e.clientY,chartView.x,chartView.z]};
chart.onpointermove=e=>{
  if(!dragMap)return;
  const [x,z,a,b]=dragMap,v=chartView;
  v.x=clamp(a-(e.clientX-x)/v.scale,v.west,v.east);v.z=clamp(b-(e.clientY-z)/v.scale,v.north,v.south);
  drawMap();
};
chart.onpointercancel=()=>dragMap=null;
chart.onpointerup=e=>{
  if(!dragMap)return;
  const [u,v]=dragMap;dragMap=null;
  if(Math.hypot(e.clientX-u,e.clientY-v)>5)return;
  const b=chart.getBoundingClientRect(),x=chartView.x+(e.clientX-b.left-b.width/2)/chartView.scale,z=chartView.z+(e.clientY-b.top-b.height/2)/chartView.scale;
  let point,d=11/chartView.scale;
  for(const event of eventList)if(Math.hypot(event.origin.x-x,event.origin.z-z)<d)return previewEvent(event);
  for(const place of destinations){
    const range=Math.hypot(place.x-x,place.z-z);
    if(range<d){d=range;point=place}
  }
  if(point)return chooseGoal(point);
  if(!regionAt(x,z))return;
  const p=closestRoad(x,z);chooseGoal({name:p.line.name,x:p.x,z:p.z,region:regionAt(p.x,p.z).id});
};
window.addEventListener('resize',drawMap);
