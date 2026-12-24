// Street objects of a streamed map: lamps, poles, guardrails, machines. Every
// kind is one instance stream per detail level, however many squares hold it,
// so a street costs a few draws and each object about 64 bytes. The streams
// are filled again when the camera has moved or turned a little. The models
// come from tools/blender/env as assets/models/kits/*-kit.js.
const chunkProps={
  kits:null,ready:false,near:80,streams:[],group:null,fills:0,drawn:0,fillMs:0,
  at:new V(Infinity,0,0),facing:new V(),spot:new V(),seen:new T.Frustum(),view:new T.Matrix4(),ball:new T.Sphere(),version:-1,changed:0,
  async load(id){
    if(!await packs.load(id,3))return null;
    const {head,data}=coachPack[id],raw=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    const buffer=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
    this.group=new T.Group();scene.add(this.group);
    for(const o of chunkTools.decodeKit(head,buffer))if(o){
      this.streams[o.id]={reach:o.reach,levels:o.levels.map((parts,level)=>parts.map((p,k)=>p&&this.stream(p,k?chunkLook.glow:chunkLook.body,!level&&!k)).filter(Boolean))};
    }
    this.ready=true;return head;
  },
  stream(p,material,shadow){
    const g=new T.BufferGeometry(),c=new T.Color(),col=new Float32Array(p.col.length);
    for(let i=0;i<col.length;i+=3)c.setRGB(p.col[i]/255,p.col[i+1]/255,p.col[i+2]/255,T.SRGBColorSpace).toArray(col,i);
    g.setAttribute('position',new T.BufferAttribute(p.pos,3));g.setAttribute('normal',new T.BufferAttribute(p.nor,3));
    g.setAttribute('color',new T.BufferAttribute(col,3));g.setIndex(new T.BufferAttribute(p.idx,1));
    const s={geometry:g,material,shadow,mesh:null,room:0};this.grow(s,64);return s;
  },
  grow(s,room){
    const old=s.mesh,m=s.mesh=new T.InstancedMesh(s.geometry,s.material,room);receiveSun(s.material);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.receiveShadow=true;m.castShadow=s.shadow;m.count=0;s.room=room;
    if(old){m.instanceMatrix.array.set(old.instanceMatrix.array);m.count=old.count;this.group.remove(old);old.dispose()}
    this.group.add(m);
  },
  put(s,x,y,z,c,n,k){
    let m=s.mesh;if(m.count===s.room){this.grow(s,s.room*2);m=s.mesh}
    const a=m.instanceMatrix.array,o=m.count++*16;
    a[o]=c*k;a[o+1]=0;a[o+2]=n*k;a[o+3]=0;a[o+4]=0;a[o+5]=k;a[o+6]=0;a[o+7]=0;
    a[o+8]=-n*k;a[o+9]=0;a[o+10]=c*k;a[o+11]=0;a[o+12]=x;a[o+13]=y;a[o+14]=z;a[o+15]=1;
  },
  draw(squares){
    if(!this.ready)return;
    const p=camera.position,f=camera.getWorldDirection(this.spot);
    if(this.version===this.changed&&p.distanceToSquared(this.at)<9&&f.dot(this.facing)>.9992)return;
    const start=performance.now();this.version=this.changed;this.at.copy(p);this.facing.copy(f);this.fills++;
    camera.updateMatrixWorld();
    this.seen.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const k of this.streams)if(k)for(const l of k.levels)for(const s of l)s.mesh.count=0;
    const near=this.near*this.near,{x:ox,z:oz}=nearOrigin,half=world.tile/2;this.group.position.copy(nearOrigin);
    for(const t of squares){
      const a=t.things;if(!a||!t.group?.visible)continue;
      const cx=t.x+half,cz=t.z+half,dx=cx-p.x,dz=cz-p.z,far=Math.max(Math.abs(dx),Math.abs(dz))-half;
      // Squares beside the car are kept whole, for shadows from behind.
      this.ball.center.set(cx,p.y,cz);this.ball.radius=half*1.42+40;
      if(far>40&&!this.seen.intersectsSphere(this.ball))continue;
      for(let i=0;i<a.length;i+=6){
        const k=this.streams[a[i+5]],u=a[i]+dx,v=a[i+2]+dz,d=u*u+v*v;
        if(d>k.reach*k.reach)continue;
        const c=Math.cos(a[i+3]),n=Math.sin(a[i+3]);
        for(const s of k.levels[d<near?0:1])this.put(s,a[i]+cx-ox,a[i+1],a[i+2]+cz-oz,c,n,a[i+4]);
      }
    }
    this.drawn=0;
    for(const k of this.streams)if(k)for(const l of k.levels)for(const s of l){
      const m=s.mesh,b=m.instanceMatrix;m.visible=m.count>0;this.drawn+=m.count;
      if(m.visible){b.clearUpdateRanges();b.addUpdateRange(0,m.count*16);b.needsUpdate=true}
    }
    this.fillMs=performance.now()-start;
  }
};
