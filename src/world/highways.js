// All ribbon elevations and widths still come directly from network samples.
const roadPaint=surfaceUV(diffuse(0xffffff,{map:roadSurfaces[2].map,emissive:0x31302e,vertexColors:true,side:T.DoubleSide}),"uv*vec2(6.,8.)");
const dirtFinish=scanned(surfaceUV(std(0x986e50,.97,0,{map:roadSurfaces[0].map,side:T.DoubleSide}),"uv*vec2(2.4,4.)"),"brown_mud",{road:true,tint:0xffd1a0,gain:1.32,strength:.73});
const apronFinish=scanned(surfaceUV(std(0xe0e0e0,.93,0,{map:roadSurfaces[1].map,side:T.DoubleSide}),"uv*2.5"),"brushed_concrete",{road:true,tint:0xe1eafa,strength:.32});
const kerbFinish=scanned(surfaceUV(std(0xbcb9ad,.97,0,{side:T.DoubleSide}),"uv*vec2(2.,3.6)"),"brushed_concrete",{road:true,gain:1.4});
const sharedStone=stoneFinish(false);
const roadsideMat=diffuse(0xffffff);
const brightTrim=unlit(0xffffff);
const atSide=(p,o)=>[p.x+Math.cos(p.angle)*o,p.z+Math.sin(p.angle)*o];
function roadElevation(p,x,z){
  return p.line.kind==='bridge'||p.line.kind==='over'?deck(x,z,18):ground(x,z);
}
function atJunction(p,margin){
  if(p.line.loop||p.line.kind==='motorway'||p.line.kind==='bridge')return false;
  return p.s<margin||p.line.pts.at(-1).s-p.s<margin;
}
function* buildRoads(chunk){
  const buckets=new Map();
  const whiteRoad=new T.Color(0xe3dfcf),redRoad=new T.Color(0xa83225),yellowRoad=new T.Color(0xffbf29);
  function strip(p,left,right,material,lift,steps=1,color=whiteRoad){
    if(!buckets.has(material))buckets.set(material,{pos:[],uv:[],idx:[],col:[]});
    const {pos,uv,idx,col}=buckets.get(material),q=p.line.pts[p.i+1];
    const k=pos.length/3;
    for(const v of [p,q])for(let j=0;j<=steps;j++){
      const o=mix(left,right,j/steps),[x,z]=atSide(v,o);
      pos.push(x,roadElevation(v,x,z)+lift,z);
      uv.push(material===roadSurfaces[1]||material===circuitFinish?j/steps:o/5,v.s/9);
      if(material===roadPaint)col.push(color.r,color.g,color.b);
    }
    for(let j=0;j<steps;j++){
      const a=k+j,b=a+steps+1;
      if(left<right)idx.push(a,a+1,b,b,a+1,b+1);else idx.push(a,b,a+1,b,b+1,a+1);
    }
  }
  let row=0;
  for(const p of roadsByTile.get(chunk.id)||[]){
    if(++row%12===0)yield;
    const {kind,width:w,lanes}=p.line;
    if(kind==='access')continue;
    const loose=kind==='gravel'||kind==='dirt',junction=atJunction(p,7);
    const main=kind==='motorway',city=kind==='town',race=kind==='race';
    // Carry the paved outside verge out to the slip-lane taper.
    const left=leftVerge(p);
    strip(p,left,w,loose?(kind==='dirt'?dirtFinish:roadSurfaces[0]):race?circuitFinish:roadSurfaces[1],.055+(p.line.order%7)*.0014,6);
    if(loose)continue;
    if(lanes>1&&!junction&&!race&&Math.floor(p.s/(main?5:4))%3===0)
      strip(p,-.083,.083,roadPaint,.083);
    for(const side of [-1,1]){
      if(!junction){
        const edge=side===-1?-left:w;
        if(!city||Math.floor(p.s/5)%3!==0)strip(p,side*(edge-.29),side*(edge-.145),roadPaint,.082,1,city?yellowRoad:whiteRoad);
        if(city)strip(p,side*w,side*(w+2.25),kerbFinish,.118,2);
        else if(race)strip(p,side*(w-.08),side*(w+.72),roadPaint,.077,1,p.i%2?whiteRoad:redRoad);
        else if(kind!=='bridge'&&kind!=='over')strip(p,side*(edge-.055),side*(edge+.79),roadSurfaces[0],.039);
      }
    }
    if(race&&p.s<2.2)for(let n=0;n<20;n++)
      strip(p,-6+.6*n,-5.4+.6*n,roadPaint,.086,1,n%2?whiteRoad:new T.Color(0x25292b));
  }
  for(const [mat,b] of buckets){
    yield;
    chunk.addGeometry(geometry(b.pos,b.idx,b.uv,b.col.length?b.col:null),mat);
  }
  for(const pad of pads)if(tileKey(pad.x,pad.z)===chunk.id){
    chunk.addGeometry(grid(Math.ceil(pad.w/3),Math.ceil(pad.d/3),(i,j)=>{
      const x=pad.x-pad.w/2+i*pad.w/Math.ceil(pad.w/3),z=pad.z-pad.d/2+j*pad.d/Math.ceil(pad.d/3);
      return [x,ground(x,z)+.071,z,x/8,z/8];
    }),apronFinish);
  }
}
