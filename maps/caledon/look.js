// How Caledon's ground looks, and the permanent eight hundred metres around
// Glenmere. Runs after the renderer and before any texture is generated.
// All resolutions use the same vertex data. Fans retain every perimeter vertex,
// including along subdivision boundaries. Subdivide close to paved corridors.
function terrainIndex(g,span){
  const p=g.attributes.position,indices=[];
  function patch(k,n){
    if(n===1){indices.push(k,k+1,k+81,k+1,k+82,k+81);return}
    const h=n/2,center=k+82*h,x=p.getX(center),z=p.getZ(center);
    const nearRoad=roadDist(x,z)<6+n*.91;
    const error=Math.abs(p.getY(center)-.25*(p.getY(k)+p.getY(k+n)+p.getY(k+81*n)+p.getY(k+82*n)));
    if(nearRoad||error>n*.019){
      patch(k,h);patch(k+h,h);patch(k+h*81,h);patch(k+82*h,h);
    }else{
      for(let j=0;j<n;j++){
        const a=k+j,b=k+n+j*81,c=k+82*n-j,d=k+81*(n-j);
        indices.push(center,a,a+1,center,b,b+81,center,c,c-1,center,d,d-81);
      }
    }
  }
  for(let x=0;x<80;x+=span)for(let z=0;z<80;z+=span)patch(x*81+z,span);
  return new T.Uint16BufferAttribute(indices,1);
}
const terrainTiles=[];
class TerrainTile {
  constructor(x,z,geometry,material){
    this.x=x;this.z=z;this.g=geometry;this.material=material;
    this.lods=[16,8,4].map(span=>{
      const lod=new T.BufferGeometry();
      for(const [name,attribute] of Object.entries(geometry.attributes))lod.setAttribute(name,attribute);
      lod.setIndex(terrainIndex(geometry,span));return lod;
    });
    this.lods.push(geometry);
    this.level=-1;this.load();
  }
  load(){
    if(!this.object){this.object=mesh(scene,this.g,this.material);this.object.renderOrder=10}
  }
  unload(){
    if(!this.object)return;
    scene.remove(this.object);
    for(const lod of this.lods)lod.dispose();
    this.object=null;this.level=-1;
  }
  update(x,z,detail){
    const distance=Math.hypot(x-this.x,z-this.z);
    if(!this.object)return;
    const range=detail===3?190:detail===2?110:detail===1?48:0;
    const level=distance<range?detail:distance<2*range?Math.max(0,detail-1):0;
    if(level!==this.level){this.level=level;this.object.geometry=this.lods[level]}
  }
}
function coreDetail(x,z){
  for(const tile of terrainTiles)tile.update(x,z,graphics.terrain);
}
function coreLandscape(){
  const field=noiseField(691),mat=landMaterial;
  for(let i=-4;i<4;i++)for(let j=-4;j<4;j++){
    const g=grid(80,80,(a,b)=>{
      const x=100*i+a*1.25,z=100*j+b*1.25,y=ground(x,z);
      const slope=Math.abs(y-ground(x+1,z))+Math.abs(y-ground(x,z+1));
      const meadow=.5+crag(x,z)*.39+.59*(field(x*.074,z*.074)-.5)+.16*Math.sin(x*.29+z*.17);
      const col=new T.Color(0x495f34).lerp(new T.Color(0x9fa653),smooth(meadow));
      col.lerp(new T.Color(0x5a6042),smooth((y-4)/.7)*.4);
      col.lerp(new T.Color(0x817969),smooth((slope-.13)*3.5));
      col.lerp(new T.Color(0x8a7c4f),smooth((6.4-roadDist(x,z))*.84));
      col.lerp(new T.Color(0x817669),smooth((lakeLevel+1.55-y)*1.4));
      return [x,y,z,x/8,z/8,col.multiplyScalar(.85+.27*rand())];
    });
    terrainTiles.push(new TerrainTile(i*100+50,j*100+50,g,mat));
  }
}
defineMap({
  landscape:coreLandscape,terrainDetail:coreDetail,
  groundZones:`
float edge=52.*sin(x*.014+z*.011)+22.*sin(z*.026-x*.013);
forestEdge=max(min(x-470.-edge,z-930.+edge),
  max(min(-1330.+edge-x,min(z-305.,720.-z)),min(x-400.-edge,min(710.-x,-540.-z))));
beach=1.-smoothstep(.02,1.9,y-((x>610.&&z< -235.)?6.:-4.4));
field=smoothstep(0.,.8,sin(x*.021+z*.014)+cos(z*.032-x*.018));
`,
  core:t=>Math.abs(t.x+tileSize/2)<400&&Math.abs(t.z+tileSize/2)<400,
  // Sand along Loch Darran.
  tint(col,x,z,h,palette){if(x>710&&z<-350)col.lerp(palette[6],smooth((8.5-h)/2.7))}
});
