// Version 2 chunks: squares made from surveyed streets by tools/geo. The
// ground is one complete set of polygons on a smooth height field: carriageway,
// footway, island, lane, green, railway, water and plot. Nothing overlaps, so
// nothing flickers and no border has a step. Roads above and below it are
// ribbons. Mesh and contact come from the same data: what is drawn is what the
// wheel touches. Runs in the chunk worker, so it may name only `tools`.
function addStreets(tools){
  const {Reader,Mesh,ribbon,fence,block,tower,propMeshes,layers,collect}=tools.parts,{trace,terrainAt}=tools,old={decode:tools.decode,index:tools.index,detail:tools.detail,massing:tools.massing};
  const ROAD=1,FOOT=2,ISLAND=3,LANE=4,GREEN=5,RAIL=6,WATER=7,PLOT=8,HOLE=9;
  const lift=[0,0,.15,.18,0,0,0,0,0,0];                 // Height above the ground, by kind.
  tools.ground={ROAD,FOOT,ISLAND,LANE,GREEN,RAIL,WATER,PLOT,HOLE,lift};
  tools.decode=buffer=>{
    const v=new DataView(buffer);if(buffer.byteLength<80||v.getUint32(0,true)!==0x31435748||v.getUint16(4,true)!==2)return old.decode(buffer);
    const r=new Reader(buffer);r.at=6;
    const d={version:2,tile:r.u16(),i:r.i32(),j:r.i32(),base:r.f32(),step:r.f32(),ground:r.u8()},made=r.u8();
    const n=r.u16(),count=Array.from({length:13},()=>r.u32()),w=n+3;
    if(count.reduce((a,b)=>a+b,0)*4+w*w*2>buffer.byteLength)throw Error('Damaged chunk '+d.i+','+d.j);
    const high=()=>d.base+r.i16()*d.step,m=()=>r.i16()/100,list=(k,f)=>Array.from({length:count[k]},f);
    const steps=(Kind,size,scale)=>{const a=new Kind(size);let s=0;for(let k=0;k<size;k++){s=(s+r.u16())&0xffff;a[k]=scale?((s<<16)>>16)*scale:s}return a};
    // Terrain is stored as what each point differs from its neighbours.
    const raw=new Int32Array(w*w);
    for(let i=0;i<w;i++)for(let j=0;j<w;j++)raw[i*w+j]=((r.u16()+(i?raw[(i-1)*w+j]:0)+(j?raw[i*w+j-1]:0)-(i&&j?raw[(i-1)*w+j-1]:0))<<16)>>16;
    d.terrain={n,pad:Float32Array.from(raw,q=>d.base+q*d.step)};
    d.nodes=list(0,()=>({id:r.u32(),x:m(),y:high(),z:m(),control:r.u8(),level:r.i8()}));
    d.roads=list(1,()=>{
      const o={id:r.u32(),from:r.u32(),to:r.u32(),half:r.u16()/100,name:r.u16(),cls:r.u8(),fwd:r.u8(),back:r.u8(),kind:r.u8(),level:r.i8(),speed:r.u8(),phaseA:r.u8(),walk:r.u8()/10,gapA:r.u8()/5,gapB:r.u8()/5,endA:r.u8(),endB:r.u8(),phaseB:r.u8()};
      r.u8();const k=r.u16(),pts=o.pts=new Float32Array(k*3);for(let q=0;q<k*3;q+=3){pts[q]=m();pts[q+1]=high();pts[q+2]=m()}
      // Lanes keep a usual width in the middle of the street, as they are painted.
      const lanes=o.fwd+o.back;o.lane=o.cls>3?(o.cls===5?3.25:3.4):Math.min(3.4,(2*o.half-(o.cls>1?.9:.5))/lanes);return o;
    });
    d.turns=list(2,()=>({from:r.u32(),node:r.u32(),to:r.u32()}));
    d.buildings=list(3,()=>{const k=r.u8(),o={style:r.u8(),seed:r.u8(),flags:r.u8(),base:high(),height:r.u16()/50,pts:null};o.pts=Float32Array.from({length:k*2},m);return o});
    d.props=list(4,()=>({kit:r.u8(),yaw:r.u8()/256*Math.PI*2,x:m(),y:high(),z:m(),scale:r.u8()/64,tint:r.u8()}));
    d.areas=[];
    d.surfaces=list(6,()=>{
      const o={kind:r.u8(),flags:r.u8(),y:high()},rings=r.u16(),k=r.u16(),t=r.u16();o.rings=Uint16Array.from({length:rings},()=>r.u16());o.x=steps(Float32Array,k,.01);o.z=steps(Float32Array,k,.01);o.tris=steps(Uint16Array,t*3);return o;
    });
    d.decks=list(7,()=>{
      const o={edge:r.u32(),kind:r.u8(),flags:r.u8(),cls:r.u8(),level:r.i8(),wl:r.u8()/10,wr:r.u8()/10},k=r.u16();o.line=Array.from({length:k},()=>({x:m(),y:high(),z:m(),l:r.u16()/100,r:r.u16()/100,g:high()}));
      const p=trace(Float32Array.from(o.line.flatMap(q=>[q.x,q.y,q.z])));o.line.forEach((q,i)=>{q.nx=p[i].nx;q.nz=p[i].nz;q.s=p[i].s});return o;
    });
    d.walls=list(8,()=>{const kind=r.u8(),k=r.u8();return {kind,pts:Array.from({length:k},()=>[m(),m(),high(),high()])}});
    d.marks=list(9,()=>{const type=r.u8(),y=r.u8(),k=r.u8(),w=r.u8()/20;return {type,w,phase:(y>>1)/127,pts:Array.from({length:k},()=>y&1?[m(),m(),high()]:[m(),m()])}});
    d.decals=list(10,()=>{const id=r.u8();return {id:id&127,yaw:r.u8()/256*Math.PI*2,x:m(),y:high(),z:m(),w:r.u8()/20,l:r.u8()/20,slope:made?r.i8()/400:0,deck:made?id>127:null}});
    d.heads=list(11,()=>({x:m(),y:high(),z:m(),yaw:r.u8()/256*Math.PI*2,axis:r.u8(),phase:r.u8(),kind:r.u8()}));
    d.signs=list(12,()=>{const shape=r.u8(),k=r.u8();return {shape,post:k&15,ground:k>>4,x:m(),y:high(),z:m(),yaw:r.u16()/65536*Math.PI*2,w:r.u16()/100,h:r.u16()/100,arm:r.u16()/100,foot:high(),uv:[r.u16(),r.u16(),r.u16(),r.u16()]}});
    return d;
  };
  const border=(d,a,b,c,e)=>{const h=d.tile/2-.02;return a>h&&c>h||a<-h&&c<-h||b>h&&e>h||b<-h&&e<-h};
  function eachEdge(s,f){
    let at=0;
    for(const n of s.rings){for(let k=0;k<n;k++){const a=at+k,b=at+(k+1)%n;f(s.x[a],s.z[a],s.x[b],s.z[b])}at+=n}
  }

  // --- Contact. `ribs` are the pieces of raised, open and covered roads, `flats`
  // the triangles whose height differs from the ground, `kerbs` their edges.
  const cell=8;
  tools.index=(d,kits)=>{
    if(d.version!==2)return old.index(d,kits);
    const segs=[],ribs=[],flats=[],kerbs=[],walls=[];let far=d.tile/2;
    // How far a piece of road reaches past its end, to fill the wedge at a bend.
    const bend=(p,k)=>{
      if(!k||k===p.length-1)return .5;
      const a=p[k-1],b=p[k],c=p[k+1],u=b.x-a.x,v=b.z-a.z,s=c.x-b.x,t=c.z-b.z;
      return .02+(Math.max(b.l+o.wl,b.r+o.wr))*Math.min(.6,Math.abs(Math.atan2(u*t-v*s,u*s+v*t))/2);
    };let o;
    const reach=(x,z,e)=>{far=Math.max(far,Math.abs(x)+e,Math.abs(z)+e)};
    d.roads.forEach((r,n)=>{const p=r.pts;for(let k=0;k+5<p.length;k+=3)segs.push(p[k],p[k+1],p[k+2],p[k+3]-p[k],p[k+4]-p[k+1],p[k+5]-p[k+2],r.half,0,n)});
    d.decks.forEach((deck,n)=>{
      o=deck;const p=o.line;for(const q of p)reach(q.x,q.z,Math.max(q.l,q.r)+3);
      // The very ends reach a little further, over the joint to the next piece.
      for(let k=1;k<p.length;k++)ribs.push([p[k-1].x,p[k-1].y,p[k-1].z,p[k].x-p[k-1].x,p[k].y-p[k-1].y,p[k].z-p[k-1].z,p[k-1].l,p[k].l,p[k-1].r,p[k].r,o.wl,o.wr,n,bend(p,k-1),bend(p,k)]);
    });
    for(const s of d.surfaces){
      if(!lift[s.kind]&&s.kind!==HOLE&&s.kind!==WATER&&s.kind!==GREEN&&s.kind!==PLOT)continue;
      for(let t=0;t<s.tris.length;t+=3){const [a,b,c]=[s.tris[t],s.tris[t+1],s.tris[t+2]];flats.push([s.x[a],s.z[a],s.x[b],s.z[b],s.x[c],s.z[c],s.kind,s.y])}
      if(lift[s.kind])eachEdge(s,(a,b,c,e)=>{if(!border(d,a,b,c,e))kerbs.push([a,b,c-a,e-b])});
    }
    const wall=(x,z,u,v,y0,y1,r=.06)=>{walls.push([x,z,u-x,v-z,y0,y1,r]);reach(x,z,1);reach(u,v,1)};
    for(const w of d.walls){
      const p=w.pts;
      if(w.kind===7||w.kind===8){wall(p[0][0],p[0][1],p[0][0],p[0][1],p[0][2],p[0][3],w.kind===7?.95:.6);continue}
      for(let k=1;k<p.length;k++)wall(p[k-1][0],p[k-1][1],p[k][0],p[k][1],Math.min(p[k-1][2],p[k][2])-(w.kind===5?0:.4),Math.max(p[k-1][3],p[k][3])+(w.kind===6?.6:w.kind===3?.3:0),.1);
    }
    for(const b of d.buildings){const p=b.pts,n=p.length;for(let k=0;k<n;k+=2)wall(p[k],p[k+1],p[(k+2)%n],p[(k+3)%n],b.base-1,b.base+b.height)}
    for(const p of d.props){
      const bars=kits?.[p.kit]?.solid,c=Math.cos(p.yaw),s=Math.sin(p.yaw),k=p.scale;
      if(bars)for(const [x,z,u,v,r,low,high] of bars)wall(p.x+(x*c-z*s)*k,p.z+(x*s+z*c)*k,p.x+(u*c-v*s)*k,p.z+(u*s+v*c)*k,p.y+low-.5,p.y+high*k,r*k);
      else wall(p.x,p.z,p.x,p.z,p.y-.5,p.y+3,p.kit===3?.2*k:.13);
    }
    const half=Math.ceil(Math.min(far+8,d.tile*1.75)/cell),side=half*2,low=-half*cell;
    function sort(list,e,box,test){
      const start=new Uint32Array(side*side+1),spans=[],at=v=>Math.max(0,Math.min(side-1,Math.floor((v-low)/cell))),hits=[];
      list.forEach((s,n)=>{
        const [x0,z0,x1,z1]=box(s),g=typeof e==='number'?e:e(s);
        for(let i=at(x0-g);i<=at(x1+g);i++)for(let j=at(z0-g);j<=at(z1+g);j++)if(!test||test(s,low+i*cell,low+j*cell,g)){hits.push(i*side+j,n);start[i*side+j+1]++}
      });
      for(let i=0;i<side*side;i++)start[i+1]+=start[i];
      const next=start.slice(),items=list.length>65535?new Uint32Array(start[side*side]):new Uint16Array(start[side*side]);
      for(let k=0;k<hits.length;k+=2)items[next[hits[k]]++]=hits[k+1];
      return {start,items};
    }
    const line=(a,b,c,e)=>[Math.min(a,c),Math.min(b,e),Math.max(a,c),Math.max(b,e)];
    // A long thin wall or triangle touches few of the cells in its box.
    const crosses=(ax,az,dx,dz,x,z,g)=>{const l=Math.hypot(dx,dz)||1,o=Math.abs((x+cell/2-ax)*dz-(z+cell/2-az)*dx)/l;return dx*dx+dz*dz<1e-6||o<cell*.7072+g};
    const inTri=(s,x,z)=>{
      const w=cell,area=(s[2]-s[0])*(s[5]-s[1])-(s[3]-s[1])*(s[4]-s[0]),k=area>0?1:-1;
      for(let a=0;a<6;a+=2){const b=(a+2)%6,u=(s[b]-s[a])*k,v=(s[b+1]-s[a+1])*k;if(Math.max(u*(z-s[a+1])-v*(x-s[a]),u*(z-s[a+1])-v*(x+w-s[a]),u*(z+w-s[a+1])-v*(x-s[a]),u*(z+w-s[a+1])-v*(x+w-s[a]))<0)return false}
      return true;
    };
    const floats=a=>{const o=new Float32Array(a.length*(a[0]?.length||0));let k=0;for(const s of a)for(const v of s)o[k++]=v;return o};
    return {version:2,side,low,cell,segs:Float32Array.from(segs),
      ribs:floats(ribs),deck:sort(ribs,s=>Math.max(s[6],s[7],s[8],s[9])+Math.max(s[10],s[11])+.6,s=>line(s[0],s[2],s[0]+s[3],s[2]+s[5]),(s,x,z,g)=>crosses(s[0],s[2],s[3],s[5],x,z,g)),
      flats:floats(flats),flat:sort(flats,0,s=>[Math.min(s[0],s[2],s[4]),Math.min(s[1],s[3],s[5]),Math.max(s[0],s[2],s[4]),Math.max(s[1],s[3],s[5])],inTri),
      kerbs:floats(kerbs),kerb:sort(kerbs,.3,s=>line(s[0],s[1],s[0]+s[2],s[1]+s[3]),(s,x,z,g)=>crosses(s[0],s[1],s[2],s[3],x,z,g)),
      walls:floats(walls),solid:sort(walls,s=>s[6]+2.6,s=>line(s[0],s[1],s[0]+s[2],s[1]+s[3]),(s,x,z,g)=>crosses(s[0],s[1],s[2],s[3],x,z,g))};
  };

  // --- Drawing. Triangles are cut along an eight metre grid, or four metres
  // where the ground bends, and every corner is put on the height field.
  function drape(mesh,d,s,up,scale,rgb){
    const half=d.tile/2,known=new Map(),deep=s.kind===WATER,bend=new Map();
    const corner=(x,z)=>{
      const key=Math.round(x*100)*65536+Math.round(z*100);let k=known.get(key);
      if(k===undefined){
        if(deep)k=mesh.v(x,s.y,z,0,1,0,x*scale,z*scale);
        else{
          const e=1.5,nx=(terrainAt(d,x-e,z)-terrainAt(d,x+e,z))/(2*e),nz=(terrainAt(d,x,z-e)-terrainAt(d,x,z+e))/(2*e),l=Math.hypot(nx,1,nz);
          k=mesh.v(x,terrainAt(d,x,z)+up,z,nx/l,1/l,nz/l,x*scale,z*scale,...rgb);
        }
        known.set(key,k);
      }
      return k;
    };
    const cut=(p,axis,at,keep)=>{                       // The part of a convex outline on one side of a grid line.
      const out=[];
      for(let k=0,n=p.length;k<n;k+=2){
        const a=p[k+axis]-at,b=p[(k+2)%n+axis]-at,ia=keep>0?a>=0:a<=0,ib=keep>0?b>=0:b<=0;
        if(ia)out.push(p[k],p[k+1]);
        if(ia!==ib&&Math.abs(a)>1e-9&&Math.abs(b)>1e-9){const t=a/(a-b),u=p[k]+(p[(k+2)%n]-p[k])*t,v=p[k+1]+(p[(k+3)%n]-p[k+1])*t;axis?out.push(u,at):out.push(at,v)}
      }
      return out;
    };
    const emit=p=>{
      const n=p.length/2;if(n<3)return;const ids=[];
      for(let k=0;k<n;k++){const id=corner(p[k*2],p[k*2+1]);if(id!==ids.at(-1))ids.push(id)}
      if(ids[0]===ids.at(-1))ids.pop();
      for(let k=2;k<ids.length;k++)mesh.idx.push(ids[0],ids[k],ids[k-1]);
    };
    const bends=(i,j)=>{
      const key=i*4096+j;let v=bend.get(key);
      if(v===undefined){
        const x=i*8-half,z=j*8-half,h=(a,b)=>terrainAt(d,x+a,z+b),c=[h(0,0),h(8,0),h(8,8),h(0,8)];
        v=Math.max(Math.abs(h(4,4)-(c[0]+c[1]+c[2]+c[3])/4),Math.abs(h(4,0)-(c[0]+c[1])/2),Math.abs(h(8,4)-(c[1]+c[2])/2),Math.abs(h(4,8)-(c[2]+c[3])/2),Math.abs(h(0,4)-(c[3]+c[0])/2))>.018;bend.set(key,v);
      }
      return v;
    };
    for(let t=0;t<s.tris.length;t+=3){
      const [a,b,c]=[s.tris[t],s.tris[t+1],s.tris[t+2]];let p=[s.x[a],s.z[a],s.x[b],s.z[b],s.x[c],s.z[c]];
      const turn=(p[2]-p[0])*(p[5]-p[1])-(p[3]-p[1])*(p[4]-p[0]);if(Math.abs(turn)<1e-4)continue;
      if(turn<0)p=[p[0],p[1],p[4],p[5],p[2],p[3]];
      if(deep){emit(p);continue}
      const i0=Math.floor((Math.min(p[0],p[2],p[4])+half)/8+1e-6),i1=Math.ceil((Math.max(p[0],p[2],p[4])+half)/8-1e-6);
      for(let i=i0;i<i1;i++){
        let q=p;if(i>i0)q=cut(q,0,i*8-half,1);if(i<i1-1)q=cut(q,0,(i+1)*8-half,-1);if(q.length<6)continue;
        let z0=1e9,z1=-1e9;for(let k=1;k<q.length;k+=2){z0=Math.min(z0,q[k]);z1=Math.max(z1,q[k])}
        const j0=Math.floor((z0+half)/8+1e-6),j1=Math.ceil((z1+half)/8-1e-6);
        for(let j=j0;j<j1;j++){
          let r=q;if(j>j0)r=cut(r,1,j*8-half,1);if(j<j1-1)r=cut(r,1,(j+1)*8-half,-1);if(r.length<6)continue;
          if(!bends(i,j)){emit(r);continue}
          for(const u of [-1,1]){const e=cut(r,0,i*8+4-half,u);if(e.length>5)for(const w of [-1,1])emit(cut(e,1,j*8+4-half,w))}
        }
      }
    }
  }
  // Upright faces along the edge of a raised or sunken surface.
  function skirts(mesh,d,s,rgb,low,high){
    eachEdge(s,(a,b,c,e)=>{
      if(border(d,a,b,c,e))return;
      const len=Math.hypot(c-a,e-b);if(len<.03)return;
      const n=Math.max(1,Math.ceil(len/8)),inward=s.kind===WATER?-1:1;let last;
      // Outer rings run one way and holes the other, so the same side is always out.
      const nx=(e-b)/len*s.turn*inward,nz=-(c-a)/len*s.turn*inward;
      for(let k=0;k<=n;k++){
        const x=a+(c-a)*k/n,z=b+(e-b)*k/n,g=terrainAt(d,x,z),y0=low(g),y1=high(g),p=mesh.v(x,y0,z,nx,0,nz,(x+z)/3,y0/3,...rgb),q=mesh.v(x,y1,z,nx,0,nz,(x+z)/3,y1/3,...rgb);
        if(last)s.turn*inward>0?mesh.quad(last[0],last[1],q,p):mesh.quad(last[0],p,q,last[1]);last=[p,q];
      }
    });
  }
  const white=[232,230,222],yellow=[230,160,40],lines=[[white,0],[white,15,6],[yellow,0],[white,10,5],[white,0],[white,0],[white,20,8],[white,0]];
  // Lettering painted on the road, as strokes in a box one wide and one long, y away from the driver.
  const glyphs={
    8:[[[.5,.06],[.5,.31]],[[.5,.19],[.8,.19]],[[.26,.15],[.26,.06]],[[.1,.055],[.92,.055]],
      [[.2,.6],[.8,.6]],[[.24,.53],[.76,.53]],[[.5,.66],[.5,.42],[.4,.38],[.28,.4],[.28,.44],[.4,.46],[.6,.42],[.78,.38]],
      [[.28,.99],[.28,.72]],[[.12,.92],[.36,.92],[.14,.78]],[[.3,.88],[.5,.95],[.62,.92],[.6,.78],[.68,.73],[.88,.79]]],
    0:[[[.2,.1],[.2,.9],[.8,.9],[.8,.1],[.2,.1]]],2:[[[.2,.76],[.2,.9],[.8,.9],[.8,.55],[.2,.1],[.8,.1]]],3:[[[.2,.9],[.8,.9],[.8,.1],[.2,.1]],[[.35,.52],[.8,.52]]],
    4:[[[.68,.1],[.68,.9],[.15,.35],[.9,.35]]],5:[[[.8,.9],[.22,.9],[.22,.55],[.8,.55],[.8,.1],[.2,.1]]],6:[[[.8,.9],[.2,.9],[.2,.1],[.8,.1],[.8,.5],[.2,.5]]],8.5:[[[.2,.1],[.2,.9],[.8,.9],[.8,.1],[.2,.1]],[[.2,.5],[.8,.5]]]
  };
  // Height of the road as it is drawn: flat triangles, not the smooth ground.
  function drawnHeight(road,d){
    const size=4,n=Math.ceil(d.tile/size),half=d.tile/2,cells=new Map(),{pos:P,idx:I}=road,at=v=>Math.max(0,Math.min(n-1,Math.floor((v+half)/size)));
    for(let k=0;k<I.length;k+=3){
      const a=I[k]*3,b=I[k+1]*3,c=I[k+2]*3,i1=at(Math.max(P[a],P[b],P[c])),j1=at(Math.max(P[a+2],P[b+2],P[c+2]));
      for(let i=at(Math.min(P[a],P[b],P[c]));i<=i1;i++)for(let j=at(Math.min(P[a+2],P[b+2],P[c+2]));j<=j1;j++){const key=i*n+j,l=cells.get(key);l?l.push(k):cells.set(key,[k])}
    }
    return (x,z)=>{
      for(const k of cells.get(at(x)*n+at(z))||[]){
        const a=I[k]*3,b=I[k+1]*3,c=I[k+2]*3,ux=P[a]-P[c],uz=P[a+2]-P[c+2],vx=P[b]-P[c],vz=P[b+2]-P[c+2],D=ux*vz-vx*uz;if(Math.abs(D)<1e-6)continue;
        const X=x-P[c],Z=z-P[c+2],s=(X*vz-Z*vx)/D,t=(ux*Z-uz*X)/D;
        if(s>-.001&&t>-.001&&s+t<1.001)return s*P[a+1]+t*P[b+1]+(1-s-t)*P[c+1];
      }
      return terrainAt(d,x,z);
    };
  }
  function paintMarks(mesh,d,onRoad){
    const up=.022,put=(x,z,y)=>mesh.v(x,(y??onRoad(x,z))+up,z,0,1,0,x/5,z/5,...put.rgb);
    const strip=(p,w)=>{                               // p: [x,z,y?] in a row.
      let last;
      for(let k=0;k<p.length;k++){
        const a=p[Math.max(0,k-1)],b=p[Math.min(p.length-1,k+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l*w/2,nz=(b[0]-a[0])/l*w/2,u=put(p[k][0]-nx,p[k][1]-nz,p[k][2]),v=put(p[k][0]+nx,p[k][1]+nz,p[k][2]);
        if(last)mesh.quad(last[0],last[1],v,u);last=[u,v];
      }
    };
    for(const m of d.marks){
      const p=m.pts;put.rgb=white;
      if(m.type===8){                                  // Zebra: bars along the road, one after another across it.
        const [a,b]=p,l=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l,n=Math.floor((l-.2)/.9),off=(l-n*.9+.45)/2;
        for(let k=0;k<n;k++){const s=off+k*.9,at=[[s,-m.w/2],[s,0],[s,m.w/2]].map(([q,o])=>[a[0]+ux*(q+.0)-uz*o,a[1]+uz*q+ux*o]);strip(at,.45)}
        continue;
      }
      const [rgb,pitch,dash]=lines[m.type]||lines[0];put.rgb=rgb;
      const s=[0];for(let k=1;k<p.length;k++)s.push(s[k-1]+Math.hypot(p[k][0]-p[k-1][0],p[k][1]-p[k-1][1]));
      const total=s.at(-1),at=q=>{let k=1;while(k<s.length-1&&s[k]<q)k++;const t=(q-s[k-1])/(s[k]-s[k-1]||1),a=p[k-1],b=p[k];return a.map((v,i)=>v+(b[i]-v)*t)};
      const piece=(u,v)=>{const out=[at(u)],n=Math.ceil((v-u)/4);const mid=[];for(let k=1;k<n;k++)mid.push(u+(v-u)*k/n);for(const q of s)if(q>u+.05&&q<v-.05)mid.push(q);mid.sort((a,b)=>a-b);let last=u;for(const q of mid)if(q-last>.4){out.push(at(q));last=q}out.push(at(v));strip(out,m.w)};
      // A line goes on from the square before, so its dashes do too.
      if(!pitch)piece(0,total);else for(let q=-m.phase*pitch;q<total;q+=pitch){const u=Math.max(0,q),v=Math.min(total,q+dash);if(v-u>.2)piece(u,v)}
    }
    put.rgb=white;
    for(const a of d.decals){
      const c=Math.cos(a.yaw),n=Math.sin(a.yaw),on=(u,v)=>{const x=a.x+u*c+v*n,z=a.z+u*n-v*c;return [x,z,a.deck?a.y+v*a.slope:onRoad(x,z)]};a.deck??=Math.abs(terrainAt(d,a.x,a.z)-a.y)>.3;
      const poly=q=>{const ids=q.map(([u,v])=>put(...on(u,v)));for(let k=2;k<ids.length;k++)mesh.idx.push(ids[0],ids[k-1],ids[k],ids[0],ids[k],ids[k-1])};
      if(a.id<8){                                      // Arrows: 1 ahead, 2 left, 4 right, added together.
        const L=a.l,s=.075;poly([[-s,0],[s,0],[s,L*.62],[-s,L*.62]]);
        if(a.id&1)poly([[-.3,L*.62],[.3,L*.62],[0,L]]);
        for(const [bit,g] of [[2,-1],[4,1]])if(a.id&bit){const y=a.id&1?L*.34:L*.62;poly([[0,y-.32],[g*.5,y],[g*.5,y+.3],[0,y]]);poly([[g*.45,y-.28],[g*.95,y+.15],[g*.45,y+.62]])}
      }else if(a.id===16){                             // A diamond warns of a crossing ahead.
        const r=[[0,0],[a.w/2,a.l/2],[0,a.l],[-a.w/2,a.l/2]],q=.18;for(let k=0;k<4;k++)strip([on(...r[k]),on(...r[(k+1)%4])],q);
      }else{
        const text=a.id===8?[[8,0,1]]:[[a.id-8===8?8.5:a.id-8,-.27,.5],[0,.27,.5]];put.rgb=a.id===8?white:yellow;
        for(const [g,o,w] of text)for(const stroke of glyphs[g]||[])strip(stroke.map(([u,v])=>on(o*a.w+(u-.5)*w*a.w,v*a.l)),a.id===8?.16:.15);
        put.rgb=white;
      }
    }
  }
  const grey=[164,163,158],pale=[186,185,180],dark=[128,128,126];
  // A wall with two faces and a top along points [x, z, low, high].
  function slab(mesh,p,thick,rgb,lowOut){
    let last;
    p.forEach((q,k)=>{
      const a=p[Math.max(0,k-1)],b=p[Math.min(p.length-1,k+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,t=thick/2,s=k?last.s+Math.hypot(q[0]-p[k-1][0],q[1]-p[k-1][1]):0,row={s,v:[]};
      for(const g of [-1,1]){const x=q[0]+nx*t*g,z=q[1]+nz*t*g;row.v.push(mesh.v(x,q[2],z,nx*g,0,nz*g,s/3,0,...rgb),mesh.v(x,q[3],z,nx*g,0,nz*g,s/3,(q[3]-q[2])/3,...rgb),mesh.v(x,q[3],z,0,1,0,s/3,g,...pale))}
      if(last){const u=last.v,v=row.v;mesh.quad(u[0],v[0],v[1],u[1]);mesh.quad(u[3],u[4],v[4],v[3]);mesh.quad(u[2],v[2],v[5],u[5])}
      last=row;
    });
  }
  function deckMeshes(d,o){
    const {road,walk,body,glow}=o;
    for(const k of d.decks){
      const p=k.line,at=(q,off,y)=>[q.x+q.nx*off,q.y+y,q.z+q.nz*off];let last;
      p.forEach((q,n)=>{
        const u=[-q.l,q.r].map(off=>road.v(...at(q,off,.012),0,1,0,at(q,off,0)[0]/9,at(q,off,0)[2]/9));if(last)road.quad(last.top[0],last.top[1],u[1],u[0]);
        const row={top:u,s:q.s};
        for(const [side,w,edge] of [[-1,k.wl,q.l],[1,k.wr,q.r]])if(w){
          const a=walk.v(...at(q,side*edge,.15),0,1,0,edge*.4,q.s*.4),b=walk.v(...at(q,side*(edge+w),.15),0,1,0,(edge+w)*.4,q.s*.4),c=walk.v(...at(q,side*edge,0),-q.nx*side,0,-q.nz*side,q.s/3,0),e=walk.v(...at(q,side*edge,.15),-q.nx*side,0,-q.nz*side,q.s/3,.05);
          if(last){const l=last[side];side>0?(walk.quad(l[0],l[1],b,a),walk.quad(l[2],l[3],e,c)):(walk.quad(l[1],l[0],a,b),walk.quad(l[3],l[2],c,e))}
          row[side]=[a,b,c,e];
        }
        if(k.kind===1){
          const depth=k.flags&4?1.5:1.,L=-(q.l+k.wl+.27),R=q.r+k.wr+.27,v=[body.v(...at(q,L,.05),-q.nx,0,-q.nz,q.s/4,0,...grey),body.v(...at(q,L,-depth*.55),-q.nx,0,-q.nz,q.s/4,.3,...grey),body.v(...at(q,L*.62,-depth),0,-1,0,q.s/4,.6,...dark),body.v(...at(q,R*.62,-depth),0,-1,0,q.s/4,.9,...dark),body.v(...at(q,R,-depth*.55),q.nx,0,q.nz,q.s/4,.3,...grey),body.v(...at(q,R,.05),q.nx,0,q.nz,q.s/4,0,...grey)];
          if(last)for(let i=0;i<5;i++)body.quad(last.under[i],v[i],v[i+1],last.under[i+1]);row.under=v;
        }
        if(k.kind===3){
          // Under a street that lies low, the ceiling and its lamps come down with it.
          const h=q.h=Math.max(3.1,Math.min(5.3,q.g-q.y-.35)),v=[body.v(...at(q,-q.l-.2,h),0,-1,0,0,q.s/3,...dark),body.v(...at(q,q.r+.2,h),0,-1,0,1,q.s/3,...dark)];if(last)body.quad(last.roof[0],v[0],v[1],last.roof[1]);row.roof=v;
          // Two rows of lamps, as in the real tunnels.
          if(last)for(const side of [-1,1]){const from=Math.ceil(last.s/10);for(let g=from;g*10<q.s;g++){const t=(g*10-last.s)/(q.s-last.s||1),m=p[n-1],x=m.x+(q.x-m.x)*t,y=m.y+(q.y-m.y)*t,z=m.z+(q.z-m.z)*t,off=side*((side<0?q.l:q.r)-.5);block(glow,x+q.nx*off,y+m.h+(q.h-m.h)*t-.55,z+q.nz*off,.28,.12,2.,[255,226,170],q.nz,-q.nx)}}
          // The face above a portal.
          for(const [flag,end,dir] of [[8,0,-1],[16,p.length-1,1]])if(k.flags&flag&&n===end){
            const top=Math.max(h+.9,q.g-q.y+.9),f=[at(q,-q.l-.6,h),at(q,q.r+.6,h),at(q,q.r+.6,top),at(q,-q.l-.6,top)],nx=q.nz*dir*-1,nz=q.nx*dir,i=f.map((c,m)=>body.v(...c,nx,0,nz,m%3?1:0,m>1?1:0,...pale));dir>0?body.quad(...i):body.quad(...i.reverse());body.quad(...i.slice().reverse());
          }
        }
        last=row;
      });
    }
    for(const w of d.walls){
      const p=w.pts;
      if(w.kind===7||w.kind===8){                      // A column with its beam.
        const [c,a,b]=p,r=w.kind===7?.95:.6,l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;
        block(body,c[0],c[2],c[1],r*2,c[3]-c[2]+.2,r*2,grey,ux,uz);block(body,(a[0]+b[0])/2,a[2],(a[1]+b[1])/2,l,a[3]-a[2],r*1.8,grey,ux,uz);block(body,c[0],c[2],c[1],r*2+.9,1.25,r*2+.9,dark,ux,uz);
      }else if(w.kind===1)slab(body,p,.24,grey);
      else if(w.kind===2){                             // A street bridge: a rail on posts.
        slab(body,p.map(q=>[q[0],q[1],q[3]-.18,q[3]]),.12,[92,104,108]);slab(body,p.map(q=>[q[0],q[1],q[2],q[2]+.35]),.2,grey);
        for(let k=1;k<p.length;k++){const a=p[k-1],b=p[k],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=0;s<l;s+=2.5){const t=s/l;block(body,a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t+.3,a[1]+(b[1]-a[1])*t,.08,.65,.08,[92,104,108])}}
      }else if(w.kind===3)slab(body,p,.3,grey);
      else if(w.kind===4)slab(body,p,.2,[196,194,184]);
      else if(w.kind===5){slab(body,p.map(q=>[q[0],q[1],q[3]-1.05,q[3]]),.22,grey)}
      else if(w.kind===6){                             // Road closed: striped boards.
        const [a,b]=p,l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(l/1.2)),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;
        for(let k=0;k<n;k++){const t=(k+.5)/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;block(body,x,a[2]+.55,z,l/n,.3,.06,k%2?[238,238,232]:[222,92,28],ux,uz);block(body,x,a[2],z,.06,.9,.4,[222,92,28],ux,uz)}
      }
    }
  }
  function windings(d){
    // +1 if the outer ring of a surface runs clockwise as seen from above.
    for(const s of d.surfaces){let a=0;const n=s.rings[0]||0;for(let k=0;k<n;k++){const m=(k+1)%n;a+=s.x[k]*s.z[m]-s.x[m]*s.z[k]}s.turn=a>0?1:-1}
  }
  // --- Road signs. A plate is one flat outline with its words from the picture
  // of all signs: `col` is the ground's colour, `more` that of the letters.
  const turn=n=>Array.from({length:n},(_,k)=>[Math.cos(k/n*2*Math.PI),Math.sin(k/n*2*Math.PI)]);
  const outline=[null,turn(18),turn(18),[[-1,.9],[-.93,1],[.93,1],[1,.9],[.09,-1],[-.09,-1]],[[-1,0],[-.52,1],[.52,1],[1,0],[.52,-1],[-.52,-1]],
    [[-1,.62],[-.86,.86],[-.45,.97],[0,1],[.45,.97],[.86,.86],[1,.62],[.93,.1],[.62,-.52],[.2,-.95],[0,-1],[-.2,-.95],[-.62,-.52],[-.93,.1]],
    [[-1,1],[1,1],...Array.from({length:9},(_,k)=>[Math.cos(k/8*Math.PI),-Math.sin(k/8*Math.PI)])],null];
  const grounds=[[238,240,240],[16,78,168],[0,122,72],[196,22,28]],inks=[[16,78,168],[240,242,242],[240,242,242],[242,242,242]],steel=[132,136,138];
  const rods=(o,s,c,k)=>{
    const rod=(u,v,w,h)=>block(o.body,s.x+u*c+.1*k,v,s.z+u*k-.1*c,w,h,.1,steel,c,k);
    if(s.post===1)rod(0,s.foot-.2,.08,s.y+s.h/2-s.foot+.15);
    if(s.post===2){block(o.body,s.x-s.arm*c+.16*k,s.foot-.3,s.z-s.arm*k-.16*c,.26,s.y+s.h/2-s.foot+.2,.26,steel,c,k);for(const v of [-.28,.28])rod((s.w/2-s.arm)/2-.1,s.y+v*s.h-.06,s.w/2+s.arm-.2,.12)}
    if(s.post===3)rod(-s.arm/2,s.y-.03,s.arm,.06);
  };
  // A direction sign is a frame (8) with rows of names and arrows (9) in it.
  // Nothing overlaps: the parts of a plate lie beside each other.
  function panel(o,s){
    const c=Math.cos(s.yaw),k=Math.sin(s.yaw),mesh=o.sign,ground=grounds[s.ground],ink=inks[s.ground],W=s.w/2,H=s.h/2;
    const corner=(u,v,a,b,rgb,far)=>mesh.v(s.x+u*c-(far?-.03:0)*k,s.y+v,s.z+u*k+(far?-.03:0)*c,far?k:-k,0,far?-c:c,a,b,...rgb,...(rgb===ground?ink:rgb),0);
    const plate=(l,b,r,t,rgb,uv=[1,1,1,1])=>{if(r-l>1e-4&&t-b>1e-4)mesh.quad(corner(l,b,uv[0],uv[3],rgb),corner(r,b,uv[2],uv[3],rgb),corner(r,t,uv[2],uv[1],rgb),corner(l,t,uv[0],uv[1],rgb))};
    const ring=(a,b,rgb)=>{plate(-W+a,-H+a,W-a,-H+b,rgb);plate(-W+a,H-b,W-a,H-a,rgb);plate(-W+a,-H+b,-W+b,H-b,rgb);plate(W-b,-H+b,W-a,H-b,rgb)};
    if(s.shape===8){
      const edge=s.uv[0]/1000,line=s.uv[1]/1000,out=edge*.35,back=[112,116,118];ring(0,out,ground);ring(out,out+line,ink);ring(out+line,edge,ground);
      mesh.quad(corner(W,-H,1,1,back,true),corner(-W,-H,1,1,back,true),corner(-W,H,1,1,back,true),corner(W,H,1,1,back,true));rods(o,s,c,k);return;
    }
    const [x,y,w,h]=s.uv,v=s.arm/2,u=Math.min(W,v*w/h);
    plate(-W,-H,W,-v,ground);plate(-W,v,W,H,ground);plate(-W,-v,-u,v,ground);plate(u,-v,W,v,ground);plate(-u,-v,u,v,ground,[x,y,x+w,y+h]);
  }
  function signMeshes(o,d){
    for(const s of d.signs){
      if(s.shape>7){panel(o,s);continue}
      const c=Math.cos(s.yaw),k=Math.sin(s.yaw),cut=s.shape===7?.066/(s.w/2):.05/(s.w/2),cy=.05/(s.h/2);
      const shape=outline[s.shape]||(s.shape===7?[[-1,0],[cut*2.4-1,1],[1-cut*2.4,1],[1,0],[1-cut*2.4,-1],[cut*2.4-1,-1]]:[[-1,1-cy],[cut-1,1],[1-cut,1],[1,1-cy],[1,cy-1],[1-cut,-1],[cut-1,-1],[-1,cy-1]]);
      // Reading direction is to the right of travel. The plate looks back at the driver.
      const at=(u,v,b)=>[s.x+u*c-b*k,s.y+v,s.z+u*k+b*c],[ux,uy,uw,uh]=s.uv,ground=grounds[s.ground],ink=inks[s.ground],scale=s.shape===2?.8:1,mesh=o.sign;
      const point=([u,v],q,back)=>mesh.v(...at(u*q*s.w/2,v*q*s.h/2,back?-.03:0),back?k:-k,0,back?-c:c,back?1:ux+(u+1)/2*uw,back?1:uy+(1-v)/2*uh,...(back?[112,116,118]:ground),...(back?[112,116,118]:ink),0);
      const fan=(ring,flip)=>{for(let i=2;i<ring.length;i++)flip?mesh.idx.push(ring[0],ring[i-1],ring[i]):mesh.idx.push(ring[0],ring[i],ring[i-1])},wise=shape[0][0]*shape[1][1]-shape[0][1]*shape[1][0]>0;
      fan(shape.map(p=>point(p,scale)),wise);fan(shape.map(p=>point(p,1,true)),!wise);
      if(s.shape===2){                                  // The red ring of a limit.
        const red=grounds[3],rim=q=>shape.map(([u,v])=>mesh.v(...at(u*q*s.w/2,v*q*s.h/2,0),-k,0,c,1,1,...red,...red,0)),a=rim(1),b=rim(scale);
        for(let i=0;i<a.length;i++){const j=(i+1)%a.length;wise?mesh.quad(a[i],a[j],b[j],b[i]):mesh.quad(a[i],b[i],b[j],a[j])}
      }
      rods(o,s,c,k);
    }
  }
  const more=()=>Object.assign(layers(),{grass:new Mesh(),water:new Mesh(),sign:new Mesh()});
  tools.detail=(d,kits)=>{
    if(d.version!==2)return old.detail(d,kits);
    const o=more();windings(d);
    for(const s of d.surfaces){
      if(s.kind===HOLE)continue;
      const [mesh,scale,rgb]=s.kind===ROAD||s.kind===LANE?[o.road,1/9,[255,255,255]]:s.kind===FOOT||s.kind===ISLAND?[o.walk,.4,[255,255,255]]:s.kind===GREEN?[o.grass,1/8,[112,124,78]]:s.kind===WATER?[o.water,1/12,[255,255,255]]:s.kind===RAIL?[o.land,1/3,[118,108,98]]:[o.land,1/8,[112,112,109]];
      drape(mesh,d,s,lift[s.kind],scale,rgb);
      if(lift[s.kind])skirts(o.walk,d,s,[200,200,196],g=>g-.03,g=>g+lift[s.kind]);
      if(s.kind===WATER)skirts(o.body,d,s,[134,130,122],()=>s.y-.4,g=>g+.02);
    }
    // Before the decks are added, so a line on the street never finds the deck above it.
    paintMarks(o.paint,d,drawnHeight(o.road,d));deckMeshes(d,o);for(const b of d.buildings)tower(o.mass,b,true);propMeshes(d,o,kits);signMeshes(o,d);
    return {meshes:collect(o),trees:Float32Array.from(o.trees),things:Float32Array.from(o.things)};
  };
  // Squares further away: coarser ground, water and greens, wider streets and
  // decks as plain bands, buildings as volumes.
  tools.massing=(list,level,cx,cz)=>{
    if(list[0]?.version!==2)return old.massing(list,level,cx,cz);
    const o=layers();
    for(const d of list){
      const dx=(d.i+.5)*d.tile-cx,dz=(d.j+.5)*d.tile-cz,m=o.body,from=m.n,step=level<2?16:32,n=d.tile/step,low=level<2?.5:1.3,first=o.mass.n,half=d.tile/2;let row=[];
      const hole=d.surfaces.some(s=>s.kind===WATER);
      const wet=hole?(x,z)=>d.surfaces.some(s=>{if(s.kind!==WATER)return false;let on=false,at=0;for(const k of s.rings){for(let a=0,b=k-1;a<k;b=a++){const u=at+a,v=at+b;if((s.z[u]>z)!==(s.z[v]>z)&&x<(s.x[v]-s.x[u])*(z-s.z[u])/(s.z[v]-s.z[u])+s.x[u])on=!on}at+=k}return on}):()=>false;
      const grid=Array.from({length:n+1},(_,i)=>Array.from({length:n+1},(_,j)=>{const x=i*step-half,z=j*step-half,e=step/2,nx=(terrainAt(d,x-e,z)-terrainAt(d,x+e,z))/(2*e),nz=(terrainAt(d,x,z-e)-terrainAt(d,x,z+e))/(2*e),l=Math.hypot(nx,1,nz);return m.v(x,terrainAt(d,x,z)-low,z,nx/l,1/l,nz/l,x/8,z/8,118,118,115)}));
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){const x=(i+.5)*step-half,z=(j+.5)*step-half;if(hole&&wet(x,z)&&wet(x-step*.5,z-step*.5)&&wet(x+step*.5,z+step*.5)&&wet(x+step*.5,z-step*.5)&&wet(x-step*.5,z+step*.5))continue;m.quad(grid[i][j],grid[i][j+1],grid[i+1][j+1],grid[i+1][j])}
      for(const s of d.surfaces)if(s.kind===WATER||s.kind===GREEN&&level<2){
        const base=m.n,wetness=s.kind===WATER;for(let k=0;k<s.x.length;k++)m.v(s.x[k],wetness?s.y:terrainAt(d,s.x[k],s.z[k])-low+.22,s.z[k],0,1,0,0,0,...(wetness?[62,82,86]:[98,110,70]));
        for(let k=0;k<s.tris.length;k+=3){const [a,b,c]=[s.tris[k],s.tris[k+1],s.tris[k+2]],t=(s.x[b]-s.x[a])*(s.z[c]-s.z[a])-(s.z[b]-s.z[a])*(s.x[c]-s.x[a]);t>0?m.idx.push(base+a,base+c,base+b):m.idx.push(base+a,base+b,base+c)}
      }
      for(const r of d.roads)if(!r.kind&&r.half>(level<2?3.2:5)){const line=trace(r.pts);ribbon(m,level<2?line:[line[0],line.at(-1)],-r.half,r.half,.06-low*.5,{rgb:[74,75,78]})}
      for(const k of d.decks)if(k.kind===1){
        const line=level<2?k.line:k.line.filter((_,i)=>!(i%3)||i===k.line.length-1);let last;
        for(const q of line){
          const L=-(q.l+k.wl),R=q.r+k.wr,at=(o,y)=>[q.x+q.nx*o,q.y+y,q.z+q.nz*o],v=[m.v(...at(L,0),0,1,0,0,0,80,81,84),m.v(...at(R,0),0,1,0,0,0,80,81,84),m.v(...at(L,1),-q.nx,0,-q.nz,0,0,...grey),m.v(...at(L,-1.4),-q.nx,0,-q.nz,0,0,...grey),m.v(...at(R,1),q.nx,0,q.nz,0,0,...grey),m.v(...at(R,-1.4),q.nx,0,q.nz,0,0,...grey),m.v(...at(L,-1.4),0,-1,0,0,0,...dark),m.v(...at(R,-1.4),0,-1,0,0,0,...dark)];
          if(last){m.quad(last[0],last[1],v[1],v[0]);m.quad(last[3],v[3],v[2],last[2]);m.quad(last[2],v[2],v[3],last[3]);m.quad(last[4],v[4],v[5],last[5]);m.quad(last[5],v[5],v[4],last[4]);m.quad(last[6],v[6],v[7],last[7])}
          last=v;
        }
      }
      for(const b of d.buildings)if(level<2||b.height>13)tower(o.mass,b,false);
      for(const [mesh,a] of [[m,from],[o.mass,first]])for(let k=a;k<mesh.n;k++){mesh.pos[k*3]+=dx;mesh.pos[k*3+2]+=dz}
    }
    return {meshes:collect(o),trees:new Float32Array(0)};
  };
  return tools;
}
addStreets(chunkTools);
