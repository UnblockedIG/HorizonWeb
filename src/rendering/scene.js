const T=THREE, V=T.Vector3;
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(62,1,.045,2400);
const canvas=document.querySelector('#view');
const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
if(!gl){
  showFault('WebGL 2 is unavailable','HorizonWeb needs a browser with WebGL 2 and hardware acceleration. Turn on hardware acceleration in the browser settings, update the graphics driver, or try a current Firefox, Chrome, Edge or Safari.');
  throw Error('WebGL 2 is unavailable.');
}
const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:false});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
scene.fog=new T.FogExp2(0xacc4d8,.00255);
const rand=seeded(149), tau=Math.PI*2;
function tex(size,draw,repeat=true,h=size){
  const c=document.createElement('canvas');c.width=size;c.height=h;
  const ctx=c.getContext('2d');draw(ctx,size,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=4;return t;
}
function mesh(parent,geo,mat,x=0,y=0,z=0){
  receiveSun(mat);
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);
  m.receiveShadow=true;return m;
}
const std=(color,roughness=.6,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
const unlit=color=>new T.MeshBasicMaterial({color});
const diffuse=(color,extra={})=>new T.MeshLambertMaterial({color,...extra});
const cubeGeo=new T.BoxGeometry();
function box(parent,mat,w,h,d,x,y,z){
  const m=mesh(parent,cubeGeo,mat,x,y,z);m.scale.set(w,h,d);return m;
}
function geometry(pos,idx,uv,col){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(col)g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.computeVertexNormals();return g;
}
function grid(n,m,fn){
  const pos=[],idx=[],uv=[],col=[];
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
    const p=fn(i,j),k=pos.length/3;
    pos.push(p[0],p[1],p[2]);uv.push(p[3]??i/n,p[4]??j/m);
    if(p[5])col.push(p[5].r,p[5].g,p[5].b);
    if(i<n && j<m)idx.push(k,k+1,k+m+1,k+1,k+m+2,k+m+1);
  }
  return geometry(pos,idx,uv,col.length?col:null);
}
// Bake only rigid, opaque parts sharing a material, keeping moving parts independent.
function combineParts(parent,parts){
  if(parts.length<2)return;
  const pos=[],uv=[],normals=[],idx=[];
  for(const part of parts){
    part.updateMatrix();
    const g=part.geometry.clone().applyMatrix4(part.matrix),offset=pos.length/3;
    for(const i of g.index.array)idx.push(i+offset);
    for(const n of g.attributes.position.array)pos.push(n);
    for(const n of g.attributes.normal.array)normals.push(n);
    for(const n of g.attributes.uv.array)uv.push(n);
    parent.remove(part);g.dispose();
  }
  const result=new T.BufferGeometry();
  result.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  result.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  result.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  result.setIndex(idx);
  const joined=mesh(parent,result,parts[0].material);
  joined.castShadow=parts[0].castShadow;
}
function batch(geo,mat,items,shadow=false){
  receiveSun(mat);
  const m=new T.InstancedMesh(geo,mat,items.length),b=new T.Object3D(),tint=new T.Color();
  m.matrixAutoUpdate=false;
  if(mat.alphaTest)m.renderOrder=20;
  if(mat.caster)m.customDepthMaterial=mat.caster;
  items.forEach(([x,y,z,w,h,d,angle=0,color,pitch=0,roll=0],i)=>{
    b.position.set(x,y,z);b.scale.set(w,h,d);b.rotation.set(pitch,angle,roll,'YXZ');b.updateMatrix();
    m.setMatrixAt(i,b.matrix);if(color!==undefined)m.setColorAt(i,tint.set(color));
  });
  scene.add(m);m.castShadow=shadow;m.receiveShadow=true;return m;
}
// Only split the large permanent batches. Each cell gets its own bounds
// for the view, mirror, shadow and cube cameras, sharing mesh and material.
function spatialBatches(geo,mat,items,span){
  const groups=new Map();
  for(const item of items){
    const key=cellId(Math.round(item[0]/span),Math.round(item[2]/span));
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(item);
  }
  return Array.from(groups.values(),group=>batch(geo,mat,group,true));
}
function grain(base,amplitude,patch,asphalt=false){
  return tex(1024,(c,n)=>{
    const pixels=c.createImageData(n,n);
    for(let i=0;i<n*n;i++){
      const v=base+(rand()+rand()-1)*amplitude;
      pixels.data.set([v,v,v,255],i*4);
    }
    c.putImageData(pixels,0,0);
    for(let i=0;i<patch;i++){
      c.fillStyle=rand()<.5?'#140d0022':'#ffffd126';
      c.fillRect(rand()*n,rand()*n,1+rand()*3,1+rand()*6);
    }
    if(asphalt){
      for(const x of [130,370,654,894]){
        const g=c.createLinearGradient(x-72,0,x+72,0);
        g.addColorStop(0,'#10101500');g.addColorStop(.5,'#10101538');g.addColorStop(1,'#10101500');
        c.fillStyle=g;c.fillRect(x-72,0,144,n);
      }
      for(let i=0;i<700;i++){
        c.fillStyle=rand()<.4?'#0805050b':'#f7eee60c';c.fillRect(rand()*n,0,rand()*3,n);
      }
      for(let i=0;i<12;i++){
        let x=rand()*n,y=rand()*n;c.beginPath();c.moveTo(x,y);
        for(let j=0;j<20;j++)c.lineTo(x+=rand()*14-5,y+=rand()*10-3);
        c.strokeStyle='#160f0d52';c.stroke();
      }
    }
  });
}

