// The town sits on the level 10 m terrace. Lots share the streamed tile's
// geometry batches, texture library and obstacle lifetime.
function furnishTown({owns,boxAt,sign,wall,obstacle,wood,concrete,trim,windows,steel,stone,trees,built,roofs}){
  const iron=0x243433,sand=0xc4b8a2;
  function lime(x,z){
    boxAt(x,11.66,z,.24,3.5,.25,0x5c4636,0,wood);
    for(let j=0;j<3;j++)trees[0].push([x,14.58,z,6.85,8.4,1,j*1.047,0x769146]);
  }
  for(const q of precincts){
    const {x,z,w,d,side}=q;
    if(!owns(x,z))continue;
    built.push(q);
    boxAt(x,10.071,z,w,.18,d,sand,0,concrete);
    for(const t of [-1,1]){
      const v=z+t*d*.5;
      boxAt(x,10.32,v,w,.51,.23,0x8c8275,0,stone);
      boxAt(x,10.61,v,w,.09,.32,sand,0,trim);
      boxAt(x,11.04,v,w,.08,.072,iron,0,trim);
      for(let i=0;i<w;i+=1.5)boxAt(x-w*.5+i,10.82,v,.064,.49,.064,iron,0,trim);
      boxAt(x+t*w*.5,10.57,z,.27,1.02,d,sand,0,stone);
      for(let j=0;j<(q.square?2:1);j++){
        const u=x+t*(w*.5-1.42-j*12);
        boxAt(u,10.38,z,1.48,.64,1.36,0x946952,0,stone);
        lime(u,z);
      }
    }
    if(q.square){
      wall(x,z+13.5,31,11,9.65,true,-1);
      // Market hall, belfry and four-sided clock tower.
      boxAt(x,21,z+13,5.4,13.6,5.6,0xb8a081,0,stone);
      boxAt(x,27.74,z+13,6.12,.42,6.18,sand);
      boxAt(x,27.92,z+13,6.2,3.1,6.3,0x44464b,0,roofs);
      boxAt(x,31,z+13,.14,3.1,.14,iron);
      for(let j=0;j<4;j++){
        const a=j*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
        boxAt(x+2.84*s,25.25,z+13+2.84*c,2.5,2.5,.12,0xf7e8cc,a);
        boxAt(x+2.93*s,25.59,z+13+2.93*c,.11,.91,.08,iron,a);
        boxAt(x+2.93*s+.36*c,25.25,z+13+2.93*c-.36*s,.84,.11,.08,iron,a);
      }
      for(const j of [-1,0,1]){
        const u=x+j*7;
        boxAt(u,10.68,z+1.3,5.1,.12,.58,0x784931,0,wood);
        for(const side of [-1,1])boxAt(u+side*1.96,10.45,z+1.32,.18,.54,.47,iron);
        boxAt(u,10.98,z-.17,3,.12,.84,sand,0,trim);
        boxAt(u,11.88,z-.17,.085,3.42,.085,iron);
        boxAt(u,13.06,z-.17,4,.78,3.4,j?0xb44228:0xe8c99e,0,roofs);
      }
    }
  }
  for(const x of [-925,-775]){
    const fuel=x===-775,z=fuel?-176:-181;
    if(!owns(x,z))continue;
    built.push({x,z,w:100,d:58});
    boxAt(x,10.01,z,100,.136,2*(-z-156),0x99958b,0,concrete);
    const v=z-10,W=fuel?26:54;
    boxAt(x,13.4,v,W,6.8,12,0x49545a,0,steel);
    boxAt(x,16.9,v,W+2,.48,14,iron);
    for(let j=-W/2+1.5;j<W/2;j+=3){
      boxAt(x+j,12.52,v+6.06,2.84,4.37,.16,0x9fc6da,0,windows);
      obstacle(x+j,v+4.56,1.94);
      obstacle(x+j,v-4.56,1.94);
    }
    sign(x,15.88,v+6.32,fuel?12:22,1.79,0,fuel?18:19);
    for(let j=-5;j<=5;j++){
      boxAt(x-36,10.102,z+4+j*2.94,5.2,.022,.106,0xf6f4e6,0,trim);
      if(j%2===0)boxAt(x-39,10.25,z+4+j*2.94,.27,.33,2.7,0xd5c8aa,0,concrete);
    }
    if(fuel){
      boxAt(x,15,z+8,29,.64,12,0x176958);
      boxAt(x,14.64,z+8,29,.16,12,0xffcd3b);
      sign(x,15,z+14.11,7,.75,0,18);
      for(let j=-1;j<=1;j++){
        const u=x+10*j;
        boxAt(u,12.41,z+8,.41,4.82,.43,sand,0,steel);
        for(const t of [-1,1]){
          boxAt(u,11,z+8+t*1.38,.87,2,1.19,0x268374);
          boxAt(u,11.48,z+8+t*1.38,.91,.61,.77,0x172526);
          obstacle(u,z+8+t,.93);
        }
      }
    }
  }
  for(const [x,z] of [[-1192,-141],[-812,-159],[-737,211]]){
    if(!owns(x,z)||precincts.some(q=>insideArea(x,z,q,1)))continue;
    const s=z===-141?-1:1;
    boxAt(x,12.77,z,5.64,.17,2.15,0xb12423);
    boxAt(x,10.65,z,4.71,.22,.48,0x75503b,0,wood);
    for(const k of [-1,1]){
      boxAt(x+2.52*k,11.34,z,.13,2.78,.16,iron);
      obstacle(x+2.52*k,z,.17);
    }
    sign(x,12.47,z+s,5.31,.53,s<0?Math.PI:0,22);
  }
  // Ribbon hamlets aligned to existing lane samples. Leave the verges clear.
  for(const r of routes){
    if(!['Mill Lane','Drovers Lane','Easter Brae','Loch North','South Downs'].includes(r.name))continue;
    const middle=Math.floor(r.pts.length*(r.name==='Mill Lane'?.18:.49));
    for(let j=-4;j<=4;j++){
      const p=r.pts[middle+j*10];if(!p)continue;
      const [x,z]=atSide(p,j%2?-21:22);
      if(!owns(x,z)||roadDist(x,z)<14||inPad(x,z,20)||ground(x,z)<8)continue;
      const y=ground(x,z);
      if(j!==2)wall(x,z,11.9,9,j%3?5.85:3.91,false,p.z>z?1:-1);
      else{
        boxAt(x,y+1.9,z,16,6.4,12,0x894334,0,wood);
        boxAt(x,y+5.1,z,17,3.3,13,0x404142,0,roofs);
        boxAt(x,y+1.83,z+6.1,6,4.3,.21,0x34342a,0,steel);
        for(const k of [-5,0,5])obstacle(x+k,z,4.17);
        built.push({x,z,w:16,d:12});
      }
      for(let k=-5;k<=5;k++){
        const [a,b]=atSide(r.pts[p.i+k],j%2?-9:9);
        if(roadDist(a,b)<7)continue;
        const h=ground(a,b);
        if(Math.abs(k)>1)trees[0].push([a,h+1.01,b,4.32,2.58,1,-p.angle,0x53662e]);
        else if(k){
          boxAt(a,h+.59,b,.23,1.34,.23,0x80634f,0,wood);
          obstacle(a,b,.16);
          if(!j&&r.name==='Mill Lane'&&k===1)sign(a,h+1.84,b,3.4,.75,-p.angle,23);
        }else for(const dh of [.4,.81,1.15])boxAt(a,h+dh,b,.09,.11,5.15,0x946c49,-p.angle,wood);
      }
    }
  }
}
