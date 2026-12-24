// Coachbuilding library shared by the nine individual recipes in models/.
// Local measurements are metres, Z increases towards the rear. Body stations
// give Z, fraction of half width, shoulder and centre height. The two end
// stations follow the overhangs. Arches stay concentric with the Drive hubs.
const coachDesigns={};
function buildSeriesCar(p,t,attach){
  const d=coachDesigns[p.id],{panel,strip,count,line,sample,near,high}=t;
  const {seal,tint,clear,satin,meshwork,projector,suede,driving}=vxMaterials();
  const shell=attach('shell'),hood=attach('hood'),front=attach('frontBumper'),rear=attach('rearBumper'),
    wing=attach('wing'),trim=attach('trim'),windows=attach('windows'),exhaust=attach('exhaust'),
    skirts=attach('skirts'),badges=attach('decals'),inside=attach('furnishings');
  const sides=[-1,1],W=p.width/2,A=p.wheelbase/2,H=p.height,open=p.id==='minnow';
  const F=-p.length/2+d.offset+.049,R=F+p.length-.098,arch=p.radius+d.gap,base=d.clearance;
  const stations=d.body.map(([z,...v])=>[z==='F'?F:z==='R'?R:z,...v]);
  const [cowl,rise,fall,shelf,belt,eave,crown,rake,post]=d.roof;
  const [nose,tailSweep,peak,crease]=d.form;
  function bend(z,u){
    return z+u**4*(nose*smooth(1-(z-F)/.47)-tailSweep*smooth(1-(R-z)/.42));
  }
  function top(z,u,lift=0){
    const [,w,b,h]=loft(stations,z),a=Math.abs(u);
    const shoulder=peak*Math.sin(Math.PI*a**3);
    const ridge=smooth((cowl-z)/.32)*smooth((z-F)/.32);
    const power=d.power*Math.exp(-(((z+A)/.68)**2))*Math.exp(-((a/.43)**4));
    const y=mix(h,b,a**2.7)+shoulder+power+ridge*.013*Math.exp(-(((a-.61-.11*(z+A))/.065)**2));
    return [W*w*u,y+lift,bend(z,u)];
  }
  function cut(z){
    const delta=Math.abs(Math.abs(z)-A);
    return delta<arch?p.radius+Math.sqrt(arch**2-delta**2):
      mix(p.radius,base+.037,smooth((delta-arch)/.038));
  }
  function side(s,z,y,out=0){
    const [,w,b]=loft(stations,z),v=clamp((b-y)/(b-base-.037),0,1);
    const door=smooth((A-.2-Math.abs(z))/.47);
    const indent=.014*(1-Math.exp(-v*26))-.012*Math.exp(-(((v-.14)/.085)**2))*smooth(v/.074)+
      .023*v**5+door*crease*(.45*v+Math.sin(v*Math.PI)**3);
    return [s*(w*W-indent+out),y,bend(z,1)];
  }
  // Prevent large, shiny triangles across the arch lips and deck corners.
  const zs=[F];
  function run(end,n){const start=zs.at(-1);zs.push(...sample(count(n,5),u=>mix(start,end,u)).slice(1))}
  for(const a of [-A,A]){
    run(a-arch-.038,a<0?20:38);zs.push(a-arch-.016,a-arch);
    zs.push(...sample(count(44,13),u=>a-arch*Math.cos(u*Math.PI)).slice(1));
    zs.push(a+arch+.016,a+arch+.038);
  }
  run(R,20);zs.push(cowl,shelf);zs.sort((a,b)=>a-b);
  const width=u=>belt*(1-.012*Math.sin(u*Math.PI));
  function edge(u,s){return top(mix(cowl,shelf,u),s*width(u),.003)}
  const swept=(back,a)=>(back?d.backSweep:-d.frontSweep)*(1-a*a);
  for(const [g,i,j] of [[hood,0,zs.indexOf(cowl)],[shell,zs.indexOf(shelf),zs.length-1]]){
    panel(g,paint,j-i,2*count(20,6),(u,v,k)=>{
      const z=zs[i+k],a=2*v-1;
      const warp=smooth(1-Math.abs(z-(i?shelf:cowl))/.56);
      return top(z+warp*swept(i,a),a*belt);
    },true).castShadow=true;
  }
  for(const s of sides){
    panel(shell,paint,zs.length-1,count(9,3),(u,v,i)=>{
      const z=zs[i],inner=width(clamp((z-cowl)/(shelf-cowl),0,1));
      return top(z,s*mix(inner,1,v));
    },s>0).castShadow=true;
    panel(shell,paint,zs.length-1,count(19,6),(u,v,i)=>{
      const z=zs[i],b=loft(stations,z)[2];
      return side(s,z,mix(cut(z),b,1-(1-v)**1.32));
    },s<0).castShadow=true;
    for(const a of [-A,A]){
      const path=(u,dr,dx)=>{
        const angle=mix(-.49,Math.PI+.49,u),r=arch+dr;
        const z=a+Math.cos(clamp(angle,0,Math.PI))*r+Math.sign(Math.cos(angle))*Math.max(0,-Math.sin(angle))*.078;
        return side(s,z,p.radius+r*Math.sin(angle),dx);
      };
      const n=count(60,15);
      panel(shell,paint,n,3,(u,v,i,j)=>path(u,[.023,.008,.001,0][j],[.001,.005,.006,-.014][j]),s<0);
      strip(shell,seal,n,u=>path(u,0,-.013),u=>path(u,.007,-.35));
      const well=mesh(shell,new T.CircleGeometry(arch+.041,n,-.48,Math.PI+.96),exhaustBlack,s*(W-.371),p.radius,a);
      well.rotation.y=s*Math.PI/2;
    }
    const length=A-arch-.04;
    for(const [g,a,b] of [[front,F,-A-arch-.04],[skirts,-length,length],[rear,A+arch+.04,R]]){
      const skirt=(u,v,i,j)=>{
        const z=mix(a,b,u),y=base+[.088,.047,.016,0,.007][j]+
          (g===skirts?.043*(1-v)*(u**7+(1-u)**7):0);
        const q=side(s,z,y,[.003,.034,.055,.054,-.046][j]);
        if(g!==skirts)q[2]+=(g===front?-1:1)*.038*(g===front?1-u:u)**4;
        return q;
      };
      panel(g,d.sill?paint:fascia,count(32,6),4,skirt,s>0);
      if(g===skirts)fitSkirt(p,t,g,s,u=>skirt(u,.75,0,3));
      if(near&&g===skirts)line(g,d.sill?graphite:satin,.005,sample(15,u=>skirt(u,.63,0,2)));
    }
    if(near){
      const [start,stop,second]=d.doors;
      const upper=z=>loft(stations,z)[2];
      const seam=(z,slope)=>{
        const h=upper(z);
        line(trim,seal,.003,sample(10,u=>side(s,z+slope*u**3,mix(h,base+.091,u),.002)));
        line(trim,seal,.003,sample(7,u=>top(z,s*mix(1,belt,u),.002)));
      };
      seam(start,.047);seam(stop,second?-.028:-.094);
      if(second)seam(second,-.237);
      line(trim,seal,.003,sample(14,u=>side(s,mix(start+.047,second?second-.237:stop-.094,u),base+.091,.003)));
      for(const z of second?[stop-.155,second-.161]:[stop-.154]){
        const grip=u=>side(s,z+u*.128,upper(z+u*.128)-.097,.009);
        line(trim,seal,.017,[grip(0),grip(.5),grip(1)]);
        line(trim,d.handle||paint,.011,sample(5,u=>{
          const q=grip(u);q[0]+=s*(.01+.009*Math.sin(Math.PI*u));return q;
        }));
      }
      line(hood,seal,.0031,sample(22,u=>top(mix(F+.018,cowl,u),s*mix(d.hoodWidth,belt-.018,u),.003)));
      line(trim,seal,.0027,sample(13,u=>top(mix(shelf,R,u),s*mix(belt-.02,.49,u),.003)));
    }
  }
  // Glass, pillars and roof share the same boundary curves. A double bubble,
  // squared hatch or open roadster is defined by the model's roof stations.
  function roof(u,v){
    const x=v*W*(eave+.016*Math.sin(u*Math.PI));
    return [x,H-crown*v*v-rake*(2*u-1)**2-d.drop*u**4-
      (d.bubble||0)*Math.cos(v*Math.PI)**2,mix(rise+.067*v*v,fall-.061*v*v,u)];
  }
  function glassEdge(back,u,v){
    const z=(back?shelf:cowl)+swept(back,v);
    const a=top(z,v*belt),b=roof(back?1:0,v);
    const bulge=Math.sin(u*Math.PI);
    return [mix(a[0],b[0],u),mix(a[1],b[1],u)+.023*bulge,mix(a[2],b[2],u)+(back?1:-1)*.031*bulge];
  }
  if(!open)panel(shell,paint,count(24,6),count(36,10),(u,v)=>roof(u,2*v-1),true).castShadow=true;
  for(const back of open?[false]:[false,true]){
    panel(windows,tint,count(15,4),count(34,8),(u,v)=>glassEdge(back,u,2*v-1),!back);
    for(const k of [0,1])line(trim,open&&k?paint:seal,open&&k?.027:.012,
      sample(count(23,6),u=>glassEdge(back,k,u*2-1)));
  }
  for(const s of sides){
    const rail=u=>u<.26?glassEdge(false,u/.26,s):u<.73?roof((u-.26)/.47,s):glassEdge(true,(1-u)/.27,s);
    const pane=(u,v)=>{
      const b=rail(u),a=edge((b[2]-cowl)/(shelf-cowl),s);
      return [mix(a[0],b[0],v)+s*.015*Math.sin(v*Math.PI)*Math.sin(u*Math.PI),mix(a[1],b[1],v),b[2]];
    };
    line(trim,paint,.025,sample(count(14,4),u=>glassEdge(false,u,s)),near?8:4);
    if(!open){
      const seam=v=>mix(post,.76,v);
      for(const [a,b] of [[0,.26],[.26,.73],[.73,.76]]){
        panel(windows,tint,count(12,3),count(10,3),(u,v)=>pane(mix(a,b,u),v),s<0);
      }
      panel(windows,tint,count(9,2),count(10,3),(u,v)=>pane(mix(.76,seam(v),u),v),s<0);
      panel(shell,paint,count(14,4),count(11,3),(u,v)=>pane(mix(seam(v),1,u),v),s<0).castShadow=true;
      line(trim,seal,.012,sample(10,u=>pane(seam(u),u)));
      line(trim,seal,.013,sample(15,u=>roof(u,s)));
      line(trim,paint,.019,sample(10,u=>glassEdge(true,u,s)));
      if(near&&d.pillar)line(trim,seal,.032,sample(6,v=>pane(d.pillar-.014*v,v)));
    }
    line(trim,seal,.013,sample(21,u=>open?edge(u,s):pane(post*u,0)));
    if(near){
      if(!open)line(trim,d.handle||graphite,.0045,sample(18,u=>pane(post*u,.011)));
      const z=cowl+.133,y=loft(stations,z)[2]+.092;
      line(trim,seal,.023,[[s*(W-.147),y-.08,z],[s*(W-.061),y-.046,z+.049],[s*W,y,z+.068]]);
      for(const lower of [false,true]){
        panel(trim,lower?graphite:d.mirror||paint,count(26,9),count(8,3),(u,v)=>{
          const a=tau*u,b=(lower?-1:1)*v*Math.PI/2;
          return [s*(W+.028+.12*Math.cos(a)*Math.cos(b)),y+.061*Math.sin(b)+.011*Math.cos(a)*Math.cos(b),
            z+.075+.087*Math.sin(a)*Math.cos(b)+.022*Math.cos(a)*Math.cos(b)];
        },lower===(s>0));
      }
      const silver=mesh(trim,new T.CircleGeometry(1,26),mirrorSilver,s*(W+.028),y,z+.15);
      silver.scale.set(.104,.043,1);silver.rotation.y=-s*.21;
      const chair=d.chair||seat;
      soft(inside,chair,.423,.53,.155,s*.361,H-.627,d.seatZ,.074).rotation.x=.19;
      soft(inside,chair,.241,.21,.152,s*.361,H-.294,d.seatZ+.057,.072);
      soft(inside,seal,.089,.52,shelf-cowl,s*W*.712,H-.761,(cowl+shelf)/2,.04);
      if(open){
        soft(inside,seat,.424,.119,.438,s*.361,.37,.193,.048);
        line(inside,graphite,.033,sample(19,u=>[s*.36+.207*Math.cos(Math.PI*u),.739+.293*Math.sin(Math.PI*u),.772]));
      }
    }
  }
  panel(inside,seal,2,2,(u,v)=>[(2*v-1)*W*belt,.318,mix(cowl-.07,shelf+.062,u)]);
  if(near){
    const y=loft(stations,cowl)[3];
    soft(inside,suede,W*1.64,.192,.449,0,y-.069,cowl+.155,.083);
    ring(inside,seal,.164,.02,.366,y+.018,cowl+.553).rotation.x=-.32;
    const end=loft(stations,shelf)[3];
    soft(inside,seal,W*1.63,.201,.528,0,end-.111,shelf-.194,.061);
    if(open)soft(inside,graphite,.251,.335,.989,0,.407,.22,.079);
  }
  // Front and rear inlays follow the bumper radii. Boundaries and lamps use
  // the same projection so the trim wraps over the outer corners.
  const api={p,t,d,W,A,F,R,H,base,sides,top,side,attach,hood,trim,shell,front,rear,wing,exhaust,badges,
    seal,tint,clear,satin,meshwork,projector,suede,driving,...t};
  for(const back of [false,true])endPanel(api,back,stations,bend);
  d.detail(api);
  fitSpoiler(api);
}

