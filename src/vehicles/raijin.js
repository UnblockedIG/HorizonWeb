// Original VX surfaces. Z, shoulder half breadth, outer shoulder and deck
// heights in metres. The arch cuts, hood ridges and corner radii are separate
// from the station spline to keep specular highlights continuous along a flank.
const vxSections=[
  [-2.30,.857,.548,.614],[-2.22,.889,.613,.652],[-2.03,.918,.706,.697],
  [-1.76,.935,.777,.735],[-1.42,.942,.818,.765],[-1.15,.931,.826,.802],
  [-.92,.906,.817,.838],[-.67,.894,.806,.862],[-.13,.89,.824,.875],
  [.44,.908,.859,.904],[.87,.93,.904,.94],[1.26,.9455,.942,.969],
  [1.54,.9455,.958,.975],[1.88,.934,.951,.973],[2.17,.907,.926,.959],[2.30,.865,.878,.924]
];
let vxPalette;
function vxMaterials(){
  if(vxPalette)return vxPalette;
  const honey=grayDetail(tex(256,(c,n)=>{
    c.fillStyle='#0b0b0b';c.fillRect(0,0,n,n);
    for(let j=0;j<=16;j++)for(let i=-1;i<=8;i++){
      const x=(i+.5*(j%2))*32,y=j*16;
      c.beginPath();
      for(let a=0;a<=6;a++)c.lineTo(x+15.4*Math.sin(a*tau/6),y+10.3*Math.cos(a*tau/6));
      c.strokeStyle='#383838';c.lineWidth=2.5;c.stroke();
      c.beginPath();c.moveTo(x-12,y+5);c.lineTo(x,y+10);c.lineTo(x+12,y+5);
      c.strokeStyle='#717171';c.lineWidth=1.4;c.stroke();
    }
  }));
  honey.repeat.set(5,2.5);
  const tint=glass.clone();tint.opacity=.62;tint.color.setHex(0x293845);tint.envMapIntensity=.68;
  const clear=tint.clone();clear.opacity=.085;clear.color.setHex(0x43536a);clear.envMapIntensity=.24;
  const satin=std(0x929aa4,.32,.81,{roughnessMap:rotor.roughnessMap});
  vxPalette={tint,clear,satin,meshwork:std(0xdce2e7,.48,.28,{map:honey,side:T.DoubleSide}),
    seal:std(0x101218,.45,.12,{side:T.DoubleSide}),driving:unlit(0xe6f7ff),
    projector:std(0x28415a,.095,.66),oxblood:std(0x630e14,.63,.02,{roughnessMap:seat.roughnessMap}),
    suede:std(0x26262b,.88,0,{roughnessMap:seat.roughnessMap})};
  for(const [name,m] of Object.entries(vxPalette))m.name='VX '+name;
  return vxPalette;
}

