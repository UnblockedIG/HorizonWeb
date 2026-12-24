// World-anchored wrapping volumes. Reuse the same GPU seeds in every storm.
// Spray is emitted in short ribbons at the back axle of nearby cars.
class Precipitation{
  constructor(){
    const rng=seeded(799);
    this.group=new T.Group();scene.add(this.group);
    this.rainQuality=2;this.snowQuality=2;this.enabled=true;
    const field=(snow,n)=>{
      const g=new T.BufferGeometry(),a=[];
      for(let i=0;i<n;i++){
        const x=rng()*42,y=rng()*21,z=rng()*42;
        a.push(x,y,z);if(!snow)a.push(x,y,z);
      }
      g.setAttribute('position',new T.Float32BufferAttribute(a,3));
      const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
        uniforms:{clock:skyTime,wind,amount:{value:0},dusk:skyState},
        vertexShader:`uniform float clock;uniform vec2 wind;varying float fade;
          void main(){
            float seed=fract(position.z*19.);
            vec3 p=position;
            p.xz+=wind*clock;
            ${snow?'p.y-=clock*(1.29+seed);p.x+=.51*sin(clock+position.z);':
              'p.y-=clock*(15.+seed*4.);'}
            vec3 size=vec3(42.,21.,42.);
            p=mod(p-cameraPosition+size*.5,size)-size*.5;
            ${snow?'':'p+=float(gl_VertexID%2)*vec3(.035*wind.x,-.40-seed*.29,.035*wind.y);'}
            float range=length(p);fade=smoothstep(1.28,3.,range)*(1.-smoothstep(12.,21.,range));
            gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);
            gl_PointSize=clamp((22.+seed*11.)/range,1.,7.);
          }`,
        fragmentShader:`uniform vec3 dusk;uniform float amount;varying float fade;
          void main(){
            float opacity=fade*amount;
            ${snow?'opacity*=1.-smoothstep(.18,.5,length(gl_PointCoord-.5));':''}
            gl_FragColor=vec4(vec3(.72,.84,.98)*(1.-dusk.y*.59),opacity);
          }`});
      const o=snow?new T.Points(g,m):new T.LineSegments(g,m);o.frustumCulled=false;
      o.renderOrder=8;this.group.add(o);return o;
    };
    this.rain=field(false,7400);this.snow=field(true,6400);
    this.mist=new StreetBatch(this.group,new T.PlaneGeometry(),new T.MeshBasicMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,map:tex(64,c=>{
        const f=c.createRadialGradient(32,32,1,32,32,32);
        f.addColorStop(0,'#e9efffe6');f.addColorStop(1,'#d3e9ff00');c.fillStyle=f;c.fillRect(0,0,64,64);
      },false)}),280);
    this.drops=Array.from({length:390},()=>[rng(),rng(),rng()]);
    this.glass=$('windscreen');this.ctx=this.glass.getContext('2d');
  }
  draw(w,cars,trial){
    const visible=this.enabled&&!trial;
    this.group.visible=visible;
    this.glass.hidden=!(visible&&view===1&&this.rainQuality>0&&w.rain>.04);
    if(!this.glass.hidden)this.wipe(w);
    if(!visible)return;
    for(const o of [this.rain,this.snow]){
      const snow=o===this.snow,a=snow?w.snow:w.rain,q=snow?this.snowQuality:this.rainQuality;
      o.visible=q>0&&a>.012;
      if(!o.visible)continue;
      const count=Math.floor(o.geometry.attributes.position.count*[0,.28,.62,1][q]*a);
      o.geometry.setDrawRange(0,count-(count%2));o.material.uniforms.amount.value=snow?.82:.24;
    }
    const m=this.mist;m.mesh.count=0;
    const amount=Math.max(w.wet,w.winter*.74);
    if(amount>.06)for(const b of cars){
      if(b.speed<4||Math.hypot(b.x-sim.x,b.z-sim.z)>58)continue;
      for(let j=0;j<12;j++){
        const t=(j%6+w.elapsed*5)%6/6,r=(j%2?1:-1)*(.72+t*.46),f=-b.spec.length/2-t*b.speed*.34;
        m.add(null,0xced9e4,b.x+r*Math.cos(b.a)+f*Math.sin(b.a),b.y+.15+t*.83,
          b.z+r*Math.sin(b.a)-f*Math.cos(b.a),.64+t*2,.61+t*1.47,1,-b.a);
      }
    }
    m.mesh.material.opacity=amount*.26;m.flush();
  }
  wipe(w){
    const c=this.ctx,t=w.elapsed;
    c.clearRect(0,0,960,540);
    const stroke=(1-Math.cos(t*(2.7+3.4*w.rain)))*.5;
    c.save();c.beginPath();c.rect(0,51,960,279);c.clip();
    for(const [x,y,r] of this.drops){
      const px=x*960,py=(y*540+t*(4+13*r))%540;
      const swept=[280,694].some(u=>Math.hypot(px-u,403-py)<322&&Math.atan2(px-u,403-py)<-1+stroke*2);
      c.fillStyle='rgba(215,231,246,'+w.rain*(swept?.046:.38)+')';
      c.beginPath();c.ellipse(px,py,1.2+r*2,2+r*3,.24,0,tau);c.fill();
    }
    c.lineWidth=4;c.strokeStyle='#17191d';
    for(const u of [280,694]){
      const a=stroke*2-1;c.beginPath();c.moveTo(u,403);c.lineTo(u+Math.sin(a)*324,403-Math.cos(a)*324);c.stroke();
    }
    c.restore();
  }
}