function endPanel(api,back,stations,bend){
  const {F,R,d,base,side,top,front,rear,near,high,panel,strip,line,count,sample,
    seal,satin,projector,meshwork,clear,driving,exhaust,badges}=api;
  const z=back?R:F,dir=back?1:-1,g=back?rear:front;
  const [,fraction,b,h]=loft(stations,z),w=api.W*fraction;
  function face(x,y,depth=0){
    const v=clamp((y-base-.037)/(h-base-.037),0,1);
    return [x,y,bend(z,x/w)+dir*(depth+.014*Math.sin(v*Math.PI))];
  }
  const n=count(56,12);
  panel(g,paint,n,count(18,6),(u,v)=>{
    const a=2*u-1,q=top(z,a),y=mix(base+.037,q[1],v);
    const pt=face(a*w,y);
    pt[0]=mix(pt[0],a*side(1,z,y)[0],a**6);
    pt[2]=mix(pt[2],q[2],Math.max(a**8,v**12));
    return pt;
  },back).castShadow=true;
  // Rounded trapezoids. Arguments after depth are top inset, rise across
  // the panel, corner cut and curvature. Sign of X handles reflection.
  function band(mat,x0,x1,y0,y1,depth=.012,inset=0,rise=0,corner=.01,bow=0){
    const sign=Math.sign(x1-x0);
    const fn=(u,v,extra=0)=>{
      const cut=corner*(1-Math.sqrt(Math.max(0,1-(2*v-1)**6)));
      const dx=sign*(inset*v+cut);
      const x=mix(x0+dx,x1-dx,u);
      return face(x,mix(y0,y1,v)+u*rise+bow*(2*u-1)**2,depth+extra);
    };
    panel(g,mat,count(Math.ceil(Math.abs(x1-x0)*31),4),count(corner?9:4,2),
      (u,v)=>fn(u,v),back!==(sign<0));
    return fn;
  }
  function bead(mat,r,fn,points){
    line(g,mat,r,points.map(([u,v])=>fn(u,v,.004)));
  }
  function intake(a,b,y,h,inset=.014,rise=0,slats=0,bow=0){
    const s=Math.sign(b-a);
    const lip=band(seal,a,b,y,y+h,.016,inset,rise,.019,bow);
    band(meshwork,a+s*.013,b-s*.013,y+.014,y+h-.012,.019,inset,rise,.016,bow);
    if(near)for(let i=1;i<=slats;i++){
      const v=i/(slats+1);
      line(g,graphite,.007,sample(10,u=>lip(.06+.88*u,v,.009)));
    }
    return lip;
  }
  function circle(mat,x,y,r,depth=.028,ringWidth=0){
    const a=face(x,y,depth),angle=-Math.atan((face(x+.002,y)[2]-face(x-.002,y)[2])/.004);
    const n=count(40,12);
    const obj=mesh(g,ringWidth?new T.TorusGeometry(r,ringWidth,high?6:4,n):new T.CircleGeometry(r,n),mat,...a);
    obj.rotation.y=angle+(back?0:Math.PI);
  }
  function optic(x,y,r){
    circle(seal,x,y,r,.022);
    circle(satin,x,y,r*.88,.025,.004);
    circle(projector,x,y,r*.79,.026);
    circle(led,x,y,r*.46,.028);
  }
  function lightBox(a,b,y,h,rise,slant=0){
    const fn=band(back?lens:seal,a,b,y,y+h,.018,slant,rise,.021);
    if(near&&!back)band(clear,a,b,y,y+h,.034,slant,rise,.021);
    return fn;
  }
  function tip(x,y,r,aspect=1){
    const depth=face(x,y,.035)[2];
    const n=count(38,11);
    const profile=[[.92,-.092],[1,-.014],[.975,0],[.84,0],[.818,-.009]];
    panel(exhaust,exhaustSteel,n,4,(u,v,i,j)=>{
      const [k,z]=profile[j];return [x+k*r*aspect*Math.cos(u*tau),y+k*r*Math.sin(u*tau),depth+z];
    },true);
    const bore=mesh(exhaust,new T.CircleGeometry(r*.84,n),exhaustBlack,x,y,depth-.006);
    bore.scale.x=aspect;
  }
  const lip=band(fascia,-w-.015,w+.015,base,base+.072,.025,.018,0,.006,.018);
  fitLip(api.p,api.t,g,lip,back);
  strip(g,seal,n,u=>lip(u,0),u=>[lip(u,0)[0],base,z-dir*.35],back);
  if(near){
    line(g,seal,.003,sample(23,u=>top(z-dir*.009,(u-.5)*(back?.98:d.hoodWidth*2),.003)));
    if(!back)line(g,graphite,.007,sample(20,u=>lip(u,.35,.005)));
  }
  const context={...api,face,band,bead,intake,optic,circle,lightBox,tip,w,g};
  if(back){
    d.tail(context);
    const [y,tag]=d.plate;
    band(seal,-.25,.25,y-.066,y+.066,.022,-.013);
    if(near){
      decal(badges,.445,.102,0,y,z+.048,(c,width,height)=>{
        c.fillStyle='#f9c64e';c.fillRect(0,0,width,height);
        c.fillStyle='#14181e';c.textAlign='center';c.font='bold 99px sans-serif';c.fillText(tag,width/2,99);
      });
      for(const s of [-1,1])line(g,lens,.01,sample(7,u=>face(s*(w-.238+.119*u),base+.241+.012*u,.026)));
    }
  }else d.nose(context);
}