function buildRaijin(p,t,attach){
  const {panel,strip,count,line,sample,high,near}=t;
  const {tint,clear,satin,seal,meshwork,projector,driving,suede}=vxMaterials();
  const shell=attach('shell'),hood=attach('hood'),windows=attach('windows'),sills=attach('skirts'),
    front=attach('frontBumper'),rear=attach('rearBumper'),tips=attach('exhaust'),wing=attach('wing'),
    trim=attach('trim'),badges=attach('decals'),inside=attach('furnishings');
  const sides=[-1,1],end=2.30,axle=p.wheelbase/2,arch=p.radius+.041;
  const round=(z,u)=>z-Math.sign(z)*.157*u**4*smooth(clamp((Math.abs(z)-1.84)/.46,0,1));
  function top(z,u,lift=0){
    const [,w,h,c]=loft(vxSections,z),a=Math.abs(u);
    const bonnet=smooth(clamp((-z-.6)/.45,0,1));
    const ridge=.016*Math.exp(-(((a-.55+.115*(-z-1.4))/.072)**2))*bonnet;
    const shoulder=.039*Math.sin(Math.PI*a**3)-.017*Math.sin(Math.PI*a)**2*bonnet;
    return [w*u,c+(h-c)*a**3+shoulder+ridge+lift,round(z,a)];
  }
  const bottom=z=>{
    const d=Math.abs(Math.abs(z)-axle);
    return d<=arch?p.radius+Math.sqrt(Math.max(0,arch**2-d*d)):
      mix(p.radius,.157,smooth(clamp((d-arch)/.043,0,1)));
  };
  function flank(s,z,y,out=0){
    const [,w,h]=loft(vxSections,z),d=h-y;
    const swell=Math.exp(-((Math.abs(z)-axle)**2)/.16),v=clamp(d/(h-.157),0,1);
    const inset=(1-swell)*(.045*v+.018*Math.sin(v*Math.PI)**4)
      +.017*(1-Math.exp(-d*26))-.016*Math.exp(-(((d-.062)/.051)**2))+.024*v**6;
    return [s*(w-inset+out),y,round(z,1)];
  }
  const spans=[-end];
  for(const a of [-axle,axle]){
    const first=spans.at(-1);
    spans.push(...sample(count(a<0?18:44,5),u=>mix(first,a-arch-.043,u)).slice(1));
    spans.push(a-arch-.019,a-arch);
    spans.push(...sample(count(48,12),u=>a-arch*Math.cos(u*Math.PI)).slice(1));
    spans.push(a+arch+.019,a+arch+.043);
  }
  spans.push(...sample(count(18,5),u=>mix(axle+arch+.043,end,u)).slice(1));
  spans.push(-.771,1.549);spans.sort((a,b)=>a-b);
  const cowl=spans.indexOf(-.771),shelf=spans.indexOf(1.549);
  for(const [g,i,j] of [[hood,0,cowl],[shell,shelf,spans.length-1]]){
    panel(g,paint,j-i,2*count(20,6),(u,v,k)=>{
      const z=spans[i+k],a=2*v-1;
      const sweep=i===0?-.193*smooth((z+1.27)/.499):.125*smooth((2.04-z)/.491);
      return top(z+sweep*(1-a*a),.839*a);
    },true).castShadow=true;
  }
  for(const s of sides){
    panel(shell,paint,spans.length-1,count(7,3),(u,v,i)=>top(spans[i],s*mix(.839,1,v)),s>0).castShadow=true;
    panel(shell,paint,spans.length-1,count(18,5),(u,v,i)=>{
      const z=spans[i],h=loft(vxSections,z)[2];
      const q=flank(s,z,mix(bottom(z),h,1-(1-v)**1.45));
      if(v===1)return top(z,s);
      return q;
    },s<0).castShadow=true;
    // Return the cut edge inboard and continue into a recessed dark liner.
    for(const a of [-axle,axle]){
      const cut=(u,dr,dx)=>{
        const theta=mix(-.48,Math.PI+.48,u),r=arch+dr;
        const z=a+Math.cos(clamp(theta,0,Math.PI))*r+Math.sign(Math.cos(theta))*Math.max(0,-Math.sin(theta))*.081;
        return flank(s,z,p.radius+r*Math.sin(theta),dx);
      };
      const n=count(64,16);
      panel(shell,paint,n,3,(u,v,i,j)=>cut(u,[.022,.008,.001,0][j],[.001,.005,.006,-.016][j]),s<0);
      strip(shell,seal,n,u=>cut(u,0,-.013),u=>cut(u,.009,-.36));
      const well=mesh(shell,new T.CircleGeometry(.443,n,-.49,Math.PI+.98),exhaustBlack,s*.57,.355,a);
      well.rotation.y=s*Math.PI/2;
    }
    const skirt=[[.846,.227],[.885,.208],[.919,.152],[.918,.128],[.822,.135]];
    fitSkirt(p,t,sills,s,u=>[s*(.918+.019*u**4),.128+.25*(.048*u**7+.019*(1-u)**7),mix(-.954,.954,u)]);
    panel(sills,fascia,count(26,5),4,(u,v,i,j)=>{
      const [x,y]=skirt[j];
      return [s*(x+.019*u**4),y+(.048*u**7+.019*(1-u)**7)*(1-v),mix(-.954,.954,u)];
    },s>0);
    if(near){
      const door=[[-.652,.805],[-.669,.754],[-.687,.67],[-.686,.38],[-.64,.244],[-.55,.226],[.55,.24],[.674,.265],[.73,.41],[.758,.732],[.735,.811],[.704,.876]];
      line(trim,seal,.0034,door.map(([z,y])=>flank(s,z,y,.004)));
      for(const z of [-.652,.704])line(trim,seal,.0032,sample(6,u=>top(z,s*(1-.16*u),.002)));
      line(trim,seal,.0032,sample(18,u=>top(mix(-2.297,-.82,u),s*(.494+.318*u),.002)));
      line(trim,seal,.003,sample(11,u=>top(mix(1.55,2.3,u),s*(.71-.264*u),.003)));
      // Pressed vent just behind the front arch, and a flush door release.
      const vent=(u,v)=>flank(s,mix(-.936+.142*u,-.724+.01*u,v),.738-.389*u+.03*v,.007);
      panel(trim,seal,9,5,vent,s>0);
      line(trim,satin,.011,[vent(.98,1),vent(.23,1),vent(.085,.99),vent(.08,.61),vent(.09,.04)]);
      for(let k=0;k<3;k++)line(trim,graphite,.008,[vent(.28+k*.14,.08),vent(.28+k*.14,.94)]);
      line(trim,black,.019,[flank(s,.428,.747,.002),flank(s,.56,.752,.002)]);
      line(trim,satin,.012,[flank(s,.426,.749,.017),flank(s,.56,.754,.017)]);
      // A tapering pair of hood ducts with rolled painted leading edges.
      function duct(u,v){return top(-1.684+u*.396,s*(.356+.041*u+(v-.5)*(.036+.124*u)),.006)}
      panel(hood,seal,12,5,duct);
      line(hood,graphite,.006,[duct(0,0),duct(.56,0),duct(1,0),duct(1,.5),duct(1,1),duct(.56,1),duct(0,1)]);
      for(let j=0;j<3;j++)line(hood,graphite,.005,[duct(.7+j*.1,.08),duct(.7+j*.1,.92)]);
    }
  }
  // No second full-size cockpit behind the glass. Only the shelf, instrument
  // brow, pillars and seat backs are visible through the outside glazing.
  function roof(u,v){
    const z=mix(-.238+.073*v*v,.814-.084*v*v,u);
    return [v*(.654+.017*Math.sin(Math.PI*u)),p.height-.043*v*v-.023*(2*u-1)**2-.025*u**5,z];
  }
  panel(shell,paint,count(20,6),count(36,8),(u,v)=>roof(u,2*v-1),true).castShadow=true;
  function screen(back,u,v){
    const a=top(back?1.674-.125*v*v:-.964+.193*v*v,.839*v,.002);
    const b=roof(back?1:0,v);
    return [mix(a[0],b[0],u),mix(a[1],b[1],u)+Math.sin(Math.PI*u)*.024,
      mix(a[2],b[2],u)+(back?1:-1)*Math.sin(Math.PI*u)*.026];
  }
  for(const back of [false,true]){
    const n=count(30,8);
    panel(windows,tint,count(13,4),n,(u,v)=>screen(back,u,2*v-1),!back);
    for(const y of [0,1])line(trim,seal,y?.009:.015,sample(count(15,5),u=>screen(back,y,2*u-1)));
  }
  for(const s of sides){
    // Ruled side glass joins the screen and roof edges exactly. The rear
    // quarter light stops short of the broad rising painted sail panel.
    const base=u=>top(mix(-.771,1.549,u),s*.839,.004);
    const edge=u=>u<.28?screen(false,u/.28,s):u<.68?roof((u-.28)/.4,s):screen(true,(1-u)/.32,s);
    function pane(u,v){
      const b=edge(u),a=base((b[2]+.771)/2.32);
      return [mix(a[0],b[0],v)+s*.014*Math.sin(v*Math.PI)*Math.sin(u*Math.PI),mix(a[1],b[1],v),b[2]];
    }
    const post=(u,v)=>pane(.758+.13*(1-v),v);
    for(const [start,stop] of [[0,.28],[.28,.68],[.68,.758]]){
      panel(windows,tint,count(13,4),count(9,3),(u,v)=>pane(mix(start,stop,u),v),s<0);
    }
    panel(windows,tint,count(7,2),count(9,3),(u,v)=>pane(.758+.13*u*(1-v),v),s<0);
    panel(shell,paint,count(11,4),count(9,3),(u,v)=>pane(mix(.758+.13*(1-v),1,u),v),s<0).castShadow=true;
    line(trim,seal,.015,sample(count(19,6),u=>pane(u*.888,0)));
    line(trim,seal,.015,sample(count(10,3),u=>roof(u,s)));
      line(trim,paint,.026,sample(count(10,3),u=>screen(false,u,s)),near?8:4);
    line(trim,paint,.02,sample(count(10,3),u=>screen(true,u,s)),8);
    line(trim,seal,.012,sample(5,u=>post(0,u)));
    if(near){
      line(trim,seal,.038,[pane(.655,0),pane(.646,.5),pane(.64,1)]);
      line(trim,satin,.004,sample(20,u=>pane(u*.89,0)));
      soft(inside,suede,.438,.61,.183,s*.378,.663,.489,.086).rotation.x=.18;
      soft(inside,seal,.088,.46,1.91,s*.736,.615,.285,.041);
      soft(inside,seat,.285,.226,.156,s*.378,1.022,.562,.071);
      line(trim,seal,.028,[[s*.784,.843,-.656],[s*.861,.89,-.632],[s*.931,.923,-.602]]);
      for(const lower of [false,true]){
        panel(trim,lower?graphite:paint,count(26,10),count(8,3),(u,v)=>{
          const a=tau*u,b=(lower?-1:1)*v*Math.PI/2;
          return [s*(.958+.124*Math.cos(a)*Math.cos(b)),.923+.063*Math.sin(b)+.012*Math.cos(a)*Math.cos(b),
            -.622+.084*Math.sin(a)*Math.cos(b)+.025*Math.cos(a)*Math.cos(b)];
        },lower===(s>0));
      }
      const mirror=mesh(trim,new T.CircleGeometry(1,24),mirrorSilver,s*.958,.925,-.551);
      mirror.scale.set(.102,.041,1);mirror.rotation.y=-s*.19;
    }
  }
  if(near){
    soft(inside,seal,1.46,.167,.55,0,.827,-.65,.079);
    soft(inside,suede,.441,.139,.258,.374,.905,-.577,.062);
    ring(inside,seal,.165,.022,.37,.88,-.175).rotation.x=-.32;
    soft(inside,seal,1.52,.15,.74,0,.883,1.347,.055);
    soft(inside,seal,.257,.079,.04,0,1.234,-.306,.018);
  }
  panel(inside,seal,2,2,(u,v)=>[1.48*(v-.5),.31,mix(-.97,1.68,u)]);
  // End caps wrap around into the fenders. Fascia inlays use the same
  // projection as the underlying bumper, including its swept outer corners.
  for(const dir of sides){
    const back=dir>0,g=back?rear:front,z=dir*end,w=loft(vxSections,z)[1];
    function face(x,y,out=0){
      return [x,y,round(z,x/w)+dir*(out+.032*Math.sin(Math.PI*clamp((y-.152)/((back?.918:.612)-.152),0,1)))];
    }
    const n=count(54,12);
    panel(g,paint,n,count(17,5),(u,v)=>{
      const a=u*2-1,b=top(z,a),y=mix(.157,b[1],v),corner=flank(1,z,y)[0];
      const q=face(a*w,y);
      q[0]+=a**7*(corner-w)*(1-v**6);
      q[2]-=dir*.032*Math.abs(a)**6*Math.sin(v*Math.PI);
      q[2]=mix(q[2],b[2],v**6);
      return q;
    },back).castShadow=true;
    // Variable-width mouldings, light brows and recessed mesh boundaries.
    function band(mat,x0,x1,y0,y1,d,shape=()=>0){
      const fn=(u,v)=>{const x=(u*2-1)*mix(x0,x1,v);return face(x,mix(y0,y1,v)+shape(x,v),d)};
      panel(g,mat,n,high?5:2,fn,back);return fn;
    }
    const lip=band(fascia,.86,.815,.117,.194,.021,(x,v)=>.019*x*x+.026*v*Math.abs(x)**4);
    fitLip(p,t,g,lip,back);
    strip(g,seal,n,u=>lip(u,0),u=>[lip(u,0)[0],.118,dir*1.935],back);
    for(const s of sides){
      const a=dir*(axle+arch+.044);
      panel(g,fascia,count(16,5),3,(u,v)=>{
        const q=flank(s,mix(a,z,u),.157+.042*v,.008);
        return [q[0]+s*.032*(1-v),mix(.121,q[1],v),q[2]+dir*.047*u];
      },s!==dir);
    }
    if(!back){
      const grille=band(seal,.567,.528,.176,.598,.01,(x,v)=>.066*x*x);
      band(meshwork,.53,.49,.204,.577,.014,(x,v)=>.065*x*x);
      band(graphite,.546,.518,.336,.412,.022,x=>-.037*x*x);
      band(seal,.525,.515,.355,.397,.023);
      if(near)line(front,graphite,.009,sample(18,u=>grille(u,1)));
      for(const s of sides){
        const satinV=(u,v)=>face(s*(.317+.214*u+.038*v),.34+.26*u**1.38+.016*v,.022);
        panel(front,satin,12,2,satinV,s>0);
        const intake=(u,v)=>face(s*mix(.58+.04*v,.794+.031*v,u),.192+.049*u+v*(.259-.036*u),.019);
        panel(front,seal,count(10,4),5,intake);
        if(near){
          for(let j=0;j<4;j++)line(front,graphite,.009,[intake(.06,.14+j*.17),intake(.9,.14+j*.17)]);
          line(front,driving,.009,[intake(.13,.88),intake(.58,.88),intake(.91,.86),intake(.895,.41)]);
        }
        // Swept lenses roll over the leading edge. The inner projectors look
        // forward while the narrow outboard marker follows the wheel arch.
        const lamp=(u,v,d=0)=>{
          const a=.594+.367*u**1.21,b=.949+.03*u-.015*(1-u)**5;
          const q=top(-end+.532*u,mix(a,b,v),.013+d);
          q[1]+=.015*(1-u)*Math.sin(v*Math.PI);
          q[2]-=.008;
          return q;
        };
        const foot=(v,depth=0)=>face(mix(.514,.801,v),.483+.041*v+.014*v*v,.016+depth);
        const mirror=q=>[s*q[0],q[1],q[2]];
        panel(front,seal,count(20,6),count(9,3),(u,v)=>mirror(lamp(u,v)),s>0);
        strip(front,seal,count(14,5),u=>mirror(foot(u)),u=>mirror(lamp(0,u)));
        line(front,driving,.008,sample(count(9,4),v=>mirror(foot(v,.007))));
        line(front,satin,.006,sample(count(14,4),u=>mirror(lamp(u,0,.002))));
        if(near){
          line(front,driving,.006,sample(10,u=>mirror(lamp(u*.87,.94,.004))));
          // Low beam in a dark cup beside the upper projector bank.
          const [x,y,z]=mirror(foot(.39,.014));
          const beam=mesh(front,new T.CircleGeometry(.041,24),projector,x,y+.055,z);
          beam.rotation.y=Math.PI-s*.31;
          ring(front,satin,.041,.004,x,y+.055,z).rotation.y=-s*.31;
          mesh(front,new T.CircleGeometry(.026,24),led,x,y+.055,z-.003).rotation.copy(beam.rotation);
          for(const [u,v,r] of [[.116,.32,.039],[.228,.64,.034],[.39,.73,.028]]){
            const [x,y,z]=mirror(lamp(u,v,.004));
            const socket=mesh(front,new T.CylinderGeometry(r,r*.83,.04,high?24:12),projector,x,y,z);
            socket.rotation.x=-.81;
            ring(front,satin,r,.005,x,y+.014,z-.015).rotation.x=.758;
            mesh(front,new T.CircleGeometry(r*.62,16),led,x,y+.015,z-.017).rotation.x=.758+Math.PI;
          }
          panel(front,clear,count(14),5,(u,v)=>mirror(lamp(u,v,.012+.04*Math.sin(v*Math.PI)*Math.sin(Math.PI*u**.7))),s>0);
        }
      }
      if(near){
        const tag=decal(badges,.111,.054,0,.49,-2.345,vxMark);tag.rotation.y=Math.PI;
        line(front,seal,.003,sample(24,u=>top(-2.29,u-0.5,.004)));
      }
    }else{
      band(fascia,.85,.81,.143,.4,.014,x=>.047*Math.cos(x*6));
      band(seal,.392,.494,.188,.347,.02);
      band(seal,.287,.326,.427,.584,.014,x=>.026*x*x);
      band(graphite,.438,.475,.6,.627,.018);
      band(seal,.184,.149,.167,.257,.026);
      if(near)band(lens,.079,.073,.198,.227,.031);
      decal(badges,.453,.107,0,.503,2.353,(c,w,h)=>{
        c.fillStyle='#e3b642';c.fillRect(0,0,w,h);
        c.fillStyle='#171c25';c.textAlign='center';c.font='bold 111px sans-serif';c.fillText('VX  380',256,104);
      });
      if(near){
        decal(badges,.099,.059,0,.779,2.339,vxMark);
        line(rear,seal,.003,sample(24,u=>face((u-.5)*1.07,.646-.006*Math.sin(u*Math.PI),.006)));
        for(const x of [-.32,-.175,.175,.32]){
          const fin=mesh(rear,new T.BoxGeometry(.012,.077,.318),graphite,x,.138,2.173);
          fin.rotation.x=-.074;
        }
      }
      for(const s of sides){
        for(const [cx,r] of [[.389,.097],[.647,.119]]){
          const x=s*cx,y=.774-.008*cx,Z=face(x,y,cx<.5?.006:.016)[2],rot=-s*.196*(cx/.65)**3;
          const lamp=t.part(rear,'annular');lamp.position.set(x,y,Z);lamp.rotation.y=-rot;
          const segments=count(56,12);
          const disc=(mat,rad,z)=>mesh(lamp,new T.CircleGeometry(rad,segments),mat,0,0,z);
          const hoop=(mat,rad,depth,z)=>mesh(lamp,new T.TorusGeometry(rad,depth,high?7:4,segments),mat,0,0,z);
          const bowl=mesh(lamp,new T.CylinderGeometry(r*1.07,r*.98,.052,segments),seal,0,0,-.013);
          bowl.rotation.x=Math.PI/2;
          disc(lens,r,.014);hoop(seal,r,.009,.016);
          hoop(tail,r*.731,r*.122,.022);
          if(near){
            hoop(lens,r*.902,.006,.02);hoop(satin,r*.459,.003,.021);
            disc(seal,r*.423,.019);disc(cx<.5?white:lens,r*.326,.02);
            hoop(lens,r*.309,.004,.022);
          }
          // Bake the local rotation into this rigid part for material batching.
          lamp.updateMatrixWorld();
          for(const child of [...lamp.children]){
            child.applyMatrix4(lamp.matrix);rear.add(child);
          }
          rear.remove(lamp);
        }
        for(const cx of [.544,.713]){
          const x=s*cx,y=.255,Z=face(x,y,.055)[2];
          const n=count(40,10);
          for(const [mat,profile] of [[exhaustSteel,[[.076,-.079],[.078,-.012],[.074,0],[.066,0],[.063,-.008]]],
            [seal,[[.063,-.008],[.058,-.095]]]]){
            panel(tips,mat,n,profile.length-1,(u,v,i,j)=>{
              const [r,d]=profile[j];return [x+r*Math.cos(tau*u),y+r*Math.sin(tau*u),Z+d];
            },true);
          }
          mesh(tips,new T.CircleGeometry(.063,n),exhaustBlack,x,y,Z-.015);
        }
        if(near){
          line(rear,lens,.014,sample(7,u=>face(s*(.593+u*.168),.474+.01*u,.015)));
          line(rear,seal,.006,[face(s*.508,.643,.005),face(s*.516,.788,.005),face(s*.544,.92,.004)]);
        }
        // Swept supports with a flared foot, elliptical foil section.
        panel(wing,paint,count(24,8),count(10,4),(u,v)=>{
          const k=1+.44*(2*v-1)**4;
          return [s*(.528+.043*k*Math.cos(tau*u)+.044*v),.931+.15*v,2.008+.113*k*Math.sin(tau*u)+.061*v];
        },s<0);
      }
      panel(wing,paint,count(44,10),count(20,8),(u,v)=>{
        const x=2*u-1,angle=tau*v;
        return [.816*x,1.09-.029*x*x+.025*Math.sin(angle)+.009*Math.cos(angle),
          2.131-.074*x*x+.114*Math.cos(angle)*Math.sqrt(Math.max(0,1-x**14))];
      },true).castShadow=true;
      line(wing,tail,.008,sample(10,u=>[(u-.5)*.466,1.096,2.246-.006*(2*u-1)**2]));
    }
  }
  fitSpoiler({p,R:end,W:p.width/2,wing,top,sides,...t});
}
function vxMark(c,w,h){
  c.font='italic 900 126px sans-serif';c.fillStyle='#dde2ed';c.textAlign='center';c.fillText('V',180,108);
  c.fillStyle='#ed2617';c.fillText('X',272,108);
}

