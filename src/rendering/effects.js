// Fixed-size particle and tread buffers. No scene objects are created during a slide.
class TireTrails {
  constructor(){
    this.rng=seeded(461);
    this.count=384;this.length=3200;
    this.clouds=Array.from({length:this.count},()=>({life:0}));
    this.path=Array.from({length:4},()=>({connected:false,credit:0}));
    this.cursor=this.head=this.used=0;this.origin=new V();
    const geo=new T.BufferGeometry();
    const attribute=(g,id,n,k)=>{
      const a=new T.BufferAttribute(new Float32Array(n*k),k).setUsage(T.DynamicDrawUsage);
      g.setAttribute(id,a);return a;
    };
    this.pos=attribute(geo,'position',this.count,3);
    this.tint=attribute(geo,'tint',this.count,4);
    this.size=attribute(geo,'diameter',this.count,1);
    const mask=tex(128,(c,n)=>{
      const g=c.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'#fff');g.addColorStop(.42,'#ffffff73');g.addColorStop(1,'#ffffff00');
      c.fillStyle=g;c.fillRect(0,0,n,n);
      c.globalCompositeOperation='destination-out';
      for(let i=0;i<245;i++){
        c.fillStyle='#00000025';c.beginPath();c.arc(this.rng()*n,this.rng()*n,2+this.rng()*10,0,tau);c.fill();
      }
    },false);
    this.points=new T.Points(geo,new T.ShaderMaterial({
      depthWrite:false,transparent:true,uniforms:{mask:{value:mask},height:{value:720}},
      vertexShader:`attribute vec4 tint;attribute float diameter;uniform float height;varying vec4 v;
        void main(){v=tint;vec4 p=modelViewMatrix*vec4(position,1.);
        gl_PointSize=min(346.,diameter*height*projectionMatrix[1][1]/max(.05,-2.*p.z));
        gl_Position=projectionMatrix*p;}`,
      fragmentShader:`uniform sampler2D mask;varying vec4 v;
        void main(){gl_FragColor=vec4(v.rgb,v.a*texture2D(mask,gl_PointCoord).a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`
    }));
    this.points.frustumCulled=false;this.points.visible=false;scene.add(this.points);
    const trackGeo=new T.BufferGeometry(),indices=[],uv=[];
    this.vertices=attribute(trackGeo,'position',this.length*4,3);
    this.colors=attribute(trackGeo,'color',this.length*4,4);
    for(let n=0;n<this.length;n++){
      const i=n*4;indices.push(i,i+1,i+2,i+2,i+1,i+3);uv.push(0,0,1,0,0,1,1,1);
    }
    trackGeo.setIndex(indices);trackGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const tread=tex(64,(c,n)=>{
      for(let i=0;i<n;i++){
        c.fillStyle='rgba(255,255,255,'+((i%16<3?.53:.91)*smooth(Math.min(i,n-i)/8))+')';
        c.fillRect(i,0,1,n);
      }
    });
    this.marks=mesh(scene,trackGeo,new T.MeshBasicMaterial({vertexColors:true,map:tread,transparent:true,
      depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
    this.marks.frustumCulled=false;this.marks.visible=false;this.marks.renderOrder=1;
    this.points.renderOrder=2;
    this.points.onBeforeRender=(renderer,scene,camera)=>{
      this.points.material.uniforms.height.value=renderer.getRenderTarget()?.height||canvas.height;
    };
  }
  quality(level){
    this.level=level;this.rate=[0,15,32,54][level];
    this.cap=[0,80,192,this.count][level];
    this.budget=[0,640,1600,this.length][level];
    if(this.used>this.budget||!level)this.clear();
    this.cursor=0;
    for(let i=this.cap;i<this.count;i++)this.clouds[i].life=0;
  }
  clear(){
    this.used=this.head=0;this.marks.visible=this.points.visible=false;
    for(const p of this.clouds)p.life=0;
    for(const t of this.path){t.connected=false;t.credit=0}
  }
  emit(w,s,smoke,spray=false){
    const rng=this.rng,p=this.clouds[this.cursor];
    this.cursor=(this.cursor+1)%this.cap;
    const grit=!smoke&&rng()<.33;
    const a=s.a+w.angle;
    p.x=w.x+(rng()-.5)*.22;p.z=w.z+(rng()-.5)*.22;p.y=w.y+.085;
    const kick=clamp(w.omega*s.spec.radius,-30,30)*(grit?.16:.055);
    p.vx=.4-Math.sin(a)*kick+(rng()-.5)*1.35;
    p.vz=Math.cos(a)*kick+(rng()-.5)*1.35;
    p.vy=grit?1.8+rng()*2:.34+rng()*.62;
    p.life=p.total=grit?.38+rng()*.28:smoke?1.35+rng()*1.35:.72+rng()*.83;
    p.growth=grit?0:smoke?.94+rng()*.7:.64+rng()*.75;
    p.diameter=grit?.025+rng()*.058:.26+rng()*.33;
    const grey=(.56+rng()*.34)*(.64+.13*sunlight.intensity);
    const grass=w.surface==="grass";
    p.r=smoke?grey:grit?.15:grass?.31:.55;
    p.g=smoke?grey:grit?(grass?.23:.09):grass?.264:.36;
    p.b=smoke?grey+.029:grit?.022:grass?.102:.19;p.alpha=grit?1:smoke?.28:.26;
    if(spray){
      const snow=s.climate.winter>.42;
      p.r=grey*.85;p.g=grey*.94;p.b=grey;
      p.alpha=snow?.33:.21;p.life=p.total=.28+rng()*.41;
      p.growth=1.74;p.vy=1.4+rng();p.diameter=.16;
    }else if(w.condition==='Mud'){p.r*=.54;p.g*=.44;p.b*=.39}
  }
  stamp(t,w,a,intensity){
    const travel=Math.hypot(w.x-t.x,w.z-t.z);
    if(t.connected && travel<.13)return;
    const width=.127,dx=width*Math.cos(a),dz=width*Math.sin(a);
    if(!t.connected||travel>2||w.surface!==t.surface){
      // One short contact patch also records stationary spinning tyres.
      t.x=w.x-Math.sin(a)*.14;t.z=w.z+Math.cos(a)*.14;t.dx=dx;t.dz=dz;
    }
    const k=this.head*4,asphalt=w.surface==='asphalt';
    for(let i=0;i<4;i++){
      const side=i%2?1:-1;
      const x=i<2?t.x+side*t.dx:w.x+side*dx,z=i<2?t.z+side*t.dz:w.z+side*dz;
      this.vertices.setXYZ(k+i,x-this.origin.x,deck(x,z,w.y)+markHeight(x,z,w.surface),z-this.origin.z);
      this.colors.setXYZW(k+i,asphalt?.009:.095,asphalt?.011:.052,asphalt?.013:.022,intensity);
    }
    this.head=(this.head+1)%this.budget;this.used=Math.min(this.budget,this.used+1);
    this.dirty=true;t.x=w.x;t.z=w.z;t.dx=dx;t.dz=dz;t.connected=true;t.surface=w.surface;
  }
  step(s,h){
    if(!this.level)return;
    if(this.epoch!==s.epoch){
      this.epoch=s.epoch;
      for(const t of this.path){t.connected=false;t.credit=0}
    }
    for(let i=0;i<this.cap;i++){
      const p=this.clouds[i];if(p.life<=0)continue;
      p.life-=h;p.x+=p.vx*h;p.z+=p.vz*h;p.y+=p.vy*h;
      if(!p.growth)p.vy-=9.81*h;
      else{
        const gust=.18*Math.sin(skyTime.value*1.36+p.z*.23);
        p.vx+=(wind.value.x+gust-p.vx)*h;p.vz+=(wind.value.y-p.vz)*h;
        p.diameter+=p.growth*h*(.52+.71*p.life/p.total);
      }
    }
    for(let i=0;i<4;i++){
      const w=s.wheels[i],t=this.path[i],smoke=w.surface==='asphalt';
      const speed=Math.abs(w.long),spin=Math.abs(w.omega*s.spec.radius);
      const energy=w.slide*clamp((w.scrub+.15*spin)/10,0,1);
      const level=w.load<100?0:smoke?energy:clamp(energy+speed/29,0,1);
      const spray=w.load<100||!s.climate?0:Math.max(s.climate.winter,smoke?s.climate.wet:0)*smooth((speed-3)/19);
      if(level+spray>.008){
        t.credit+=Math.max(level,spray)*h*this.rate;
        while(t.credit>=1){this.emit(w,s,smoke,spray>.07);t.credit--}
      }
      if(level>(smoke?.13:.04))this.stamp(t,w,s.a+w.angle,smoke?.26+.52*level:.18+.35*level);
      else t.connected=false;
    }
  }
  // Follow the shared drawing origin of a large map. Old marks stay put.
  move(){
    const o=this.origin,x=o.x-nearOrigin.x,z=o.z-nearOrigin.z;
    if(!x&&!z)return;
    const a=this.vertices.array;for(let i=0;i<a.length;i+=3){a[i]+=x;a[i+2]+=z}
    o.copy(nearOrigin);this.marks.position.copy(o);this.points.position.copy(o);this.dirty=true;
  }
  draw(){
    if(!this.level)return;
    this.move();
    let n=0;
    for(let i=0;i<this.cap;i++){
      const p=this.clouds[i];if(p.life<=0)continue;
      this.pos.setXYZ(n,p.x-this.origin.x,p.y,p.z-this.origin.z);this.size.setX(n,p.diameter);
      const age=1-p.life/p.total;
      this.tint.setXYZW(n,p.r,p.g,p.b,p.alpha*smooth(age*12)*smooth((1-age)*1.47));n++;
    }
    this.points.visible=n>0;
    if(n){
      this.pos.needsUpdate=this.size.needsUpdate=this.tint.needsUpdate=true;
      this.points.geometry.setDrawRange(0,n);
    }
    if(this.dirty){
      this.vertices.needsUpdate=this.colors.needsUpdate=true;
      this.marks.geometry.setDrawRange(0,this.used*6);this.dirty=false;
    }
    this.marks.visible=this.used>0;
  }
}
const trails=new TireTrails();
