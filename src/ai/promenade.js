// Shared animation poses sampled only for protected areas within view range.
// Pedestrians have no physics objects or interactions with vehicles. Their
// parts are modelled in tools/blender/people.py and hang from each joint.
const thighLength=.45,shinLength=.40,ankle=.088;
class Promenade{
  constructor(){
    this.group=new T.Group();scene.add(this.group);
    const cloth=diffuse(0xffffff,{vertexColors:true});
    this.parts=[0,1].map(level=>{
      const layer=(group,n,pick=()=>true)=>new StreetBatch(this.group,coachPart('people',level,s=>s.group===group&&pick(s),true),cloth,n);
      const r={};
      for(const g of ['jacket','coat','hips','skirt','head','short','long','beanie','bag'])r[g]=layer(g,150);
      for(const g of ['thigh','shin','shoe','upper'])r[g]=layer(g,300);
      r.fore=layer('fore',300,s=>s.material!=='skin');r.hand=layer('fore',300,s=>s.material==='skin');
      return r;
    });
    this.layers=this.parts.flatMap(Object.values);
    this.root=new T.Object3D();this.last=-1;this.level=2;
  }
  draw(t,p,trial){
    this.group.visible=!!this.level&&!trial;
    if(!this.group.visible||Math.abs(t-this.last)<(this.close?.024:.05)&&this.x===Math.floor(p.x/8)&&this.z===Math.floor(p.z/8))return;
    this.activeCount=0;this.close=false;this.last=t;this.x=Math.floor(p.x/8);this.z=Math.floor(p.z/8);
    const root=this.root;
    for(const l of this.layers)l.mesh.count=0;
    for(const [k,q] of world.precincts.entries()){
      const d=Math.hypot(q.x-p.x,q.z-p.z);if(d>165)continue;
      const now=d<68?t:Math.floor(t*5)*.2;
      for(let i=0;i<[0,3,7,12,18][this.level];i++){
        this.activeCount++;
        const {x,z,walk,sit,angle}=world.footPath(q,i,now);
        const away=Math.hypot(x-camera.position.x,z-camera.position.z),g=this.parts[away<32?1:0];
        if(away<40)this.close=true;
        const j=i+7*k,phase=now*5.4+j,sway=Math.sin(phase*.22);
        const jacket=[0xa8402f,0x284152,0x34423a,0xb0803a,0x65747f,0x2b2732,0x5f6642,0x7a4038,0xc9c2b2,0x3a4c7a][j%10];
        const skin=[0x975738,0xd39464,0x77432b,0xf1bd93,0xc68a66][j%5];
        const legs=[0x222432,0x3d5168,0x2c2b2a,0x6b6253,0x31405a][(j*3+k)%5];
        const hair=[0x2a211c,0x4a3223,0x15120f,0x8a6238,0x77736d,0x5b2e1a][(j*5+k)%6];
        const coat=j%4===1,long=j%3===1,skirt=j%6===4&&!sit&&!walk&&!coat;
        // Knees fold as a leg comes forward. The lower foot carries the hips.
        const poses=[-1,1].map(side=>{
          if(sit)return {side,a:1.48,b:.04+.10*(j%3)*side};
          if(!walk)return {side,a:side*.05+(j%3?0:.03),b:side*.05-.03};
          const w=phase+(side>0?Math.PI:0),a=.44*Math.sin(w)+.06;
          return {side,a,b:a-.10-.82*Math.max(0,Math.cos(w-.35))};
        });
        const lift=sit?.50:ankle+Math.max(...poses.map(o=>thighLength*Math.cos(o.a)+shinLength*Math.cos(o.b)));
        root.position.set(x,(q.y??10)+.165,z);
        root.rotation.set(0,angle+.082*sway,0);
        root.scale.setScalar(.905+j%5*.025);root.updateMatrix();
        const m=root.matrix,twist=walk?.10*Math.sin(phase):0,lean=walk?.045:sit?-.08:0,build=.95+(j*7%5)*.03;
        const waist=lift+.02;
        g.hips.add(m,legs,0,lift,0,build,1,build,-twist*.6);
        if(skirt)g.skirt.add(m,jacket,0,lift,0,build,1,build);
        g[coat&&!sit?'coat':'jacket'].add(m,jacket,0,waist,0,build,1,build,twist,lean);
        const top=waist+.545*Math.cos(lean),fore=.545*Math.sin(lean),look=walk?0:.35*Math.sin(now*.31+j*2.1);
        g.head.add(m,skin,0,top-.012,fore,1,1,1,look,sit?.12:0);
        g[j%7===3?'beanie':long?'long':'short'].add(m,j%7===3?[0x8c3330,0x2b3f52,0x4a5140][k%3]:hair,0,top-.012,fore,1,1,1,look,sit?.12:0);
        if(j%5===2&&!sit)g.bag.add(m,[0x2c3138,0x6b4a2c,0x3c5148][k%3],0,waist+.02,0,1,1,1,twist,lean);
        for(const {side,a,b} of poses){
          const kx=side*.092*build,ky=lift-thighLength*Math.cos(a),kz=thighLength*Math.sin(a);
          g.thigh.add(m,legs,kx,lift,0,build,1,build,0,-a);
          g.shin.add(m,legs,kx,ky,kz,build,1,build,0,-b);
          const fy=ky-shinLength*Math.cos(b),fz=kz+shinLength*Math.sin(b);
          g.shoe.add(m,j%3?0x211f23:0x8a8780,kx,fy,fz,1,1,1,side*.10,walk?-b*.55:0);
          if(away>110)continue;
          const swing=walk?-.42*Math.sin(phase+(side>0?Math.PI:0)):sit?.55:.04+.05*Math.sin(phase*.2+side);
          const phone=!walk&&!sit&&j%4===2&&side>0;
          const u=phone?.55:swing,f=u+(phone?1.75:sit?.75:walk?.42:.16);
          const sx=side*.176*build,sy=waist+.432,ex=sx+side*.03,ey=sy-.285*Math.cos(u),ez=.285*Math.sin(u);
          g.upper.add(m,jacket,sx,sy,0,build,1,build,0,-u,side*.085);
          g.fore.add(m,jacket,ex,ey,ez,build,1,build,0,-f,phone?-side*.5:0);
          g.hand.add(m,skin,ex,ey,ez,1,1,1,0,-f,phone?-side*.5:0);
        }
      }
    }
    for(const l of this.layers)l.flush();
  }
}