// Driver space uses the same metre frame as the exterior. The hood shares
// immutable buffers with the outside view instead of a second approximation.
function raijinCabin(){
  const {seal,satin,suede,oxblood}=vxMaterials(),{panel,line,sample}=bodyTools(2);
  const sides=[-1,1],X=.367;
  interior.scale.set(1,1,1);
  const bonnet=mounts.get('hood').clone();bonnet.name='bonnet';interior.add(bonnet);
  interior.add(steering);steering.position.set(X,.867,-.177);
  const rimPath=a=>[.171*Math.cos(a),Math.max(-.144,.17*Math.sin(a)),.009*Math.cos(2*a)];
  line(steering,seat,.019,sample(52,u=>rimPath(tau*u)),12);
  line(steering,oxblood,.003,sample(38,u=>{const [x,y,z]=rimPath(tau*u);return [x*.934,y*.934,z+.016]}));
  for(const s of sides){
    line(steering,suede,.023,sample(12,u=>rimPath((s===1?0:Math.PI)+mix(-.52,.53,u))),10);
    line(steering,satin,.008,[[s*.149,.008,.007],[s*.114,-.022,.011],[s*.065,-.034,.017],[s*.026,-.131,.012]]);
    line(steering,graphite,.018,[[s*.143,.021,0],[s*.098,.013,0],[0,0,0],[s*.043,-.071,0],[s*.022,-.14,0]]);
    soft(steering,seal,.061,.036,.022,s*.107,.011,.013,.01);
    for(let i=-1;i<=1;i++)soft(steering,graphite,.014,.019,.009,s*.107+i*.016,.011,.023,.003);
    const paddle=[[.097,-.03,-.024],[.12,.03,-.024],[.106,.096,-.024]].map(([x,y,z])=>[s*x+X,.878+y,-.212+z]);
    line(interior,satin,.012,paddle);
    decal(interior,.025,.02,paddle[2][0],.967,-.219,(c,w,h)=>{
      c.fillStyle='white';c.fillRect(120,57,272,15);if(s>0)c.fillRect(227,22,58,85);
    });
  }
  const cap=mesh(steering,new T.CylinderGeometry(.068,.078,.043,40),seat,0,0,.019);
  cap.rotation.x=Math.PI/2;
  ring(steering,graphite,.065,.004,0,0,.04);
  decal(steering,.084,.035,0,0,.042,vxMark);
  // A double-curved brow and continuous stitched crash pad.
  function pad(u,v){
    const x=mix(-.84,.84,u);
    return [x,.778+.117*Math.sin(v*Math.PI*.85)+.028*x*x,-.442-.524*v+.101*x*x];
  }
  panel(interior,suede,44,16,pad,true);
  soft(interior,suede,1.708,.405,.543,0,.603,-.7,.062);
  soft(interior,seal,1.61,.126,.24,0,.828,-.879,.052);
  line(interior,oxblood,.003,sample(26,u=>pad(u,.14)));
  function binnacle(u,v){
    const a=mix(-1.51,1.51,u);
    return [X+.223*Math.sin(a)*(1-.31*v),.835+.166*Math.cos(a)**.74-.063*v*v,-.415-.305*v+.019*Math.cos(a)];
  }
  panel(interior,seat,34,14,binnacle,true);
  line(interior,seal,.009,sample(22,u=>binnacle(u,0)));
  line(interior,oxblood,.0024,sample(22,u=>binnacle(u,.075)));
  soft(interior,seal,.413,.183,.101,X,.866,-.489,.041);
  mesh(interior,new T.PlaneGeometry(.365,.17),screenMat,X,.88,-.419);
  ring(interior,satin,.069,.0013,X,.887,-.415);
  for(const s of sides)ring(interior,graphite,.045,.003,X+s*.116,.887,-.415);
  function vent(x,y,r){
    const nozzle=mesh(interior,new T.CylinderGeometry(r,r*.85,.112,32),seal,x,y,-.449);
    nozzle.rotation.x=Math.PI/2;
    ring(interior,satin,r,.005,x,y,-.39);
    for(let i=-2;i<=2;i++)box(interior,graphite,2*Math.sqrt(r*r-(i*.015)**2),.005,.016,x,y+i*.015,-.389);
    soft(interior,satin,.022,.008,.013,x,y,-.379,.003);
  }
  vent(.668,.804,.052);
  for(const s of sides){
    vent(-.07+s*.064,.777,.049);
    line(interior,satin,.008,[[s*.159-.07,.936,-.492],[s*.174-.07,.839,-.434],[s*.147-.07,.669,-.37],[s*.124-.048,.523,-.255]]);
    const aPost=[[s*.807,.79,-.648],[s*.757,1.026,-.466],[s*.663,1.297,-.199],[s*.65,1.327,.24]];
    line(interior,suede,.042,aPost,10);
    line(interior,seal,.009,aPost.map(([x,y,z])=>[x+s*.037,y,z+.009]));
    line(interior,seat,.041,[[s*.796,.824,-.665],[s*.807,.832,.086],[s*.806,.848,.789]]);
    line(interior,satin,.006,[[s*.76,.801,-.51],[s*.758,.793,-.083],[s*.741,.759,.439]]);
    soft(interior,oxblood,.112,.309,1.42,s*.807,.63,.02,.055);
    soft(interior,seat,.435,.709,.218,s*.367,.673,.541,.094);
    line(interior,seal,.021,[[s*.764,.851,-.501],[s*.817,.9,-.469],[s*.898,.934,-.439]]);
    soft(interior,seal,.205,.112,.052,s*.935,.958,-.427,.025);
    mirror(.15,.073,s*.921,.961,-.399,s>0?.5:0,s>0?1:.5);
  }
  soft(interior,suede,1.387,.065,.69,0,1.368,.111,.032);
  mesh(interior,new T.PlaneGeometry(1.57,.792),windscreenMat,0,1.064,-.616).rotation.x=.959;
  line(interior,seal,.013,[[.026,1.378,-.299],[.026,1.274,-.409],[.026,1.241,-.365]]);
  soft(interior,seal,.28,.087,.034,.026,1.244,-.381,.017);
  mirror(.233,.062,.032,1.244,-.362,0,1);
  soft(interior,fascia,.343,.362,.168,-.07,.748,-.5,.043);
  soft(interior,seal,.294,.127,.139,-.07,.89,-.493,.021);
  auxiliary=decal(interior,.243,.086,-.07,.894,-.419,()=>{}).material.map;auxiliary.tick=-1;
  for(let i=-1;i<=1;i++){
    const x=-.07+.079*i;
    ring(interior,chrome,.025,.004,x,.675,-.38);
    mesh(interior,new T.CircleGeometry(.024,24),seal,x,.675,-.379);
    box(interior,led,.003,.01,.005,x,.691,-.378);
  }
  soft(interior,seat,.28,.243,.69,0,.417,-.1,.051);
  soft(interior,fascia,.239,.043,.384,0,.551,-.091,.02);
  soft(interior,satin,.049,.144,.043,0,.605,-.124,.021);
  soft(interior,seat,.069,.061,.09,0,.682,-.124,.03);
}
function vxInstruments(c,speed,unit,rpm,gear,rev,label,dial){
  dial(256,116,97,rev,8,model.limit/8000);
  for(const x of [93,419]){
    c.beginPath();c.arc(x,116,60,Math.PI*.74,Math.PI*2.26);c.lineWidth=4;
    c.strokeStyle='#818a92';c.stroke();
    for(let i=0;i<=12;i++){
      const a=Math.PI*(.74+1.52*i/12);
      c.fillStyle=i>9?'#ec4933':'white';c.fillRect(x+53*Math.cos(a),116+53*Math.sin(a),2,4);
    }
  }
  label(speed,93,126,39);label(unit,93,149,14);
  label(gear,419,135,54,'#ff684b');label('DCT',419,155,14);
  label(Math.round(rpm),256,162,25);label('RPM',256,181,13);
}
function vxBoost(c,tick){
  c.fillStyle='#12161c';c.fillRect(0,0,512,128);
  c.fillStyle='#c73024';c.fillRect(0,0,6,128);
  c.fillStyle='white';c.font='bold 21px sans-serif';c.fillText('BOOST',24,32);
  c.fillStyle='#aab5bf';c.fillText(model.induction.toUpperCase(),341,32,159);
  c.font='bold 39px monospace';c.fillStyle='#f3f3f6';c.fillText(tick+'%',377,92);
  for(let i=0;i<32;i++){
    c.fillStyle=i*100<tick*32?(i>25?'#ee3e29':'#b2cee0'):'#3b434e';
    c.fillRect(24+i*10,65-i*.46,8,31+i*.46);
  }
  c.fillStyle='#c1c7cc';c.font='15px sans-serif';
  for(let i=0;i<5;i++)c.fillText(String(i*25),22+i*76,116);
}
