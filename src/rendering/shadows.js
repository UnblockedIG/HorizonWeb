function comparisonDepth(side){
  const depth=new T.DepthTexture(side,side);
  depth.minFilter=depth.magFilter=T.LinearFilter;
  depth.compareFunction=T.LessEqualCompare;
  return depth;
}
// Filtered depth comparison can behave like nearest on some drivers.
// Probe one pixel at startup. Keep Three's standard soft shadows there.
function supportsFilteredDepth(){
  const depth=comparisonDepth(2);
  const src=new T.WebGLRenderTarget(2,2,{depthTexture:depth});
  const dst=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const test=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const plane=new T.PlaneGeometry(2,2);
  const write=new T.ShaderMaterial({
    vertexShader:'void main(){gl_Position=vec4(position.x*.5-.5,position.y,0.,1.);}',
    fragmentShader:'void main(){gl_FragColor=vec4(1.);}'
  });
  const read=new T.ShaderMaterial({
    uniforms:{probe:{value:depth}},
    vertexShader:'void main(){gl_Position=vec4(position,1.);}',
    fragmentShader:'uniform highp sampler2DShadow probe;void main(){gl_FragColor=vec4(texture(probe,vec3(.5,.5,.75)));}'
  });
  const quad=new T.Mesh(plane,write),pixel=new Uint8Array(4);
  quad.frustumCulled=false;test.add(quad);
  try{
    renderer.setRenderTarget(src);renderer.render(test,eye);
    quad.material=read;
    renderer.setRenderTarget(dst);renderer.render(test,eye);
    renderer.readRenderTargetPixels(dst,0,0,1,1,pixel);
    return Math.abs(pixel[0]-128)<=2;
  }finally{
    renderer.setRenderTarget(null);
    src.dispose();dst.dispose();plane.dispose();write.dispose();read.dispose();
  }
}
const filteredDepth=supportsFilteredDepth();
// The sun uses the same PCFSoft footprint as the bundled renderer. Each
// axis has four comparison weights [1-f, 1, 1, f]. A hardware bilinear
// comparison handles a pair on each axis, so four lookups cover all 16.
const sunDepth={value:null};
const sunFilter=`
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
uniform highp sampler2DShadow sunDepth;
float sunVisibility(vec2 size,float bias,float radius,vec4 coord){
  vec3 p=coord.xyz/coord.w;
  p.z+=bias;
  if(p.x<0.||p.y<0.||p.x>1.||p.y>1.||p.z>1.)return 1.;
  vec2 f=fract(p.xy*size+.5);
  vec2 a=2.-f,b=1.+f;
  vec2 lo=p.xy-(f+(1.-f)/a)/size;
  vec2 hi=p.xy+(1.-f+f/b)/size;
  vec2 row=vec2(texture(sunDepth,vec3(lo,p.z)),texture(sunDepth,vec3(hi.x,lo.y,p.z)));
  vec2 nextRow=vec2(texture(sunDepth,vec3(lo.x,hi.y,p.z)),texture(sunDepth,vec3(hi,p.z)));
  return dot(vec2(a.x,b.x),a.y*row+b.y*nextRow)/9.;
}
#endif
`;
const sunLighting=T.ShaderChunk.lights_fragment_begin.replace(
  'getShadow( directionalShadowMap[ i ],','sunVisibility(');
const shadowReceivers=new WeakSet();
function receiveSun(mat){
  if(!filteredDepth||!(mat.isMeshStandardMaterial||mat.isMeshLambertMaterial)||shadowReceivers.has(mat))return;
  shadowReceivers.add(mat);
  const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-sunPCF';
  mat.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.uniforms.sunDepth=sunDepth;
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n'+sunFilter)
      .replace('#include <lights_fragment_begin>',sunLighting);
  };
}
function configureSun(side,range){
  const shadow=sunlight.shadow,cam=shadow.camera;
  sunlight.castShadow=side>0;
  if(cam.right!==range){
    cam.left=cam.bottom=-range;cam.right=cam.top=range;
    cam.updateProjectionMatrix();
  }
  if(!side){
    shadow.map?.dispose();shadow.map=null;sunDepth.value=null;return;
  }
  side=Math.min(side,renderer.capabilities.maxTextureSize);
  if(shadow.map&&shadow.mapSize.x===side)return;
  shadow.map?.dispose();shadow.map=null;
  shadow.mapSize.set(side,side);
  if(!filteredDepth)return;
  const depth=comparisonDepth(side);
  shadow.map=new T.WebGLRenderTarget(side,side,{
    depthTexture:depth,minFilter:T.NearestFilter,magFilter:T.NearestFilter
  });
  cam.updateProjectionMatrix();
  // The reflection probe can run before the first shadow pass.
  renderer.setRenderTarget(shadow.map);renderer.clearDepth();renderer.setRenderTarget(null);
  sunDepth.value=depth;
}
