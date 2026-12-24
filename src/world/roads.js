function roadMaterials(){
  const noise=noiseField(552),random=seeded(1736);
  const asphalt=grain(101,56,51000,true);
  const gravel=grain(162,128,125000);
  const n=asphalt.image.width,c=asphalt.image.getContext('2d');
  const pixels=c.getImageData(0,0,n,n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4;
    const value=16*(noise(x/64,y/64,16)-.5)+15*(noise(x/16,y/16,64)-.5);
    pixels.data[i]+=value;pixels.data[i+1]+=value;pixels.data[i+2]+=value+1;
  }
  c.putImageData(pixels,0,0);
  const verge=gravel.image.getContext('2d');
  for(let i=0;i<18000;i++){
    const x=random()*n,y=random()*n,r=.8+random()**3*6;
    verge.fillStyle='#36271f88';verge.fillRect(x+1,y+1,r,r*.76);
    verge.fillStyle=random()>.46?'#e3d5b8af':'#978572df';verge.fillRect(x,y,r,r*.71);
  }
  // A second longitudinal UV scale keeps patching and tar seams independent
  // of the aggregate pattern. Its period spans almost 150 metres.
  const repairs=tex(256,(ctx,w,h)=>{
    ctx.fillStyle='#e1e1e1';ctx.fillRect(0,0,w,h);
    for(let i=0;i<18;i++){
      const x=8+random()*188,y=36+random()*(h-134);
      ctx.fillStyle='#564d483e';ctx.fillRect(x,y,18+random()*36,5+random()*47);
    }
    for(let i=0;i<67;i++){
      let x=random()*w,y=random()*h;
      ctx.beginPath();ctx.moveTo(x,y);
      const dx=random()*4-2;
      for(let j=0;j<18;j++)ctx.lineTo(x+=dx+random()*3-1.5,y+=random()*2);
      ctx.lineWidth=.28+random()*.62;ctx.strokeStyle='#1b191878';ctx.stroke();
    }
  },true,2048);
  repairs.colorSpace=T.NoColorSpace;
  // Keep the longitudinal repair mask in road coordinates. The scan repeats
  // independently in metres, regardless of carriageway width or lane count.
  const road=std(0xffffff,1,0,{...responseMaps(asphalt,.215),side:T.DoubleSide});
  const relief={value:null},useRelief={value:0};
  road.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{resurfaced:{value:asphalt},repairs:{value:repairs},relief,useRelief});
    s.vertexShader='varying vec2 ribbon;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      ribbon=uv;
      #include <begin_vertex>`);
    s.fragmentShader='varying vec2 ribbon;uniform sampler2D repairs,resurfaced,relief;uniform float useRelief;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float patchTone=texture2D(repairs,ribbon*vec2(1.,.06)).r;
      // Old and renewed aggregate meet along an uneven resurfacing seam.
      float fix=smoothstep(.03,.24,abs(ribbon.x-.52+.13*sin(ribbon.y*.72)));
      float coat=texture2D(resurfaced,ribbon*vec2(1.24,1.47)).r;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.94,.97)*coat,fix*.77);
      float offset=abs(ribbon.x-.5);
      float tracks=smoothstep(.025,.092,abs(abs(offset-.25)-.091));
      diffuseColor.rgb*=(.13+patchTone)*(.94+.12*tracks);
      float rim=smoothstep(.442,.507,offset);
      if(useRelief>.5 && rim>0.)rim*=.62+texture2D(relief,vMapUv).r;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.146,.118,.082),.64*rim);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.11*(tracks-.64),.53,.99);`);
  };
  scanned(surfaceUV(road,'uv*3.0+vec2(.135*sin(uv.y*2.18),.19*sin(uv.x*8.5+uv.y*.53))'),'asphalt_02',{road:true,strength:.37,tint:0xf6f8ff,
    apply:set=>{relief.value=set?.Displacement||null;useRelief.value=relief.value?1:0}});
  const shoulder=scanned(surfaceUV(std(0xb6a589,.96,0,{map:surfaces.add(gravel),side:T.DoubleSide}),
    'uv*vec2(1.9,3.5)'),'gravel_road',{road:true,strength:.54,tint:0xceedff,gain:1.42});
  const stones={value:gravel};
  finishes.watch(shoulder,'sandy_gravel',set=>{stones.value=set?.Diffuse||gravel},3);
  const gravelUV=shoulder.onBeforeCompile;
  shoulder.customProgramCacheKey=()=>'loose-stone';
  shoulder.onBeforeCompile=(s,r)=>{
    gravelUV(s,r);s.uniforms.stones=stones;
    s.fragmentShader='uniform sampler2D stones;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 chips=texture2D(stones,vMapUv*1.54).rgb;
      float rut=abs(abs(vMapUv.x)-.32+.014*sin(vMapUv.y*.46));
      float worn=1.-smoothstep(.045,.16,rut);
      diffuseColor.rgb=mix(diffuseColor.rgb,chips*.43,.52-.27*worn)*(.99-.13*worn);
    `);
  };
  const stripe=diffuse(0xfffaeb,{side:T.DoubleSide,map:gravel,emissive:0x575750});
  surfaceUV(stripe,'uv*vec2(3.,6.)');
  return [shoulder,road,stripe];
}
const roadSurfaces=roadMaterials();
const circuitFinish=scanned(surfaceUV(std(0xc3c4c9,1,0,{map:roadSurfaces[1].map,side:T.DoubleSide}),
  'uv*vec2(4.,3.)'),'asphalt_track',{road:true,gain:3.45,tint:0xe7f1ff,strength:.31});
