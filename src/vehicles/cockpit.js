// Cabin dimensions are expressed in driver space so the steering pivot,
// instrument plane and sight line scale together as seat height changes.
const cabins={
  // gauge layout, trim, wheel hub, vent layout, binnacle width, console, seat height
  kestrel:['arc','#ff6431','split','slat',.53,'screen',1.152],
  raijin:['centre','#ff4033','flat','twin',.56,'boost',1.18],
  rhein:['twin','#ffa84c','split','bar',.53,'radio',1.168],
  redwood:['twin','#8bddff','flat','triple',.555,'audio',1.17],
  strata:['centre','#e5fc46','spider','slat',.545,'chrono',1.098],
  fulmine:['race','#26ffca','hex','hex',.582,'switch',1.011],
  minnow:['classic','#ffdb9a','spider','twin',.48,'radio',1.069],
  boreal:['twin','#ff4855','flat','bar',.515,'boost',1.244],
  titan:['classic','#df95ff','split','twin',.598,'audio',1.235],
  stadt:['race','#58baff','hex','slat',.545,'screen',1.206]
};
const steering=new T.Group(),cluster=tex(512,()=>{},false,256),dash=cluster.image.getContext('2d');
const screenMat=unlit(0xffffff),windscreenMat=new T.MeshBasicMaterial({color:0x7bbbee,transparent:true,opacity:.051,side:T.DoubleSide,depthWrite:false});
screenMat.map=cluster;
let lastDial='',auxiliary=null;
const mirrors=new T.WebGLRenderTarget(384,112);
const rearCamera=new T.PerspectiveCamera(30,384/112,.22,380);
const rearMat=new T.MeshBasicMaterial({map:mirrors.texture});
function mirror(w,h,x,y,z,u0,u1){
  const geo=new T.PlaneGeometry(w,h);
  const uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setX(i,mix(u1,u0,uv.getX(i)));
  mesh(interior,geo,rearMat,x,y,z);
}
function buildCabin(p){
  const [layout,accent,hub,vents,width,stack,eyeY]=cabins[p.id],open=p.id==='minnow';
  lastDial='';auxiliary=null;steering.rotation.set(-.32,0,0);
  if(p.id==='raijin')return raijinCabin();
  interior.scale.set(p.width/1.94,eyeY/1.152,p.wheelbase/2.64);
  interior.add(steering);steering.position.set(.369,.875,-.167);
  const angular=hub==='hex',sport=angular||hub==='flat',slim=hub==='spider';
  const {satin,suede,oxblood,seal}=vxMaterials(),{panel,sample,line}=bodyTools(2);
  const [padLift,grip,depth,cant,insert]=coachDesigns[p.id].dash;
  const instrumentTrim=layout==='classic'?satin:layout==='race'?fascia:graphite;
  const rimPoint=t=>[.17*Math.cos(t),clamp(.17*Math.sin(t),sport?-.137:-.17,angular?.141:.17),.006*Math.cos(t*2)];
  line(steering,slim?graphite:seat,slim?.016:.019,sample(48,u=>rimPoint(u*tau)),10);
  line(steering,open?satin:oxblood,.0028,sample(46,u=>{
    const [x,y,z]=rimPoint(u*tau);return [x*.941,y*.941,z+(slim?.013:.017)];
  }));
  if(slim||layout==='classic'){
    mesh(steering,new T.CylinderGeometry(.057,.066,.054,32),seal,0,0,.007).rotation.x=Math.PI/2;
    ring(steering,satin,.055,.003,0,0,.033);
  }else{
    soft(steering,graphite,.162,.108,.059,0,0,.002,angular?.015:.029);
    soft(steering,seat,.151,.098,.038,0,0,.019,angular?.012:.019);
  }
  // The pad curves up around the binnacle. The twin-pod models have a
  // scalloped brow. A single visor shelters the wider digital layouts.
  const brow=(u,v)=>{
    const a=(u-.5)*Math.PI,x=Math.sin(a);
    const hump=layout==='classic'||layout==='twin'?1-.104*Math.cos(Math.PI*x)**2:1;
    return [.368+width*.45*x,.848+(.137+padLift*.43)*Math.cos(a)**.65*hump-.083*v*v,
      -.438+.026*Math.cos(a)-.33*v+depth*x*x];
  };
  panel(interior,suede,42,14,brow,true);
  line(interior,seal,.007,sample(27,u=>brow(u,0)));
  line(interior,insert,.0028,sample(29,u=>brow(u,.079)));
  const pad=(u,v)=>{
    const x=u*2-1;
    return [.85*x,.789+padLift+.043*Math.sin(v*Math.PI)+.037*x*x,-.462-.585*v+cant*x*x];
  };
  panel(interior,suede,42,16,pad,true);
  line(interior,insert,.004,sample(22,u=>pad(u,.051)));
  for(const s of [-1,1]){
    line(steering,slim?satin:insert,slim?.013:.021,[[s*.151,.021,0],[s*.109,.009,0],[s*.047,-.008,0]]);
    line(steering,slim?satin:graphite,slim?.009:.014,[[s*.047,-.021,0],[s*(hub==='split'?.036:.018),-.094,0],[s*(hub==='split'?.029:.01),sport?-.135:-.157,0]]);
    if(!slim){
      line(steering,satin,.004,[[s*.143,.003,.016],[s*.113,-.011,.017],[s*.067,-.021,.021],[s*.044,-.061,.018]]);
      line(steering,suede,.022,sample(11,u=>rimPoint((s<0?Math.PI:0)+(u-.5)*(.72+grip*4))),10);
      for(let i=-1;i<=1;i++)soft(steering,seal,.012,.016,.01,s*(.107+i*.016),.011,.023,.003);
    }
    if(p.type!=='MT'){
      line(interior,satin,.011,[[.369+s*.112,.857,-.211],[.369+s*.131,.936,-.231],[.369+s*.123,.978,-.247]]);
      decal(interior,.022,.019,.369+s*.123,.969,-.231,c=>{
        c.fillStyle='white';c.fillRect(100,55,312,14);if(s>0)c.fillRect(225,23,62,83);
      });
    }
    soft(interior,seat,.521,.562,.16,s*.37,.684,.459,.074).rotation.x=-.18;
    soft(interior,black,.278,.245,.145,s*.37,1.092,.539,.066);
    soft(interior,insert,.167,.657,1.94,s*.807,.523,-.09,.056);
    pipe(interior,suede,.042,[[.759*s,.75,-.799],[.68*s,1.069,-.462],[s*.573,1.276,-.031],[.575*s,1.29,open?.015:.695]]);
    soft(interior,graphite,.21,.112,.052,s*.941,.937,-.438,.024);
    pipe(interior,graphite,.026,[[.76*s,.811,-.563],[.852*s,.827,-.492],[.94*s,.934,-.448]]);
    pipe(interior,seat,.038,[[.696*s,.824,-.799],[s*.74,.84,-.525],[s*.766,.843,.29]]);
    pipe(interior,chrome,.006,[[.698*s,.818,-.639],[.726*s,.812,-.26],[.734*s,.814,.19]]);
    soft(interior,seat,.518,.127,.517,.37*s,.438,.237,.061);
    soft(interior,black,.097,.436,.205,.557*s,.701,.357,.048);
    line(interior,paint,.004,[[s*.668,.714,-.404],[s*.708,.723,-.241],[s*.711,.773,.397]]);
    line(interior,instrumentTrim,.019,[[s*.729,.757,-.405],[s*.744,.713,-.219],[s*.735,.619,.152]]);
    soft(interior,chrome,.049,.024,.176,s*.714,.751,-.168,.01);
    soft(interior,graphite,.051,.056,.412,s*.714,.664,-.073,.024);
  }
  decal(steering,.099,.026,0,0,.039,(c,w)=>{
    c.fillStyle='#fff';c.textAlign='center';c.font='italic bold 77px sans-serif';c.fillText(p.name.split(' ')[0].toUpperCase(),w/2,88);
  });
  if(!slim)line(steering,paint,.022,sample(4,u=>rimPoint(Math.PI*.5+.091*(u-.5))));
  if(angular||p.id==='boreal')line(steering,insert,.014,[[0,-.035,.015],[0,-.082,.012],[0,-.13,.009]]);
  soft(interior,black,1.77,.37,.454,0,.652,-.71,angular?.026:.097);
  soft(interior,open?paint:fascia,1.57,.057,.124,0,.754,-.484,.021);
  const twin=layout==='classic'||layout==='twin';
  if(twin){
    for(const side of [-1,1]){
      const x=.369+side*width*.19;
      soft(interior,seat,width*.54,.269,.268,x,.872,-.59,.124);
      ring(interior,instrumentTrim,.115,.006,x,.88,-.455);
    }
  }else soft(interior,seat,width,.274,.26,.368,.864,-.595,layout==='race'?.033:.098);
  mesh(interior,new T.PlaneGeometry(.366,.176),screenMat,.368,.867,-.443);
  if(twin)for(const s of [-1,1]){
    ring(interior,instrumentTrim,.067,.0025,.368+s*.081,.878,-.44);
  }
  if(layout==='centre')ring(interior,satin,.068,.002,.368,.878,-.44);
  soft(interior,black,.295,.091,.046,.043,1.279,-.462,.022);
  if(!open){
    soft(interior,black,1.34,.093,.94,0,1.34,.328,.044);
    soft(interior,seat,1.32,.067,.288,0,1.39,-.085,.032);
  }
  mesh(interior,new T.PlaneGeometry(1.51,1.06),windscreenMat,0,1.046,-.452).rotation.x=1.008;
  pipe(interior,graphite,.016,[[.043,1.324,-.484],[.043,1.385,-.233]]);
  if(open)line(interior,paint,.027,sample(16,u=>[1.15*(u-.5),1.28+.033*Math.sin(Math.PI*u),-.034-.055*Math.sin(Math.PI*u)]));
  pipe(interior,paint,.006,[[-.7,.694,-.471],[.11,.693,-.467],[.63,.695,-.42],[.744,.732,-.374]]);
  function vent(x,y,r){
    const polygon=vents==='hex'?6:28;
    mesh(interior,new T.CylinderGeometry(r,r,.11,polygon),black,x,y,-.461).rotation.x=Math.PI/2;
    mesh(interior,new T.TorusGeometry(r,.005,5,polygon),angular?paint:satin,x,y,-.405);
    for(let i=-2;i<=2;i++)box(interior,graphite,r*1.49,.006,.026,x,y+i*r*.275,-.4);
    soft(interior,satin,.026,.006,.013,x,y,-.384,.003);
  }
  vent(.666,.787,.065);
  if(vents==='slat'||vents==='bar'){
    soft(interior,graphite,.394,.09,.094,-.1,.849,-.465,.018);
    for(let j=-2;j<=2;j++)box(interior,black,.366,.009,.043,-.1,.85+j*.014,-.41);
    for(let j=-1;j<=1;j++)box(interior,chrome,.008,.064,.009,-.1+.109*j,.85,-.391);
  }else{
    const n=vents==='twin'?2:3;
    for(let i=0;i<n;i++)vent(-.093+(i-(n-1)/2)*.127,.866,.056);
  }
  if(stack==='boost'||stack==='chrono'){
    soft(interior,seat,.235,.122,.196,-.086,.945,-.607,.056);
    auxiliary=decal(interior,.185,.067,-.086,.945,-.5,()=>{}).material.map;
    auxiliary.tick=-1;
  }
  soft(interior,black,.271,.391,.675,0,.492,-.218,.042);
  soft(interior,rim,.268,.051,.378,0,.607,-.079,.022);
  soft(interior,seat,.07,p.type==='MT'?.135:.076,.08,0,.664,-.136,.029);
  const radio=stack==='radio',sx=radio?.224:.301;
  soft(interior,graphite,sx+.017,.148,.097,-.074,.713,-.452,.019);
  decal(interior,sx,.123,-.074,.718,-.399,(c,w,h)=>{
    c.fillStyle='#09121b';c.fillRect(0,0,w,h);c.fillStyle=accent;
    c.font='bold 34px monospace';c.fillText(radio?'FM  101.5':p.name.toUpperCase(),25,48);
    c.fillRect(25,64,460,4);c.fillStyle='#f1f6fb';c.font='bold 29px sans-serif';
    c.fillText(radio?'STEREO':p.engine+'   /   '+p.type,26,109);c.fillText('16°C',407,109);
  });
  const n=stack==='switch'?6:3;
  for(let i=0;i<n;i++){
    const x=-.161+i*.249/n;
    if(n===3)ring(interior,rim,.026,.006,x,.607,-.385);
    else box(interior,i===3?brakeRed:chrome,.026,.039,.04,x,.607,-.385).rotation.x=.37;
    box(interior,led,.005,.011,.006,x,.626,-.375);
  }
  sculptDashboard(p.id);
  // At true size inside the stretched cabin, so it can also swing open.
  const hoodMesh=mounts.get('hood').clone(),frame=new T.Group();
  hoodMesh.name='bonnet';frame.add(hoodMesh);interior.add(frame);
  frame.scale.set(1/interior.scale.x,1/interior.scale.y,1/interior.scale.z);
  mirror(.272,.071,.043,1.279,-.437,0,1);
  mirror(.16,.076,.926,.941,-.409,.5,1);
  mirror(.16,.076,-.926,.941,-.409,0,.5);
}
// Distinct fascia and console mouldings around the common controls.
function sculptDashboard(id){
  function trimLine(mat,r,pts){pipe(interior,mat,r,pts)}
  function keyBank(count,x,y,dx){
    for(let j=0;j<count;j++){
      const px=x+j*dx;
      soft(interior,graphite,.032,.029,.03,px,y,-.37,.006);
      box(interior,led,.011,.002,.003,px,y+.006,-.353);
    }
  }
  switch(id){
    case 'kestrel':
      soft(interior,graphite,.341,.098,.094,-.087,.953,-.549,.021);
      decal(interior,.308,.071,-.087,.954,-.497,(c,w,h)=>{
        c.fillStyle='#10161f';c.fillRect(0,0,w,h);
        c.font='bold 35px sans-serif';c.fillStyle='#e2e3ed';c.fillText('R6   /   SPORT',16,45);
        c.fillStyle='#ff743b';c.fillRect(16,62,480,5);
        c.font='bold 28px sans-serif';c.fillText('3.0   '+model.induction.toUpperCase(),16,107,465);
      });
      trimLine(chrome,.007,[[-.66,.741,-.435],[-.292,.742,-.412],[-.245,.644,-.367],[-.21,.585,-.31]]);
      keyBank(5,-.182,.637,.047);break;
    case 'rhein':
      soft(interior,chrome,1.44,.036,.06,-.614,.783,-.464,.014);
      keyBank(6,-.19,.63,.045);
      for(const x of [-.216,.068])ring(interior,chrome,.019,.006,x,.715,-.388);
      break;
    case 'redwood':
      soft(interior,rim,.842,.151,.112,-.293,.851,-.486,.01);
      for(let i=0;i<4;i++)trimLine(graphite,.004,[[-.64,.816+i*.022,-.424],[-.31,.816+i*.022,-.424]]);
      trimLine(chrome,.011,[[-.7,.924,-.463],[-.37,.939,-.424],[-.049,.938,-.42],[.093,.935,-.437]]);
      keyBank(5,-.18,.634,.052);break;
    case 'strata':
      trimLine(rim,.019,[[-.43,.773,-.432],[-.288,.756,-.429],[-.217,.654,-.342],[-.139,.628,-.124]]);
      for(let i=0;i<6;i++)box(interior,black,.038,.014,.034,-.108,.65,-.279+i*.042);
      break;
    case 'fulmine':
      for(const side of [-1,1]){
        const x=-.09+.204*side;
        trimLine(rim,.023,[[x,.94,-.456],[x+.041*side,.824,-.443],[x,.73,-.388],[x-.054*side,.614,-.339]]);
        trimLine(paint,.008,[[x,.942,-.429],[x+.044*side,.824,-.422],[x,.734,-.363]]);
      }
      break;
    case 'minnow':
      soft(interior,paint,.346,.213,.12,-.094,.691,-.48,.051);
      for(const x of [-.158,-.03])ring(interior,chrome,.063,.005,x,.866,-.397);
      for(let i=0;i<3;i++)box(interior,rim,.138,.007,.022,-.082,.641-i*.017,-.376);
      break;
    case 'boreal':
      for(const x of [-.272,.116])box(interior,rim,.022,.261,.052,x,.756,-.416);
      keyBank(5,-.187,.634,.054);break;
    case 'titan':
      soft(interior,graphite,1.046,.294,.161,.198,.799,-.538,.064);
      trimLine(chrome,.012,[[-.302,.658,-.423],[-.302,.896,-.421],[-.198,.946,-.431],[.041,.948,-.441],[.147,.981,-.454]]);
      keyBank(6,-.198,.63,.048);break;
    case 'stadt':
      soft(interior,black,.984,.242,.119,.197,.819,-.514,.022);
      trimLine(chrome,.006,[[-.659,.816,-.442],[-.298,.816,-.435],[-.24,.796,-.418],[.074,.797,-.414]]);
      keyBank(5,-.173,.634,.049);
      trimLine(brakeRed,.004,[[-.628,.806,-.438],[-.31,.806,-.429],[-.239,.785,-.414],[.101,.785,-.414]]);
      break;
  }
}
function auxiliaryDial(){
  const clock=model.id==='strata',tick=panel==='fleet'?0:clock?Math.floor(driveTime):Math.round(sim.boost*100);
  if(tick===auxiliary.tick)return;
  auxiliary.tick=tick;
  const c=auxiliary.image.getContext('2d');
  if(model.id==='raijin'){vxBoost(c,tick);auxiliary.needsUpdate=true;return}
  c.fillStyle='#0a1017';c.fillRect(0,0,512,128);c.fillStyle=cabins[model.id][1];
  c.font='bold 49px monospace';
  if(clock){
    c.fillText('DRIVE '+Math.floor(tick/60)+':'+String(tick%60).padStart(2,'0'),36,84);
  }else{
    c.fillText('BOOST   '+tick+'%',26,65);
    for(let i=0;i<20;i++){
      c.fillStyle=i*5<tick?'#ff6546':'#384552';c.fillRect(26+23*i,87,18,21);
    }
  }
  auxiliary.needsUpdate=true;
}
// Speed comes in the unit of the country, as on the main display.
function instruments(speed,rpm,gear,lights){
  const unit=world.kmh?'KM/H':'MPH';
  if(auxiliary)auxiliaryDial();
  const id=speed+'-'+Math.round(rpm/45)+'-'+gear+lights;
  if(id===lastDial)return;
  lastDial=id;
  const [layout,accent]=cabins[model.id],c=dash,rev=rpm/model.limit;
  c.fillStyle='#080c12';c.fillRect(0,0,512,256);c.textAlign='center';
  function label(t,x,y,n,color='#fafafa'){
    c.fillStyle=color;c.font='bold '+n+'px sans-serif';c.fillText(t,x,y);
  }
  function dial(x,y,r,f,n,scale){
    const arc=(from,to,color,width,rad)=>{
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,rad,2.38+4.66*from,2.38+4.66*to);c.stroke();
    };
    arc(0,1,'#454c58',8,r);arc(.89,1,'#ec4421',9,r);
    for(let i=0;i<=n*4;i++){
      const t=i/(n*4),a=2.38+t*4.66;
      arc(t,t+.003,'#fafafa',i%4?5:11,r-6);
      if(i%4===0)label(Math.round(i/4*scale),x+(r-23)*Math.cos(a),y+5+(r-23)*Math.sin(a),16);
    }
    const a=2.38+4.66*Math.min(1,f);
    c.strokeStyle=accent;c.lineWidth=5;c.beginPath();c.moveTo(x,y);c.lineTo(x+(r-11)*Math.cos(a),y+(r-11)*Math.sin(a));c.stroke();
  }
  if(model.id==='raijin')vxInstruments(c,speed,unit,rpm,gear,rev,label,dial);
  else if(layout==='arc'){
    for(let i=0;i<2;i++){
      const x=158+196*i;
      for(const [f,color] of [[1,'#343c48'],[i?rev:speed/(world.kmh?300:190),i?accent:'#e4f9ff']]){
        c.lineWidth=9;c.strokeStyle=color;c.beginPath();c.arc(x,127,85,2.4,2.4+4.62*f);c.stroke();
      }
      label(i?gear:speed,x,143,59);label(i?Math.round(rpm)+' RPM':unit,x,176,21);
    }
  }else if(model.id==='stadt'){
    dial(256,115,90,rev,8,model.limit/8000);
    label(speed,104,124,48);label(unit,104,152,18,accent);
    label(gear,408,126,52,accent);label('DS',408,152,16);
    label(Math.round(rpm),256,165,29);label('RPM',256,183,14);
  }else if(layout==='race'){
    for(let i=0;i<28;i++){
      c.fillStyle=i>rev*28?'#283444':i>23?'#fa3511':accent;
      c.fillRect(65+i*14,49-i*.7,11,20+i*.69);
    }
    label(speed,185,154,89);label(unit,185,182,21);label(gear,345,153,82,accent);
    label(Math.round(rpm)+' RPM',344,182,21);
  }else if(layout==='centre'){
    dial(256,115,91,rev,9,model.limit/9000);
    label(gear,256,167,45);label(speed,105,128,46);label(unit,105,157,19);
    label(Math.round(rpm),406,125,27,accent);label('RPM',406,153,19);
  }else{
    const left=layout==='classic'?1:-1;
    if(model.id==='minnow'||model.id==='boreal')for(const x of [143,369]){
      const glow=c.createRadialGradient(x,116,8,x,116,90);
      glow.addColorStop(0,'#101319');glow.addColorStop(1,model.id==='minnow'?'#483321':'#641321');
      c.fillStyle=glow;c.beginPath();c.arc(x,116,85,0,tau);c.fill();
    }
    dial(256-left*113,116,86,speed/(world.kmh?300:200),5,world.kmh?60:40);
    dial(256+left*113,116,86,rev,8,model.limit/8000);
    label(speed+' '+unit,256-left*113,151,20);label(Math.round(rpm)+' RPM',256+left*113,151,18);
    label(gear,256,137,39,accent);
  }
  ['TCS','ABS','ESC'].forEach((name,i)=>label(name,182+i*74,217,21,['#838891','#6ee0b1','#ffae28'][lights[i]]));
  cluster.needsUpdate=true;
}
let mirrorFrame=0;
function updateMirrors(world=scene){
  if(mirrorFrame++%[12,8,5,3][reflections.level])return;
  car.visible=false;
  rearCamera.position.set(0,cabins[model.id][6],model.length*.416).applyQuaternion(car.quaternion).add(car.position);
  rearCamera.quaternion.copy(car.quaternion);rearCamera.rotateY(Math.PI);
  renderer.setRenderTarget(mirrors);renderer.shadowMap.autoUpdate=false;
  renderer.render(world,rearCamera);
  renderer.shadowMap.autoUpdate=true;renderer.setRenderTarget(null);
  car.visible=true;
}
