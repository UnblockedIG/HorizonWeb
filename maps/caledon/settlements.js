const hamlets=[[155,-170],[-171,63],[237,-74],[-128,-62],[89,142]];
const houseSites=[];
function nearHouse(x,z){
  return houseSites.some(p=>Math.abs(p.x-x)<p.w*.5+1.65&&Math.abs(p.z-z)<(p.depth||4.8));
}
function houses(){
  const stone=[],roof=[],windows=[],trim=[],doors=[],panes=[];
  const rng=seeded(709),choose=list=>list[Math.floor(rng()*list.length)];
  for(const [cx,cz] of hamlets){
    for(let i=0;i<16;i++){
      const x=cx+i%4*13-20,z=cz+Math.floor(i/4)*14-20;
      if(roadDist(x,z)<14||shore(x,z)<1.22)continue;
      const h=4.3+rng()*2,y=ground(x,z),w=7+rng()*2;
      houseSites.push({x,z,w});
      stone.push([x,y+h/2-1,z,w,h+2,6,0,choose([0xe6d4b9,0xa9977f,0xb8aea1])]);
      stone.push([x+2,y+h+1,z,1,3.4,1,0,0x796253]);
      roof.push([x,y+h-.17,z,w+.61,2.36,6.82,0,choose([0x44434a,0x534b45,0x39424a])]);
      trim.push([x+2,y+h+2.67,z,1.17,.18,1.17]);
      doors.push([x+2,y+h+2.97,z,.48,.51,.48,0,0x854f36]);
      for(const s of [-1,1]){
        for(const off of [-2,0,2])for(const height of [1.38,h-1.27]){
          if(off===0&&height===1.38)continue;
          trim.push([x+off,y+height,z+s*3,1.13,1.54,.12]);
          windows.push([x+off,y+height,z+s*3.07,.98,1.36,.08]);
          panes.push([x+off,y+height,z+s*3.13,1,.061,.035]);
          panes.push([x+off,y+height,z+s*3.13,.052,1.39,.035]);
        }
        doors.push([x,y+1,z+s*3.05,1.2,2.28,.15,0,choose([0x475b52,0x493027,0x304359])]);
        trim.push([x,y+h-.23,z+s*3.15,w+.48,.24,.18]);
      }
      for(const dx of [-2,2])insert(barriers,{x:x+dx,z,r:3.3},6);
    }
  }
  batch(cubeGeo,stoneFinish(true),stone,true);batch(gable(),roofFinish,roof,true);
  batch(cubeGeo,windowFinish,windows);
  batch(cubeGeo,diffuse(0xe2dac8),trim.concat(panes));batch(cubeGeo,timber,doors);
}
houses();
// Reserve footprints before scattering the trees and their understory.
const farms=[[-50,-122],[184,-148],[-153,21],[105,205]].filter(([x,z])=>
  roadDist(x,z)>12&&!testArea(x,z,8)&&ground(x,z)>lakeLevel+.6&&
  !houseSites.some(p=>Math.abs(p.x-x)<p.w*.5+8&&Math.abs(p.z-z)<8));
for(const [x,z] of farms)houseSites.push({x,z,w:14,depth:6});
