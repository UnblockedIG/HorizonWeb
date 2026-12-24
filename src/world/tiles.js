// Tiles of a map whose ground is a function. Built in the browser from the
// map's height, road splines and populate().
// Each tile owns its buffers, instance lists and active collision entries.
// A small pool recycles the containers. Textures and base meshes are shared.
const fieldNoise=noiseField(world.seed||1);
// Keep only detached CPU data for recent LOD changes. GPU buffers are
// disposed at every tile release just as they are for a cold traversal.
const terrainCache={
  data:new Map(),bytes:0,limit:8*1024*1024,hits:0,
  take(id,level){
    const key=id+'/'+level,record=this.data.get(key);
    if(!record)return null;
    this.data.delete(key);this.bytes-=record.bytes;this.hits++;
    return terrainGeometry(record.pos,record.uv,record.color,record.idx,record.normals);
  },
  release(id,level,g){
    const a=g.attributes,pos=a.position.array,color=a.color.array,uv=a.uv.array;
    const normals=a.normal.array,idx=g.index.array,key=id+'/'+level;
    const bytes=pos.byteLength+color.byteLength+uv.byteLength+normals.byteLength+idx.byteLength;
    g.dispose();
    if(this.data.has(key)||bytes>this.limit)return;
    while(this.bytes+bytes>this.limit){
      const oldest=this.data.keys().next().value;
      this.bytes-=this.data.get(oldest).bytes;this.data.delete(oldest);
    }
    this.bytes+=bytes;this.data.set(key,{pos,color,uv,normals,idx,bytes});
  }
};
function terrainGeometry(pos,uv,color,idx,normals){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  g.setAttribute('color',new T.BufferAttribute(color,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setIndex(new T.BufferAttribute(idx,1));
  g.setAttribute('normal',new T.BufferAttribute(normals,3));
  return g;
}
// Match area-weighted indexed normals, including skirts, without a vector
// read/write cycle per vertex of every face. Yield on large grids.
function* terrainNormals(pos,idx){
  const n=new Float32Array(pos.length);
  for(let i=0;i<idx.length;i+=3){
    if(i&&i%12288===0)yield;
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2];
    const u=pos[c]-pos[b],v=pos[c+1]-pos[b+1],w=pos[c+2]-pos[b+2];
    const p=pos[a]-pos[b],q=pos[a+1]-pos[b+1],r=pos[a+2]-pos[b+2];
    const x=v*r-w*q,y=w*p-u*r,z=u*q-v*p;
    n[a]+=x;n[a+1]+=y;n[a+2]+=z;
    n[b]+=x;n[b+1]+=y;n[b+2]+=z;
    n[c]+=x;n[c+1]+=y;n[c+2]+=z;
  }
  for(let j=0;j<n.length;j+=3){
    const x=n[j],y=n[j+1],z=n[j+2];
    const inv=1/(Math.sqrt(x*x+y*y+z*z)||1);
    n[j]*=inv;n[j+1]*=inv;n[j+2]*=inv;
  }
  return n;
}
const terrainPalette=[0x475f34,0xabb069,0x52513b,0x8f8465,0x656765,0x9fa38e,0xdbc691].map(c=>new T.Color(c));
function* outerTerrain(tile,n){
  const step=tileSize/n,side=n+1,total=side*side,count=total+side*4;
  const pos=new Float32Array(count*3),uv=new Float32Array(count*2),color=new Float32Array(count*3);
  const idx=new Uint16Array((n*n+4*n)*6);
  const palette=terrainPalette;
  const col=new T.Color();
  let index=0;
  function quad(a,b,c,d){idx[index++]=a;idx[index++]=b;idx[index++]=c;idx[index++]=b;idx[index++]=d;idx[index++]=c}
  for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
    if(n>=32&&j===0&&i>0&&i%3===0)yield;
    const x=tile.x+i*step,z=tile.z+j*step,k=i*side+j,h=ground(x,z);
    const meadow=.5+crag(x,z)*.32+.59*(fieldNoise(x*.074,z*.074)-.5)+.13*Math.sin(x*.29+z*.17);
    const dist=tile.hasRoad?roadDist(x,z):Infinity;
    const rocky=smooth((h-35)/73);
    col.copy(palette[0]).lerp(palette[1],smooth(meadow));
    if(forest(x,z))col.lerp(palette[2],.47);
    col.lerp(palette[4],rocky).lerp(palette[5],smooth((h-86)/34)*.73);
    world.tint?.(col,x,z,h,palette);
    col.lerp(palette[3],smooth((6.4-dist)*.84)).multiplyScalar(.91+fieldNoise(x*.42,z*.42)*.2);
    // Slightly recess coarse distant relief below the road surface.
    pos[k*3]=x;pos[k*3+1]=h-(n<60&&dist<9?Math.min(.7,step*.025):0);pos[k*3+2]=z;
    uv[k*2]=x/8;uv[k*2+1]=z/8;col.toArray(color,k*3);
    if(i<n&&j<n)quad(k,k+1,k+side,k+side+1);
  }
  // Vertical skirts close transitions while neighbours change detail.
  for(let e=0;e<4;e++)for(let i=0;i<=n;i++){
    const k=total+e*side+i,a=[i,n+i*side,total-1-i,total-side-i*side][e];
    pos.copyWithin(k*3,a*3,a*3+3);pos[k*3+1]-=4;
    color.copyWithin(k*3,a*3,a*3+3);uv.copyWithin(k*2,a*2,a*2+2);
    if(i){const prev=a-[1,side,-1,-side][e];quad(prev,k-1,a,k)}
  }
  const normals=yield* terrainNormals(pos,idx);
  return terrainGeometry(pos,uv,color,idx,normals);
}
class WorldTile{
  constructor(){
    this.group=new T.Group();this.owned=[];this.detail=[];this.instances=[];this.obstacles=[];this.solids=[];
  }
  open(t){
    this.x=t.x;this.z=t.z;this.id=t.id;
    // Permanent ground already covers a core tile.
    this.core=!!world.core?.(t);
    this.hasRoad=false;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
      if(roadsByTile.has(tileKey(t.x+i*tileSize,t.z+j*tileSize)))this.hasRoad=true;
    this.lod=-1;this.objects=false;
    scene.add(this.group);
  }
  rebuild(level,deadline){
    if(this.lod===level)return true;
    if(!this.core){
      // Keep the old LOD visible until the entire replacement is ready.
      let g=terrainCache.take(this.id,level);
      if(!g){
        if(!this.pending||this.pending.level!==level)
          this.pending={level,work:outerTerrain(this,[12,32,80][level])};
        let step=this.pending.work.next();
        while(!step.done){
          if(performance.now()>=deadline)return false;
          step=this.pending.work.next();
        }
        g=step.value;
      }
      this.pending=null;
      if(!this.land){this.land=mesh(this.group,g,landMaterial);this.land.renderOrder=10}
      else{terrainCache.release(this.id,this.lod,this.land.geometry);this.land.geometry=g}
    }
    this.lod=level;
    return true;
  }
  obstacle(x,z,r,y,tree=false){
    const p={x,z,r,y,tree};
    insert(barriers,p,r+3);this.obstacles.push(p);
  }
  addGeometry(g,mat){
    this.owned.push(g);return mesh(this.group,g,mat);
  }
  batch(geo,mat,data,shadow=false,near=0,plants=false){
    if(!data.length)return;
    // Building masses, kept so a camera can stay out of them.
    if(shadow&&(geo===cubeGeo||geo===roofShape))for(const [x,y,z,w,h,d,a=0] of data)if(h>1.2&&Math.max(w,d)>1.1){
      this.solids.push({x,y:geo===roofShape?y+h/2:y,z,w:w/2,h:h/2,d:d/2,c:Math.cos(a),s:Math.sin(a)});
    }
    const m=batch(geo,mat,data,shadow);this.group.add(m);this.instances.push(m);
    if(near||plants)this.detail.push({m,near,plants});
  }
  *scenery(){
    yield* buildRoads(this);
    if(world.populate)yield* world.populate(this);
  }
  populate(deadline){
    if(this.objects)return true;
    this.work??=this.scenery();
    while(!this.work.next().done)if(performance.now()>=deadline)return false;
    this.work=null;this.objects=true;return true;
  }
  visible(d){
    const range=Math.min(camera.far,2.18/scene.fog.density);
    this.group.visible=d<range+165;
    if(!this.group.visible)return;
    for(const {m,near,plants} of this.detail){
      m.visible=!near||d<near;
      if(plants==='trees'){
        m.count=m.instanceMatrix.count*(d>320+plantLevel*81?.5:1);
        m.castShadow=plantLevel>0&&d<220;
      }else if(plants)m.count=Math.floor(m.instanceMatrix.count*plantDensity[plantLevel]);
    }
  }
  close(){
    for(const p of this.obstacles)withdraw(barriers,p,p.r+3);
    for(const m of this.instances)m.dispose();
    for(const g of this.owned)g.dispose();
    if(this.land)terrainCache.release(this.id,this.lod,this.land.geometry);
    this.land=null;this.pending=this.work=null;
    this.group.clear();scene.remove(this.group);
    this.owned.length=this.detail.length=this.instances.length=this.obstacles.length=this.solids.length=0;
  }
}
