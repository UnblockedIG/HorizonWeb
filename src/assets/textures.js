// Optional BC1 for opaque grayscale detail only. Colour, alpha and
// normal maps retain their source precision. Mip levels are encoded once.
// BC1 represents each 4x4 block with two RGB565 endpoints and 16 selectors.
const compressedTerrain=!!gl.getExtension('WEBGL_compressed_texture_s3tc_srgb');
function packGray(c){
  const r=Math.round(c*31/255),g=Math.round(c*63/255);
  return (r<<11)|(g<<5)|r;
}
function grayBlocks(channel,n){
  const side=Math.ceil(n/4),bytes=new Uint8Array(side*side*8);
  const bits=new DataView(bytes.buffer),block=new Uint8Array(16);
  let pos=0;
  for(let y=0;y<n;y+=4)for(let x=0;x<n;x+=4){
    let lo=255,hi=0;
    for(let i=0;i<16;i++){
      const l=channel[Math.min(n-1,y+(i>>2))*n+Math.min(n-1,x+(i&3))];
      block[i]=l;lo=Math.min(lo,l);hi=Math.max(hi,l);
    }
    const a=packGray(hi),b=packGray(lo);
    bits.setUint16(pos,a,true);bits.setUint16(pos+2,b,true);
    let selectors=0;
    if(a!==b)for(let i=0;i<16;i++){
      const t=Math.round(3*(hi-block[i])/(hi-lo));
      const code=t===0?0:t===3?1:t+1;
      selectors|=code<<(2*i);
    }
    bits.setUint32(pos+4,selectors,true);pos+=8;
  }
  return bytes;
}
function grayDetail(canvasMap){
  if(!compressedTerrain)return surfaces.add(canvasMap);
  let n=canvasMap.image.width;
  const c=canvasMap.image.getContext('2d');
  const pixels=c.getImageData(0,0,n,n).data;
  let gray=new Uint8Array(n*n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)gray[y*n+x]=pixels[((n-1-y)*n+x)*4];
  const levels=[];
  while(n){
    levels.push({data:grayBlocks(gray,n),width:n,height:n});
    const next=new Uint8Array((n>>1)**2);
    for(let j=0;j<(n>>1);j++)for(let i=0;i<(n>>1);i++){
      const k=j*2*n+2*i;
      next[j*(n>>1)+i]=(gray[k]+gray[k+1]+gray[k+n]+gray[k+n+1]+2)>>2;
    }
    gray=next;n>>=1;
  }
  const map=new T.CompressedTexture(levels,levels[0].width,levels[0].height,T.RGB_S3TC_DXT1_Format);
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.needsUpdate=true;
  canvasMap.dispose();
  surfaces.compressed.set(map,levels);return map;
}

// Variant numbers describe the longest edge. Prefer an authored size.
function textureLimit(level){
  return Math.min(renderer.capabilities.maxTextureSize,[512,1024,2048,4096][level]);
}
function assetVariant(spec,level){
  if(!spec.variants)return spec.path;
  const sizes=Object.keys(spec.variants).map(Number).sort((a,b)=>a-b);
  const size=sizes.filter(n=>n<=textureLimit(level)).pop()||sizes[0];
  return spec.variants[size]||spec.path;
}
function describeTexture(map,level,options){
  map.colorSpace=options.srgb?T.SRGBColorSpace:T.NoColorSpace;
  map.flipY=options.flipY??true;
  map.wrapS=options.wrapS??T.RepeatWrapping;map.wrapT=options.wrapT??T.RepeatWrapping;
  map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),[1,4,8,16][level]);
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;
  return map;
}
async function assetTexture(blob,level,options,scope){
  const encoded=typeof blob==="string";
  if(encoded&&options.pack&&options.pack!=='leaf'&&blockTexture.enabled&&window.OffscreenCanvas&&window.createImageBitmap){
    const map=describeTexture(new T.Texture(),level,options);
    try{return scope.own(await blockTexture.stream(map,blob,options.pack,scope.signal))}
    catch(error){if(scope.signal.aborted)throw error}
  }
  const url=encoded?blob:URL.createObjectURL(blob);
  try{
    let image=new Image();image.src=url;
    await image.decode();
    const factor=textureLimit(level)/Math.max(image.width,image.height);
    if(factor<1){
      const scaled=document.createElement('canvas');
      scaled.width=Math.max(1,Math.round(image.width*factor));
      scaled.height=Math.max(1,Math.round(image.height*factor));
      const ctx=scaled.getContext('2d');ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,0,0,scaled.width,scaled.height);
      image=scaled;
    }
    const map=scope.own(describeTexture(new T.Texture(image),level,options));
    map.needsUpdate=true;
    return options.pack==='leaf'?blockTexture.leaf(map):options.pack&&options.pack!=='plain'?blockTexture.encode(map,options.pack):map;
  }finally{if(!encoded)URL.revokeObjectURL(url)}
}
