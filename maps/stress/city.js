// A made-up city for engine tests. It is not Tokyo and copies no real place.
// Everything is a pure function of position, so any part of a 32 km map can be
// produced on its own, in any order, in a worker. The pattern repeats every two
// kilometres: the centre and the far edge of any size hold the same work.
// `plots` sets how finely blocks are divided. The 64 km2 around central Tokyo
// average 3,038 buildings per square kilometre, 10,802 at the most (PLATEAU
// catalogue, 2025). 1.6 gives 2,892 here, 7 gives 11,238 and 1 gives 1,895.
// One 256 m square then averages 190 buildings, 32 road pieces, 128 objects.
function makeStressCity(size,tile=256,plots=1.6){
  const pitch=64,per=tile/pitch,edge=size/2/pitch;             // Street lines run from -edge to edge-1.
  const mod=(a,n)=>((a%n)+n)%n;
  const hash=(a,b,c=0)=>{
    let h=Math.imul(a^0x9e3779b9,0x85ebca6b)^Math.imul(b+0x7f4a7c15,0xc2b2ae35)^Math.imul(c+17,0x27d4eb2f);
    h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);return ((h^h>>>15)>>>0)/4294967296;
  };
  const warp=(x,z)=>[x+11*Math.sin(z/283)+5*Math.sin(x/171+z/211),z+10*Math.sin(x/307)+4*Math.cos(z/157+x/223)];
  const height=(x,z)=>11+5*Math.sin(x/910+z/1370)+4*Math.cos(z/830-x/1210);
  // Road classes: half width, footway, lanes each way, km/h.
  const minor={cls:1,half:2.7,walk:0,fwd:1,back:1,speed:30},collector={cls:2,half:4.2,walk:2.2,fwd:1,back:1,speed:40},
    arterial={cls:3,half:7.4,walk:3.4,fwd:2,back:2,speed:50},ramp={cls:4,half:2.7,walk:0,fwd:1,back:0,speed:40},express={cls:5,half:4,walk:0,fwd:2,back:0,speed:80};
  const kind=k=>{const m=mod(k,8);return m===0?arterial:m===4?collector:minor};
  const id=(level,a,b)=>(level<<24|(a+2048)<<12|(b+2048))>>>0;
  const inside=(x,z)=>x>=-edge&&x<edge&&z>=-edge&&z<edge;
  // A north-south arterial dips under an east-west one every two kilometres.
  const dive=(kx,kz)=>mod(kx,32)===0&&mod(kz,32)===0;
  const buried=(kx,kz)=>mod(kx,32)===0&&(mod(kz,32)===1||mod(kz,32)===31);
  const at=k=>k*pitch+pitch/2;
  const lerp=(a,b,t)=>a+(b-a)*t,ease=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
  const nodeXZ=n=>{
    const level=n>>>24,a=(n>>>12&4095)-2048,b=(n&4095)-2048;
    return level===0?[at(a),at(b)]:level===1?[at(a),at((b-mod(b,2))/2)+(mod(b,2)?4.4:-4.4)]:[at((a-mod(a,2))/2)+(mod(a,2)?4.4:-4.4),at(b)];
  };
  // Every road that starts at line crossing kx, kz. `path(t)` gives the
  // unwarped position and the height above the street.
  function roadsAt(kx,kz,emit){
    const straight=(x,z,u,v)=>t=>[lerp(x,u,t),lerp(z,v,t),0];
    if(inside(kx,kz)&&!buried(kx,kz)){
      const here=id(0,kx,kz);
      // East-west, then north-south. Every second side street is one way.
      if(inside(kx+1,kz)&&!buried(kx+1,kz)){
        const c=kind(kz),m=mod(kz,8);
        emit({...c,...m===2?{back:0}:m===6?{back:0,turned:true}:0,from:here,to:id(0,kx+1,kz),length:pitch,path:straight(at(kx),at(kz),at(kx+1),at(kz)),n:4});
      }
      const c=kind(kx),m=mod(kx,8),low=mod(kx,32)===0&&mod(kz,32)===30,out=mod(kx,32)===0&&mod(kz,32)>=30||dive(kx,kz);
      if(low&&inside(kx,kz+4))emit({...c,walk:0,kind:2,from:here,to:id(0,kx,kz+4),length:pitch*4,n:32,
        path:t=>[at(kx),lerp(at(kz),at(kz+4),t),-6.4*ease(Math.min(t,1-t)*2.2)]});
      else if(!out&&inside(kx,kz+1)&&!buried(kx,kz+1)){
        // Some back streets are missing, which leaves larger blocks.
        if(!(c===minor&&m===3&&hash(kx,kz,5)<.3))
          emit({...c,...m===2?{back:0}:m===6?{back:0,turned:true}:0,from:here,to:id(0,kx,kz+1),length:pitch,path:straight(at(kx),at(kz),at(kx),at(kz+1)),n:4});
      }
    }
    // Elevated expressways above some arterials, one carriageway each way.
    if(mod(kz,16)===8&&mod(kx,4)===2&&inside(kx,kz)&&inside(kx+4,kz)){
      const a=[at(kx),at(kz)-4.4],b=[at(kx+4),at(kz)-4.4],up=t=>9.5;
      emit({...express,kind:1,level:1,piers:2,from:id(1,kx,kz*2),to:id(1,kx+4,kz*2),length:256,n:16,path:t=>[lerp(a[0],b[0],t),a[1],up(t)]});
      emit({...express,kind:1,level:1,from:id(1,kx+4,kz*2+1),to:id(1,kx,kz*2+1),length:256,n:16,path:t=>[lerp(b[0],a[0],t),a[1]+8.8,up(t)]});
      const m=mod(kx,32);
      const slip=(from,to,x0,x1,side,down)=>emit({...ramp,kind:1,piers:1,level:1,from,to,length:pitch*3,n:24,path:t=>{
        const s=(down?t:1-t)*192,o=s<48?lerp(4.4,11,ease(s/48)):s<140?11:lerp(11,5,ease((s-140)/52));
        return [lerp(x0,x1,t),at(kz)+side*o,9.5*(1-ease((s-34)/158))];
      }});
      if(m===26&&inside(kx+3,kz)){                              // Eastbound off, westbound on.
        slip(id(1,kx,kz*2),id(0,kx+3,kz),at(kx),at(kx+3),-1,true);
        slip(id(0,kx+3,kz),id(1,kx,kz*2+1),at(kx+3),at(kx),1,false);
      }
      if(m===30&&inside(kx+1,kz)){                              // Eastbound on, westbound off.
        slip(id(0,kx+1,kz),id(1,kx+4,kz*2),at(kx+1),at(kx+4),-1,false);
        slip(id(1,kx+4,kz*2+1),id(0,kx+1,kz),at(kx+4),at(kx+1),1,true);
      }
    }
    if(mod(kx,32)===8&&mod(kz,4)===2&&inside(kx,kz)&&inside(kx,kz+4)){
      emit({...express,kind:1,level:2,piers:2,from:id(2,kx*2,kz+4),to:id(2,kx*2,kz),length:256,n:16,path:t=>[at(kx)-4.4,lerp(at(kz+4),at(kz),t),17]});
      emit({...express,kind:1,level:2,from:id(2,kx*2+1,kz),to:id(2,kx*2+1,kz+4),length:256,n:16,path:t=>[at(kx)+4.4,lerp(at(kz),at(kz+4),t),17]});
    }
  }
  // What a road meets at one end: the space the junction takes, and who waits.
  // 0 free, 1 signal, 2 give way, 4 merge.
  function endOf(n,r,arriving){
    if(n>>>24)return r.cls===4?[arriving?16:10,arriving?4:0]:[.4,0];
    const kx=(n>>>12&4095)-2048,kz=(n&4095)-2048;if(dive(kx,kz))return [.4,0];
    const gap=Math.max(kind(kx).half,kind(kz).half)+1.4,along=r.cls===4||(r.from>>>12&4095)!==(r.to>>>12&4095);
    if(signals(kx,kz))return [gap,1];
    const own=r.cls===4?0:r.cls,other=kind(along?kx:kz).cls;
    return [gap,other>own||other===own&&!along?2:0];
  }
  const roadId=r=>(Math.imul(r.from,2654435761)^Math.imul(r.to,1597334677))>>>0;
  const signals=(kx,kz)=>{const a=kind(kx),b=kind(kz);return a!==minor&&b!==minor&&!dive(kx,kz)};
  // No right turn from an arterial into a one-way side street.
  const noTurn=(kx,kz)=>kind(kz)===arterial&&(mod(kx,8)===2||mod(kx,8)===6);
  function chunk(i,j){
    const cx=(i+.5)*tile,cz=(j+.5)*tile,near=(x,z)=>{const [u,v]=warp(x,z);return [u-cx,v-cz]};
    const n=tile/16,h=new Float32Array((n+1)**2);
    for(let a=0;a<=n;a++)for(let b=0;b<=n;b++)h[a*(n+1)+b]=height(i*tile+a*tile/n,j*tile+b*tile/n);
    const d={i,j,tile,base:0,step:.01,ground:0,terrain:{n,h},nodes:[],roads:[],turns:[],buildings:[],props:[],areas:[]};
    const seen=new Set();
    const addNode=(n,control)=>{
      if(seen.has(n))return;seen.add(n);
      const level=n>>>24,[x,z]=nodeXZ(n),[u,v]=near(x,z);
      d.nodes.push({id:n,x:u,z:v,y:height(u+cx,v+cz)+[0,9.5,17][level],control,level});
    };
    for(let kx=i*per;kx<(i+1)*per;kx++)for(let kz=j*per;kz<(j+1)*per;kz++){
      if(inside(kx,kz)&&!buried(kx,kz))addNode(id(0,kx,kz),signals(kx,kz)?1:0);
      roadsAt(kx,kz,r=>{
        const pts=new Float32Array((r.n+1)*3);
        for(let k=0;k<=r.n;k++){
          const [x,z,y]=r.path(r.turned?1-k/r.n:k/r.n),[u,v]=near(x,z);
          pts[k*3]=u;pts[k*3+1]=height(u+cx,v+cz)+y;pts[k*3+2]=v;
        }
        const from=r.turned?r.to:r.from,to=r.turned?r.from:r.to;
        const [gapA,endA]=endOf(from,r,false),[gapB,endB]=endOf(to,r,true);
        d.roads.push({id:roadId({from,to}),from,to,gapA,gapB,endA,endB,piers:r.piers||0,half:r.half,walk:r.walk,cls:r.cls,fwd:r.fwd,back:r.back,kind:r.kind||0,level:r.level||0,speed:r.speed,surface:0,name:0,pts});
        if(r.level)for(const n of [from,to])if(n>>>24)addNode(n,0);
        // Lamps, poles, trees and machines along the street.
        if(r.kind||r.turned&&r.cls>1)return;
        const step=r.cls===3?16:32,line=k=>{const t=k/r.length,[x,z]=r.path(t),[u,v]=r.path(Math.min(1,t+.01)),[p,q]=r.path(Math.max(0,t-.01)),l=Math.hypot(u-p,v-q);return [x,z,-(v-q)/l,(u-p)/l]};
        for(let s=step/2,k=0;s<r.length;s+=step,k++){
          const [x,z,nx,nz]=line(s),side=(k+kx+kz)%2?1:-1;
          const put=(kit,side,o,seed)=>{
            const [u,v]=near(x+nx*o*side,z+nz*o*side);
            d.props.push({kit,x:u,z:v,y:height(u+cx,v+cz)+(r.walk?.14:-.05),yaw:mod(Math.atan2(-nz*side,-nx*side),Math.PI*2),scale:kit===3?.8+hash(kx,kz,k+seed)*.5:1,tint:hash(kx,kz,k+seed)*255|0});
          };
          if(r.cls===3&&s>20&&s<40)for(let m=0;m<6;m++)for(const e of [-1,1]){
            // A guardrail in the middle of the block, in four-metre modules.
            const t=(30+m*4)/r.length;if(t>.9)continue;
            const [u,v]=r.path(t),[p,q]=near(u+nx*(r.half+.22)*e,v+nz*(r.half+.22)*e);
            d.props.push({kit:5,x:p,z:q,y:height(p+cx,q+cz)+.14,yaw:mod(Math.atan2(-nz*e,-nx*e),Math.PI*2),scale:1,tint:0});
          }
          if(r.cls===3){if(k%2)put(0,side,r.half+.5,1);else{put(3,1,r.half+1.1,2);put(3,-1,r.half+1.1,3)}}
          else if(r.cls===2)put(0,side,r.half+.4,1);
          else put(1,side,r.half+.3,1);
          if(r.cls<3&&hash(kx,kz,k+40)<.13)put(4,-side,r.half+(r.walk?1.5:.62),4);
          if(r.cls===2&&hash(kx,kz,k+50)<.4)put(8,side,r.half+1.6,5);
          if(k===0&&r.cls<3&&hash(kx,kz,k+60)<.4)put(7,-1,r.half+.25,6);
        }
      });
      if(noTurn(kx,kz)&&inside(kx-1,kz)&&inside(kx+1,kz)){
        const here=id(0,kx,kz),west=id(0,kx-1,kz),east=id(0,kx+1,kz);
        for(const [from,step] of [[west,1],[east,-1]]){
          const next=id(0,kx,kz+step);
          if(inside(kx,kz+step))d.turns.push({from:from===west?roadId({from:west,to:here}):roadId({from:here,to:east}),node:here,to:next});
        }
      }
      block(kx,kz);
    }
    // Openings in the ground above the underpass, for every square they touch.
    for(let kx=i*per-1;kx<=(i+1)*per;kx++)if(mod(kx,32)===0)for(let kz=j*per-5;kz<=(j+1)*per;kz++)roadsAt(kx,kz,r=>{
      if(r.kind!==2)return;
      const left=[],right=[],reach=tile/2+24;
      for(let k=0;k<=64;k++){
        const [x,z,y]=r.path(k/64),[u,v]=near(x,z);if(y>-.06||Math.abs(v)>reach||Math.abs(u)>reach)continue;
        left.push(u-r.half-1.4,v);right.unshift(u+r.half+1.4,v);
      }
      if(left.length>2)d.areas.push({kind:1,y:0,pts:Float32Array.from([...left,...right])});
    });
    function block(kx,kz){
      if(!inside(kx,kz)||!inside(kx+1,kz+1))return;
      const side=k=>{const c=kind(k);return c.half+c.walk+.7},raised=k=>mod(k,16)===8?4:0;
      const x0=at(kx)+side(kx),x1=at(kx+1)-side(kx+1),z0=at(kz)+side(kz)+raised(kz),z1=at(kz+1)-side(kz+1)-raised(kz+1);
      const wide=kind(kx)===arterial||kind(kx+1)===arterial||kind(kz)===arterial||kind(kz+1)===arterial;
      const bi=mod(kx>>2,8),bj=mod(kz>>2,8),heart=Math.max(0,1-Math.hypot(bi-3.5,bj-4.5)/3),r=hash(kx,kz);
      if(!wide&&r<.03)return;                         // A small open plot.
      const part=wide?1:Math.sqrt(plots),grid=plots>1?32:8;
      const nx=Math.round((wide?(heart>.4&&r<.5?1:2):heart>.5?3:4)*part),nz=Math.round((wide?2:heart>.5?2:3)*part);
      for(let a=0;a<nx;a++)for(let b=0;b<nz;b++){
        const q=hash(kx*grid+a,kz*grid+b,1),t=hash(kx*grid+a,kz*grid+b,2),gap=wide?.5:(.35+q*.7)/part;
        if(!wide&&t<.045)continue;                               // Parking space.
        const u0=lerp(x0,x1,a/nx)+gap,u1=lerp(x0,x1,(a+1)/nx)-gap*.4,v0=lerp(z0,z1,b/nz)+gap*.5,v1=lerp(z0,z1,(b+1)/nz)-gap*.5;
        const tall=wide?14+t*24+heart*heart*(60+q*90):heart>.5?12+t*22:5.6+t*3.8+(q>.82?8:0);
        const cut=wide&&q>.7?Math.min(3,(u1-u0)*.2):0;
        const plan=cut?[[u0+cut,v0],[u1,v0],[u1,v1],[u0,v1],[u0,v0+cut]]:[[u0,v0],[u1,v0],[u1,v1],[u0,v1]];
        const pts=new Float32Array(plan.length*2);let base=1e9;
        plan.forEach(([x,z],k)=>{const [u,v]=near(x,z);pts[k*2]=u;pts[k*2+1]=v;base=Math.min(base,height(u+cx,v+cz))});
        d.buildings.push({style:wide?(tall>40||q<.5?2:3):tall>11?1:0,seed:q*256|0,flags:0,base,height:tall,pts});
      }
    }
    return d;
  }
  // The whole street graph as flat arrays, one entry per direction of travel.
  function graph(){
    const ids=new Map(),x=[],z=[],from=[],to=[],cost=[],length=[],cls=[],level=[];
    const node=n=>{let k=ids.get(n);if(k===undefined){k=x.length;ids.set(n,k);const [u,v]=nodeXZ(n),[p,q]=warp(u,v);x.push(p);z.push(q);level.push(n>>>24)}return k};
    const link=(a,b,r)=>{from.push(a);to.push(b);length.push(r.length);cost.push(r.length/(r.speed/3.6)+(r.cls<3?2:.6));cls.push(r.cls)};
    for(let kx=-edge;kx<edge;kx++)for(let kz=-edge;kz<edge;kz++)roadsAt(kx,kz,r=>{
      const a=node(r.turned?r.to:r.from),b=node(r.turned?r.from:r.to);link(a,b,r);if(r.back)link(b,a,r);
    });
    const bans=[];
    for(let kx=-edge+1;kx<edge-1;kx++)for(let kz=-edge+1;kz<edge-1;kz++)if(noTurn(kx,kz)){
      const h=ids.get(id(0,kx,kz)),w=ids.get(id(0,kx-1,kz)),e=ids.get(id(0,kx+1,kz)),s=ids.get(id(0,kx,kz+1)),n=ids.get(id(0,kx,kz-1));
      if(h===undefined)continue;
      if(w!==undefined&&s!==undefined)bans.push(w,h,s);if(e!==undefined&&n!==undefined)bans.push(e,h,n);
    }
    return {ids:Uint32Array.from(ids.keys()),x:Float32Array.from(x),z:Float32Array.from(z),level:Uint8Array.from(level),from:Uint32Array.from(from),to:Uint32Array.from(to),
      cost:Float32Array.from(cost),length:Float32Array.from(length),cls:Uint8Array.from(cls),bans:Uint32Array.from(bans)};
  }
  return {tile,size,chunk,graph,height,warp,roadsAt,at};
}
