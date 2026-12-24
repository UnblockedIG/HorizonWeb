// Radiance RGBE, standard -Y +X orientation, flat pixels or scanline RLE.
function readEnvironment(buffer){
  const bytes=new Uint8Array(buffer);
  let at=0;
  function line(){
    const end=bytes.indexOf(10,at);
    if(end<0)throw Error('Incomplete HDR header');
    const text=new TextDecoder().decode(bytes.subarray(at,end)).trim();
    at=end+1;return text;
  }
  if(!/^#\?(RADIANCE|RGBE)$/.test(line()))throw Error('Invalid HDR');
  let format=false;
  for(let s=line();s;s=line())if(s==='FORMAT=32-bit_rle_rgbe')format=true;
  const dims=/^-Y (\d+) \+X (\d+)$/.exec(line());
  if(!format||!dims)throw Error('Unsupported HDR layout');
  const h=Number(dims[1]),w=Number(dims[2]);
  if(!h||!w||Math.max(w,h)>renderer.capabilities.maxTextureSize||w*h>16777216)throw Error('HDR dimensions');
  const pixels=new Uint16Array(w*h*4),row=new Uint8Array(w*4);
  for(let y=0;y<h;y++){
    if(w>=8&&w<=32767&&bytes[at]===2&&bytes[at+1]===2&&!(bytes[at+2]&128)){
      if(bytes[at+2]*256+bytes[at+3]!==w)throw Error('HDR row width');
      at+=4;
      for(let c=0;c<4;c++){
        for(let x=0;x<w;){
          const n=bytes[at++],count=n>128?n-128:n;
          if(!count||x+count>w)throw Error('Invalid HDR run');
          const v=n>128?bytes[at++]:0;
          for(let i=0;i<count;i++)row[4*(x++)+c]=n>128?v:bytes[at++];
        }
      }
    }else{
      row.set(bytes.subarray(at,at+4*w));at+=4*w;
    }
    if(at>bytes.length)throw Error('Incomplete HDR row');
    for(let i=0;i<row.length;i+=4){
      const gain=2**(row[i+3]-136),dst=4*w*y+i;
      for(let c=0;c<3;c++)pixels[dst+c]=T.DataUtils.toHalfFloat(Math.min(65504,row[i+c]*gain));
      pixels[dst+3]=0x3c00;
    }
  }
  const hdr=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.HalfFloatType);
  hdr.mapping=T.EquirectangularReflectionMapping;hdr.flipY=true;
  hdr.colorSpace=T.LinearSRGBColorSpace;hdr.minFilter=hdr.magFilter=T.LinearFilter;
  hdr.needsUpdate=true;return hdr;
}
