// Everything that turns chunk data into something the game can use: the file
// format, meshes and the contact index. One self-contained function without
// page or renderer access, so the same text runs here and inside a worker.
// Positions inside a chunk are metres from its centre. Heights are metres
// above the map's zero. docs/WORLD_ENGINE.md describes the format.
function makeChunkTools(){
  const magic=0x31435748,version=1;                     // "HWC1"
  const cm=v=>Math.max(-32768,Math.min(32767,Math.round(v*100)));
  class Writer{
    constructor(){this.view=new DataView(new ArrayBuffer(1<<16));this.at=0}
    room(n){
      if(this.at+n<=this.view.byteLength)return;
      const next=new ArrayBuffer(Math.max(this.view.byteLength*2,this.at+n));
      new Uint8Array(next).set(new Uint8Array(this.view.buffer));this.view=new DataView(next);
    }
    u8(v){this.room(1);this.view.setUint8(this.at++,v)}
    i8(v){this.room(1);this.view.setInt8(this.at++,v)}
    u16(v){this.room(2);this.view.setUint16(this.at,v,true);this.at+=2}
    i16(v){this.room(2);this.view.setInt16(this.at,v,true);this.at+=2}
    u32(v){this.room(4);this.view.setUint32(this.at,v,true);this.at+=4}
    i32(v){this.room(4);this.view.setInt32(this.at,v,true);this.at+=4}
    f32(v){this.room(4);this.view.setFloat32(this.at,v,true);this.at+=4}
    done(){return this.view.buffer.slice(0,this.at)}
  }
  class Reader{
    constructor(buffer){this.view=new DataView(buffer);this.at=0}
    u8(){return this.view.getUint8(this.at++)}
    i8(){return this.view.getInt8(this.at++)}
    u16(){const v=this.view.getUint16(this.at,true);this.at+=2;return v}
    i16(){const v=this.view.getInt16(this.at,true);this.at+=2;return v}
    u32(){const v=this.view.getUint32(this.at,true);this.at+=4;return v}
    i32(){const v=this.view.getInt32(this.at,true);this.at+=4;return v}
    f32(){const v=this.view.getFloat32(this.at,true);this.at+=4;return v}
  }
  // d: {i,j,tile,base,step,ground,terrain:{n,h},nodes,roads,turns,buildings,props,areas}
  function encode(d){
    const w=new Writer();
    w.u32(magic);w.u16(version);w.u16(d.tile);w.i32(d.i);w.i32(d.j);w.f32(d.base||0);w.f32(d.step||.02);
    w.u8(d.ground||0);w.u8(0);w.u16(d.terrain.n);
    for(const n of [d.nodes,d.roads,d.turns,d.buildings,d.props,d.areas])w.u32(n.length);
    const high=y=>Math.max(-32768,Math.min(32767,Math.round((y-(d.base||0))/(d.step||.02))));
    for(const h of d.terrain.h)w.i16(high(h));
    for(const n of d.nodes){w.u32(n.id);w.i16(cm(n.x));w.i16(high(n.y));w.i16(cm(n.z));w.u8(n.control||0);w.i8(n.level||0)}
    for(const r of d.roads){
      w.u32(r.id);w.u32(r.from);w.u32(r.to);w.u16(Math.round(r.half*100));w.u16(r.name||0);
      w.u8(r.cls);w.u8(r.fwd);w.u8(r.back);w.u8(r.kind||0);w.i8(r.level||0);w.u8(r.speed);w.u8(r.surface||0);w.u8(Math.round((r.walk||0)*10));
      // Space the junction takes at each end, and who gives way there.
      w.u8(Math.round((r.gapA||0)*5));w.u8(Math.round((r.gapB||0)*5));w.u8(r.endA||0);w.u8(r.endB||0);w.u8(r.piers||0);w.u8(0);
      w.u16(r.pts.length/3);
      for(let k=0;k<r.pts.length;k+=3){w.i16(cm(r.pts[k]));w.i16(high(r.pts[k+1]));w.i16(cm(r.pts[k+2]))}
    }
    for(const t of d.turns){w.u32(t.from);w.u32(t.node);w.u32(t.to)}
    for(const b of d.buildings){
      w.u8(b.pts.length/2);w.u8(b.style);w.u8(b.seed);w.u8(b.flags||0);w.i16(high(b.base));w.u16(Math.round(b.height*50));
      for(const v of b.pts)w.i16(cm(v));
    }
    for(const p of d.props){w.u8(p.kit);w.u8(Math.round(p.yaw/(Math.PI*2)*256)&255);w.i16(cm(p.x));w.i16(high(p.y));w.i16(cm(p.z));w.u8(Math.round((p.scale||1)*64));w.u8(p.tint||0)}
    for(const a of d.areas){w.u8(a.kind);w.u8(a.pts.length/2);w.i16(high(a.y||0));for(const v of a.pts)w.i16(cm(v))}
    return w.done();
  }
  function decode(buffer){
    const r=new Reader(buffer);
    if(buffer.byteLength<52||r.u32()!==magic)throw Error('Not a chunk file');
    const v=r.u16();if(v!==version)throw Error('Chunk version '+v);
    const d={tile:r.u16(),i:r.i32(),j:r.i32(),base:r.f32(),step:r.f32(),ground:r.u8()};
    r.u8();const n=r.u16(),count=Array.from({length:6},()=>r.u32());
    // A cut or damaged file must not start a very long loop.
    if((n+1)**2*2+count[0]*12+count[1]*30+count[2]*12+count[3]*8+count[4]*10+count[5]*4>buffer.byteLength)throw Error('Damaged chunk '+d.i+','+d.j);
    const list=(k,f)=>Array.from({length:count[k]},f),high=()=>d.base+r.i16()*d.step,m=()=>r.i16()/100;
    d.terrain={n,h:Float32Array.from({length:(n+1)**2},high)};
    d.nodes=list(0,()=>({id:r.u32(),x:m(),y:high(),z:m(),control:r.u8(),level:r.i8()}));
    d.roads=list(1,()=>{
      const o={id:r.u32(),from:r.u32(),to:r.u32(),half:r.u16()/100,name:r.u16(),cls:r.u8(),fwd:r.u8(),back:r.u8(),kind:r.u8(),level:r.i8(),speed:r.u8(),surface:r.u8(),walk:r.u8()/10,
        gapA:r.u8()/5,gapB:r.u8()/5,endA:r.u8(),endB:r.u8(),piers:r.u8()};
      r.u8();
      const n=r.u16(),pts=o.pts=new Float32Array(n*3);
      for(let k=0;k<n*3;k+=3){pts[k]=m();pts[k+1]=high();pts[k+2]=m()}
      return o;
    });
    d.turns=list(2,()=>({from:r.u32(),node:r.u32(),to:r.u32()}));
    d.buildings=list(3,()=>{
      const n=r.u8(),o={style:r.u8(),seed:r.u8(),flags:r.u8(),base:high(),height:r.u16()/50,pts:null};
      o.pts=Float32Array.from({length:n*2},m);return o;
    });
    d.props=list(4,()=>({kit:r.u8(),yaw:r.u8()/256*Math.PI*2,x:m(),y:high(),z:m(),scale:r.u8()/64,tint:r.u8()}));
    d.areas=list(5,()=>{const kind=r.u8(),n=r.u8(),y=high();return {kind,y,pts:Float32Array.from({length:n*2},m)}});
    return d;
  }
  // The street graph of a whole map, "HWG1". Streets are grouped by the node
  // they leave, so a node stores only how many there are.
  function encodeGraph(g){
    const n=g.x.length,m=g.from.length,order=Uint32Array.from({length:m},(_,e)=>e).sort((a,b)=>g.from[a]-g.from[b]||a-b),count=new Uint8Array(n);
    for(const f of g.from)if(++count[f]>250)throw Error('Too many streets at node '+f);
    const w=new Writer();w.u32(0x31475748);w.u32(1);w.u32(n);w.u32(m);w.u32(g.bans.length);
    for(const a of [g.x,g.z])for(const v of a)w.f32(v);
    for(const e of order)w.i32(g.to[e]-g.from[e]);
    for(const v of g.bans)w.u32(v);
    for(const e of order)w.u16(Math.min(65535,Math.round(g.length[e]*10)));
    for(const e of order)w.u16(Math.min(65535,Math.round(g.cost[e]*50)));
    for(const v of g.level)w.u8(v);for(const v of count)w.u8(v);for(const e of order)w.u8(g.cls[e]);
    return w.done();
  }
  function decodeGraph(buffer){
    const v=new DataView(buffer);if(buffer.byteLength<20||v.getUint32(0,true)!==0x31475748||v.getUint32(4,true)!==1)throw Error('Not a street graph');
    const n=v.getUint32(8,true),m=v.getUint32(12,true),k=v.getUint32(16,true);let at=20;
    if(20+n*10+m*9+k*4!==buffer.byteLength)throw Error('Damaged street graph');
    const take=(Kind,count)=>{const a=new Kind(buffer.slice(at,at+count*Kind.BYTES_PER_ELEMENT));at+=a.byteLength;return a};
    const x=take(Float32Array,n),z=take(Float32Array,n),to=take(Int32Array,m),bans=take(Uint32Array,k),long=take(Uint16Array,m),time=take(Uint16Array,m),level=take(Uint8Array,n),count=take(Uint8Array,n),cls=take(Uint8Array,m);
    const from=new Uint32Array(m);let e=0;
    for(let a=0;a<n;a++)for(let i=0;i<count[a];i++)from[e++]=a;
    return {x,z,level,from,to:Uint32Array.from(to,(d,i)=>d+from[i]),cost:Float32Array.from(time,t=>Math.max(1,t)/50),length:Float32Array.from(long,l=>l/10),cls,bans};
  }
  const terrainAt=(d,x,z)=>{
    if(d.terrain.pad)return smoothAt(d.terrain,x,z,d.tile);
    const {n,h}=d.terrain,s=n/d.tile,u=Math.max(0,Math.min(n-.0001,(x+d.tile/2)*s)),v=Math.max(0,Math.min(n-.0001,(z+d.tile/2)*s));
    const i=u|0,j=v|0,a=u-i,b=v-j,k=i*(n+1)+j;
    return (h[k]*(1-b)+h[k+1]*b)*(1-a)+(h[k+n+1]*(1-b)+h[k+n+2]*b)*a;
  };
  // Surveyed ground: a quadratic spline over the grid. Its slope has no steps,
  // so a wheel feels none. tools/geo/ground.py uses the same formula.
  function smoothAt({n,pad},x,z,tile){
    const s=n/tile,u=(x+tile/2)*s+1,v=(z+tile/2)*s+1,w=n+3,i=Math.max(1,Math.min(n+1,Math.round(u))),j=Math.max(1,Math.min(n+1,Math.round(v))),a=u-i,b=v-j;
    const a0=.5*(.5-a)*(.5-a),a1=.75-a*a,a2=.5*(.5+a)*(.5+a),b0=.5*(.5-b)*(.5-b),b1=.75-b*b,b2=.5*(.5+b)*(.5+b),k=i*w+j;
    return a0*(b0*pad[k-w-1]+b1*pad[k-w]+b2*pad[k-w+1])+a1*(b0*pad[k-1]+b1*pad[k]+b2*pad[k+1])+a2*(b0*pad[k+w-1]+b1*pad[k+w]+b2*pad[k+w+1]);
  }

  // Direction and length along a road, with mitred normals at each point.
  function trace(pts){
    const n=pts.length/3,out=[];let s=0;
    for(let k=0;k<n;k++){
      const a=Math.max(0,k-1)*3,b=Math.min(n-1,k+1)*3,dx=pts[b]-pts[a],dz=pts[b+2]-pts[a+2],l=Math.hypot(dx,dz)||1;
      if(k)s+=Math.hypot(pts[k*3]-pts[k*3-3],pts[k*3+2]-pts[k*3-1]);
      out.push({x:pts[k*3],y:pts[k*3+1],z:pts[k*3+2],nx:-dz/l,nz:dx/l,s});
    }
    return out;
  }
  // The part of a traced road between two distances.
  function clip(line,from,to){
    const at=s=>{
      let k=1;while(k<line.length-1&&line[k].s<s)k++;
      const a=line[k-1],b=line[k],t=(s-a.s)/(b.s-a.s||1),m=(p,q)=>p+(q-p)*t;
      return {x:m(a.x,b.x),y:m(a.y,b.y),z:m(a.z,b.z),nx:m(a.nx,b.nx),nz:m(a.nz,b.nz),s};
    };
    if(to-from<.2)return [];
    return [at(from),...line.filter(p=>p.s>from+.05&&p.s<to-.05),at(to)];
  }
  // Parapets of a raised road, as runs of points on each side. They stop where
  // another raised road joins at the same height.
  function parapets(d,r,line=trace(r.pts)){
    const near=d.roads.filter(q=>q!==r&&q.kind===1&&(q.from===r.from||q.to===r.to||q.from===r.to||q.to===r.from)).map(q=>[q,trace(q.pts)]);
    const total=line.at(-1).s,fine=near.length?clip(line,0,total).concat(Array.from({length:Math.floor(total/4)},(_,k)=>clip(line,k*4,k*4+1)[0]).filter(Boolean)).sort((a,b)=>a.s-b.s):line;
    const joins=(x,y,z)=>near.some(([q,l])=>{
      for(let k=1;k<l.length;k++){
        const a=l[k-1],b=l[k],u=b.x-a.x,v=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*u+(z-a.z)*v)/(u*u+v*v||1)));
        if(Math.hypot(x-a.x-u*t,z-a.z-v*t)<q.half+.1&&Math.abs(a.y+(b.y-a.y)*t-y)<1.6)return true;
      }
    });
    const runs=[];
    for(const side of [-1,1]){
      let run=null;
      for(let k=1;k<fine.length;k++){
        const a=fine[k-1],b=fine[k],o=side*(r.half+.12);
        if(b.s-a.s<.01)continue;
        if(near.length&&joins((a.x+b.x)/2+(a.nx+b.nx)/2*o,(a.y+b.y)/2,(a.z+b.z)/2+(a.nz+b.nz)/2*o)){run=null;continue}
        if(!run)runs.push(run={side,line:[a]});
        run.line.push(b);
      }
    }
    return runs;
  }
  // Columns below a raised road: piers 1 centred, 2 on its right-hand side,
  // where two carriageways share a row.
  function piers(d,r,line=trace(r.pts)){
    const out=[];if(r.kind!==1||!r.piers)return out;
    for(let s=16;s<line.at(-1).s;s+=32){
      const [p]=clip(line,s,s+1);if(!p)continue;
      const o=r.piers===2?r.half+.4:0,x=p.x+p.nx*o,z=p.z+p.nz*o,g=terrainAt(d,x,z)-.4,h=p.y-1.15-g;
      if(h>2.6)out.push({x,z,g,h,nx:p.nx,nz:p.nz});
    }
    return out;
  }

  // --- Contact: road segments and walls, each listed by eight-metre cell.
  // Roads of a chunk may reach past its edge, up to one tile. The grid covers
  // whatever the chunk holds.
  const cell=8;
  function index(d,kits){
    let far=d.tile/2;
    for(const r of d.roads)for(let k=0;k<r.pts.length;k+=3)far=Math.max(far,Math.abs(r.pts[k])+r.half+r.walk,Math.abs(r.pts[k+2])+r.half+r.walk);
    const half=Math.ceil(Math.min(far+8,d.tile*1.5)/cell),side=half*2,low=-half*cell;
    const segs=[],walls=[];
    const wall=(x,z,u,v,y0,y1,r=.06)=>walls.push([x,z,u-x,v-z,y0,y1,r]);
    d.roads.forEach((r,n)=>{
      const p=r.pts;
      for(let k=0;k+5<p.length;k+=3){
        segs.push([p[k],p[k+1],p[k+2],p[k+3]-p[k],p[k+4]-p[k+1],p[k+5]-p[k+2],r.half,r.walk,n]);
      }
      // Parapets of a raised road, retaining walls of a sunken one.
      const beside=(line,o,up)=>{for(let k=1;k<line.length;k++){const a=line[k-1],b=line[k];
        wall(a.x+a.nx*o,a.z+a.nz*o,b.x+b.nx*o,b.z+b.nz*o,Math.min(a.y,b.y)-.5,Math.max(a.y,b.y)+up)}};
      const line=r.kind?trace(p):null;
      if(r.kind===1){
        for(const run of parapets(d,r,line))beside(run.line,run.side*(r.half+.12),1.1);
        for(const c of piers(d,r,line))wall(c.x+c.nz*.3,c.z-c.nx*.3,c.x-c.nz*.3,c.z+c.nx*.3,c.g,c.g+c.h,.6);
      }
      if(r.kind===2)for(const s of [-1,1])beside(line,s*(r.half+.12),6);
    });
    for(const b of d.buildings){
      const p=b.pts,n=p.length;
      for(let k=0;k<n;k+=2)wall(p[k],p[k+1],p[(k+2)%n],p[(k+3)%n],b.base-1,b.base+b.height);
    }
    // Street objects bring their own outline of upright bars.
    for(const p of d.props){
      const bars=kits?.[p.kit]?.solid,c=Math.cos(p.yaw),s=Math.sin(p.yaw),k=p.scale;
      if(bars)for(const [x,z,u,v,r,low,high] of bars)wall(p.x+(x*c-z*s)*k,p.z+(x*s+z*c)*k,p.x+(u*c-v*s)*k,p.z+(u*s+v*c)*k,p.y+low-.5,p.y+high*k,r*k);
      else if(p.kit!==3)wall(p.x,p.z,p.x,p.z,p.y-.5,p.y+3,p.kit===4?.5:.13);
    }
    function sort(list,reach,box){
      const start=new Uint32Array(side*side+1),spans=[];
      const at=v=>Math.max(0,Math.min(side-1,Math.floor((v-low)/cell)));
      for(const s of list){
        const [x,z,u,v]=box(s),e=reach(s);
        const a=[at(Math.min(x,u)-e),at(Math.max(x,u)+e),at(Math.min(z,v)-e),at(Math.max(z,v)+e)];
        spans.push(a);
        for(let i=a[0];i<=a[1];i++)for(let j=a[2];j<=a[3];j++)start[i*side+j+1]++;
      }
      for(let i=0;i<side*side;i++)start[i+1]+=start[i];
      const next=start.slice(),items=new Uint16Array(start[side*side]);
      spans.forEach((a,n)=>{for(let i=a[0];i<=a[1];i++)for(let j=a[2];j<=a[3];j++)items[next[i*side+j]++]=n});
      return {start,items};
    }
    return {side,low,cell,
      segs:Float32Array.from(segs.flat()),roads:sort(segs,s=>s[6]+s[7]+1.2,s=>[s[0],s[2],s[0]+s[3],s[2]+s[5]]),
      walls:Float32Array.from(walls.flat()),solid:sort(walls,s=>s[6]+2.6,s=>[s[0],s[1],s[0]+s[2],s[1]+s[3]])};
  }

  const linear=Uint8Array.from({length:256},(_,v)=>Math.round(255*Math.pow(v/255,2.2)));
  // --- Meshes. Small typed attributes keep a full chunk below half a megabyte.
  class Mesh{
    constructor(){this.pos=[];this.nor=[];this.uv=[];this.col=[];this.more=[];this.idx=[];this.n=0}
    v(x,y,z,nx,ny,nz,u,v,r=255,g=255,b=255,s=0,t=0,q=0,w=0){
      this.pos.push(x,y,z);this.nor.push(nx*127,ny*127,nz*127,0);this.uv.push(u,v);this.col.push(linear[r|0],linear[g|0],linear[b|0],255);this.more.push(s,t,q,w);
      return this.n++;
    }
    quad(a,b,c,d){this.idx.push(a,b,c,a,c,d)}
    done(name){
      if(!this.idx.length)return null;
      const pos=Float32Array.from(this.pos);let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9;
      for(let i=0;i<pos.length;i+=3){
        x0=Math.min(x0,pos[i]);x1=Math.max(x1,pos[i]);y0=Math.min(y0,pos[i+1]);y1=Math.max(y1,pos[i+1]);z0=Math.min(z0,pos[i+2]);z1=Math.max(z1,pos[i+2]);
      }
      // Leave out what the layer's material does not read.
      const bare=name==='road'||name==='walk'||name==='pool'||name==='water';
      return {name,pos,nor:Int8Array.from(this.nor),uv:Float32Array.from(this.uv),col:bare?null:Uint8Array.from(this.col),more:name==='mass'||name==='sign'?Uint8Array.from(this.more):null,
        idx:this.n>65535?Uint32Array.from(this.idx):Uint16Array.from(this.idx),
        sphere:[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,Math.hypot(x1-x0,y1-y0,z1-z0)/2]};
    }
  }
  // A strip along a line between two offsets. u runs across, v along.
  function ribbon(mesh,line,left,right,lift,{u=[0,1],scale=1/9,rgb=[255,255,255],across=false}={}){
    let last;
    for(const p of line){
      const a=mesh.v(p.x+p.nx*left,p.y+lift,p.z+p.nz*left,0,1,0,across?left*scale:u[0],p.s*scale,...rgb);
      const b=mesh.v(p.x+p.nx*right,p.y+lift,p.z+p.nz*right,0,1,0,across?right*scale:u[1],p.s*scale,...rgb);
      if(last)mesh.quad(last[0],last[1],b,a);
      last=[a,b];
    }
  }
  // An upright strip facing one side, between two heights above the line.
  function fence(mesh,line,offset,low,high,rgb,side){
    let last;
    for(const p of line){
      const x=p.x+p.nx*offset,z=p.z+p.nz*offset;
      const a=mesh.v(x,p.y+low,z,p.nx*side,0,p.nz*side,p.s/3,low/3,...rgb),b=mesh.v(x,p.y+high,z,p.nx*side,0,p.nz*side,p.s/3,high/3,...rgb);
      if(last)side>0?mesh.quad(last[0],last[1],b,a):mesh.quad(last[0],a,b,last[1]);
      last=[a,b];
    }
  }
  function block(mesh,x,y,z,w,h,d,rgb,c=1,s=0,more=[0,0,0,0]){
    const at=(u,v)=>[x+u*w/2*c-v*d/2*s,z+u*w/2*s+v*d/2*c];
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(p=>at(...p));
    for(let k=0;k<4;k++){
      const a=corners[k],b=corners[(k+1)%4],len=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/len,nz=-(b[0]-a[0])/len;
      mesh.quad(mesh.v(a[0],y,a[1],nx,0,nz,0,0,...rgb,...more),mesh.v(a[0],y+h,a[1],nx,0,nz,0,h,...rgb,...more),
        mesh.v(b[0],y+h,b[1],nx,0,nz,len,h,...rgb,...more),mesh.v(b[0],y,b[1],nx,0,nz,len,0,...rgb,...more));
    }
    mesh.quad(...corners.map(p=>mesh.v(p[0],y+h,p[1],0,1,0,p[0]/4,p[1]/4,...rgb,...more)).reverse());
  }
  // Walls with metre UVs. The facade shader draws the windows, so a tower
  // costs the same as a shed. Styles: 0 houses, 1 flats, 2 offices, 3 shops,
  // 10 plain steps of a mast in orange or white.
  const paint=[[214,205,188],[186,180,170],[163,160,156],[205,196,186],[176,150,128],[142,138,136],[222,219,210],[120,124,130]];
  // Triangles for a plan with any corners, by cutting off one ear at a time.
  // Convex plans, which most are, give a plain fan.
  function fill(p,turn){
    const left=Array.from({length:p.length/2},(_,k)=>k),out=[];
    const side=(a,b,c)=>((p[b*2]-p[a*2])*(p[c*2+1]-p[a*2+1])-(p[b*2+1]-p[a*2+1])*(p[c*2]-p[a*2]))*turn;
    while(left.length>3){
      let cut=-1;
      for(let k=1;k<=left.length&&cut<0;k++){
        const a=left[k-1],b=left[k%left.length],c=left[(k+1)%left.length];
        if(side(a,b,c)<=1e-6)continue;
        if(left.every(q=>q===a||q===b||q===c||side(a,b,q)<0||side(b,c,q)<0||side(c,a,q)<0))cut=k%left.length;
      }
      if(cut<0)cut=1;                                   // Corners in one line, or a plan that crosses itself.
      out.push([left[(cut+left.length-1)%left.length],left[cut],left[(cut+1)%left.length]]);left.splice(cut,1);
    }
    out.push(left);return out;
  }
  function tower(mesh,b,roofs){
    const p=b.pts,n=p.length,mast=b.style===10,rgb=mast?[[196,66,34],[226,222,214]][b.seed&1]:paint[b.seed&7],y=b.base,h=b.height;let run=0,area=0;
    for(let k=0;k<n;k+=2)area+=p[k]*p[(k+3)%n]-p[(k+2)%n]*p[k+1];
    const more=[b.style,b.seed,Math.min(255,h),0],turn=area>0?1:-1;
    for(let k=0;k<n;k+=2){
      const x=p[k],z=p[k+1],u=p[(k+2)%n],v=p[(k+3)%n],len=Math.hypot(u-x,v-z);if(len<.05)continue;
      const nx=(v-z)/len*turn,nz=-(u-x)/len*turn;
      const q=[mesh.v(x,y-1.5,z,nx,0,nz,run,-1.5,...rgb,...more),mesh.v(x,y+h,z,nx,0,nz,run,h,...rgb,...more),
        mesh.v(u,y+h,v,nx,0,nz,run+len,h,...rgb,...more),mesh.v(u,y-1.5,v,nx,0,nz,run+len,-1.5,...rgb,...more)];
      turn>0?mesh.quad(...q):mesh.quad(...q.reverse());run+=len;
    }
    const top=[];for(let k=0;k<n;k+=2)top.push(mesh.v(p[k],y+h,p[k+1],0,1,0,p[k],p[k+1],118,120,122,...more));
    for(const [a,b,c] of fill(p,turn))turn>0?mesh.idx.push(top[a],top[c],top[b]):mesh.idx.push(top[a],top[b],top[c]);
    if(mast){const low=[];for(let k=0;k<n;k+=2)low.push(mesh.v(p[k],y-1.5,p[k+1],0,-1,0,p[k],p[k+1],...rgb,...more));for(const [a,b,c] of fill(p,turn))turn>0?mesh.idx.push(low[a],low[b],low[c]):mesh.idx.push(low[a],low[c],low[b])}
    if(roofs&&h>8&&!mast){
      let x=0,z=0;for(let k=0;k<n;k+=2){x+=p[k]*2/n;z+=p[k+1]*2/n}
      const a=Math.atan2(p[3]-p[1],p[2]-p[0]),c=Math.cos(a),s=Math.sin(a),w=Math.hypot(p[2]-p[0],p[3]-p[1])*.26;
      block(mesh,x+c*w*.5,y+h,z+s*w*.5,2.6,2.2+(b.seed&3)*.4,2.8,[150,150,148],c,s,[9,b.seed,0,0]);
      if(b.seed&4)block(mesh,x-c*w*.7,y+h,z-s*w*.7,1.7,1.1,1.1,[176,178,176],c,s,[9,b.seed,0,0]);
    }
  }
  // Ground at terrain resolution, cut away inside the chunk's openings (areas
  // of kind 1). Every chunk an opening touches lists it, whoever owns the road.
  function terrainMesh(mesh,d,lower,coarse=1){
    const {n}=d.terrain,step=d.tile/n*coarse,rgb=d.ground===1?[104,116,72]:[150,149,146];
    const deep=d.areas.filter(a=>a.kind===1).map(a=>a.pts);
    // Inside an opening, or closer than m to its edge.
    const open=(x,z,m)=>deep.some(p=>{
      let within=false,near=false;
      for(let k=0,l=p.length-2;k<p.length;l=k,k+=2){
        const a=p[l],b=p[l+1],u=p[k]-a,v=p[k+1]-b;
        if((b>z)!==(p[k+1]>z)&&x<a+u*(z-b)/v)within=!within;
        if(m){const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v||1)));if(Math.hypot(x-a-u*t,z-b-v*t)<m)near=true}
      }
      return within||near;
    });
    const plate=(x,z,size)=>{
      const q=[[x,z],[x,z+size],[x+size,z+size],[x+size,z]].map(([u,v])=>{
        const y=terrainAt(d,u,v)-lower,e=2,nx=(terrainAt(d,u-e,v)-terrainAt(d,u+e,v))/(2*e),nz=(terrainAt(d,u,v-e)-terrainAt(d,u,v+e))/(2*e),l=Math.hypot(nx,1,nz);
        return mesh.v(u,y,v,nx/l,1/l,nz/l,u/8,v/8,...rgb);
      });
      mesh.quad(...q);
    };
    for(let i=0;i<n/coarse;i++)for(let j=0;j<n/coarse;j++){
      const x=-d.tile/2+i*step,z=-d.tile/2+j*step;
      if(!deep.length||!open(x+step/2,z+step/2,step*.71)){plate(x,z,step);continue}
      const parts=8,s=step/parts;
      for(let a=0;a<parts;a++)for(let b=0;b<parts;b++)if(!open(x+(a+.5)*s,z+(b+.5)*s,0))plate(x+a*s,z+b*s,s);
    }
  }
  const lineColour={white:[232,230,222],yellow:[226,170,58]};
  function roadMeshes(d,out){
    const {road,walk,paint,body,glow}=out;
    d.roads.forEach((r,order)=>{
      const line=trace(r.pts),total=line.at(-1).s,lift=.03+(order%5)*.004;
      ribbon(road,line,-r.half,r.half,lift,{});
      const room=gap=>Math.min(total*.4,gap),a=room(r.gapA),b=room(r.gapB),mid=clip(line,a,total-b);
      if(r.walk)for(const s of [-1,1]){
        const inner=s*r.half,outer=s*(r.half+r.walk);
        ribbon(walk,mid,Math.min(inner,outer),Math.max(inner,outer),.15,{scale:.4,across:true});
        fence(walk,mid,inner,0,.15,[190,190,188],-s);
      }
      if(mid.length<2)return;
      const mark=(o,w,dash=0,rgb=lineColour.white)=>{
        if(!dash){ribbon(paint,mid,o-w,o+w,lift+.018,{rgb,scale:.2,across:true});return}
        for(let s=a+dash/2;s<total-b-dash*.5;s+=dash)ribbon(paint,clip(mid,s,Math.min(s+dash*.45,total-b)),o-w,o+w,lift+.018,{rgb,scale:.2,across:true});
      };
      const lanes=r.fwd+r.back,wide=2*r.half/Math.max(1,lanes);
      if(lanes>1)for(let k=1;k<lanes;k++)r.back&&k===r.back?mark(-r.half+k*wide,.075,0,lanes>2?lineColour.yellow:lineColour.white):mark(-r.half+k*wide,.06,8);
      if(r.half>3)for(const s of [-1,1])mark(s*(r.half-.22),.06);
      // Stop lines and crossings at signals.
      for(const [control,s,dir] of [[r.endA,a,1],[r.endB,total-b,-1]]){
        if(control!==1)continue;
        const p=clip(mid,dir>0?s+4.2:s-4.7,dir>0?s+4.7:s-4.2);if(p.length<2)continue;
        const side=dir>0?[-r.half+.3,r.half-2*r.half*r.fwd/lanes-.1]:[r.half-2*r.half*r.fwd/lanes+.1,r.half-.3];
        if(side[1]-side[0]>1)ribbon(paint,p,side[0],side[1],lift+.02,{rgb:lineColour.white,scale:.2,across:true});
        const bar=clip(mid,dir>0?s+.5:s-3.4,dir>0?s+3.4:s-.5);
        if(bar.length>1)for(let o=-r.half+.5;o<r.half-.5;o+=.95)ribbon(paint,bar,o,o+.48,lift+.019,{rgb:lineColour.white,scale:.2,across:true});
      }
      if(r.kind===1){
        const grey=[158,158,154],deck=-1.15;
        for(const s of [-1,1])fence(body,line,s*(r.half+.24),deck,.05,grey,s);
        for(const {side:s,line:run} of parapets(d,r,line)){
          const o=s*(r.half+.12);
          fence(body,run,o+s*.12,0,1.02,grey,s);fence(body,run,o,-.1,1.02,grey,-s);
          ribbon(body,run,Math.min(o,o+s*.12),Math.max(o,o+s*.12),1.02,{rgb:grey,scale:.3,across:true});
        }
        // Underside, facing down.
        let last;for(const p of line){
          const o=r.half+.24,u=body.v(p.x-p.nx*o,p.y+deck,p.z-p.nz*o,0,-1,0,0,p.s/4,...grey),v=body.v(p.x+p.nx*o,p.y+deck,p.z+p.nz*o,0,-1,0,1,p.s/4,...grey);
          if(last)body.quad(last[0],u,v,last[1]);last=[u,v];
        }
        for(const c of piers(d,r,line)){
          block(body,c.x,c.g,c.z,1.2,c.h,1.8,[148,148,146],c.nz,-c.nx);
          block(body,c.x,c.g+c.h-1.1,c.z,1.3,1.1,r.piers===2?r.half*2+.8:r.half*1.6,[148,148,146],c.nz,-c.nx);
        }
      }
      if(r.kind===2)for(const p of [line]){
        // Retaining walls up to the street, with a lid over the deep part.
        let last;
        for(const q of p){
          const depth=Math.max(0,terrainAt(d,q.x,q.z)-q.y),row=[];
          for(const s of [-1,1]){
            const o=s*(r.half+.12),x=q.x+q.nx*o,z=q.z+q.nz*o;
            row.push(body.v(x,q.y-.1,z,-q.nx*s,0,-q.nz*s,q.s/3,0,150,150,148),body.v(x,q.y+depth+(depth>.3?.5:0),z,-q.nx*s,0,-q.nz*s,q.s/3,depth/3,172,172,168));
            const w=q.x+q.nx*(o+s*2.6),v=q.z+q.nz*(o+s*2.6);
            row.push(body.v(x,q.y+depth+.1,z,0,1,0,0,q.s/3,150,150,146),body.v(w,q.y+depth+.1,v,0,1,0,1,q.s/3,150,150,146));
          }
          row.push(body.v(q.x-q.nx*(r.half+.12),q.y+5,q.z-q.nz*(r.half+.12),0,-1,0,0,q.s/3,120,120,118),body.v(q.x+q.nx*(r.half+.12),q.y+5,q.z+q.nz*(r.half+.12),0,-1,0,1,q.s/3,120,120,118),depth);
          if(last){
            body.quad(last[0],row[0],row[1],last[1]);body.quad(last[4],last[5],row[5],row[4]);
            if(depth>.05||last[10]>.05){body.quad(last[2],row[2],row[3],last[3]);body.quad(last[6],last[7],row[7],row[6])}
            if(depth>5.3&&last[10]>5.3){
              body.quad(last[8],row[8],row[9],last[9]);
              const c=(last[10]+depth)/2;if((q.s/16|0)%2===0)block(glow,q.x,q.y+4.85,q.z,.5,.1,2.4,[255,236,196],q.nz,-q.nx);
            }
          }
          last=row;
        }
      }
    });
  }
  // A kit written by tools/blender/env: objects by number, each with a body
  // and a glowing part at two levels, back to metres.
  function decodeKit(head,buffer){
    const kits=[];
    for(const o of head.items)kits[o.id]={id:o.id,name:o.name,solid:o.solid,reach:o.reach,levels:o.levels.map(parts=>parts.map(p=>{
      if(!p)return null;
      const [n,m,pos,nor,col,idx]=p;
      return {pos:Float32Array.from(new Int16Array(buffer,pos,n*3),v=>v/1000),nor:Float32Array.from(new Int8Array(buffer,nor,n*3),v=>v/127),col:new Uint8Array(buffer,col,n*3),idx:new Uint16Array(buffer,idx,m)};
    }))};
    return kits;
  }
  // Fixed objects. Those with a model go back as a plain list for instancing.
  // Without a model a simple post becomes part of the square.
  function propMeshes(d,out,kits){
    const {body:props,glow,pool,trees}=out;
    for(const p of d.props){
      const c=Math.cos(p.yaw),s=Math.sin(p.yaw),k=kits?.[p.kit];
      if(p.kit===3){trees.push(p.x,p.y,p.z,p.scale,p.tint);continue}
      if(k)out.things.push(p.x,p.y,p.z,p.yaw,p.scale,p.kit);
      else if(p.kit===0){
        block(props,p.x,p.y,p.z,.15,7.6,.15,[92,98,100],c,s);block(props,p.x+c*1.1,p.y+7.5,p.z+s*1.1,2.3,.12,.16,[92,98,100],c,s);
        block(glow,p.x+c*1.9,p.y+7.38,p.z+s*1.9,.8,.12,.3,[255,238,205],c,s);
      }else if(p.kit===1){block(props,p.x,p.y,p.z,.28,9.4,.28,[132,130,124]);block(props,p.x,p.y+8.4,p.z,1.9,.12,.12,[86,86,84],c,s)}
      else if(p.kit===2)block(props,p.x,p.y,p.z,.13,5.4,.13,[96,102,104]);
      else if(p.kit===4){block(props,p.x,p.y,p.z,1.1,1.83,.72,[196,52,42],c,s);block(glow,p.x-s*.37,p.y+.85,p.z+c*.37,.9,.8,.02,[226,240,255],c,s)}
      else block(props,p.x,p.y,p.z,.3,1,.3,[120,124,126],c,s);
      if(p.kit===0){
        const x=p.x+c*2.4,z=p.z+s*2.4,y=p.y+.09,q=[[-6,-8],[-6,8],[6,8],[6,-8]].map(([u,v])=>pool.v(x+u*c-v*s,y,z+u*s+v*c,0,1,0,u/12+.5,v/16+.5,255,214,158));
        pool.quad(...q);
      }
    }
  }
  const layers=()=>({land:new Mesh(),road:new Mesh(),walk:new Mesh(),paint:new Mesh(),mass:new Mesh(),body:new Mesh(),glow:new Mesh(),pool:new Mesh(),trees:[],things:[]});
  const collect=o=>Object.entries(o).map(([k,m])=>Array.isArray(m)?null:m.done(k)).filter(Boolean);
  // Full detail for one chunk. `trees` holds x, y, z, scale and tint per tree,
  // `things` x, y, z, turn, scale and kit number per street object.
  function detail(d,kits){
    const o=layers();
    terrainMesh(o.land,d,.1);roadMeshes(d,o);for(const b of d.buildings)tower(o.mass,b,true);propMeshes(d,o,kits);
    return {meshes:collect(o),trees:Float32Array.from(o.trees),things:Float32Array.from(o.things)};
  }
  // A coarse tile from the chunks below it: buildings as plain volumes, the
  // wider roads, no objects. level 1 keeps every building, 2 only what shows.
  function massing(list,level,cx,cz){
    const o=layers();
    for(const d of list){
      const dx=(d.i+.5)*d.tile-cx,dz=(d.j+.5)*d.tile-cz,moved=d.buildings.filter(b=>level<2||b.height>13);
      const m=layers();
      terrainMesh(m.land,d,level<2?.45:1.2,Math.min(d.terrain.n,level<2?4:8));
      for(const r of d.roads)if(r.kind!==2&&r.half>(level<2?3.4:6)){
        const line=trace(r.pts);ribbon(m.body,level<2?line:[line[0],line.at(-1)],-r.half,r.half,.05,{rgb:[74,75,78]});
        if(r.kind===1)for(const s of [-1,1])fence(m.body,line,s*(r.half+.2),-1.1,1,[158,158,154],s);
      }
      for(const b of moved)tower(m.mass,b,false);
      for(const [k,part] of Object.entries(m)){
        if(!part.n)continue;                       // Also skips the two lists.
        const t=o[k==='land'?'body':k],base=t.n;
        for(let i=0;i<part.pos.length;i+=3)t.pos.push(part.pos[i]+dx,part.pos[i+1],part.pos[i+2]+dz);
        for(const key of ['nor','uv','col','more'])for(const v of part[key])t[key].push(v);
        for(const v of part.idx)t.idx.push(v+base);
        t.n+=part.n;
      }
    }
    return {meshes:collect(o),trees:new Float32Array(0)};
  }
  const buffersOf=(meshes,contact)=>[...meshes.flatMap(m=>[m.pos,m.nor,m.uv,m.col,m.more,m.idx].filter(Boolean)),
    ...contact?Object.values(contact).flatMap(v=>v?.start?[v.start,v.items]:v?.buffer?[v]:[]):[]].map(a=>a.buffer);
  return {version,encode,decode,encodeGraph,decodeGraph,decodeKit,index,detail,massing,terrainAt,trace,clip,parapets,piers,buffersOf,
    parts:{Reader,Mesh,ribbon,fence,block,tower,propMeshes,layers,collect}};
}
const chunkTools=makeChunkTools();
