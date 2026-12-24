// Metre-scale inspection bay. Only the garage owns these meshes and maps.
// The outgoing car and its contact shadow material belong to the road scene.
function workshop(world){
  const space=new T.Group();world.add(space);
  const ink=std(0x202931,.49,.23),steel=std(0x677481,.38,.53),pale=std(0xa0aeb5,.5,.26);
  const trim=std(0xeb541f,.33,.4),tyre=std(0x181b1f,.84),wall=std(0x3c464e,.78);
  const strip=unlit(0xcfeaff),warm=unlit(0xff6733);
  strip.color.multiplyScalar(3.3);warm.color.multiplyScalar(2);
  const concrete=tex(1024,(c,n)=>{
    const rnd=seeded(796);c.fillStyle='#888e91';c.fillRect(0,0,n,n);
    for(let i=0;i<48000;i++){
      const r=i<550?rnd()*58:rnd()*1.7;
      c.fillStyle='rgba('+(rnd()<.5?'220,215,211':'20,24,26')+','+(i<550?.024:.16)+')';
      c.beginPath();c.arc(n*rnd(),n*rnd(),r,0,tau);c.fill();
    }
    c.fillStyle='#585e61';c.fillRect(0,0,n,2);c.fillRect(0,0,2,n);
  });
  concrete.repeat.set(12,12);
  const floor=mesh(space,new T.PlaneGeometry(32,32),std(0xadb6c0,.4,.18,{map:concrete,roughnessMap:concrete}),0,-.011);
  floor.rotation.x=-Math.PI/2;
  for(const s of [-1,1]){
    for(const z of [-2.83,2.83]){
      box(space,trim,.58,.003,.061,s*1.36,-.008,z);
      box(space,trim,.061,.003,.52,s*1.62,-.008,z-Math.sign(z)*.23);
    }
    box(space,ink,.15,.002,14,s*3.55,-.009,0);
    for(let i=-55;i<=55;i++)box(space,steel,.13,.002,.016,s*3.55,-.007,i*.125);
  }
  // Four walls, each built in its own local frame. Frames facing the
  // camera can be removed when the inspection lens backs through a wall.
  const walls=[];
  for(let side=0;side<4;side++){
    const g=new T.Group();g.rotation.y=side*Math.PI/2;world.add(g);walls.push(g);
    const part=(mat,w,h,d,x,y,z=0)=>box(g,mat,w,h,d,x,y,z-7.8);
    part(wall,15.7,6,.15,0,3);
    part(ink,15.7,1.22,.19,0,.61);
    part(trim,15.7,.088,.2,0,1.24);
    for(let i=-3;i<=3;i++){
      part(ink,.16,6,.33,i*2.48,3,.15);
      part(steel,.17,6,.06,i*2.48,3,.316);
      for(let j=0;j<2;j++)part(strip,2.25,.51,.06,i*2.48+1.24,3.66+j*.57,.105);
      part(ink,2.42,.085,.34,i*2.48+1.24,3.23,.13);
    }
    if(side%2){
      part(ink,5.55,3.28,.35,0,1.64,.31);
      for(let j=0;j<13;j++)part(steel,5.07,.225,.062,0,.138+j*.242,.51);
      for(const s of [-1,1]){
        part(warm,.043,2.81,.04,s*2.66,1.55,.52);
        for(let j=0;j<5;j++){
          mesh(g,new T.TorusGeometry(.256,.102,8,32),tyre,s*3.73,.11+j*.211,-6.48).rotation.x=Math.PI/2;
          mesh(g,new T.CylinderGeometry(.347,.347,.15,32,1,true),tyre,s*3.73,.11+j*.211,-6.48);
        }
      }
    }else{
      part(ink,5.25,2.97,.26,0,1.5,.31);
      const sign=tex(1024,(c,w,h)=>{
        c.fillStyle='#131b23';c.fillRect(0,0,w,h);
        c.fillStyle='#ff6326';for(let j=0;j<3;j++){c.beginPath();c.moveTo(45+j*47,160);c.lineTo(85+j*47,56);c.lineTo(120+j*47,56);c.lineTo(80+j*47,160);c.fill()}
        c.fillStyle='#fff';c.font='italic 900 94px sans-serif';c.fillText('WESTFORD',225,143);
        c.fillStyle='#ff692d';c.font='bold 30px sans-serif';c.fillText('M O T O R   W O R K S     /     B A Y    0 '+(side?2:1),230,198);
      },false,256);
      mesh(g,new T.PlaneGeometry(4.75,1.188),new T.MeshBasicMaterial({map:sign}),0,2.19,-7.346);
      part(steel,5.48,.07,1.05,0,.971,.86);
      part(strip,4.9,.044,.061,0,1.54,.53);
      for(let i=-2;i<=2;i++){
        part(ink,1.046,.91,.86,1.062*i,.46,.86);
        for(let j=0;j<5;j++){
          part(i%2?trim:wall,.99,.147,.067,1.062*i,.147+j*.169,1.304);
          part(pale,.72,.023,.066,1.062*i,.184+j*.169,1.347);
        }
      }
      for(let i=0;i<10;i++)part(i%3?steel:trim,.113,.29,.123,1.133+i*.142,1.15,.92);
    }
    for(const s of [-1,1]){
      part(ink,1.58,2.37,.82,s*5.62,1.187,.74);
      for(const k of [-1,1]){
        part(steel,.724,2.23,.06,s*5.62+k*.379,1.187,1.18);
        part(ink,.029,.39,.045,s*5.62+k*.068,1.21,1.238);
      }
      part(strip,.059,2.91,.062,s*4.79,1.58,.325);
      part(trim,.198,1.33,.198,s*4.12,.665,2.84);
      part(ink,.34,.095,.34,s*4.12,.048,2.84);
      part(pale,.2,.12,.2,s*4.12,1.12,2.84);
    }
    batchCar(g);
  }
  for(let z=-6;z<=6;z+=3){
    box(space,ink,16,.21,.18,0,4.8,z);
    box(space,strip,5.4,.058,.2,0,4.66,z);
  }
  box(space,wall,16,.15,16,0,5,0);
  batchCar(space);
  return walls;
}
function releaseStudio(stage){
  const materials=new Set();
  stage.world.traverse(o=>{
    if(o.geometry&&o.geometry!==cubeGeo)o.geometry.dispose();
    if(o.material&&o.material!==blob.material)materials.add(o.material);
  });
  for(const m of materials){m.map?.dispose();m.dispose()}
  stage.cards?.dispose();
}
