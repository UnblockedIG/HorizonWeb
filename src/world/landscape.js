// Vertex weights follow the same height and forest thresholds as the world:
// the map's groundZones sets forestEdge, beach and field for each vertex.
// Only the relevant secondary surface is sampled beyond the meadow.
function groundFinish(grass){
  const mat=diffuse(0xffffff,{map:grass,vertexColors:true,side:T.DoubleSide});
  const layers={};
  for(const [slot,name] of Object.entries({hay:'withered_grass',broad:'leafy_grass',
    litter:'forest_ground_04',shingle:'sandy_gravel',cliff:'rock_face'})){
    layers[slot]={value:grass};
    finishes.watch(mat,name,set=>{layers[slot].value=set?.Diffuse||grass},3);
  }
  const loaded={value:0};
  scanned(mat,'grass_ground',{apply:set=>{
    loaded.value=set?1:0;
    mat.normalMap=set?.nor_gl||null;mat.aoMap=set?.arm||null;mat.aoMapIntensity=.46;
  }});
  mat.customProgramCacheKey=()=>world.id+'-ground';
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,layers,{groundReady:loaded});
    const vary='varying vec4 zones; varying vec3 landPos;\n';
    s.vertexShader=vary+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      landPos=position;
      float x=position.x,z=position.z,y=position.y;
      float forestEdge=-99.,rock=max(smoothstep(35.,104.,y),smoothstep(.04,.31,1.-abs(normal.y))),beach=0.,field=0.;
      ${world.groundZones||''}
      zones=vec4(smoothstep(-24.,26.,forestEdge),rock,beach,field);
      #ifdef USE_AOMAP
        vAoMapUv=position.xz*.323;
      #endif
    `);
    s.fragmentShader=vary+'uniform sampler2D hay,broad,litter,shingle,cliff; uniform float groundReady;\n'+
      s.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=landPos.xz;
      vec2 dx=dFdx(p),dy=dFdy(p);
      vec3 base=texture2D(map,p*.323).rgb;
      float nearDetail=1.-smoothstep(45.,130.,length(cameraPosition-landPos));
      if(groundReady<.5)diffuseColor.rgb*=base*vColor.rgb;
      else{
        float grain=dot(base,vec3(.34,.54,.12));
        vec3 soil=vColor.rgb*clamp(.19+grain*4.8,.24,1.72);
        if(nearDetail>0. && zones.x+zones.y+zones.z<1.){
          vec3 turf=textureGrad(broad,p*.237,dx*.237,dy*.237).rgb*vec3(.35,.67,.33);
          if(zones.w>0.)turf=mix(turf,textureGrad(hay,p*.18,dx*.18,dy*.18).rgb*vec3(.61,.77,.39),zones.w*.72);
          soil=mix(soil,turf,.41*nearDetail);
        }
        if(zones.x>0.)soil=mix(soil,textureGrad(litter,p*.23,dx*.23,dy*.23).rgb*vec3(.69,.82,.53),zones.x*.91);
        if(zones.y>0.){
          vec2 cliffUv=p*.154+landPos.y*vec2(.045,.095);
          vec3 stone=textureGrad(cliff,cliffUv,dx*.16,dy*.16).rgb*vec3(.86,1.56,2.45);
          soil=mix(soil,stone,zones.y);
        }
        if(zones.z>0.)soil=mix(soil,textureGrad(shingle,p*.28,dx*.28,dy*.28).rgb*vec3(.62,.60,.55),zones.z);
        diffuseColor.rgb*=mix(vColor.rgb*.72,soil,.57+nearDetail*.43);
      }
    `).replace('#include <color_fragment>','')
      .replace('#include <normal_fragment_maps>',`
       #ifdef USE_NORMALMAP
         if(nearDetail>0.){
           vec2 fine=textureGrad(normalMap,p*.323,dx*.323,dy*.323).xy*2.-1.;
           normal=normalize(normal+mat3(viewMatrix)*vec3(fine.x,0.,fine.y)*(.23*nearDetail));
         }
       #endif`);
  };
  return mat;
}
function crag(x,z){
  return .46*Math.sin(x*.032+z*.021)+.24*Math.cos(.068*x-z*.042)+.17*Math.sin(.103*z+.088*x)
    +.124*Math.cos(.23*x+.182*z)+.084*Math.cos(.343*x-z*.228);
}
const landMaterial=groundFinish(grayDetail(grain(198,112,130000)));
// Permanent ground near the start of a map, if it has any. This runs here
// because every generated texture and field draws on one random sequence.
world.landscape?.();
function updateTerrain(x,z){world.terrainDetail?.(x,z)}
