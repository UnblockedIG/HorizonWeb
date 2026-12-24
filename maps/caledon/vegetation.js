function scenery(){
  const foliage=[[],[]],shrubs=[],posts=[],markers=[],reflectors=[],trunks=[];
  const colors=[0x7d8b41,0xa3a45b,0xc69a58,0xb28341,0xa36a36,0x87964c,0xaaa15a];
  const choose=xs=>xs[Math.floor(rand()*xs.length)];
  function tree(x,z,pine,h){
    const y=ground(x,z),w=h*(pine?.54:.94),a=rand()*tau;
    const color=pine?choose([0x527450,0x425d45,0x587048,0x566649]):choose(colors);
    if(testArea(x,z,4)||nearHouse(x,z))return;
    const list=foliage[+pine];
    for(const offset of [0,1.57])list.push([x,y+h*.49,z,w,h,1,a+offset,color]);
    if(h>4){
      insert(barriers,{x,z,r:.16},4);
      trunks.push([x,y+.165*h,z,.022*h,.34*h,.022*h,a]);
    }
  }
  for(let i=0;i<4900;i++){
    const x=rand()*764-382,z=rand()*730-365;
    if(shore(x,z)<1.1||roadDist(x,z)<7.7||Math.hypot(x,z)<23)continue;
    if(x>-12 && x<176 && z<40 && z>-118)continue;
    const dense=crag(x,z)>.13||x<-190||z>175||z<-219||x>268;
    if(!dense&&rand()>.115)continue;
    tree(x,z,dense&&rand()<.71,5+rand()*10);
  }
  for(const [x,z,h] of [[-12,-21,11],[-17,-17,14],[-10,-36,9],[10,-50,10],[14,-66,10],[15,18,12],[18,19,11],[-17,11,9]])tree(x,z,false,h);
  const plane=new T.PlaneGeometry();
  for(let i=0;i<2;i++){
    groves.push(...spatialBatches(plane,treeMaterials[i],foliage[i],256));
  }
  spatialBatches(new T.CylinderGeometry(.34,.54,1,5,1,true),scanned(std(0x584434,.98),"pine_bark",{gain:.82,strength:.64}),trunks,256);
  function post(x,z,w,h,d,a,y,pitch=0){
    posts.push([x,y,z,w,h,d,a,0x897056,pitch]);
  }
  const pts=track.pts;
  for(let i=0;i<pts.length;i+=4){
    const p=pts[i],q=pts[(i+4)%pts.length];
    const edge=(p,r)=>[p.x+r*Math.cos(p.a),p.z+r*Math.sin(p.a)];
    const side=i>560&&i<1300?-1:1;
    if(!spans.has(key(p.x,p.z))&&!testArea(p.x,p.z,6)&&(i<150||Math.sin(i*.022)>.18||i>pts.length-85)){
      const [x,z]=edge(p,6.45*side),[x1,z1]=edge(q,6.45*side);
      const y=ground(x,z),y1=ground(x1,z1),len=Math.hypot(x1-x,z1-z);
      post(x,z,.16,1.16,.17,-p.a,y+.52);
      for(const dh of [.42,.92])post((x+x1)/2,(z+z1)/2,.095,.126,len+.08,Math.atan2(x-x1,z-z1),dh+(y+y1)/2,Math.atan2(y1-y,len));
      insert(barriers,{x,z,r:.11},4);
    }
    if(!spans.has(key(p.x,p.z))&&i%32===0 && i>8 && !testArea(p.x,p.z,6)){
      for(const s of [-1,1]){
        const [x,z]=edge(p,5.38*s),y=ground(x,z);
        markers.push([x,y+.38,z,.12,.8,.13,-p.a]);
        reflectors.push([x,y+.659,z,.13,.146,.142,-p.a,s<0?0xfc4314:0x202126]);
      }
    }
    if(i%16===0&&i>152&&i<1660){
      const [x,z]=edge(p,-9*side);
      for(let j=0;j<8;j++){
        const px=x+rand()*5,pz=z+rand()*6;
        if(roadDist(px,pz)>6&&!testArea(px,pz,3))shrubs.push([px,ground(px,pz),pz,1.6,1+rand(),1.48,rand()*4,choose([0x7b8445,0x5b723c,0x80904b])]);
      }
    }
  }
  batch(cubeGeo,timber,posts,true);batch(cubeGeo,diffuse(0xfff8e1),markers,true);
  batch(cubeGeo,diffuse(0xffffff),reflectors);
  hedges(shrubs,nearHouse);
  const tufts=[];
  for(let i=0;i<21500;i++){
    const p=pts[Math.floor(rand()*pts.length)],d=(5.14+rand()**2*9)*(rand()<.5?-1:1);
    const x=p.x+d*Math.cos(p.a),z=p.z+d*Math.sin(p.a);
    const h=.14+rand()*.45;
    tufts.push([x,ground(x,z)+h*.26,z,.34+rand()*.48,h,1,rand()*3.14,choose([0x7f982e,0x7d8a36,0x938339])]);
  }
  groundPlants(tufts,trunks,(x,z)=>testArea(x,z,.7)||nearHouse(x,z)||ground(x,z)<lakeLevel+.1||roadDist(x,z)<5.23);
}
scenery();
