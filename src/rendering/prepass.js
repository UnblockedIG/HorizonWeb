// Lay down depth for the solid world before shading it. Every pixel is then
// lit once by the surface that is actually visible, however many buildings,
// roads and hills overlap behind it. Positions use the same transform chain
// as the shaded pass. The slight offset keeps rounding from hiding a surface.
const prepass={
  enabled:true,active:false,drawn:0,reach:225,
  materials:[T.FrontSide,T.DoubleSide].map(side=>new T.ShaderMaterial({side,colorWrite:false,
    polygonOffset:true,polygonOffsetFactor:.5,polygonOffsetUnits:1,
    vertexShader:'void main(){\n#include <begin_vertex>\n#include <project_vertex>\n}',
    fragmentShader:'void main(){gl_FragColor=vec4(1.);}'})),
  centre:new V(),
  // Cutouts, glass, animated water and instance streams without bounds are
  // left to the shaded pass. So is anything too small on screen to hide much.
  hides(object,material,eye){
    if(material.transparent||material.alphaTest||material.isShaderMaterial||material.side===T.BackSide||
      !material.depthWrite||!object.isMesh||!object.frustumCulled||object.renderOrder>=20)return false;
    const g=object.geometry,s=object.isInstancedMesh?object.boundingSphere:g.boundingSphere;
    if(!s)return false;
    const e=object.matrixWorld.elements,c=this.centre.copy(s.center).applyMatrix4(object.matrixWorld);
    const r2=s.radius*s.radius*(e[0]*e[0]+e[1]*e[1]+e[2]*e[2]);
    return c.distanceToSquared(eye)<r2*this.reach;
  },
  draw(world,eye){
    // Already culled and sorted by the renderer for this very view.
    const list=renderer.renderLists.get(world,0).opaque,p=eye.matrixWorld.elements;
    const at=this.position.set(p[12],p[13],p[14]);
    this.drawn=0;
    for(const {object,geometry,material,group} of list){
      if(!this.hides(object,material,at))continue;
      object.modelViewMatrix.multiplyMatrices(eye.matrixWorldInverse,object.matrixWorld);
      renderer.renderBufferDirect(eye,null,geometry,this.materials[+(material.side===T.DoubleSide)],object,group);
      this.drawn++;
    }
  },
  position:new V(),
  render(world,eye){
    // A background colour clears again inside the renderer. Skip those rooms.
    if(!this.enabled||world.background){renderer.render(world,eye);return}
    this.active=true;this.world=world;this.eye=eye;renderer.autoClear=false;
    try{renderer.render(world,eye)}finally{this.active=false;renderer.autoClear=true}
  }
};
// Shadows run after culling and before the first shaded draw, with the frame
// target already bound again. That is the one point where depth can go first.
{
  const shadows=renderer.shadowMap.render;
  const colour=renderer.state.buffers.color;
  // Overlapping leaf cards cover the shadow map many times over. Their only
  // texture is the cutout, on unit zero. One filtered read from the nearest
  // mip replaces up to eight, ahead of the soft shadow filter.
  const cutouts=gl.createSampler();
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_NEAREST],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
    [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.samplerParameteri(cutouts,k,v);
  renderer.shadowMap.render=function(lights,world,eye){
    // Filtered shadows read the depth texture only. Skip packing it to colour.
    if(filteredDepth){colour.setMask(false);colour.setLocked(true)}
    gl.bindSampler(0,cutouts);
    shadows.call(this,lights,world,eye);
    gl.bindSampler(0,null);
    if(filteredDepth){colour.setLocked(false);colour.setMask(true)}
    if(!prepass.active||eye!==prepass.eye)return;
    renderer.clear();prepass.draw(world,eye);
  };
}
// Tree cards overlap heavily and cannot join the depth pass cheaply. Draw
// the nearest groves first so they hide the ones behind. Everything else
// keeps the renderer's own order, which groups draws by material.
{
  const at=new V();
  function grove(item){
    const o=item.object,stamp=renderer.info.render.frame;
    if(o.sorted!==stamp){
      o.sorted=stamp;
      const s=o.boundingSphere;
      o.nearness=s?at.copy(s.center).applyMatrix4(o.matrixWorld).distanceToSquared(camera.position):0;
    }
    return o.nearness;
  }
  renderer.setOpaqueSort((a,b)=>a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||
    a.material.id-b.material.id||(a.renderOrder===20?grove(a)-grove(b):0)||a.z-b.z||a.id-b.id);
}
