// Materials and shapes shared by the scenery of every map.
// Derive metres per face from the instance scale. A barn, chimney and
// roadside post can share a texture without stretching a single tile over it.
function cladding(name,metres,gain,options={}){
  const mat=std(0xffffff,.97,0,{side:T.DoubleSide});
  const scale=`vec2(abs(normal.x)>.7?length(instanceMatrix[2].xyz):length(instanceMatrix[0].xyz),
    abs(normal.y)>.93?length(instanceMatrix[2].xyz):length(instanceMatrix[1].xyz))`;
  surfaceUV(mat,`uv*${scale}/${metres.toFixed(2)}+instanceMatrix[3].xz*.031`);
  return scanned(mat,name,{gain,...options});
}
const roofFinish=cladding('grey_roof_tiles',2.65,6.1,{tint:0xc9eaff,strength:.7});
const timber=cladding('oak_wood_planks',1.55,2.68,{tint:0xbbdeff,strength:.51});
const brickFinish=cladding('brick_wall_001',3.3,4.12,{tint:0xe2f0ff,strength:.69});
const metalFinish=cladding('metal_plate',1.52,1,{detailOnly:true,strength:.23});
metalFinish.metalness=.29;
const castConcrete=cladding('brushed_concrete',3.5,5.6,{tint:0xe0edff});
const outcrop=scanned(std(0xffffff,.96),'rock_face',{gain:4.21,tint:0xa7d4ff,strength:.6});
const windowFinish=std(0x394f62,.18,.28);
// Original masonry remains visible while the stone scan decodes.
function stoneFinish(blocks){
  const random=seeded(31821),noise=noiseField(945);
  const surface=tex(512,(c,n)=>{
    const pix=c.createImageData(n,n);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const value=188+48*noise(x/64,y/64,8)+31*noise(x/8,y/8,64)+(random()-.5)*59;
      const i=(y*n+x)*4;
      pix.data[i]=value;pix.data[i+1]=value-2;pix.data[i+2]=value-6;pix.data[i+3]=255;
    }
    c.putImageData(pix,0,0);
    if(blocks){
      for(let y=0;y<n;y+=24){
        c.fillStyle='#3933275c';c.fillRect(0,y,n,1.8);
        for(let x=-random()*60;x<n;x+=31+random()*58){
          c.fillRect(x,y,1.6,24);
          c.fillStyle=random()>.5?'#332a2075':'#635a4c74';
        }
      }
    }else{
      const grad=c.createLinearGradient(0,0,0,512);
      grad.addColorStop(0,'#29251e55');grad.addColorStop(.18,'#0000');
      grad.addColorStop(.88,'#0000');grad.addColorStop(1,'#1713117f');
      c.fillStyle=grad;c.fillRect(0,0,n,n);
    }
  });
  const mat=cladding("old_stone_wall",blocks?2.75:1.82,3.21,{tint:0xd6edff,strength:.68});
  mat.map=surfaces.add(surface);return mat;
}
function gable(){
  const p=[],uv=[],idx=[];
  const a=[-.5,0,-.5],b=[.5,0,-.5],c=[-.5,0,.5],d=[.5,0,.5],l=[-.5,1,0],r=[.5,1,0];
  for(const face of [[a,b,r,l],[c,l,r,d],[a,l,c],[b,d,r],[c,d,b,a]]){
    const k=p.length/3;
    for(const v of face){p.push(...v);uv.push((face.length===3?v[2]:v[0])+.5,v[1])}
    idx.push(k,k+1,k+2);
    if(face.length===4)idx.push(k,k+2,k+3);
  }
  return geometry(p,idx,uv);
}
const roofShape=gable(),rockShape=new T.IcosahedronGeometry(1,0);
