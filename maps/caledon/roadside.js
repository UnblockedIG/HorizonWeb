// Place roadside furniture in route-relative coordinates. Leave the Westford
// junction, sight lines and racing surface clear on both sides of each bend.
function furniture(){
  const random=seeded(420),pts=track.pts;
  const lumber=[],rock=[],metal=[],lamps=[],masonry=[],roofs=[],doors=[],details=[];
  const along=(i,s)=>{
    const p=pts[(i+pts.length)%pts.length];
    const x=p.x+s*Math.cos(p.a),z=p.z+s*Math.sin(p.a);
    return new V(x,ground(x,z),z);
  };
  const clear=(x,z,r)=>roadDist(x,z)>r&&!testArea(x,z,4)&&!nearHouse(x,z)&&ground(x,z)>lakeLevel+.6;
  function beam(a,b,w,h,color,items){
    const d=a.distanceTo(b);
    items.push([(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,w,h,d+.025,
      Math.atan2(b.x-a.x,b.z-a.z),color,-Math.asin((b.y-a.y)/d)]);
  }
  // Dry stone field boundaries, including irregular upright coping stones.
  for(const [start,end,side] of [[5,94,-1],[256,385,-1],[755,838,1],[1270,1355,1],[1650,1745,-1]]){
    for(let i=start;i<end;i++){
      const a=along(i,7.4*side),b=along(i+1,7.4*side);
      if(!clear(a.x,a.z,6))continue;
      insert(barriers,{x:a.x,z:a.z,r:.21},4);
      for(let row=0;row<4;row++){
        const v=.074+row*.214;
        const l=a.clone().lerp(b,row%2?.24:0),r=b.clone().lerp(along(i+2,7.4*side),row%2?.24:0);
        l.y+=v;r.y+=v;
        const middle=l.clone().lerp(r,.34+random()*.35);
        for(const [start,end] of [[l,middle],[middle,r]]){
          const shade=new T.Color(0x99917d).multiplyScalar(.46+random()*.64);
          beam(start,end,.48-row*.042+random()*.075,.194+random()*.039,shade,masonry);
        }
      }
      for(let j=0;j<4;j++){
        const v=a.clone().lerp(b,j/4);
        masonry.push([v.x,v.y+.93,v.z,.335,.294+random()*.16,.24,-pts[i].a,0x827d6f,random()*.33]);
      }
    }
  }
  // Armco and reflectors on the exposed approaches.
  for(const [start,end] of [[456,546],[875,969],[1360,1446]]){
    for(let i=start;i<end;i+=3){
      const a=along(i,-5.83),b=along(i+3,-5.83);
      if(!clear(a.x,a.z,5.15))continue;
      for(let j=0;j<3;j++)insert(barriers,{x:mix(a.x,b.x,j/3),z:mix(a.z,b.z,j/3),r:.085},4);
      metal.push([a.x,a.y+.376,a.z,.125,.86,.148,-pts[i].a,0x81878a]);
      a.y+=.592;b.y+=.592;
      beam(a,b,.078,.23,0x777e82,metal);
      a.y+=.124;b.y+=.124;beam(a,b,.12,.05,0xbac0bf,metal);
      if(i%2===0)lamps.push([a.x,a.y+.1,a.z,.13,.128,.096,-pts[i].a,0xe98f4c]);
    }
  }
  // Shared atlas of British triangular bend warnings.
  const atlas=tex(512,(c,n)=>{
    for(let i=0;i<4;i++){
      const x=i%2*256,y=Math.floor(i/2)*256;
      c.save();c.translate(x,y);
      c.beginPath();c.moveTo(128,19);c.lineTo(243,230);c.lineTo(13,230);c.closePath();
      c.fillStyle='#fbf9eb';c.fill();c.lineWidth=19;c.lineJoin='round';c.strokeStyle='#bf2522';c.stroke();
      c.strokeStyle='#1a2124';c.lineWidth=21;c.lineCap='round';c.beginPath();
      if(i%2)c.translate(256,0),c.scale(-1,1);
      c.moveTo(117,193);c.bezierCurveTo(117,125,186,148,112,85);c.stroke();
      if(i>=2){c.beginPath();c.moveTo(86,150);c.lineTo(155,150);c.stroke()}
      c.restore();
    }
  },false);
  const faces=[];
  for(const i of [32,125,270,409,577,741,864,1096,1259,1375,1498,1610,1721]){
    const a=along(i,-5.84);
    if(!clear(a.x,a.z,5.1))continue;
    const heading=-pts[i].a;
    metal.push([a.x,a.y+.95,a.z,.074,2,.074,heading,0x73797a]);
    const geo=new T.PlaneGeometry(1.29,1.29);
    const uv=geo.attributes.uv,turn=Math.sin(pts[i+30].a-pts[i].a)>0?0:1;
    for(let j=0;j<4;j++)uv.setXY(j,.5*(turn+uv.getX(j)),.5*(1+uv.getY(j)));
    const sign=mesh(scene,geo,signMaterial(),a.x,a.y+1.99,a.z);
    sign.rotation.y=heading;faces.push(sign);
  }
  function signMaterial(){return faces[0]?.material||diffuse(0xffffff,{map:atlas,side:T.DoubleSide,alphaTest:.52})}
  combineParts(scene,faces);
  // Telephone runs across fields. Lines sag slightly between poles.
  for(const [start,end] of [[58,344],[570,892],[1260,1535]]){
    let last;
    for(let i=start;i<end;i+=29){
      const v=along(i,-10.6);
      if(!clear(v.x,v.z,8)){last=null;continue}
      lumber.push([v.x,v.y+3.73,v.z,.19,7.48,.19,0,0x58452f]);
      lumber.push([v.x,v.y+7.11,v.z,1.67,.138,.156,-pts[i].a,0x695443]);
      const cables=[];
      for(const r of [-.676,.676]){
        const post=along(i,-10.6+r);post.y=v.y+7.33;
        metal.push([post.x,post.y-.086,post.z,.097,.25,.097,0,0x4a504d]);
        if(last){
          let a=last[cables.length];
          for(let j=1;j<=5;j++){
            const b=last[cables.length].clone().lerp(post,j/5);
            b.y-=Math.sin(j*Math.PI/5)*.75;
            beam(a,b,.032,.032,0x363433,lumber);a=b;
          }
        }
        cables.push(post);
      }
      last=cables;
    }
  }
  for(const i of [231,254,277,571,595,619,642,781,803,828,1244,1267,1290]){
    const a=along(i,-6.16),b=along(i,-4.68);
    if(!clear(a.x,a.z,5.55))continue;
    metal.push([a.x,a.y+3.04,a.z,.117,6.19,.116,0,0x455052]);
    a.y+=6.04;b.y=a.y+.45;beam(a,b,.101,.119,0x60666a,metal);
    metal.push([b.x,b.y,b.z,.927,.176,.41,-pts[i].a,0x383f43]);
    lamps.push([b.x,b.y-.109,b.z,.795,.062,.35,-pts[i].a,0xffdfa2]);
  }
  for(const [x,z] of farms){
    const y=ground(x,z);
    lumber.push([x,y+1.86,z,13,6.32,7.5,0,0x724430]);
    for(const s of [-1,1]){
      roofs.push([x,y+6.08,z+s*2,13.85,.24,4.66,0,0x343c41,s*.463]);
      doors.push([x,y+2.11,z+s*3.8,4.5,4.42,.15,0,0x453528]);
      for(let j=-6;j<=6;j++)details.push([x+j,y+2.56,z+s*3.77,.054,5,.08,0,0x563324]);
    }
    for(const dx of [-4,0,4])insert(barriers,{x:x+dx,z,r:3.74},7);
  }
  for(let i=0;i<1120;i++){
    const angle=random()*tau,f=.94+random()*.31;
    const x=131+Math.cos(angle)*f*93,z=-12+Math.sin(angle)*f*123,y=ground(x,z);
    if(y<lakeLevel-.2||roadDist(x,z)<8)continue;
    const size=.15+random()**3*1.2;
    rock.push([x,y,z,size,size*.65,size*.93,random()*tau,new T.Color(0x858479).multiplyScalar(.4+random()*.53),random()]);
  }
  batch(cubeGeo,timber,lumber.concat(doors,details),true);
  batch(cubeGeo,metalFinish,metal,true);
  batch(cubeGeo,roofFinish,roofs,true);
  batch(cubeGeo,unlit(0xffffff),lamps);
  spatialBatches(cubeGeo,stoneFinish(false),masonry,105);
  batch(new T.IcosahedronGeometry(1,0),outcrop,rock);
}
furniture();