// Spoiler posts have flared bases. Sections close at each tip of the foil.
function aero(a,span,above,chord,post,mat=paint,plates=false){
  const {R,wing,top,count,panel,sides,line,near,sample}=a,z=R-.195;
  const y=top(z,0)[1]+above;
  if(post)for(const s of sides){
    const foot=top(z-.064,post/a.W)[1]-.044;
    panel(wing,mat,count(24,7),count(8,3),(u,v)=>{
      const k=1+.56*(2*v-1)**4;
      return [s*(post+.026*k*Math.cos(u*tau)+.021*v),mix(foot,y,v),z-.071+.066*k*Math.sin(tau*u)+.067*v];
    },s<0);
    if(plates&&near){
      const cap=soft(wing,mat,.016,.104,chord*2.19,s*(span-.012),y-.014,z-.036,.008);
      cap.rotation.x=-.17;
    }
  }
  panel(wing,mat,count(46,12),count(20,7),(u,v)=>{
    const x=2*u-1,r=Math.sqrt(Math.max(0,1-x**18));
    return [span*x,y-.017*x*x+r*(.017*Math.sin(tau*v)+.017*Math.cos(tau*v)),z-.046*x*x+chord*r*Math.cos(tau*v)];
  },true).castShadow=true;
  if(near&&post)line(wing,tail,.006,sample(13,u=>[(u-.5)*.369,y+.017,z+chord-.003*(2*u-1)**2]));
}

function duct(a,s,from,to,x,r,mat,slats=0){
  const {panel,top,line,hood,seal,count,near}=a;
  const path=(u,v)=>top(mix(from,to,u),s*(x+(2*v-1)*r*(.68+.32*u)),.009);
  panel(hood,seal,count(12,4),6,path);
  if(near){
    line(hood,mat,.006,[path(0,0),path(.51,0),path(1,0),path(1,.5),path(1,1),path(.51,1),path(0,1)]);
    for(let j=1;j<=slats;j++)line(hood,graphite,.008,[path(j/(slats+1),.06),path(j/(slats+1),.94)]);
  }
}

// Build a ramped intake between the door and the rear wheel.
function flankDuct(a,s,z,y,w,h,tip,mat){
  const {side,trim,panel,seal,line,count}=a;
  const path=(u,v)=>side(s,z+w*u+tip*v,y+h*v*(1-.36*u),.009);
  panel(trim,seal,count(16,4),6,path);
  line(trim,mat,.012,[path(0,0),path(.73,0),path(1,0),path(1,.34),path(1,1)]);
}
