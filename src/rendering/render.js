const hdrAvailable=!!gl.getExtension('EXT_color_buffer_float');
const targetType=hdrAvailable?T.HalfFloatType:T.UnsignedByteType;
const sampleCounts=gl.getInternalformatParameter(gl.RENDERBUFFER,hdrAvailable?gl.RGBA16F:gl.RGBA8,gl.SAMPLES);
const multiSamples=Array.from(sampleCounts||[]).find(n=>n<=4)||0;
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
// Limit scene captures to one face per update while moving. Only expose a
// completed cubemap to the paint and glass prefilter. Water never samples itself.
class Reflections {
  constructor(){
    this.position=new V();this.previous=new V();this.level=-1;this.face=-1;this.elapsed=0;
    this.prefilter=hdrAvailable?new T.PMREMGenerator(renderer):null;
    this.materials=new Set();
    this.hidden=[car,blob,...contactPads,...waterBodies,trails.points,trails.marks];
    this.restore=[];
    this.bindMaterials();
  }
  bindMaterials(){
    this.materials.clear();
    car.traverse(({material})=>{
      if(!material?.isMeshStandardMaterial)return;
      this.materials.add(material);
      if(this.filtered&&material.envMap!==this.filtered.texture){
        material.envMap=this.filtered.texture;material.needsUpdate=true;
      }
    });
  }
  configure(level){
    if(this.level===level)return;
    this.level=level;
    this.target?.dispose();
    this.filtered?.dispose();this.filtered=null;
    this.target=new T.WebGLCubeRenderTarget([32,64,128,256][level],{type:targetType});
    this.probe=new T.CubeCamera(.22,1500,this.target);
    this.probe.coordinateSystem=renderer.coordinateSystem;this.probe.updateCoordinateSystem();
    this.face=-1;this.invalid=true;
    waterMaterial.uniforms.reflection.value=this.target.texture;
    waterMaterial.uniforms.fine.value=level>1?1:0;
  }
  observeSky(hour,w){
    // Compare with the conditions at the START of the last capture. A moving
    // car normally refreshes the probe before the sky drift threshold.
    this.hour=hour;this.cover=w.cloud;this.mist=w.fog;this.snow=w.winter;
    if(this.level===0||this.interval<0||this.face>=0||this.lastHour==null)return;
    const hours=Math.abs(hour-this.lastHour);
    const twilight=Math.abs(Math.abs(hour-13)-7)<1.6;
    if(Math.min(hours,24-hours)>(twilight?.026:.066)||
       Math.abs(this.cover-this.lastCover)>.055||Math.abs(this.mist-this.lastMist)>.06||
       Math.abs(this.snow-this.lastSnow)>.08)this.environmentDirty=true;
  }
  update(p,dt){
    this.facesDrawn=this.sceneCalls=this.sceneTriangles=0;
    this.elapsed+=dt;
    // A long distance since the last capture isn't a teleport. Reserve
    // synchronous six-face refreshes for actual jumps and invalidation.
    const jump=this.previous.distanceToSquared(p)>165*165;
    this.previous.copy(p);
    const all=this.invalid||jump;
    if(!all && this.face<0){
      // Glossy puddles show nearby buildings directly. Move the capture
      // with the car more often on wet streets, respecting manual rates.
      const wet=this.level===3&&wetDetail.value&&surfaceClimate.value.x>.2;
      const wait=this.interval||(wet?.4:[0,5,2.5,1.25][this.level]);
      const travel=this.interval?1:wet?6:[0,110,62,34][this.level];
      const d2=this.position.distanceToSquared(p);
      if(this.interval<0)return;
      const stale=!this.interval&&d2>165*165;
      if(!this.environmentDirty&&!stale&&(wait<=0||this.elapsed<wait||d2<travel*travel))return;
    }
    if(all||this.face<0){
      this.lastHour=this.hour;this.lastCover=this.cover;this.lastMist=this.mist;this.lastSnow=this.snow;
      this.position.copy(p);this.probe.position.copy(p);this.probe.position.y+=1.18;
      this.probe.updateMatrixWorld();this.face=0;
    }
    puddleProbe.value=null;
    const {hidden,restore}=this;
    for(let i=0;i<hidden.length;i++){restore[i]=hidden[i].visible;hidden[i].visible=false}
    renderer.shadowMap.autoUpdate=false;
    do{
      renderer.setRenderTarget(this.target,this.face);
      renderer.render(scene,this.probe.children[this.face++]);
      this.facesDrawn++;
      this.sceneCalls+=renderer.info.render.calls;this.sceneTriangles+=renderer.info.render.triangles;
    }while(all&&this.face<6);
    renderer.setRenderTarget(null);
    puddleProbe.value=this.target.texture;
    if(this.face===6){
      // Own the filtered target so preset changes release it together with
      // the capture. Three's prefilter requires renderable half floats.
      if(this.prefilter){
        const first=!this.filtered;
        this.filtered=this.prefilter.fromCubemap(this.target.texture,this.filtered);
        if(first)for(const m of this.materials){m.envMap=this.filtered.texture;m.needsUpdate=true}
      }
      this.face=-1;this.elapsed=0;this.invalid=false;this.environmentDirty=false;
    }
    renderer.shadowMap.autoUpdate=true;
    for(let i=0;i<hidden.length;i++)hidden[i].visible=restore[i];
  }
}
try{
  const id=storage.getItem('horizon.vehicle');
  if(Object.hasOwn(vehicles,id))selectedVehicle=vehicles[id];
}catch{}
selectedVehicle=installedCar(selectedVehicle);
fitCar(selectedVehicle);
const reflections=new Reflections();
const screenVertex=`varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const screenFragment=`varying vec2 st;
uniform sampler2D frameTex,zTex,glow;
uniform vec2 pixel,clipPlanes;
uniform float ao,aa,bloom;
float Y(vec3 rgb){return dot(rgb,vec3(.299,.587,.114));}
vec3 sampleColor(vec2 ofs){return texture2D(frameTex,st+pixel*ofs).rgb;}
float depthAt(vec2 ofs){
  float z=texture2D(zTex,st+pixel*ofs).x;
  return clipPlanes.x/(1.-z*(1.-clipPlanes.x/clipPlanes.y));
}
// Pair opposing depth taps. Planar slopes cancel, concave joints darken.
float joint(float d,vec2 offset){
  float a=d-depthAt(offset),b=d-depthAt(-offset);
  float radius=min(.66,.014*d);
  float continuity=1.-smoothstep(radius,4.*radius,max(abs(a),abs(b)));
  return smoothstep(.025*radius,.85*radius,a+b)*continuity;
}
void main(){
  vec3 col=sampleColor(vec2(0.));
  if(aa>.5){
    vec3 n=sampleColor(vec2(0.,1.)),s=sampleColor(vec2(0.,-1.));
    vec3 e=sampleColor(vec2(1.,0.)),w=sampleColor(vec2(-1.,0.));
    vec2 grad=vec2(Y(e-w),Y(n-s));
    if(length(grad)>.014+.095*Y(col)){
      vec2 tangent=normalize(vec2(-grad.y,grad.x));
      vec3 edge=(sampleColor(tangent*.72)+sampleColor(-tangent*.72))*.5;
      col=mix(col,mix(edge,(n+s+e+w)*.25,.47),.66);
    }
  }
  if(ao>.5){
    float d=depthAt(vec2(0.));
    if(d<65.){
      float contact=joint(d,vec2(3.,1.))+joint(d,vec2(-1.,3.));
      contact+=joint(d,vec2(5.,-4.))+joint(d,vec2(4.,5.));
      col*=1.-.084*contact*(1.-smoothstep(28.,65.,d));
    }
  }
  if(bloom>.5){
    vec2 p=pixel*5.;
    vec3 blur=texture2D(glow,st+p).rgb+texture2D(glow,st-p).rgb+
      texture2D(glow,st+vec2(p.x,-p.y)).rgb+texture2D(glow,st+vec2(-p.x,p.y)).rgb;
    col+=blur*.033;
  }
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const glowFragment=`varying vec2 st;uniform sampler2D frameTex;uniform vec2 pixel;
  vec3 bright(vec2 offset){
    vec3 c=texture2D(frameTex,st+offset*pixel).rgb;
    return min(c,vec3(5.))*smoothstep(.85,1.6,max(c.r,max(c.g,c.b)));
  }
  void main(){
    gl_FragColor=vec4(.25*(bright(vec2(1.))+bright(vec2(-1.))+bright(vec2(1.,-1.))+bright(vec2(-1.,1.))),1.);
  }`;
class Film {
  constructor(){
    this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
    this.scene=new T.Scene();
    this.uniforms={frameTex:{value:null},zTex:{value:null},glow:{value:null},pixel:{value:new T.Vector2()},
      clipPlanes:{value:new T.Vector2()},ao:{value:0},aa:{value:0},bloom:{value:0}};
    const material=fragmentShader=>new T.ShaderMaterial({vertexShader:screenVertex,fragmentShader,
      uniforms:this.uniforms,depthWrite:false,depthTest:false});
    this.final=material(screenFragment);this.bright=material(glowFragment);
    this.screen=mesh(this.scene,new T.PlaneGeometry(2,2),this.final);
    this.screen.frustumCulled=false;
    this.glow=new T.WebGLRenderTarget(1,1,{type:targetType,depthBuffer:false});
    this.uniforms.glow.value=this.glow.texture;
    this.stats={calls:0,triangles:0};
  }
  configure(aa,ao,bloom){
    const samples=aa===2?multiSamples:0;
    if(samples!==this.samples){this.samples=samples;this.release()}
    this.uniforms.aa.value=aa&&!samples?1:0;this.uniforms.ao.value=+ao;this.uniforms.bloom.value=+bloom;
    this.enabled=aa||ao||bloom;
    if(!this.enabled){this.release();this.glow.setSize(1,1)}
  }
  release(){
    if(!this.target)return;
    this.target.dispose();this.target=null;
    this.uniforms.frameTex.value=this.uniforms.zTex.value=null;
  }
  draw(world=scene,eye=camera){
    const w=canvas.width,h=canvas.height,u=this.uniforms;
    if(this.enabled){
      if(this.target?.width!==w||this.target.height!==h){
        this.release();
        this.target=new T.WebGLRenderTarget(w,h,{samples:this.samples,type:targetType,depthTexture:new T.DepthTexture(w,h)});
        u.frameTex.value=this.target.texture;u.zTex.value=this.target.depthTexture;u.pixel.value.set(1/w,1/h);
      }
      renderer.setRenderTarget(this.target);
    }
    renderer.info.autoReset=true;
    prepass.render(world,eye);
    renderer.info.autoReset=false;
    if(this.enabled){
      u.clipPlanes.value.set(eye.near,eye.far);
      if(u.bloom.value){
        this.glow.setSize(Math.max(1,w>>2),Math.max(1,h>>2));
        renderer.setRenderTarget(this.glow);this.screen.material=this.bright;
        renderer.render(this.scene,this.camera);
      }
      renderer.setRenderTarget(null);this.screen.material=this.final;
      renderer.render(this.scene,this.camera);
    }
    renderer.info.autoReset=true;
    this.stats.calls=renderer.info.render.calls;this.stats.triangles=renderer.info.render.triangles;
  }
}
const film=new Film();
