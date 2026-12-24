const skyTex=tex(256,(ctx,n)=>{
  const img=ctx.createImageData(n,n);
  for(let i=0;i<n*n;i++){let v=rand()*255;img.data.set([v,v,v,255],i*4)}
  ctx.putImageData(img,0,0);
});skyTex.colorSpace=T.NoColorSpace;
// The sky, fog, wind, water and reflections share one local daylight clock.
// Radiance stays linear until the final filmic transform.
const skyDip={value:.03},skyTime={value:0},sunDir=new V(),sunlight=new T.DirectionalLight();
const ambient=new T.HemisphereLight(),haze=new T.Color(),zenith=new T.Color();
const sunEnergy={value:new T.Color()},wind={value:new T.Vector2(.72,-.22)};
const skyState={value:new T.Vector3(.35,0,0)};
const sky=mesh(scene,new T.SphereGeometry(1,32,18),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{skyState,noiseMap:{value:skyTex},sun:{value:sunDir},energy:sunEnergy,haze:{value:haze},blue:{value:zenith},clock:skyTime,wind,skyline:{value:world.mountains===false?0:1},dip:skyDip},
  vertexShader:`varying vec3 ray;void main(){
    ray=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
  }`,
  fragmentShader:`varying vec3 ray;
    uniform sampler2D noiseMap; uniform vec3 sun,energy,haze,blue,skyState;
    uniform float clock,skyline,dip; uniform vec2 wind;
    float cloud(vec2 p){
      float f=0.,a=.51;
      for(int i=0;i<5;i++){
        f+=texture2D(noiseMap,p/256.).r*a;
        p=mat2(1.62,1.21,-1.21,1.62)*p;a*=.51;
      }
      return f;
    }
    void main(){
      vec3 d=normalize(ray);
      float h=max(.0,d.y),s=max(dot(d,sun),0.);
      vec3 col=mix(haze,blue,1.-exp(-h*6.8));
      float mie=.032/pow(max(.018,1.018-s),.92);
      col+=energy*(mie+smoothstep(.99991,.99997,s)*14.);
      vec2 p=d.xz*3.1/(h+.08)-wind*clock*.024;
      float veil=smoothstep(.56,.82,cloud(.72*p+vec2(28.,-17.)));
      float n=cloud(p),light=cloud(p+sun.xz*.26);
      float cloudBias=skyState.x-.35;
      float depth=smoothstep(.50,.75,n+cloudBias*.66)*smoothstep(.008,.15,h);
      vec3 silver=energy*(.58+2.*pow(s,22.)+.33*max(0.,light-n));
      vec3 clouds=mix(haze*.47+blue*.26,haze+silver,clamp(.5+3.8*(light-n)-.85*(n-.6),0.,1.));
      if(skyState.y>0.){
        vec2 stars=d.xz/(1.+h)*540.;
        float star=step(.987,texture2D(noiseMap,(floor(stars)+.5)/256.).r);
        col+=skyState.y*(star*.44*(1.-smoothstep(.05,.29,length(fract(stars)-.5)))*smoothstep(.1,.35,h)
          +vec3(.8,.91,1.)*(smoothstep(.99969,.99983,s)*1.7+.00051/(1.002-s)));
      }
      col=mix(col,haze+silver,.39*veil*min(1.,skyState.x*3.));
      col=mix(col,clouds,depth);
      // Silhouettes beyond the terrain draw distance, with parallax from
      // the camera position. No opaque ridge intersects a drivable road.
      if(h<.29&&skyline>.5){
        vec2 ridge=d.xz+cameraPosition.xz*.00019;
        float farPeak=.065+cloud(ridge*9.)*.22+.017*sin(56.*ridge.x);
        float nearPeak=.033+cloud(ridge*14.+16.)*.14;
        float silhouette=1.-smoothstep(farPeak-.006,farPeak+.002,h);
        col=mix(col,haze*(.54+.24*h)+energy*.052,silhouette*.84);
        float folds=texture2D(noiseMap,ridge*.27+vec2(h*.06,h*.04)).r;
        col=mix(col,haze*(.32+.15*folds)+blue*.08,(1.-smoothstep(nearPeak-.005,nearPeak+.002,h))*.69);
      }
      // Below the horizon of a surveyed city lies dark ground, so hairline gaps
      // between two street surfaces do not sparkle. dip is where the drawn
      // ground ends, seen from the height of the camera.
      if(skyline<.5)col=mix(col,haze*.1,1.-smoothstep(-3.*dip,-dip,d.y));
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}));
// Draw the sky only where opaque geometry left the background visible.
sky.renderOrder=900;sky.frustumCulled=false;
scene.add(ambient,sunlight,sunlight.target);
Object.assign(sunlight.shadow.camera,{left:-27,right:27,top:27,bottom:-27,near:2,far:160});
sunlight.shadow.normalBias=.023;sunlight.shadow.bias=-.00014;
function moveSun(x,y,z){
  const step=2*sunlight.shadow.camera.right/sunlight.shadow.mapSize.x;
  const center=sunlight.target.position;
  center.set(Math.round(x/step)*step,Math.round(y/step)*step,Math.round(z/step)*step);
  sunlight.position.copy(center).addScaledVector(sunDir,78);
}
const warmSun=new T.Color(0xff9352),warmSky=new T.Color(0xb7bded),warmGround=new T.Color(0xb9795d),warmHaze=new T.Color(1.23,.58,.33);
const nightBlue=new T.Color(.065,.124,.212),greySky=new T.Color(.26,.324,.393),coolLight=new T.Color(.69,.84,1);
function daylight(hour,conditions){
  const cloud=conditions?.cloud??.35,over=smooth((cloud-.35)/.65);
  const cold=conditions?.winter||0,autumn=conditions?.autumn||0;
  const night=smooth((Math.abs(hour-13)-6.58)/1.48);
  skyState.value.set(cloud,night,0);
  const phase=(hour-6)*Math.PI/14;
  const altitude=Math.sin(phase)*.94;
  const a=Math.PI*(hour-13)/14;
  sunDir.set(-Math.sin(a),Math.tan(altitude),.65*Math.cos(a)).normalize();
  const bright=smooth((altitude+.035)/.38),warm=smooth((.72-altitude)/.66);
  sunlight.color.set(0xfff6df).lerp(warmSun,warm);
  sunlight.intensity=(.31+2.46*bright)*(1+.25*altitude);
  sunEnergy.value.copy(sunlight.color).multiplyScalar(.28+bright*1.07);
  ambient.color.set(0xc8dfff).lerp(warmSky,warm);
  ambient.groundColor.set(0xc0aca0).lerp(warmGround,warm);
  ambient.intensity=.53+bright*.82;
  zenith.setRGB(.048,.181,.37).multiplyScalar(.31+.72*bright);
  haze.setRGB(.56,.78,1.06).lerp(warmHaze,warm*.81).multiplyScalar(.49+bright*.63);
  // Below the horizon the cool key light follows the moon.
  if(hour<6||hour>20){
    const arc=((hour+4)%24)/10*Math.PI;
    sunDir.set(-Math.cos(arc),Math.sin(arc)*.9,-.61*Math.sin(arc)).normalize();
  }
  sunlight.color.lerp(coolLight,clamp(night+over*.7+cold*.48+autumn*.17,0,1));
  sunlight.intensity=mix(sunlight.intensity*(1-over*.88),.28,night);
  sunEnergy.value.multiplyScalar((1-night)*(1-over*.98));
  ambient.intensity=mix(ambient.intensity*(1-over*.21),.43,night);
  ambient.color.lerp(coolLight,.44*over).lerp(nightBlue,night*.55);
  ambient.groundColor.lerp(nightBlue,night);
  zenith.lerp(greySky,.94*over).lerp(nightBlue,night).multiplyScalar(1-.946*night);
  haze.lerp(greySky,.86*over).lerp(nightBlue,night).multiplyScalar(1-.866*night);
  scene.fog.color.copy(haze).multiplyScalar(.53);
}
// Reuse the local reflection probe for the far bank. Small normal variations
// break up the reflected silhouette and carry highlights across the lake.
const waterBodies=[];
const waterMaterial=new T.ShaderMaterial({
  uniforms:{noiseMap:{value:skyTex},time:skyTime,skyLight:{value:haze},sun:{value:sunDir},
    energy:sunEnergy,wind,reflection:{value:null},fine:{value:1}},
  vertexShader:`varying vec3 wp;varying float depth;attribute float shoreDepth;uniform float time;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      depth=shoreDepth;
      p.y+=.029*sin(p.x*.86+p.z*.57+time*1.3)+.017*sin(p.z*1.27-time*1.8);
      wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
    }`,
  fragmentShader:`varying vec3 wp;varying float depth;
    uniform vec3 skyLight,sun,energy;uniform sampler2D noiseMap;
    uniform samplerCube reflection; uniform float time,fine;uniform vec2 wind;
    vec2 ripples(vec2 p){return vec2(texture2D(noiseMap,p).r,texture2D(noiseMap,p.yx+.35).r)-.5;}
    void main(){
      vec3 v=normalize(cameraPosition-wp);vec2 motion=time*wind*.004;
      vec2 slope=ripples(wp.xz*vec2(.012,.004)+motion)*.063;
      if(fine>.5)slope+=ripples(wp.zx*vec2(.024,.061)-motion*1.6)*.067;
      slope+=vec2(.025,.017)*cos(dot(wp.xz,vec2(.86,.57))+time*1.3);
      slope.y+=.022*cos(wp.z*1.27-time*1.8);
      vec3 n=normalize(vec3(-slope.x,1.,-slope.y));vec3 r=reflect(-v,n);
      float fresnel=.025+.91*pow(1.-max(dot(n,v),0.),5.);
      vec3 reflected=textureCube(reflection,normalize(vec3(r.x,max(.045,r.y),r.z))).rgb;
      float clarity=smoothstep(-.13,2.6,depth);
      vec3 lake=mix(vec3(.162,.176,.103),vec3(.012,.067,.076),clarity);
      lake*=.93+.07*sin(depth*17.-time*1.6+wp.z*.3)*(1.-clarity);
      vec3 color=mix(lake*skyLight,mix(reflected*vec3(.54,.73,.91),skyLight,.12),fresnel);
      color+=energy*pow(max(0.,dot(r,sun)),mix(180.,470.,clarity))*1.72;
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
// Still water described by the map: centre, level, size and grid.
for(const {x,z,level,w,d,nx,nz} of world.waters||[]){
  const surface=mesh(scene,new T.PlaneGeometry(w,d,nx,nz),waterMaterial,x,level,z);
  surface.rotation.x=-Math.PI/2;
  const pts=surface.geometry.attributes.position,depth=new Float32Array(pts.count);
  for(let i=0;i<pts.count;i++)depth[i]=level-ground(x+pts.getX(i),z-pts.getY(i));
  surface.geometry.setAttribute('shoreDepth',new T.BufferAttribute(depth,1));
  waterBodies.push(surface);
}
