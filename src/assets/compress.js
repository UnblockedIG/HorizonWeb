// Encode loaded surface scans into the GPU's own block formats. Nothing is
// resized: every authored texel and mip is kept, in a quarter of the memory,
// so distant and oblique samples miss the texture cache far less often.
// Colour uses BC7 (one line through each 4x4 block, 16 steps). Normals and
// the packed occlusion/roughness pair use BC5, eight steps per channel.
// The GPU does the work and the blocks never visit JavaScript memory.
const blockTexture={
  bc7:gl.getExtension('EXT_texture_compression_bptc'),
  bc5:gl.getExtension('EXT_texture_compression_rgtc'),
  enabled:true,encoded:0,bytes:0,
  source:kind=>`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D source;uniform int level,srgb,normals;uniform ivec2 size;
out uvec4 block;
vec4 texel(int i){
  ivec2 p=min(ivec2(gl_FragCoord.xy)*4+ivec2(i&3,i>>2),size-1);
  vec4 c=texelFetch(source,p,level);
  if(srgb>0)c.rgb=mix(12.92*c.rgb,1.055*pow(c.rgb,vec3(1./2.4))-.055,step(.0031308,c.rgb));
  // Averaged normals shorten. Restore unit length so two channels are enough.
  if(normals==2)c.rg=vec2(c.a,0.);
  else if(normals>0){vec3 n=c.xyz*2.-1.;c.xyz=normalize(n+vec3(0.,0.,1e-5))*.5+.5;}
  return c*255.;
}
${kind==='pair'?`
uvec2 channel(float v[16]){
  float lo=255.,hi=0.;
  for(int i=0;i<16;i++){lo=min(lo,v[i]);hi=max(hi,v[i]);}
  uint a=uint(hi+.5),b=uint(lo+.5);
  uvec2 bits=uvec2(a|(b<<8),0u);
  if(a==b)return bits;
  float span=float(a)-float(b);
  for(int i=0;i<16;i++){
    int t=int(clamp((float(a)-v[i])/span,0.,1.)*7.+.5);
    uint code=t==0?0u:t==7?1u:uint(t+1);
    int at=16+3*i;
    if(at<32){bits.x|=code<<at;if(at>29)bits.y|=code>>(32-at);}
    else bits.y|=code<<(at-32);
  }
  return bits;
}
void main(){
  float r[16],g[16];
  for(int i=0;i<16;i++){vec4 c=texel(i);r[i]=c.r;g[i]=c.g;}
  block=uvec4(channel(r),channel(g));
}`:`
void main(){
  vec3 c[16],mean=vec3(0.);
  for(int i=0;i<16;i++){c[i]=texel(i).rgb;mean+=c[i];}
  mean/=16.;
  mat3 m=mat3(0.);
  for(int i=0;i<16;i++){vec3 d=c[i]-mean;m+=outerProduct(d,d);}
  vec3 axis=vec3(.577);
  for(int i=0;i<6;i++){vec3 n=m*axis;float l=length(n);if(l<1e-4)break;axis=n/l;}
  float lo=1e9,hi=-1e9;
  for(int i=0;i<16;i++){float t=dot(c[i]-mean,axis);lo=min(lo,t);hi=max(hi,t);}
  vec3 a=mean+axis*lo,b=mean+axis*hi;
  uvec3 qa,qb;int index[16];
  // Fit, assign, then solve once more for the best two ends.
  for(int pass=0;pass<3;pass++){
    // Seven bits plus a shared low bit, held at one for opaque alpha.
    qa=uvec3(clamp((a-1.)*.5+.5,0.,127.));qb=uvec3(clamp((b-1.)*.5+.5,0.,127.));
    vec3 ea=vec3(qa)*2.+1.,eb=vec3(qb)*2.+1.,d=eb-ea;
    float len=dot(d,d);
    float aa=0.,ab=0.,bb=0.;vec3 ac=vec3(0.),bc=vec3(0.);
    for(int i=0;i<16;i++){
      index[i]=len<.5?0:int(clamp(dot(c[i]-ea,d)/len,0.,1.)*15.+.5);
      float w=float(index[i])/15.,v=1.-w;
      aa+=v*v;ab+=v*w;bb+=w*w;ac+=v*c[i];bc+=w*c[i];
    }
    float det=aa*bb-ab*ab;
    if(pass==2||det<1e-3)break;
    a=(ac*bb-bc*ab)/det;b=(bc*aa-ac*ab)/det;
  }
  if(index[0]>7){uvec3 t=qa;qa=qb;qb=t;for(int i=0;i<16;i++)index[i]=15-index[i];}
  block.x=64u|(qa.r<<7)|(qb.r<<14)|(qa.g<<21)|(qb.g<<28);
  block.y=(qb.g>>4)|(qa.b<<3)|(qb.b<<10)|(127u<<17)|(127u<<24)|(1u<<31);
  block.z=1u|(uint(index[0])<<1);block.w=0u;
  for(int i=1;i<8;i++)block.z|=uint(index[i])<<(4*i);
  for(int i=8;i<16;i++)block.w|=uint(index[i])<<(4*(i-8));
}`}`,
  program(kind){
    this.programs??={};
    if(this.programs[kind])return this.programs[kind];
    const p=gl.createProgram();
    for(const [type,text] of [[gl.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.,0.,1.);}'],
      [gl.FRAGMENT_SHADER,this.source(kind)]]){
      const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'Block encoder');
    const at=name=>gl.getUniformLocation(p,name);
    return this.programs[kind]={p,level:at('level'),size:at('size'),srgb:at('srgb'),normals:at('normals')};
  },
  supports(kind,image){
    return this.enabled&&!!(kind==='colour'?this.bc7:this.bc5)&&
      image.width%4===0&&image.height%4===0&&!gl.isContextLost();
  },
  // Upload through the renderer so orientation and colour handling match,
  // then replace that copy. The caller gets an ordinary texture either way.
  encode(map,kind,pixels){
    if(kind==='plain'&&pixels)return this.adopt(map,pixels,0);
    if(!this.supports(kind,map.image)){
      if(pixels){gl.deleteTexture(pixels);throw Error('Block format')}
      return map;
    }
    const w=map.image.width,h=map.image.height,levels=1+Math.floor(Math.log2(Math.max(w,h)));
    const pair=kind!=='colour',srgb=map.colorSpace===T.SRGBColorSpace;
    const format=pair?this.bc5.COMPRESSED_RED_GREEN_RGTC2_EXT:
      srgb?this.bc7.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:this.bc7.COMPRESSED_RGBA_BPTC_UNORM_EXT;
    let packed,target,frame,buffer;
    try{
      const prog=this.program(pair?'pair':'colour');
      if(!pixels){map.needsUpdate=true;renderer.initTexture(map)}
      const original=pixels||renderer.properties.get(map).__webglTexture;
      while(gl.getError());
      const bw=w/4,bh=h/4;
      target=gl.createTexture();frame=gl.createFramebuffer();buffer=gl.createBuffer();packed=gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,target);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32UI,bw,bh);
      gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Block target');
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer);gl.bufferData(gl.PIXEL_PACK_BUFFER,bw*bh*16,gl.STREAM_COPY);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
      gl.bindTexture(gl.TEXTURE_2D,packed);gl.texStorage2D(gl.TEXTURE_2D,levels,format,w,h);
      gl.useProgram(prog.p);gl.uniform1i(prog.srgb,+srgb);gl.uniform1i(prog.normals,{normal:1,mask:2}[kind]||0);
      gl.bindVertexArray(null);
      for(const cap of [gl.BLEND,gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST,gl.STENCIL_TEST])gl.disable(cap);
      gl.colorMask(true,true,true,true);
      let bytes=0;
      for(let level=0;level<levels;level++){
        const x=Math.max(1,w>>level),y=Math.max(1,h>>level),u=Math.ceil(x/4),v=Math.ceil(y/4),size=u*v*16;
        gl.bindTexture(gl.TEXTURE_2D,original);
        gl.viewport(0,0,u,v);gl.uniform1i(prog.level,level);gl.uniform2i(prog.size,x,y);
        gl.drawArrays(gl.TRIANGLES,0,3);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buffer);
        gl.readPixels(0,0,u,v,gl.RGBA_INTEGER,gl.UNSIGNED_INT,0);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
        gl.bindTexture(gl.TEXTURE_2D,packed);
        gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,buffer);
        gl.compressedTexSubImage2D(gl.TEXTURE_2D,level,0,0,x,y,format,size,0);
        gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);
        bytes+=size;
      }
      const error=gl.getError();
      if(error)throw Error('Block upload '+error);
      if(pixels)gl.deleteTexture(pixels);else map.dispose();
      this.adopt(map,packed,bytes);
    }catch(error){
      console.warn('Keeping uncompressed surface',error.message);
      gl.deleteTexture(packed);this.enabled=false;
      if(pixels){gl.deleteTexture(pixels);throw error}
      map.needsUpdate=true;
    }finally{
      gl.deleteFramebuffer(frame);gl.deleteTexture(target);gl.deleteBuffer(buffer);
      renderer.resetState();
    }
    return map;
  },
  // The renderer binds whatever texture its record names. Version zero means
  // it never uploads the image again behind our back.
  adopt(map,texture,bytes){
    renderer.state.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    for(const [axis,wrap] of [[gl.TEXTURE_WRAP_S,map.wrapS],[gl.TEXTURE_WRAP_T,map.wrapT]])
      gl.texParameteri(gl.TEXTURE_2D,axis,wrap===T.RepeatWrapping?gl.REPEAT:wrap===T.MirroredRepeatWrapping?gl.MIRRORED_REPEAT:gl.CLAMP_TO_EDGE);
    map.version=0;map.blocks=texture;map.blockBytes=bytes;
    Object.assign(renderer.properties.get(map),{__webglInit:true,__webglTexture:texture,__version:0});
    renderer.info.memory.textures++;this.encoded++;this.bytes+=bytes;
    const release=()=>{
      map.removeEventListener('dispose',release);
      gl.deleteTexture(texture);renderer.properties.remove(map);
      renderer.info.memory.textures--;this.encoded--;this.bytes-=bytes;
    };
    map.addEventListener('dispose',release);
    this.filter(map,map.anisotropy);
    return map;
  },
  // Decode in a worker and upload a few rows at a time. Handing the browser a
  // whole 4096 image blocked the page for 0.7 s on the test PC. ImageDecoder
  // comes first because createImageBitmap still decoded on the main thread.
  decoder:null,jobs:new Map(),ticket:0,
  decode(url){
    if(this.decoder===false)return Promise.reject(Error('Decoder'));
    if(!this.decoder){
      const source=`async function pixels(url){
        if(self.ImageDecoder){
          const text=atob(url.slice(url.indexOf(',')+1)),bytes=new Uint8Array(text.length);
          for(let i=0;i<text.length;i++)bytes[i]=text.charCodeAt(i);
          const decoder=new ImageDecoder({data:bytes,type:url.slice(5,url.indexOf(';')),colorSpaceConversion:'none'});
          const {image}=await decoder.decode(),w=image.codedWidth,h=image.codedHeight;
          const raw=new Uint8Array(image.allocationSize({format:'RGBA'}));
          const [{stride,offset}]=await image.copyTo(raw,{format:'RGBA'});
          image.close();decoder.close();
          const data=new Uint8Array(w*h*4);
          for(let y=0;y<h;y++)data.set(raw.subarray(offset+y*stride,offset+y*stride+w*4),(h-1-y)*w*4);
          return {w,h,data};
        }
        const blob=await (await fetch(url)).blob();
        const image=await createImageBitmap(blob,{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'});
        const w=image.width,h=image.height,c=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true});
        // Some privacy settings scramble canvas reads. Never use those pixels.
        c.fillStyle='#204060';c.fillRect(0,0,1,1);const t=c.getImageData(0,0,1,1).data;
        if(t[0]!==32||t[1]!==64||t[2]!==96)throw Error('Canvas reads are altered');
        c.drawImage(image,0,0);image.close();
        return {w,h,data:c.getImageData(0,0,w,h).data};
      }
      onmessage=async({data:{id,url}})=>{
        try{const r=await pixels(url);postMessage({id,...r},[r.data.buffer])}
        catch(e){postMessage({id,error:String(e)})}
      }`;
      const address=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
      this.decoder=new Worker(address);
      this.decoder.onmessage=({data})=>{
        const job=this.jobs.get(data.id);this.jobs.delete(data.id);
        if(data.error)job?.reject(Error(data.error));else job?.resolve(data);
      };
      this.decoder.onerror=()=>{
        this.decoder=false;for(const job of this.jobs.values())job.reject(Error('Decoder'));this.jobs.clear();
      };
    }
    return new Promise((resolve,reject)=>{
      this.jobs.set(++this.ticket,{resolve,reject});this.decoder.postMessage({id:this.ticket,url});
    });
  },
  async stream(map,url,kind,signal){
    const {w,h,data}=await this.decode(url);
    const pause=()=>new Promise(resolve=>setTimeout(resolve,4));
    const texture=gl.createTexture(),rows=Math.max(4,Math.floor(3145728/(w*4))&~3);
    const stop=()=>{if(signal.aborted||gl.isContextLost()){gl.deleteTexture(texture);throw Error('Cancelled')}};
    stop();
    renderer.state.bindTexture(gl.TEXTURE_2D,texture);
    gl.texStorage2D(gl.TEXTURE_2D,1+Math.floor(Math.log2(Math.max(w,h))),map.colorSpace===T.SRGBColorSpace?gl.SRGB8_ALPHA8:gl.RGBA8,w,h);
    for(let y=0;y<h;y+=rows){
      renderer.state.bindTexture(gl.TEXTURE_2D,texture);
      for(const k of [gl.UNPACK_FLIP_Y_WEBGL,gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL])gl.pixelStorei(k,false);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,y,w,Math.min(rows,h-y),gl.RGBA,gl.UNSIGNED_BYTE,data,y*w*4);
      await pause();stop();
    }
    renderer.state.bindTexture(gl.TEXTURE_2D,texture);gl.generateMipmap(gl.TEXTURE_2D);
    // The decoded copy is no longer needed once the GPU has it.
    map.image={width:w,height:h};
    return this.encode(map,kind,texture);
  },
  // Leaves keep their cutout in a separate channel. Empty texels are then
  // rejected, and shadows cast, without reading any colour.
  leaf(map){
    if(!this.supports('colour',map.image)||!this.supports('mask',map.image))return map;
    const mask=new T.Texture(map.image);
    for(const k of ['flipY','wrapS','wrapT','anisotropy','minFilter','magFilter','generateMipmaps'])mask[k]=map[k];
    mask.colorSpace=T.NoColorSpace;
    this.encode(mask,'mask');
    if(mask.blocks)this.encode(map,'colour');
    if(!map.blocks){mask.dispose();return map}
    map.mask=mask;map.addEventListener('dispose',()=>mask.dispose());
    return map;
  },
  filter(map,anisotropy){
    if(map.mask)this.filter(map.mask,anisotropy);
    map.anisotropy=anisotropy;
    if(!map.blocks){map.needsUpdate=true;return}
    const ext=gl.getExtension('EXT_texture_filter_anisotropic');
    if(!ext)return;
    renderer.state.bindTexture(gl.TEXTURE_2D,map.blocks);
    gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,anisotropy);
  }
};
// Two-channel normals return zero blue. Rebuild the unit length from X and Y.
T.ShaderChunk.normal_fragment_maps=T.ShaderChunk.normal_fragment_maps.replaceAll(
  'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
  'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;\nif(mapN.z<-.99)mapN.z=sqrt(max(0.,1.-dot(mapN.xy,mapN.xy)));');
// Occlusion and roughness share one packed scan. Read it once, not twice.
T.ShaderChunk.aomap_fragment=T.ShaderChunk.aomap_fragment.replace(
  'texture2D( aoMap, vAoMapUv ).r','AO_TEXEL');
T.ShaderChunk.aomap_pars_fragment+=`
#ifdef SHARED_ARM
  #define AO_TEXEL texelRoughness.r
#else
  #define AO_TEXEL texture2D( aoMap, vAoMapUv ).r
#endif
`;
