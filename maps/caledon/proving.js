function buildGrounds(){
  const asphalt=scanned(surfaceUV(std(0xe5e7ec,.93,.03,{map:grain(96,88,48000)}),"uv*2.25"),"asphalt_02",{road:true,strength:.34,gain:.91});
  const stone=scanned(surfaceUV(std(0xe7bf8c,.93,0,{map:grain(170,161,125000)}),"uv*3.5"),"gravel_road",{road:true,gain:1.42});
  const stripe=[],cones=[],rubberFeet=[],tape=[],rail=[],pillars=[];
  for(const [key,b] of Object.entries(grounds)){
    const n=key==='access'?12:1;
    const pavement=grid(n,n,(i,j)=>{
      const x=b.x+(i/n-.5)*b.w,z=b.z+(j/n-.5)*b.d;
      return [x,ground(x,z)+.061,z,x/8,z/8];
    });
    mesh(scene,pavement,key==="gravel"?stone:key==="strip"?circuitFinish:asphalt);
  }
  function line(x,z,w,d,color=0xefece3,a=0){
    stripe.push([x,7.064,z,w,.004,d,a,color]);
  }
  function cone(x,z){
    rubberFeet.push([x,7.095,z,.394,.065,.394]);
    cones.push([x,7.391,z,.177,.593,.177]);
    tape.push([x,7.42,z,.102,.107,.102]);
  }
  for(const r of [11,23,32]){
    for(let i=0;i<128;i++){
      if(r===23&&i%4>1)continue;
      const a=tau*i/128;
      line(-265+r*Math.cos(a),9+r*Math.sin(a),.139,r*tau/128+.013,r===23?0xffab2b:0xf2f2ed,-a);
    }
  }
  for(let i=0;i<12;i++)cone(-265+10*Math.cos(tau*i/12),9+10*Math.sin(tau*i/12));
  for(let i=0;i<9;i++){
    const z=-61-i*14;
    cone(-238,z);
    line(-238+(i%2?3:-3),z,2.8,.23,0xffb32a);
  }
  for(const x of [-246,-230])line(x,-114,.17,140);
  for(const x of [-246.64,-229.36])for(let i=0;i<70;i++)stripe.push([x,7.085,-44.5-i*2,.51,.052,1.98,0,i%2?0xdedacd:0xb94a37]);
  for(const x of [-321,-312,-303])line(x,-54,.15,621);
  line(-312,207,18,.32);
  for(let i=0;i<36;i++)for(let j=0;j<3;j++)line(-320.75+i*.5,-193-j*.5,.5,.5,(i+j)%2?0x202224:0xffffff);
  for(let i=1;i<9;i++){
    const z=207-i*50;
    for(const x of [-321.6,-302.4]){
      line(x,z,1.1,.44,0xff611b);cone(x,z-1.1);
    }
  }
  for(let j=0;j<13;j++)line(-312,-206-j*9,17.9,.28,0xff6534);
  for(const z of [-195,-126,-73,-38,32,114,171,209]){
    for(const x of [-324,-300]){
      if(x===-300&&z<60&&z> -180)continue;
      pillars.push([x,9.9,z,.118,5.9,.118]);
      rail.push([x,12.9,z,1.38,.174,.43,0,0x444750]);
    }
  }
  function board(label,sub,x,z,width,angle=0){
    const sign=tex(512,(c,w,h)=>{
      c.fillStyle='#111b24';c.fillRect(0,0,w,h);
      c.fillStyle='#ff5722';c.fillRect(0,0,13,h);
      c.font='italic bold 45px sans-serif';c.fillStyle='white';c.fillText(label,29,63,461);
      c.fillStyle='#fdaa79';c.font='bold 22px sans-serif';c.fillText(sub,31,102,460);
    },false);
    const y=ground(x,z);
    const face=mesh(scene,new T.PlaneGeometry(width,width*.25),new T.MeshBasicMaterial({map:sign}),x,y+2.2,z);
    face.rotation.y=angle;
    for(const s of [-1,1])pillars.push([x+s*width*.38*Math.cos(angle),y+1,z-s*width*.38*Math.sin(angle),.082,2.3,.082]);
  }
  board('WESTFORD','VEHICLE TESTING    /    01',-265,-41,8);
  board('SLALOM','09   /   14 M SPACING',-238,-183,6);
  board('GRAVEL','LOW TRACTION',-274,-174,7);
  board('400 M','BRAKE',-312,-365,9);
  board('TEST GROUNDS','WESTFORD    /    TURN LEFT',-227,53,5);
  board('TEST GROUNDS','WESTFORD    /    TURN RIGHT',-227,31,5,Math.PI);
  for(let i=0;i<=4;i++)board(i===0?'START':100*i+' M',i===4?'FINISH':'ACCELERATION',-325,207-100*i,4.2);
  const gateHeight=5.32;
  for(const z of [207,-193]){
    rail.push([-312,7+gateHeight,z,21,.79,.43,0,0x242e3a]);
    for(const s of [-1,1])rail.push([-312+10.4*s,9.65,z,.37,gateHeight,.43,0,0xeb602c]);
    for(let i=0;i<14;i++)rail.push([-321.1+1.4*i,12.3,z+.222,.96,.28,.035,0,z>0?0x64fd8d:0xfc8731]);
  }
  batch(cubeGeo,diffuse(0xffffff),stripe);
  batch(cubeGeo,diffuse(0x1d2025),rubberFeet,true);
  batch(new T.CylinderGeometry(.16,1,1,12),diffuse(0xff440b),cones,true);
  batch(new T.CylinderGeometry(.69,1,1,12),diffuse(0xfffdf0),tape);
  batch(cubeGeo,diffuse(0x555b64),pillars,true);
  batch(cubeGeo,diffuse(0xffffff),rail,true);
}
buildGrounds();