// Keep the master canvas on the CPU, one selected mip chain per texture on the GPU.
const surfaces={
  originals:new Map(),compressed:new Map(),level:-1,
  add(map){this.originals.set(map,map.image);return map},
  set(level){
    if(this.level===level)return;
    this.level=level;
    for(const [map,levels] of this.compressed){
      map.dispose();map.mipmaps=levels.slice(Math.max(0,2-level));
      map.image.width=map.image.height=map.mipmaps[0].width;
      map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),[1,4,8,16][level]);map.needsUpdate=true;
    }
    for(const [map,master] of this.originals){
      const stride=1<<Math.max(0,2-level);
      let image=master;
      if(stride>1){
        image=document.createElement('canvas');
        image.width=master.width/stride;image.height=master.height/stride;
        const ctx=image.getContext('2d');ctx.imageSmoothingQuality='high';
        ctx.drawImage(master,0,0,image.width,image.height);
      }
      if(map.image!==image){map.dispose();map.image=image}
      map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),[1,4,8,16][level]);
      map.needsUpdate=true;
    }
  },
  release(map){this.originals.delete(map);this.compressed.delete(map);map.dispose()}
};
// Periodic multi-scale value noise for tileable materials, independent of scenery placement.
function noiseField(seed){
  const random=seeded(seed),values=Float32Array.from({length:256*256},()=>random());
  return (u,v,n=256)=>{
    const x=Math.floor(u),y=Math.floor(v),a=smooth(u-x),b=smooth(v-y);
    const i=x&(n-1),j=(y&(n-1))*256,k=(x+1)&(n-1),l=((y+1)&(n-1))*256;
    return mix(mix(values[j+i],values[j+k],a),mix(values[l+i],values[l+k],a),b);
  };
}
function responseMaps(source,strength){
  const c=source.image,n=c.width,data=c.getContext('2d').getImageData(0,0,n,n).data;
  const normal=tex(n,ctx=>{
    const image=ctx.createImageData(n,n),p=image.data;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=4*(y*n+x);
      p[i]=128+strength*(data[i]-data[4*(y*n+(x+1)%n)]);
      p[i+1]=128+strength*(data[4*(((y+1)%n)*n+x)]-data[i]);p[i+2]=253;p[i+3]=255;
    }
    ctx.putImageData(image,0,0);
  });
  const rough=tex(n,ctx=>{
    const p=ctx.createImageData(n,n);
    for(let i=0;i<data.length;i+=4){
      p.data[i+1]=clamp(156+data[i]*.61,135,251);p.data[i+3]=255;
    }
    ctx.putImageData(p,0,0);
  });
  normal.colorSpace=rough.colorSpace=T.NoColorSpace;
  return {map:surfaces.add(source),roughnessMap:surfaces.add(rough),normalMap:surfaces.add(normal)};
}
