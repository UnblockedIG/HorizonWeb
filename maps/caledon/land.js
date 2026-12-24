// The first square of Caledon: Westford, the lake and the Glenmere loop.
// Shared bounds for physical surfaces, scenery exclusions, rendering and navigation.
const grounds={
  apron:{x:-265,z:9,w:72,d:104},
  strip:{x:-312,z:-54,w:22,d:628},
  gravel:{x:-274,z:-110,w:54,d:134},
  slalom:{x:-238,z:-114,w:18,d:142},
  access:{x:-224,z:42,w:10,d:12}
};
Object.assign(starts,{
  skidpad:{x:-265,z:26,a:0,offset:0},
  drag:{x:-317,z:211,a:0,offset:0},
  slalom:{x:-238,z:-45,a:0,offset:0},
  gravel:{x:-273,z:-50,a:0,offset:0}
});
function paved(x,z){
  return insideArea(x,z,grounds.apron)||insideArea(x,z,grounds.strip)||
    insideArea(x,z,grounds.slalom)||insideArea(x,z,grounds.access);
}
function testArea(x,z,pad=0){
  if(x> -219+pad)return false;
  for(const k in grounds)if(insideArea(x,z,grounds[k],pad))return true;
  return false;
}
const lakeLevel = -4.4;
function shore(x,z) {
  return Math.hypot((x-131)/93,(z+12)/123)+.045*Math.sin(z*.069+x*.023)+.025*Math.cos(x*.09);
}
function originalGround(x,z) {
  if(x<=-229)return 7;
  const field = 3.4*Math.sin(x*.021+z*.008)+2.6*Math.sin(z*.028)+1.65*Math.cos(x*.043-z*.013)
    +.58*Math.sin(x*.063+z*.045) + 7*smooth((-x-70)/140);
  const height=mix(-7,1.2 + field*.58 - 3.28*smooth((x-5)/28)*smooth((100-x)/30)*smooth((z+150)/40),smooth((shore(x,z)-.84)/.46));
  return x>=-195?height:mix(7,height,smooth((x+229)/34));
}
function route() {
  const knots=[[0,0],[0,-42],[-15,-93],[-22,-146],[39,-196],[139,-207],[219,-173],
    [263,-96],[267,4],[241,84],[181,146],[90,168],[26,145],[-27,111],[-103,140],
    [-183,118],[-220,42],[-193,-34],[-142,-93],[-89,-82],[-79,-28],[-109,32],
    [-78,75],[-20,67],[0,35]];
  const pts=[];
  const at = i=>knots[(i+knots.length)%knots.length];
  for(let i=0;i<knots.length;i++){
    const n=Math.ceil(Math.hypot(at(i+1)[0]-at(i)[0],at(i+1)[1]-at(i)[1]));
    for(let j=0;j<n;j++){
      const t=j/n;
      function spline(k) {
        const a=at(i-1)[k],b=at(i)[k],c=at(i+1)[k],d=at(i+2)[k];
        return b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)));
      }
      pts.push({x:spline(0),z:spline(1)});
    }
  }
  let length=0;
  pts.forEach((p,i)=>{
    const next=pts[(i+1)%pts.length],prev=pts[(i+pts.length-1)%pts.length];
    p.a=Math.atan2(next.x-prev.x,prev.z-next.z);
    p.s=length;
    p.dx=next.x-p.x;p.dz=next.z-p.z;
    p.len=Math.hypot(p.dx,p.dz);
    length+=p.len;
  });
  return {pts,length};
}
const track=route();
function nearest(x,z) {
  let index=0,d2=Infinity;
  for(let i=0;i<track.pts.length;i++){
    const p=track.pts[i],dd=(p.x-x)**2+(p.z-z)**2;
    if(dd<d2){index=i;d2=dd}
  }
  return track.pts[index];
}
const cells=new Map();
track.pts.forEach(p=>insert(cells,p,12));
function loopDistance(x,z){
  let best=1e5;
  const list=cells.get(key(x,z));
  if(list) for(const p of list){
    const u=x-p.x,v=z-p.z,t=clamp((u*p.dx+v*p.dz)/(p.len*p.len),0,1);
    best=Math.min(best,(u-t*p.dx)**2+(v-t*p.dz)**2);
  }
  return Math.sqrt(best);
}
// Set contact data in-place so the suspension, tire solver and effects share a surface.
function localContact(w){
  const {x,z}=w;
  if(testArea(x,z)){
    const hard=paved(x,z);
    w.surface=hard?'asphalt':'gravel';
    w.rough=hard?0:.98;
    w.y=ground(x,z)+.061+(hard?0:.012*Math.sin(x*7)*Math.sin(z*3));
    return;
  }
  const d=loopDistance(x,z),bumpy=smooth((d-4.65)/1.4);
  w.rough=smooth((d-4.32)/.85);
  w.surface=d<4.5?'asphalt':d<5.25?'gravel':'grass';
  w.y=ground(x,z)+(1-bumpy)*.055+bumpy*.035*Math.sin(x*1.7)*Math.cos(z*1.94);
}
defineMap({
  home:track.pts[0],
  waypoint(x,z){
    if(!testArea(x,z,4))return recoveryPoint(x,z);
    if(insideArea(x,z,grounds.strip))return starts.drag;
    if(insideArea(x,z,grounds.slalom))return starts.slalom;
    if(insideArea(x,z,grounds.gravel))return starts.gravel;
    return starts.skidpad;
  },
  markHeight:(x,z,kind)=>x<=-219&&testArea(x,z)?.08:kind==='asphalt'?.083:kind==='gravel'?.051:.025,
  // The timed quarter mile, south to north.
  strip:{area:grounds.strip,from:207,to:-193}
});
