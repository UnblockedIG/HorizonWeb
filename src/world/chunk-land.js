// Loaded chunks as the simulation sees them: height, contact, walls, recovery.
// No graphics here. A chunk is {i,j,x,z,data,index}: x and z are the metres of
// its centre, data and index come from chunk-tools.js.
const chunkLand={
  tile:world.tile,loaded:new Map(),version:0,near3:[],ni:NaN,nj:NaN,nv:-1,stalls:0,
  id(x,z){return cellId(Math.floor(x/this.tile),Math.floor(z/this.tile))},
  install(c){this.loaded.set(cellId(c.i,c.j),c);this.version++;if(c.data.version===2)this.streets=true},
  remove(c){this.loaded.delete(cellId(c.i,c.j));this.version++},
  // Roads and walls may reach a little into the next chunk, so look at nine.
  around(x,z){
    const i=Math.floor(x/this.tile),j=Math.floor(z/this.tile);
    if(i!==this.ni||j!==this.nj||this.nv!==this.version){
      this.ni=i;this.nj=j;this.nv=this.version;this.near3.length=0;
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const c=this.loaded.get(cellId(i+a,j+b));if(c)this.near3.push(c)}
    }
    return this.near3;
  },
  // The car may move here: this chunk and every neighbour within `reach` is in.
  ready(x,z,reach=70){
    for(const u of [-reach,reach])for(const v of [-reach,reach]){
      const r=regionAt(x+u,z+v);
      if(r&&!this.loaded.has(this.id(x+u,z+v)))return false;
    }
    return true;
  },
  terrain(x,z){
    const c=this.loaded.get(this.id(x,z));
    return c?chunkTools.terrainAt(c.data,x-c.x,z-c.z):NaN;
  },
  // The highest surface a wheel at height y can stand on. Roads win over open
  // ground beside them. A street above a tunnel is out of reach from inside it.
  surface(x,z,y,out={}){
    if(this.streets)return this.level(x,z,y,out);
    const known=this.terrain(x,z),ground=Number.isFinite(known)?known:y+.1,top=y+1.1;
    let best=-Infinity,edge=9,road=null;
    for(const c of this.around(x,z)){
      const g=c.index,u=x-c.x,v=z-c.z,a=Math.floor((u-g.low)/g.cell),b=Math.floor((v-g.low)/g.cell);
      if(a<0||b<0||a>=g.side||b>=g.side)continue;
      const {segs,roads:{start,items}}=g,at=a*g.side+b;
      for(let k=start[at];k<start[at+1];k++){
        const o=items[k]*9,sx=segs[o],sz=segs[o+2],dx=segs[o+3],dz=segs[o+5];
        let t=((u-sx)*dx+(v-sz)*dz)/(dx*dx+dz*dz);t=t<0?0:t>1?1:t;
        const h=segs[o+1]+t*segs[o+4];if(h>top)continue;
        const p=u-sx-t*dx,q=v-sz-t*dz,d=Math.sqrt(p*p+q*q)-segs[o+6],line=c.data.roads[segs[o+8]];
        if(d>(line.kind?.4:segs[o+7]+1.2))continue;
        if(h>best+1.5||h>best-1.5&&d<edge){best=h;edge=d;road=line}
      }
    }
    if(road&&!(ground<=top&&ground>best+1.5)){
      const kerb=road.walk?.15:0,outside=smooth((edge-road.walk)/1.2);
      out.y=mix(best+mix(.045,Math.max(.045,kerb),smooth(edge/.14)),road.kind?best:Math.max(best-.4,ground-.1),road.kind?0:outside);
      out.edge=edge;out.road=road;
    }else{out.y=ground-.1;out.edge=9;out.road=null}
    return out;
  },
  // The same for surveyed squares (chunk-streets.js): the ground is one height
  // field with kerbs, and raised, open and covered roads are ribbons.
  street:{kind:0,level:0,walk:0},
  level(x,z,y,out){
    const known=this.terrain(x,z),top=y+1.1,{lift,FOOT,ISLAND,GREEN,WATER,PLOT,HOLE}=chunkTools.ground;
    let ground=Number.isFinite(known)?known:y,kind=0,kerb=.14,best=-Infinity,edge=0,road=null;
    for(const c of this.around(x,z)){
      const g=c.index,u=x-c.x,v=z-c.z,a=Math.floor((u-g.low)/g.cell),b=Math.floor((v-g.low)/g.cell);
      if(a<0||b<0||a>=g.side||b>=g.side)continue;
      const at=a*g.side+b,half=this.tile/2;
      if(Math.abs(u)<=half&&Math.abs(v)<=half&&!kind){
        const {flats:f,flat:{start,items}}=g;
        for(let k=start[at];k<start[at+1];k++){
          const o=items[k]*8,x0=f[o],z0=f[o+1],x1=f[o+2],z1=f[o+3],x2=f[o+4],z2=f[o+5];
          const p=(x1-x0)*(v-z0)-(z1-z0)*(u-x0),q=(x2-x1)*(v-z1)-(z2-z1)*(u-x1),r=(x0-x2)*(v-z2)-(z0-z2)*(u-x2);
          if(p>=0&&q>=0&&r>=0||p<=0&&q<=0&&r<=0){kind=f[o+6];if(kind===WATER)ground=f[o+7]-.6;break}
        }
      }
      const {ribs:s,deck:{start,items}}=g;
      for(let k=start[at];k<start[at+1];k++){
        const o=items[k]*15,dx=s[o+3],dz=s[o+5],l=Math.sqrt(dx*dx+dz*dz)||1,along=((u-s[o])*dx+(v-s[o+2])*dz)/l;
        if(along<-s[o+13]||along>l+s[o+14])continue;
        const t=along/l,h=s[o+1]+t*s[o+4];if(h>top||h<best)continue;
        const m=t<0?0:t>1?1:t,side=((v-s[o+2])*dx-(u-s[o])*dz)/l,over=side<0?-side-s[o+6]-(s[o+7]-s[o+6])*m:side-s[o+8]-(s[o+9]-s[o+8])*m;
        if(over>(side<0?s[o+10]:s[o+11])+.35)continue;
        best=h+(over>0&&(side<0?s[o+10]:s[o+11])?.15*smooth(over/.14):0);edge=over;road=c.data.decks[s[o+12]];
      }
    }
    // Wheels climb a kerb over fourteen centimetres.
    if(lift[kind])for(const c of this.around(x,z)){
      const g=c.index,u=x-c.x,v=z-c.z,a=Math.floor((u-g.low)/g.cell),b=Math.floor((v-g.low)/g.cell);
      if(a<0||b<0||a>=g.side||b>=g.side)continue;
      const {kerbs:s,kerb:{start,items}}=g,at=a*g.side+b;
      for(let k=start[at];k<start[at+1];k++){
        const o=items[k]*4,dx=s[o+2],dz=s[o+3],t=clamp(((u-s[o])*dx+(v-s[o+1])*dz)/(dx*dx+dz*dz||1),0,1);
        kerb=Math.min(kerb,Math.hypot(u-s[o]-t*dx,v-s[o+1]-t*dz));
      }
    }
    const height=ground+lift[kind]*smooth(kerb/.14);
    if(kind!==HOLE&&height<=top&&height>best-.02||best===-Infinity){
      out.y=kind===HOLE?ground-.1:height;out.kind=kind;out.edge=kind===FOOT||kind===ISLAND?.5:kind===GREEN?1.6:kind===PLOT?1.2:kind===WATER||kind===HOLE?9:0;out.road=out.edge<9?this.street:null;
    }else{out.y=best;out.kind=0;out.edge=edge;out.road=road}
    return out;
  },
  out:{},
  contact(w,bodyY){
    const s=chunkLand.surface(w.x,w.z,bodyY,chunkLand.out);
    w.y=s.y;w.dirt=false;
    const soft=chunkLand.streets?s.kind===chunkTools.ground.GREEN:!s.road&&chunkLand.loaded.get(chunkLand.id(w.x,w.z))?.data.ground===1;
    w.surface=soft?'grass':'asphalt';w.rough=soft?1:s.edge>1?.12:0;
  },
  // Walls, posts and columns against the car's outline, as two rounded bars.
  barrier(p){
    const s=Math.sin(p.a),c=Math.cos(p.a),{spec}=p,radius=spec.width*.47,half=spec.length/2-radius,middle=(.5-spec.bias)*spec.wheelbase;
    for(const k of chunkLand.around(p.x,p.z)){
      const g=k.index,a=Math.floor((p.x-k.x-g.low)/g.cell),b=Math.floor((p.z-k.z-g.low)/g.cell);
      if(a<0||b<0||a>=g.side||b>=g.side)continue;
      const {walls,solid:{start,items}}=g,at=a*g.side+b;
      for(let n=start[at];n<start[at+1];n++){
        const o=items[n]*7;
        if(p.y+1.2<walls[o+4]||p.y+.3>walls[o+5])continue;
        // Nearest points of the car's spine and the wall, both flat segments.
        const cx=p.x+s*middle-k.x,cz=p.z-c*middle-k.z,ux=s*half*2,uz=-c*half*2,ax=cx-ux/2,az=cz-uz/2;
        const wx=walls[o],wz=walls[o+1],vx=walls[o+2],vz=walls[o+3],rx=ax-wx,rz=az-wz;
        const A=ux*ux+uz*uz,E=vx*vx+vz*vz,F=vx*rx+vz*rz,C=ux*rx+uz*rz,B=ux*vx+uz*vz,D=A*E-B*B;
        let f=D>1e-6?clamp((B*F-C*E)/D,0,1):.5,t=E>1e-9?(B*f+F)/E:0;
        if(t<0){t=0;f=clamp(-C/A,0,1)}else if(t>1){t=1;f=clamp((B-C)/A,0,1)}
        const dx=ax+ux*f-wx-vx*t,dz=az+uz*f-wz-vz*t,reach=radius+walls[o+6],d2=dx*dx+dz*dz;
        if(d2>=reach*reach)continue;
        const d=Math.sqrt(d2)||.0001,nx=dx/d,nz=dz/d;
        p.x+=nx*(reach-d);p.z+=nz*(reach-d);
        const forward=s*nx-c*nz,side=c*nx+s*nz,impulse=Math.max(0,-1.18*(p.u*forward+p.v*side));
        p.u+=impulse*forward;p.v+=impulse*side;
        // Off-centre hits turn the car along the wall.
        const lever=(f-.5)*half*2;p.yaw=clamp(p.yaw+impulse*side*lever*.12,-2.4,2.4);
        p.hit=Math.max(p.hit,Math.min(1,impulse/10));
      }
    }
  },
  // How far a camera may back away from a point before a wall, a post or a
  // tunnel roof. Same job as clearDistance() for maps made of tiles.
  clear(from,dir,far,pad=.34){
    let best=far;const seen=new Set(),flat=Math.hypot(dir.x,dir.z);
    for(let t=0;t<=far+8;t+=6)for(const c of this.around(from.x+dir.x*t,from.z+dir.z*t)){
      const g=c.index,a=Math.floor((from.x+dir.x*t-c.x-g.low)/g.cell),b=Math.floor((from.z+dir.z*t-c.z-g.low)/g.cell);
      if(a<0||b<0||a>=g.side||b>=g.side)continue;
      const {walls,solid:{start,items}}=g,at=a*g.side+b;
      for(let n=start[at];n<start[at+1];n++){
        const o=items[n]*7,id=c.i*7e6+c.j*7e3+items[n];
        if(walls[o+6]<.14&&walls[o+6]>.1||seen.has(id))continue;      // Thin posts hide nothing.
        seen.add(id);
        const vx=walls[o+2],vz=walls[o+3],rx=walls[o]+c.x-from.x,rz=walls[o+1]+c.z-from.z,D=dir.x*vz-dir.z*vx;
        if(Math.abs(D)<1e-6)continue;
        const t=(rx*vz-rz*vx)/D,s=(rx*dir.z-rz*dir.x)/D,y=from.y+dir.y*t;
        if(t>0&&s>-.02&&s<1.02&&y>walls[o+4]&&y<walls[o+5])best=Math.min(best,t-pad*Math.hypot(vx,vz)*flat/Math.abs(D));
      }
    }
    const s=this.surface(from.x,from.z,from.y,this.seen);
    if(dir.y>0&&(this.streets?s.road?.covered:s.road?.kind===2&&this.terrain(from.x,from.z)-s.y>5.3))best=Math.min(best,(s.y+4.6-from.y)/dir.y);
    return Math.max(1.5,best);
  },
  seen:{},
  // Name of the street nearest to a point at height y, as a number. 0 is none.
  nearName(x,z,y){
    let best=14*14,name=0;
    for(const c of this.around(x,z)){
      const u=x-c.x,v=z-c.z,{segs}=c.index;
      for(let o=0;o<segs.length;o+=9){
        const road=c.data.roads[segs[o+8]];if(!road.name)continue;
        const dx=segs[o+3],dz=segs[o+5],t=clamp(((u-segs[o])*dx+(v-segs[o+2])*dz)/(dx*dx+dz*dz||1),0,1),h=segs[o+1]+t*segs[o+4]-y;
        const d=(segs[o]+t*dx-u)**2+(segs[o+2]+t*dz-v)**2+h*h*4;if(d<best){best=d;name=road.name}
      }
    }
    return name;
  },
  // Nearest place on a loaded road, in its left lane, facing along it.
  recover(x,z,y=null,accept){
    // Never on the outer edge itself, where the car would count as outside again.
    const {west,east,north,south}=bounds(),out=(x,z,m)=>x<west+m||x>east-m||z<north+m||z>south-m;
    if(Number.isFinite(x+z)){x=clamp(x,west+12,east-12);z=clamp(z,north+12,south-12)}
    let best=Infinity,found=null;
    for(const c of this.loaded.values()){
      if(Math.max(Math.abs(x-c.x),Math.abs(z-c.z))>this.tile*1.5)continue;
      const u=x-c.x,v=z-c.z,{segs}=c.index;
      for(let o=0;o<segs.length;o+=9){
        const road=c.data.roads[segs[o+8]];if(accept&&!accept(road))continue;
        const dx=segs[o+3],dz=segs[o+5],t=clamp(((u-segs[o])*dx+(v-segs[o+2])*dz)/(dx*dx+dz*dz||1),.05,.95);
        const px=segs[o]+t*dx,pz=segs[o+2]+t*dz,h=segs[o+1]+t*segs[o+4],d=(px-u)**2+(pz-v)**2+(y===null?0:(h-y)**2*9);
        if(d<best&&!out(c.x+px,c.z+pz,5)){best=d;found={x:c.x+px,z:c.z+pz,y:h+.05,a:Math.atan2(dx,-dz),offset:laneOffset(road,0),road}}
      }
    }
    return found||(Number.isFinite(x+z)?{x,z,y:Number.isFinite(this.terrain(x,z))?this.terrain(x,z):0,a:0,offset:0}:world.home);
  }
};
// In a street too narrow for two cars, both directions drive near the middle.
function roomFor(road,o){const most=Math.max(0,road.half-1.2);return road.cls>3?o:clamp(o,-most,most)}
// Centre of a lane, positive to the right of travel. Lane 0 is the outer, left one.
function laneOffset(road,index){
  const n=road.fwd+road.back,wide=road.lane||2*road.half/n;
  return road.lane?-roomFor(road,wide*(n/2-index-.5)):-(road.half-wide*(index+.5));
}
// A map read from pack files, as tools/geo writes them. Its index file gives the
// bounds, the point on Earth at its centre, the packs and the data credits.
function packedMap(id,root,parts){
  const index=mapData[id],have=new Set(index.packs),[west,north,east,south]=index.bounds,[lat,lon]=index.origin;
  addRegion({id,west,east,north,south,seed:parts.seed||1});
  return chunkMap({
    source:{pack:(i,j)=>have.has(i+','+j)&&root+i+'_'+j+'.js',graph:root+'graph.js'},
    projection:makeProjection({lat,lon}),credits:index.credits,
    farGround(x,z){const y=chunkLand.terrain(x,z);return Number.isFinite(y)?y:0},...parts
  });
}
// A map made of streamed chunks. `parts` adds its size, start and source.
function chunkMap(parts){
  return defineMap({
    ground:(x,z)=>chunkLand.terrain(x,z),
    deck:(x,z,y)=>chunkLand.surface(x,z,y).y-.05,
    floor:(x,z,y)=>chunkLand.surface(x,z,y).y,
    contact:chunkLand.contact,barrier:chunkLand.barrier,clear:(from,dir,far)=>chunkLand.clear(from,dir,far),
    markHeight:()=>.02,
    // Missing data holds the car where it is. It never falls through.
    held(p){const wait=!chunkLand.ready(p.x,p.z);if(wait)chunkLand.stalls++;return wait},
    closestRoad(x,z,accept){const p=chunkLand.recover(x,z,null,accept);return {...p,angle:p.a,s:0,i:0,line:{name:p.road?'Street':'Map point',kind:'street',pts:[p]}}},
    roadDist:(x,z)=>chunkLand.surface(x,z,1e4).edge+4.5,
    // Below everything that could carry a car. A deck overhead does not count.
    unsafe:(x,z,y)=>!Number.isFinite(x+z+y)||!regionAt(x,z)||chunkLand.ready(x,z,1)&&y<chunkLand.surface(x,z,y).y-3,
    waypoint(x,z){const p=chunkLand.recover(x,z,sim?.y??null);return {...p,offset:-p.offset}},
    startHeight:p=>p.y??chunkLand.surface(p.x,p.z,1e4).y,
    laneHeight:(car,x,z)=>car.laneY+.05+(car.grade||0)*((x-car.x)*Math.sin(car.a)-(z-car.z)*Math.cos(car.a)),
    outlines:()=>[],
    ...parts
  });
}
