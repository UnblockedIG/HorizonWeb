// Shared rural and urban kit. Sign and storefront lettering share one atlas.
const signArt=tex(1024,(ctx,n)=>{
  const labels=['30','40','50','60','A82   EAST','A82   WEST','Briarwick','Cairn Tor','GLEN  &  CO','THE   STAG','BAKERY','POST OFFICE','BRIARWICK   MOTORS','BRAESIDE','ROWAN   RALLY','LOCH   DARRAN','STOP','GIVE WAY','MOSS   FUEL','FELL   MOTOR   COMPANY','HEATHER  CAFÉ','THE  BELL  INN','Briarwick   Central','MILL   END'];
  const tones=['#165589','#13538a','#115043','#10513d','#424e50','#60292a','#27544f','#972e2a','#202d36','#962c23','#305747','#1a5944','#b62326','#b62326','#176958','#152339','#446059','#542c22','#1f4345','#303c48'];
  labels.forEach((s,i)=>{
    ctx.save();ctx.translate((i%4)*256,Math.floor(i/4)*256);
    if(i===16||i===17){
      const stop=i===16,n=stop?8:3;
      ctx.beginPath();
      for(let j=0;j<n;j++){
        const a=tau*j/n+(stop?Math.PI/8:0);
        ctx.lineTo(128+Math.sin(a)*(stop?115:131),(stop?128:97)+Math.cos(a)*(stop?115:131));
      }
      ctx.closePath();ctx.fillStyle=stop?'#bf211c':'#fffef7';ctx.fill();
      ctx.strokeStyle=stop?'#fffaf2':'#cd2727';ctx.lineWidth=stop?7:18;ctx.stroke();
      ctx.textAlign='center';ctx.fillStyle=ctx.strokeStyle;ctx.font='bold 66px sans-serif';
      if(stop)ctx.fillText(s,128,152,194);
      else{ctx.fillStyle='#191b19';ctx.font='bold 32px sans-serif';ctx.fillText('GIVE',128,89);ctx.fillText('WAY',128,118)}
      ctx.restore();return;
    }
    if(i<4){
      ctx.fillStyle='#fcfbef';ctx.beginPath();ctx.arc(128,128,113,0,tau);ctx.fill();
      ctx.strokeStyle='#c92529';ctx.lineWidth=23;ctx.stroke();ctx.fillStyle='#131a1f';ctx.font='bold 121px sans-serif';
    }else{
      ctx.fillStyle=tones[i-4];ctx.fillRect(3,3,250,250);ctx.strokeStyle='#fdf6df';ctx.lineWidth=4;ctx.strokeRect(9,12,238,231);
      ctx.fillStyle='#fff9ea';ctx.scale(1,i<8?2.55:4.55);ctx.font='bold 35px sans-serif';
    }
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(s,128,i<4?133:i<8?52:29,217);ctx.restore();
  });
},false,1536);
const boardMat=std(0xf7faff,.48,.09,{map:signArt,alphaTest:.48,side:T.DoubleSide});
const housePalette=[0xa3a093,0xa56148,0xe4dfcd,0xb8a583,0x997058,0x8b5542];
const inPad=(x,z,m=0)=>pads.some(b=>insideArea(x,z,b,m));
function* populateTile(chunk){
  const x0=chunk.x,z0=chunk.z;
  const random=seeded((regionAt(x0,z0).seed^Math.imul(x0,54373)^Math.imul(z0,89821))>>>0);
  const pick=xs=>xs[Math.floor(random()*xs.length)];
  const pools=[],windows=[],facades=[],wood=[],steel=[],concrete=[],solid=[],stone=[],trim=[],lights=[],roofs=[],trees=[[],[]],grass=[],flowers=[],rocks=[],built=[];
  const board={pos:[],idx:[],uv:[]};
  const owns=(x,z)=>tileKey(x,z)===chunk.id;
  const boxAt=(x,y,z,w,h,d,color,a=0,array=solid)=>array.push([x,y,z,w,h,d,a,color]);
  const obstacle=(x,z,r,y=ground(x,z))=>chunk.obstacle(x,z,r,y);
  function sign(x,y,z,w,h,a,type){
    const k=board.pos.length/3;
    for(const dx of [-1,1])for(const dy of [-1,1]){
      board.pos.push(x+Math.cos(a)*dx*w*.5,y+h*dy*.5,z-Math.sin(a)*dx*w*.5);
      board.uv.push(((type%4)+.5+dx*.493)/4,(5-Math.floor(type/4)+.5+dy*.493)/6);
    }
    board.idx.push(k,k+2,k+1,k+1,k+2,k+3);
  }
  for(const lane of laneGraph.lanes){
    const p=lane.points.at(-1),type=lane.control;
    if(!owns(p.x,p.z)||!['signal','yield','merge','stop'].includes(type))continue;
    const c=Math.cos(p.a),s=Math.sin(p.a);
    const off=lane.line.width+1.07+lane.offset;
    const x=p.x-off*c,z=p.z-off*s,y=roadElevation({line:lane.line},x,z);
    if(type!=='signal'){
      boxAt(x,y+1.14,z,.081,2.3,.081,0x81817f);
      sign(x,y+2.34,z,1.04,1.04,-p.a,type==='stop'?16:17);
    }
    if(lane.line.kind!=='town')continue;
    obstacle(x,z,.09);
    const dashed=type==='yield';
    for(let i=0;i<(dashed?5:1);i++){
      const o=dashed?(i-2)*.84:0;
      boxAt(p.x+o*c,10.092,p.z+o*s,dashed?.55:4.18,.014,.22,0xf3efdd,-p.a,trim);
    }
    if(type==='signal'){
      for(const d of [1.15,3.35])for(let j=-4;j<=4;j++){
        const o=j*.45;
        boxAt(p.x+o*c+d*s,10.091,p.z+o*s-d*c,.14,.014,.14,0xeee9d4,-p.a,trim);
      }
    }
  }
  function wall(x,z,w,d,h,shop,side=1){
    const y=ground(x,z),hue=pick(housePalette);
    built.push({x,z,w,d});
    boxAt(x,y+h*.5-1,z,w,h+2,d,hue,0,shop?facades:stone);
    boxAt(x,y+h,z,w+.6,2.35,d+.7,pick([0x42404a,0x413f3c,0x58534f]),0,roofs);
    boxAt(x+w*.3,y+h+1.14,z+.6,1,3.3,.86,0x774539);
    const face=z+side*(d*.5+.11);
    for(let i=0;i<Math.floor(w/3);i++){
      const px=x+(i-(Math.floor(w/3)-1)/2)*2.82;
      for(let j=0;j<Math.floor(h/3);j++){
        const py=y+1.55+j*3;
        boxAt(px,py,face,1.57,1.94,.13,0xe8dfce,0,trim);
        boxAt(px,py,face+side*.09,1.28,1.69,.1,0x566678,0,(i+j+Math.floor(x))%3?trim:windows);
        boxAt(px,py+.27,face+side*.15,1.37,.08,.07,0xbdbfb6,0,trim);
      }
    }
    boxAt(x-w*.36,y+1.22,face+side*.27,1.32,2.46,.18,0x37454a);
    if(shop){
      const id=[8,20,11,9,10,21,8][Math.abs(Math.floor((x+1278)/17))%7];
      const tone=[0x39535a,0x623633,0x235249,0x9e332c,0x26464a,0x642d20][id<12?id-8:id-16];
      boxAt(x,y+1.53,face+side*.12,w-.08,3,.29,tone);
      boxAt(x,y+3,face,w+.1,.2,1.15,0x354248);
      sign(x,y+3.15,face+side*.65,w,.98,side>0?0:Math.PI,id);
      boxAt(x+w*.09,y+1.47,face+side*.22,w*.63,2.32,.29,0x8197a6,0,windows);
      for(let j=-2;j<=2;j++)boxAt(x+w*.09+j*w*.156,y+1.49,face+side*.41,.11,2.43,.12,tone,0,trim);
      for(const h of [.41,2.07])boxAt(x+w*.09,y+h,face+side*.42,w*.65,.1,.12,0xdad0ad,0,trim);
      boxAt(x-w*.36,y+1.34,face+side*.34,1.28,2.5,.19,0x182628,0,trim);
      boxAt(x-w*.36,y+1.61,face+side*.45,.96,1.48,.05,0x566770,0,trim);
      for(let j=-1;j<=1;j++){
        boxAt(x+j*w*.466,y+1.63,face+side*.35,.24,3.09,.31,tone,0,trim);
        boxAt(x+j*w*.466,y+.35,face+side*.35,.42,.61,.47,0xaaa08c,0,trim);
      }
      if([10,20,21].includes(id))for(let j=-8;j<=8;j++){
        const colour=j%2?tone:0xe5ddc5;
        trim.push([x+j*w/18,y+2.58,face+side*1.06,w/18+.01,.079,1.46,0,colour,.18*side]);
        boxAt(x+j*w/18,y+2.34,face+side*1.76,w/18+.01,.27,.06,colour,0,trim);
      }
    }else{
      boxAt(x-w*.36,y+2.46,face+side*.48,2.1,.24,1.36,0x424244,0,trim);
      for(const j of [-1,1])boxAt(x-w*.36+j*.83,y+1.16,face+side*.81,.14,2.4,.14,0xede5d3,0,trim);
    }
    if(x< -670&&z<270&&z> -335){
      boxAt(x,y+h-.21,face,w+.24,.28,.39,0xe2d9bd,0,trim);
      boxAt(x,y+.24,face,w,.48,.39,0x736d64,0,trim);
      for(const j of [-1,1]){
        boxAt(x+j*(w/2-.18),y+h*.5,face,.32,h,.25,0xb6aa96,0,trim);
        boxAt(x+w*.3+j*.28,y+h+3,z+.6,.26,.78,.28,0xb56b48,0,trim);
      }
      for(const end of [-1,1])for(let k=0;k<2;k++)for(let j=0;j<2;j++){
        boxAt(x+end*(w/2+.04),y+1.63+j*3,z-2.6+5.2*k, .14,1.94,1.45,0xd7cdbd,0,trim);
        boxAt(x+end*(w/2+.13),y+1.63+j*3,z-2.6+5.2*k,.09,1.66,1.19,0x33414b,0,trim);
      }
    }
    for(let dx=-w*.5+2;dx<=w*.5;dx+=3.2)for(const s of [-1,1])obstacle(x+dx,z+s*(d/2-1.95),2.02,y);
  }
  if(x0>=-1600&&x0<=-600&&z0>=-400&&z0<=200){
    for(const z of [-300,-150,0,220])for(const side of [-1,1])for(let k=0;k<4;k++){
      if(!k)yield;
      const block=-1300+150*k;
      for(let j=0;j<7;j++){
        const x=block+22+17*j,v=z-side*16;
        if(!owns(x,v)||inPad(x,v,18)||roadDist(x,v)<11||Math.hypot(x+1000,v-220)<45)continue;
        if(Math.abs(x+925)<51&&Math.abs(v+106)<32)continue;
        if(z===-150&&((k>=2&&side===1)||(k===1&&side===-1&&j>=1&&j<=5)))continue;
        const terrace=z===-300||z===-150||z===0;
        if(!terrace&&j===3)continue;
        wall(x,v,terrace?16.97:12+random()*3,11,6.4+(terrace&&(k+j)%3!==0?3:0),z===0||z===-150,side);
        boxAt(x,10.04,z-side*8.82,17,.16,4.21,0xb2aaa0,0,concrete);
      }
    }
  }
  yield;
  furnishTown({owns,boxAt,sign,wall,obstacle,wood,concrete,trim,windows,steel,stone,trees,built,roofs});
  yield;
  if(owns(-925,-106)){
    const y=ground(-925,-106);
    boxAt(-925,y+3.6,-106,56,7.2,17,0x686c71,0,concrete);
    boxAt(-925,y+7.3,-106,57,.49,18,0x20272e);
    boxAt(-925,y+5.65,-97.12,56,.31,.82,0xff6526);
    sign(-925,y+7.53,-96.96,26,3.6,0,12);
    for(let i=-2;i<=2;i++){
      const x=-925+i*10.7;
      boxAt(x,y+2.5,-97.35,8.75,5,.32,0x45505a,0,steel);
      for(let j=0;j<12;j++)boxAt(x,y+.22+j*.414,-97.14,8.6,.065,.09,0x737778,0,trim);
      for(let j=-2;j<=2;j++)boxAt(x+j*1.52,y+3.6,-97.05,1.28,.72,.09,0x9ba8ac);
      for(const s of [-1,1])obstacle(x+s*2.65,-100.45,3.1);
    }
  }
  if(owns(-1000,220)){
    const h=ground(-1000,220);
    for(let i=0;i<32;i++){
      const a=i*tau/32,x=-1000+20*Math.sin(a),z=220+20*Math.cos(a);
      boxAt(x,h+.18,z,4.1,.38,1.2,0xbcb9af,a);
      obstacle(x,z,1.55);
    }
    boxAt(-1000,h+4,220,2.8,8,2.8,0x998879);
    boxAt(-1000,h+8,220,4,.6,4,0x574d47);
    obstacle(-1000,220,2);
  }
  for(const pad of pads)if(owns(pad.x,pad.z)){
    for(let i=0;i<Math.floor(pad.d/3)-2;i++){
      const x=pad.x+pad.w/2-4,z=pad.z-pad.d/2+4+i*3;
      boxAt(x,ground(x,z)+.092,z,6,.017,.11,0xe7dfcd);
    }
  }
  function rail(p,q,o,h,w,thickness,color,items=solid){
    const [x,z]=atSide(p,o),[u,v]=atSide(q,o);
    const y=roadElevation(p,x,z)+h,b=roadElevation(q,u,v)+h;
    const len=Math.hypot(x-u,y-b,z-v);
    items.push([(x+u)/2,(y+b)/2,(z+v)/2,w,thickness,len+.03,Math.atan2(u-x,v-z),color,-Math.asin((b-y)/len)]);
  }
  let row=0;
  for(const p of roadsByTile.get(chunk.id)||[]){
    if(++row%24===0)yield;
    const {width:w,kind:k,pts}=p.line,q=pts[p.i+1];
    if(k==='bridge'&&Math.min(p.s,pts.at(-1).s-p.s)<18)continue;
    if(k==='access'||k==='circle'||atJunction(p,9)||inPad(p.x,p.z,3))continue;
    const fly=k==='over'&&Math.abs(p.z-800)<46,cross=k==='bridge'||fly,motor=k==='motorway';
    if(cross)rail(p,q,0,-.49,w*2+.83,1,0x777771);
    if(k==='bridge'&&p.i%16===0)for(const s of [-1,1])boxAt(p.x,7,p.z+s*3.6,2.5,15,1.62,0x92887a,0,concrete);
    if(fly&&Math.abs(Math.abs(p.z-800)-18)<1.3)boxAt(p.x,13,p.z,9,7,1.7,0x8d847d);
    for(const s of [-1,1]){
      const o=(w+.42)*s,[x,z]=atSide(p,o),y=roadElevation(p,x,z);
      if(!cross&&roadDist(x,z)<4.57)continue;
      if(cross||motor&&s===1&&p.s>130&&p.s<pts.at(-1).s-130||k==='pass'&&s===-1||k==='race'&&s===1){
        rail(p,q,o,.64,.17,.32,0x9ba1a1,steel);
        boxAt(x,y+.39,z,.126,.79,.156,0x535d63,-p.angle,trim);
        if(p.i%5===0)boxAt(x,y+.86,z,.2,.132,.21,0xf3c24f,0,lights);
        obstacle(x,z,.16,y);
        const [u,v]=atSide(q,o);
        obstacle((x+u)/2,(z+v)/2,.14,y);
      }else if((k==='country'||k==='main')&&s===1&&Math.sin(p.s/95)>.1){
        const stoneWall=Math.sin(p.s/140)>0,off=(w+2.9)*s,[u,v]=atSide(p,off);
        if(roadDist(u,v)<6.2||inPad(u,v,1))continue;
        if(stoneWall){
          rail(p,q,off,.42,.49,.91,pick([0x89867a,0x9e9581,0x888079]),stone);
          rail(p,q,off,.93,.53,.13,0x706c62,trim);
        }else{
          boxAt(u,ground(u,v)+.55,v,.18,1.2,.18,0x70543a,0,wood);
          for(const h of [.44,.97])rail(p,q,off,h,.096,.14,0x9b7956,wood);
        }
        obstacle(u,v,.16);
      }
    }
    if(k==='town'&&p.i%10===5){
      const [x,z]=atSide(p,-6.21),y=ground(x,z);
      if(roadDist(x,z)>5.48&&!inPad(x,z,2)){
        pools.push([x+3*Math.cos(p.angle),y+.154,z+3*Math.sin(p.angle),12,18,1,-p.angle,0xffd397,-Math.PI/2]);
        boxAt(x,y+3,z,.152,6,.152,0x56616b,0,steel);
        boxAt(x,y+6,z,2.3,.125,.14,0x56616b,-p.angle,steel);
        boxAt(x,y+5.9,z,.96,.16,.61,0xffedb9,0,lights);
      }
    }
    if(k==='country'&&p.i%14===0){
      const [x,z]=atSide(p,-9);
      if(roadDist(x,z)>7)boxAt(x,ground(x,z)+3.35,z,.26,6.8,.26,0x694e37);
    }
    if((k==='town'&&p.i===6)||(p.i%110===18&&['pass','country','main','motorway','race','gravel','bridge'].includes(k))){
      const o=-w-(motor?3.48:1.07),[x,z]=atSide(p,o),y=ground(x,z);
      if(roadDist(x,z)<4.8||inPad(x,z,2))continue;
      const type=({town:0,pass:1,country:2,main:3,motorway:p.dx>0?4:5,race:13,gravel:14,bridge:15})[k];
      const large=type>=4;
      boxAt(x,y+1.51,z,.114,3.11,.114,0x686b6e);
      sign(x,y+(large?3.13:2.4),z,large?5:1.36,large?1.65:1.36,-p.angle,type);
    }
  }
  if(!chunk.core){
    const city=district(x0+100,z0+100)==='Briarwick',woods=forest(x0+100,z0+100);
    if(!city&&!woods&&built.length===0&&random()<.41){
      const x=x0+50+random()*100,z=z0+50+random()*100;
      if(ground(x,z)>8&&ground(x,z)<25&&roadDist(x,z)>15&&!inPad(x,z,25)){
        wall(x,z,13,9,6.1,false);
        if(roadDist(x+24,z)>16){
          boxAt(x+24,ground(x+24,z)+1.9,z,16,6.2,11,0x975846,0,wood);
          boxAt(x+24,ground(x+24,z)+5,z,17,3,12,0x424348,0,roofs);
          built.push({x:x+24,z,w:16,d:11});
          for(const offset of [-5,0,5])obstacle(x+24+offset,z,4.18);
        }
      }
    }
    const excluded=(x,z)=>city&&[-300,-150,0,220].some(v=>Math.abs(z-v)<25)||inPad(x,z,3)||roadDist(x,z)<6.8||
      built.some(b=>insideArea(x,z,b,3))||Math.abs(x+925)<36&&Math.abs(z+106)<19;
    for(let i=0;i<(city?30:woods?492:151);i++){
      if(i%48===0)yield;
      const x=x0+random()*200,z=z0+random()*200;
      if(excluded(x,z))continue;
      const y=ground(x,z),d=district(x,z);
      const shoreRock=d==='Loch Darran'&&y<8.5,high=y>56;
      if(y<6.15&&d==='Loch Darran')continue;
      if(shoreRock||high&&random()<.62){
        const r=Math.min(.7+random()**2*(high?5.2:1.6),roadDist(x,z)-5);
        rocks.push([x,y,z,r,r*.68,r*.94,random()*tau,pick([0x686761,0x878273,0x9b9788]),random()]);
        if(r>1.4)obstacle(x,z,r*.72,y);
        continue;
      }
      if(!woods&&!city&&fieldNoise(x*.014,z*.014)<.54&&random()>.075)continue;
      const pine=+(random()<(woods||high?.82:.13));
      const h=(woods?9:5)+random()*10,a=random()*tau;
      const shade=pine?pick([0x405444,0x415a45,0x64733f]):pick([0x819147,0xa29045,0xa46a31,0x84924c]);
      for(const t of [a,a+1.571])trees[pine].push([x,y+h*.49,z,h*(pine?.56:.93),h,1,t,shade]);
      chunk.obstacle(x,z,.18,y,true);
    }
    for(let i=0;i<(woods?680:240);i++){
      if(i%64===0)yield;
      const x=x0+random()*200,z=z0+random()*200;
      if(excluded(x,z)||ground(x,z)<6.3)continue;
      const h=random()*.51+.22;
      grass.push([x,ground(x,z)+h*.41,z,1.37,h,1,random()*tau,woods?0x5a6738:0x92974c]);
    }
    for(const p of roadsByTile.get(chunk.id)||[]){
      if(++row%12===0)yield;
      for(let j=0;j<9;j++){
        const [x,z]=atSide(p,(p.line.width+1.1+random()*5)*(random()<.5?-1:1));
        if(excluded(x,z)||p.line.kind==='town'||p.line.kind==='bridge'||inPad(x,z,2))continue;
        const h=.18+random()*.44;
        (random()>.83?flowers:grass).push([x,ground(x,z)+h*.44,z,.86,h,1,random()*tau,random()>.8?0xd9c789:0x88904b]);
      }
    }
  }
  yield;
  if(board.idx.length)chunk.addGeometry(geometry(board.pos,board.idx,board.uv),boardMat);
  chunk.batch(plantPlane,lightPool,pools,false,360);
  chunk.batch(cubeGeo,inhabited,windows,false,380);
  chunk.batch(cubeGeo,roadsideMat,solid,true);
  chunk.batch(cubeGeo,brickFinish,facades,true);
  chunk.batch(cubeGeo,timber,wood,true);
  chunk.batch(cubeGeo,metalFinish,steel,true);
  chunk.batch(cubeGeo,castConcrete,concrete,true);
  chunk.batch(cubeGeo,sharedStone,stone,true);
  chunk.batch(cubeGeo,roadsideMat,trim,false,340);
  chunk.batch(cubeGeo,brightTrim,lights,false,455);
  chunk.batch(roofShape,roofFinish,roofs,true);
  chunk.batch(rockShape,outcrop,rocks);
  for(let i=0;i<2;i++){
    const cards=trees[i];
    const layers=cards.filter((_,j)=>!(j%2)).concat(cards.filter((_,j)=>j%2));
    chunk.batch(plantPlane,treeMaterials[i],layers,true,0,'trees');
  }
  chunk.batch(plantPlane,meadowMat,grass,false,220,true);
  chunk.batch(plantPlane,flowerMat,flowers,false,210,true);
}
defineMap({populate:populateTile});
