// Compose with scan UVs, relief and shadows. No second scene pass for puddles.
// Reuse the local radiance cube and disconnect it while rendering its faces.
const surfaceClimate={value:new T.Vector4()},puddleProbe={value:null},wetDetail={value:1};
function coatSurface(mat,kind){
  const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey(),road=kind==='asphalt';
  mat.customProgramCacheKey=()=>key+'-climate-'+kind;
  mat.onBeforeCompile=function(shader,r){
    previous.call(this,shader,r);
    Object.assign(shader.uniforms,{surfaceClimate,puddleProbe,wetDetail,fieldMap:{value:skyTex}});
    const code=road?`
      float moisture=surfaceClimate.x;
      float puddle=0.;
      vec3 wp=cameraPosition-vViewPosition*mat3(viewMatrix);
      if(moisture>.001||surfaceClimate.w>.001||surfaceClimate.z>.001){
        float poolNoise=texture2D(fieldMap,wp.xz*.0028).r;
        float grain=texture2D(fieldMap,wp.xz*.041).r;
        float pools=smoothstep(.42,.76,poolNoise*.78+grain*.22+.26*(moisture-.7));
        puddle=moisture*(.29+.71*pools);
        diffuseColor.rgb*=1.-moisture*(.35+.24*pools);
        float side=abs(ribbon.x-.5);
        float shoulder=smoothstep(.31,.49,side);
        float leaves=step(.77,texture2D(fieldMap,wp.xz*.081).r)*shoulder*surfaceClimate.z;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.105,.012)*(.4+poolNoise),leaves);
        float powder=surfaceClimate.w*clamp(.08+.52*tracks+.46*shoulder+.37*(grain-.5),0.,1.);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.758,.85),powder);
      }`:`
      diffuseColor.rgb*=1.-.43*surfaceClimate.x;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.81,.91),surfaceClimate.w*.71);`;
    shader.fragmentShader='uniform vec4 surfaceClimate; uniform sampler2D fieldMap; uniform samplerCube puddleProbe; uniform float wetDetail;\n'+
      shader.fragmentShader.replace('#include <alphatest_fragment>',code+'\n#include <alphatest_fragment>');
    if(road)shader.fragmentShader=shader.fragmentShader
      .replace('#include <metalnessmap_fragment>',`
        roughnessFactor=mix(roughnessFactor,.085,puddle);
        #include <metalnessmap_fragment>`)
      .replace('#include <opaque_fragment>',`
        if(puddle>.01 && wetDetail>.5){
          vec3 eye=normalize(wp-cameraPosition);
          vec3 wetNormal=normalize(mix(vec3(0,1,0),normal*mat3(viewMatrix),.16));
          vec3 ray=reflect(eye,wetNormal);
          float fresnel=.065+.79*pow(1.-clamp(dot(-eye,wetNormal),0.,1.),4.);
          vec3 mirror=textureCube(puddleProbe,vec3(ray.x,max(.014,ray.y),ray.z)).rgb;
          outgoingLight=mix(outgoingLight,mirror*vec3(.83,.91,1.),puddle*fresnel);
        }
        #include <opaque_fragment>`);
  };
}
coatSurface(roadSurfaces[1],'asphalt');
if(world.surveyed)coatSurface(chunkLook.road,'asphalt');
for(const mat of [roadSurfaces[0],dirtFinish,circuitFinish,apronFinish])coatSurface(mat,'loose');

// Seasonal tint and coverage use the current scan or its local fallback.
function seasonal(mat,type){
  const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-season-'+type;
  mat.onBeforeCompile=function(shader,r){
    previous.call(this,shader,r);
    shader.uniforms.seasons=surfaceClimate;
    let extra;
    if(type==='ground')extra=`
      diffuseColor.rgb*=vec3(1.)+vec3(.01,.29,-.06)*seasons.y+vec3(.32,-.09,-.22)*seasons.z;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.684,.766)*(.81+base.r),seasons.w*(.93-.38*zones.y));
      diffuseColor.rgb*=1.-seasons.x*.22;`;
    else if(type==='roof')extra='diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.71,.78,.86),seasons.w*.84);';
    else extra=`
      float pigment=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b);
      diffuseColor.rgb=mix(diffuseColor.rgb,pigment*vec3(.53,1.33,.23),seasons.y*.76);
      ${type==='broad'?`
        diffuseColor.rgb=mix(diffuseColor.rgb,pigment*vec3(.47,.89,.26),.79*(1.-seasons.y)*(1.-seasons.z));
        float hue=fract(vColor.r*14.+vColor.g*11.);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(1.56,.26,.044),vec3(1.82,1.05,.115),hue)*pigment,seasons.z);
        if(seasons.w>.05 && diffuseColor.a<.27+seasons.w*.61)discard;
        diffuseColor.a*=1.-seasons.w*.28;
      `:type==='flower'?'diffuseColor.rgb*=1.+seasons.y*1.1;if(seasons.w>.54)discard;':
        'diffuseColor.rgb*=vec3(1.)+vec3(.44,.03,-.2)*seasons.z;'}
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.77,.83,.92)*(.25+pigment*2.6),seasons.w*.86);`;
    shader.fragmentShader='uniform vec4 seasons;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',extra+'\n#include <alphatest_fragment>');
  };
}
seasonal(landMaterial,'ground');seasonal(roofFinish,'roof');
seasonal(treeMaterials[0],'broad');seasonal(treeMaterials[1],'pine');
seasonal(flowerMat,'flower');seasonal(meadowMat,'meadow');
for(const m of new Set(groundCover.map(b=>b.mesh.material)))seasonal(m,'meadow');
