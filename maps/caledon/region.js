// The rest of the region: the mountains, Loch Darran, Briarwick and every road.
const valley={id:'caledon',west:-2000,east:2000,north:-2000,south:2000,seed:1873,height:valleyHeight};
const loch={x:1190,z:-970,rx:385,rz:467,level:6};
lakes.push(loch);
const flyovers=[-1000,1000];
function lakeRadius(x,z){
  return Math.hypot((x-loch.x)/loch.rx,(z-loch.z)/loch.rz)+.036*Math.sin(x*.024+z*.005)+.027*Math.sin(z*.035);
}
function woodland(x,z){
  const edge=52*Math.sin(x*.014+z*.011)+22*Math.sin(z*.026-x*.013);
  return (x>470+edge&&z>930-edge)||(x<-1330+edge&&z>305&&z<720)||(x>400+edge&&x<710&&z< -540);
}
function valleyHeight(x,z){
  const r=Math.max(Math.abs(x),Math.abs(z));
  const core=r<610?originalGround(x,z)+smooth((z-240)/150)*5*smooth((x+180)/160):0;
  if(r<=380)return core;
  const roll=5*Math.sin(.0078*x+.002*z)+3*Math.cos(z*.009-x*.005)+1.4*Math.sin(.016*z+.012*x);
  let h=11+roll;
  // Glacial shoulder and high corries. The switchbacks traverse the contours.
  if(z< -470&&x<450){
    const ridge=smooth((-z-470)/1300)*smooth((450-x)/1150);
    h+=ridge*(96+10*Math.cos(x*.005)+4*Math.sin(z*.008+x*.003));
  }
  if(x>490&&z< -220){
    const d=lakeRadius(x,z);
    h=mix(h,mix(1,11+.21*roll,smooth((d-.86)/.28))+smooth((d-1.2)/.5)*roll*.7,smooth(Math.min(x-490,-z-220)/150));
  }
  if(x< -550&&Math.abs(z)<500)h=mix(h,10,smooth(Math.min((-x-550)/150,(500-Math.abs(z))/170,(x+1640)/200)));
  if(x<100&&z>1030)h=mix(h,12+.26*roll,smooth((z-1030)/220)*smooth((100-x)/350));
  if(z>450&&z<1150){
    const strip=smooth((350-Math.abs(z-800))/220);
    h=mix(h,10,strip);
    for(const cx of flyovers){
      const dx=Math.abs(x-cx),dz=Math.abs(z-800);
      if(dx<60&&dz<181)h+=7.6*smooth((181-dz)/149)*smooth((60-dx)/48)*smooth((dz-22)/23);
    }
  }
  // These ridges belong to this region, including after a neighbouring
  // region opens. Low saddles are kept at the four through-road approaches.
  if(r>1750)h+=smooth((r-1750)/300)*(74+roll*3+14*Math.cos((x-z)*.03))*
    smooth((Math.abs(x)>Math.abs(z)?Math.abs(z-800):Math.abs(x))/240);
  if(r<610)h=mix(core,h,smooth((r-380)/230));
  return h;
}
function placeName(x,z){
  if(x<-665&&x>-1510&&Math.abs(z)<380)return 'Briarwick';
  if(Math.abs(z-800)<120)return 'A82 · Vale Expressway';
  if(z< -610&&x<420)return 'Cairn Tor';
  if(x>610&&z< -305)return 'Loch Darran';
  if(woodland(x,z))return 'Rowan Forest';
  if(z>1120&&x< -430)return 'Braeside';
  if(testArea(x,z,18))return 'Westford';
  return 'Glenmere Vale';
}
// Separate surfaces at the viaducts. Select the deck by proximity in height,
// so a vehicle on the expressway can pass below the same X/Z coordinates.
function viaduct(x,z,y){
  const dz=Math.abs(z-800);
  if(dz<46&&y>14)for(const cx of flyovers)if(Math.abs(x-cx)<5.6)
    return 10+7.6*smooth((181-dz)/149);
  if(x>610&&x<1730&&Math.abs(z+970)<5.7&&y>6)
    return mix(ground(x,z),15,smooth(Math.min(x-610,1730-x)/100));
  return ground(x,z);
}
function outside(x,z,y){
  if(!Number.isFinite(x+z+y)||!regionAt(x,z))return true;
  if(y<lakeLevel+.2||y<ground(x,z)-3)return true;
  for(const lake of lakes)if(y<lake.level-.35&&Math.abs(x-lake.x)<lake.rx*1.1&&Math.abs(z-lake.z)<lake.rz*1.1)return true;
  return false;
}
function tyreContact(w,bodyY){
  w.dirt=false;
  const {x,z}=w;
  if(testArea(x,z))return localContact(w);
  const list=spans.get(key(x,z));
  let best=1.2,kind='';
  if(list)for(const p of list){
    const d=Math.sqrt(segmentDist2(p,x,z))-spanWidth(p,x,z);
    if(d<best){best=d;kind=p.line.kind}
  }
  if(best>=1.2||loopDistance(x,z)<4.5){
    if(!pads.some(b=>insideArea(x,z,b)))return localContact(w);
    best=-1;kind='town';
  }
  w.dirt=kind==='dirt';
  const loose=kind==='gravel'||kind==='dirt';
  w.surface=best>.83?'grass':loose||best>0?'gravel':'asphalt';
  w.rough=loose?(kind==='dirt'?1:.9):smooth((best+.18)/.98);
  const y=deck(x,z,bodyY);
  w.y=y+.055*(1-smooth(best/1.2))+w.rough*.014*Math.sin(x*5.6)*Math.sin(z*4);
}
// A82 tapers continue outside the original ramp centreline where two
// carriageways converge. Use the same boundary for meshes and contact.
function slipOffset(z){return -Math.max(0,10.76-Math.abs(z-800))}
const loopRoad={kind:'loop',width:4.5,name:'Glenmere',pts:track.pts,loop:true};
addRegion(valley,({road,place,yard})=>{
  const join=(x,z)=>{const p=nearest(x,z);return [p.x,p.z]};
  const north=join(39,-196),east=join(267,4),south=join(90,168),west=join(-142,-93);
  const fork=[50,-535],inn=[-600,-735],summit=[-1260,-1610],quay=[610,-970],strand=[1730,-970];
  const green=[-1000,0],circle=[-1000,220],mill=[-1000,470],birch=[1000,470];
  road('main','Northgate',north,[60,-350],fork);
  road('country','Shepherd’s Way',fork,[-200,-625],[-431,-570],inn);
  road('pass','Cairn Tor',inn,[-865,-805],[-1060,-930],[-1530,-945],[-1620,-1010],[-1540,-1070],[-1020,-1090],[-930,-1150],[-1030,-1210],[-1530,-1260],[-1590,-1325],[-1490,-1400],[-1010,-1430],[-945,-1500],[-1050,-1550],summit);
  road('pass','Heather Ridge',summit,[-935,-1670],[-610,-1530],[-380,-1595],[-220,-1420],[-295,-1190],[-100,-955],fork);
  road('main','Darran Link',fork,[290,-660],[465,-820],quay);
  road('bridge','Queen’s Viaduct',quay,strand);
  road('country','Loch North',quay,[656,-1245],[848,-1475],[1230,-1550],[1550,-1430],[1695,-1220],strand);
  const beach=[1200,-354],eastFork=[700,20];
  road('main','Shore Road',quay,[675,-625],[875,-442],beach);
  road('main','Loch South',beach,[1510,-465],[1670,-690],strand);
  road('country','Fisher Lane',beach,[959,-240],eastFork);
  road('main','Old Ferry Road',east,[457,8],eastFork,[865,230],birch);
  road('country','Easter Brae',beach,[1490,-120],[1610,207],[1490,413],birch);
  road('main','Westgate',west,[-177,-236],[-243,-399],[-374,-421],[-580,-162],[-700,0]);
  road('country','Drovers Lane',inn,[-970,-620],[-1075,-471],[-1000,-300]);
  // A compact grid with a clockwise roundabout and four genuine entrances.
  for(const x of [-1300,-1150,-1000,-850,-700]){
    for(const z of [-300,-150,0])road('town','Market Street',[x,z],[x,z===0?(x===-1000?194:220):z+150]);
  }
  for(const z of [-300,-150,0,220])for(let x=-1300;x< -700;x+=150){
    road('town','High Street',[z===220&&x===-1000?-974:x,z],[z===220&&x===-1150?-1026:x+150,z]);
  }
  for(let i=0;i<4;i++){
    const q=[];
    for(let j=0;j<=6;j++){
      const a=(i*6+j)*Math.PI/12;
      q.push([Math.round(circle[0]+26*Math.sin(a)),Math.round(circle[1]-26*Math.cos(a))]);
    }
    road('circle','Market Cross',...q);
  }
  road('main','Southgate',[-1000,246],mill);
  const croft=[30,475];
  road('country','Mill Lane',mill,[-700,554],[-364,442],croft,[510,565],birch);
  road('main','Vale Road',south,[105,324],croft);
  const circuit=[-1010,1240],pine=[1000,1130],meadow=[22,1360];
  road('country','Braeside Lane',[-1300,220],[-1670,350],[-1730,800]);
  road('main','East Station',birch,[1470,600],[1730,800]);
  for(const cx of flyovers){
    const link=cx<0?mill:birch;
    road('over','A82 Crossing',link,[cx,620],[cx,800],[cx,980],cx<0?circuit:pine);
    for(const sign of [-1,1]){
      // One way in each direction. The northern carriageway travels east.
      for(const lateral of [-1,1]){
        const nodes=[[cx+lateral*310,800+sign*5.4],[cx+lateral*199,800+sign*18],[cx+lateral*104,800+sign*104],[cx,800+sign*180]];
        road('ramp','A82 Slip',...(sign!==lateral?nodes.reverse():nodes));
      }
    }
  }
  for(const d of [-1,1]){
    const lane=[[-1730,800],...[-1570,-1310,-690,-340,0,340,690,1310,1570].map(x=>[x,800+d*5.4+(Math.abs(x)<600?Math.cos(x/700*Math.PI)*14+14:0)]),[1730,800]];
    // Keep ramp joints tangent to both carriageways.
    lane.splice(4,0,[-545,800+d*5.4+2.8]);lane.splice(8,0,[545,800+d*5.4+2.8]);
    road('motorway','A82',...(d===1?lane.reverse():lane));
  }
  road('main','Raceway Drive',[-1730,800],[-1620,1060],[-1270,1120],circuit);
  road('race','Braeside Circuit',circuit,[-580,1220],[-385,1330],[-465,1485],[-707,1390],[-850,1510],[-682,1640],[-877,1740],[-1540,1720],[-1660,1540],[-1550,1290],[-1440,1460],[-1165,1525],[-1235,1320],circuit);
  road('country','South Downs',circuit,[-650,1080],[-238,1160],meadow,[433,1260],pine);
  road('gravel','Rowan Rally',pine,[1160,1210],[1310,1095],[1580,1140],[1730,1350],[1510,1430],[1590,1670],[1315,1750],[1140,1530],[990,1610],[855,1410],[725,1530],[565,1380],[370,1610],meadow);
  road('dirt','Birch Trail',[1730,800],[1650,964],[1300,1020],pine);
  // Access through the existing Westford apron. These graph links reuse its pavement.
  road('access','Westford',join(-220,42),[-264,42],[-265,26],[-265,8],[-312,8],[-317,211]);
  yard('garage',-925,-72,107,97);
  yard('drift',-1225,108,114,145);
  yard('lookout',-1260,-1650,83,72);
  yard('shore',1200,-304,90,90);
  road('town','Motor Court',green,[-925,-72]);
  road('town','Exchange Lane',[-1150,0],[-1225,108]);
  road('country','Viewpoint',summit,[-1260,-1650]);
  road('country','Beach Lane',beach,[1200,-304]);
  place('loop','Glenmere','Lakeside loop',0,0);
  place('skidpad','Westford','Skidpad & testing',-265,26);
  place('drag','Westford Strip','400 m drag',-317,211);
  place('highstreet','Briarwick High Street','Clock tower and market square',-1118,-150);
  place('garage','Briarwick Motors','Town garage',-925,-72);
  place('drift','Old Exchange','Drift yard',-1225,108);
  place('lookout','Cairn Tor','Summit overlook',-1260,-1650);
  place('shore','Darran Beach','Scenic parking',1200,-304);
  place('bridge','Queen’s Viaduct','Lake crossing',655,-970);
  place('motorway','A82 Eastbound','Expressway',-1520,794.6);
  place('circuit','Braeside','Racing circuit',-965,1240,'race');
  place('rally','Rowan Forest','Gravel stage',1040,1160,'gravel');
});
defineMap({
  ground(x,z){
    const base=valleyHeight(x,z);
    return bankTiles.has(tileKey(x,z))?base+camber(x,z):base;
  },
  deck:viaduct,unsafe:outside,contact:tyreContact,forest:woodland,district:placeName,nearRoad:loopDistance,
  startHeight:p=>p.deckY??(p.line&&['bridge','over'].includes(p.line.kind)?18:ground(p.x,p.z)),
  exposed:w=>w.y>46||Math.abs(w.z+970)<5&&w.x>628&&w.x<1710,
  // Glenmere is one closed loop, joined to the graph where other roads meet it.
  finishRoads(){
    loops.push(loopRoad);
    for(let i=0;i<track.pts.length;i++){
      const p=track.pts[i];p.i=i;p.line=loopRoad;
      if(hubs.has(pointId(p.x,p.z))||!i)p.node=node(p.x,p.z);
    }
    {
      let start=0;
      for(let i=1;i<=track.pts.length;i++){
        const q=track.pts[i%track.pts.length];
        if(!q.node)continue;
        const path=track.pts.slice(start,i);
        path.push(i===track.pts.length?{...q,s:track.length}:q);
        connect(path[0].node,q.node,path,false);start=i;
      }
    }
  },
  verge:p=>p.line.kind==='ramp'?Math.min(-p.line.width,slipOffset(p.z)-1.53):-p.line.width,
  // Along the tangential slip lanes the road surfaces overlap well before the
  // graph node. Hold a staggered outside path until joining.
  slip:p=>p.line.kind==='ramp'?slipOffset(p.z):0,
  civil:line=>!['race','dirt','gravel','access'].includes(line.kind)&&!['Motor Court','Exchange Lane','Viewpoint','Beach Lane'].includes(line.name),
  signal:(n,line)=>line.kind==='town'&&n.z===-150&&[-1150,-1000,-850].includes(n.x),
  laneHeight:(car,x,z)=>deck(x,z,['over','bridge'].includes(car.lane.line.kind)?18:10)+.065,
  outlines:()=>[...routes,loopRoad],
  waters:[{x:131,z:-12,level:lakeLevel,w:235,d:290,nx:100,nz:120},
    ...lakes.map(l=>({x:l.x,z:l.z,level:l.level,w:l.rx*2.32,d:l.rz*2.32,nx:120,nz:140}))],
  ambience:(x,z)=>({woods:woodland(x,z),town:placeName(x,z)==='Briarwick',
    lake:Math.min(Math.abs(shore(x,z)-1)*100,Math.abs(lakeRadius(x,z)-1)*390)}),
  // What the map screen draws below the roads.
  shores:[{x:131,z:-12,rx:92,rz:123,radius:shore},{...loch,radius:lakeRadius}],
  yards:Object.values(grounds).map(b=>({...b,loose:b===grounds.gravel})),
  relief:(x,z,height)=>height>50?[85,98,95]:woodland(x,z)?[33,65,61]:placeName(x,z)==='Briarwick'?[75,86,89]:[52,82,71],
  labels:[[-1040,-1150,'CAIRN TOR'],[-1040,65,'BRIARWICK'],[1185,-795,'LOCH DARRAN'],[1180,1470,'ROWAN FOREST'],[-1050,1550,'BRAESIDE'],[146,292,'GLENMERE'],[0,950,'A82']],
  // Only the viaducts pass over the A82. A route starts on the deck a car is on.
  onLevel:(line,car)=>line.kind!=='over'||car.y>14||Math.abs(car.z-800)>46,
  seed:valley.seed,dealerName:'Briarwick',garageName:'Briarwick Motors'
});

