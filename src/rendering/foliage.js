// A diffuse canopy atlas. Each branch ends in clusters of small irregular leaves.
// Grayscale values encode local occlusion. Instance colour provides the species.
function crown(pine){
  const random=seeded(pine?523:733);
  return surfaces.add(tex(768,(c,n)=>{
    const branch=(x,y,u,v,w)=>{
      c.lineWidth=w;c.strokeStyle='#493e32';c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo((x+u)/2+random()*w,v*.23+y*.77,u,v);c.stroke();
    };
    const gray=Array.from({length:256},(_,i)=>'rgb('+i+','+i+','+i+')');
    const spray=(x,y,r,light)=>{
      for(let i=0;i<118;i++){
        const a=random()*tau,d=r*Math.sqrt(random()),u=Math.cos(a)*d,v=Math.sin(a)*d;
        const shade=clamp(light+random()*81-44-u*.33-v*.89,57,255)|0;
        c.fillStyle=gray[shade];
        const size=1.1+(1-d/r)*6.8+random()*2.8;
        c.fillRect(x+u,y+v,size,size*(.5+random()));
      }
    };
    c.lineCap='round';
    branch(384,770,382,365,16);
    if(pine){
      branch(382,390,387,52,7);
      for(let i=0;i<132;i++){
        const y=661-4.6*i,w=(random()>.5?1:-1)*(.26+.21*random())*y;
        branch(383,y-62,383+w,y,3);
        for(let j=0;j<9;j++){
          const t=j/8;
          spray(383+w*t,y-49*(1-t)+random()*15,(12+y*.047)*(1-.32*t),110+t*89+random()*22);
        }
      }
      spray(383,44,25,181);
    }else{
      const ends=[];
      function grow(x,y,a,len,width,depth){
        const u=clamp(x+Math.sin(a)*len,98,665),v=clamp(y-Math.cos(a)*len,82,518);
        branch(x,y,u,v,width);
        if(depth===0){ends.push([u,v]);return}
        for(const d of [-1,1])grow(u,v,a+d*(.22+random()*.63),len*(.56+random()*.26),width*.63,depth-1);
      }
      for(let i=0;i<11;i++)grow(384,598-random()*154,(i-5)*.19,119+random()*28,9,4);
      ends.sort((a,b)=>b[1]-a[1]);
      for(const [x,y] of ends){
        const light=clamp(236-y*.22+random()*48,94,218);
        for(let i=0;i<5;i++)spray(x+random()*56-28,y+random()*58-29,17+random()*33,light+i*3);
      }
    }
  },false));
}
function foliageMaterial(map,amplitude,reach=0){
  const mat=diffuse(0xffffff,{map,alphaTest:.4,side:T.DoubleSide});
  mat.customProgramCacheKey=()=>['foliage',amplitude,reach].join('-');
  const mask={value:null},cut={value:.4},leaf={value:map};
  // The shadow pass reads the same cutout and nothing else.
  mat.caster=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{leaf,cut,masked:{value:0}},
    vertexShader:'varying vec2 st;void main(){st=uv;\n#include <begin_vertex>\n#include <project_vertex>\n}',
    fragmentShader:`varying vec2 st;uniform sampler2D leaf;uniform float cut,masked;
      void main(){vec4 c=texture2D(leaf,st);if(mix(c.a,c.r,masked)<cut)discard;gl_FragColor=vec4(1.);}`});
  mat.useLeaf=()=>{
    mask.value=mat.map.mask||null;leaf.value=mask.value||mat.map;cut.value=mat.alphaTest;
    mat.caster.uniforms.masked.value=+!!mask.value;
    if(mask.value)mat.defines={...mat.defines,LEAF_MASK:''};else delete mat.defines?.LEAF_MASK;
  };
  mat.onBeforeCompile=s=>{
    s.uniforms.leafMask=mask;s.uniforms.windTime=skyTime;s.uniforms.air=wind;
    s.vertexShader='uniform float windTime;uniform vec2 air;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 origin=instanceMatrix[3].xyz;
      float drift=sin(windTime*1.62+origin.x*.28+origin.z*.19)+.38*sin(windTime*3.44+origin.z*.83);
      transformed.x+=${amplitude.toFixed(3)}*uv.y*uv.y*drift*air.x;
      ${reach?`float extent=length(origin.xz-cameraPosition.xz);
        transformed.y-=uv.y*smoothstep(${reach-19}.,${reach}.,extent);`:''}
      ${world.surveyed&&!reach?`
        // Of two crossed pictures of a tree, the one seen edge-on would be a bright stripe. It folds away.
        vec3 toEye=cameraPosition-(modelMatrix*vec4(origin,1.)).xyz,flat_=(modelMatrix*vec4(instanceMatrix[2].xyz,0.)).xyz;
        transformed.x*=smoothstep(.1,.34,abs(dot(normalize(toEye.xz+1e-4),normalize(flat_.xz))));`:''}
    `);
    // Avoid a lighting discontinuity where cutout planes cross.
    s.fragmentShader='#ifdef LEAF_MASK\nuniform sampler2D leafMask;\n#endif\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #ifdef LEAF_MASK
        float leaf=texture2D(leafMask,vMapUv).r;
        vec2 leafX=dFdx(vMapUv),leafY=dFdy(vMapUv);
        if(leaf<alphaTest)discard;
        diffuseColor*=vec4(textureGrad(map,vMapUv,leafX,leafY).rgb,leaf);
      #else
        #include <map_fragment>
      #endif`).replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal=normalize(mat3(viewMatrix)*vec3(.03,1.,.08)+normal*.22);
    `);
  };
  return mat;
}
const groves=[],groundCover=[],treeMaterials=[];
let plantLevel=2;
const plantDensity=[.21,.49,.76,1],plantRadius=[32,44,56,66];
function blades(species){
  const random=seeded(328+species);
  return tex(512,(c,n)=>{
    c.scale(n/192,n/192);n=192;
    for(let j=0;j<(species===2?23:98);j++){
      const u=random(),x=n*u;
      const h=(.26+.74*Math.sin(Math.PI*u))*(.22+random()*.76);
      const y=n*(1-h),bend=(random()-.65)*n*.26;
      const w=(species===1?3.5:1.6)*random()+.74;
      const tone=c.createLinearGradient(x,n,x+bend,y);
      tone.addColorStop(0,"#625f37");tone.addColorStop(.63,random()>.57?"#dfebb6":"#b2c295");
      tone.addColorStop(1,"#fff5cb");c.fillStyle=tone;
      c.beginPath();c.moveTo(x,n);
      c.quadraticCurveTo(x,n*.9,x+bend,y);c.lineTo(x+w,n);c.fill();
      if(species===1&&random()>.48){
        c.fillStyle='#f5d384';c.beginPath();c.ellipse(x+bend,y,1.25,6,-bend/100,0,tau);c.fill();
      }
      if(species===2&&random()>.27){
        c.fillStyle=random()>.35?'#fff9ea':'#e2b7fa';
        for(let i=0;i<5;i++){c.beginPath();c.ellipse(x+bend+3*Math.sin(i*1.26),y+3*Math.cos(i*1.26),1.9,3,-i*1.26,0,tau);c.fill()}
        c.fillStyle='#ffcd51';c.fillRect(x+bend,y,3,3);
      }
    }
  },false);
}
// The map says where nothing may grow.
function groundPlants(points,trunks,excluded){
  const random=seeded(742),tileMap=new Map(),flowers=[],stalks=[];
  const plane=new T.PlaneGeometry();
  function cellFor(x,z){
    const cell=Math.floor(x/58)*100+Math.floor(z/58);
    if(!tileMap.has(cell))tileMap.set(cell,[]);
    return tileMap.get(cell);
  }
  for(const item of points){
    const [x,,z]=item;
    if(excluded(x,z))continue;
    const tile=cellFor(x,z);
    const seed=random();
    for(let i=0;i<4;i++){
      const a=i?x+random()*1.8-.9:x,b=i?z+random()*1.8-.9:z;
      if(i&&excluded(a,b))continue;
      const h=.19+random()*.37;
      tile.push([a,ground(a,b)+h*.43,b,.52+random()*.54,h,1,random()*3.14,
        seed<.38?0x82904c:seed<.75?0x9d9e50:0x708544]);
    }
    if(seed<.15)stalks.push([x,ground(x,z)+.3,z,.68,.69,1,item[6],0xa79b62]);
    if(seed>.93)flowers.push([x,ground(x,z)+.2,z,.64,.46,1,item[6],0xfff3e7]);
  }
  for(const [x,,z] of trunks){
    for(let j=0;j<3;j++){
      const angle=random()*tau,r=.45+random()*2.1;
      const u=x+Math.cos(angle)*r,v=z+Math.sin(angle)*r;
      if(excluded(u,v))continue;
      const h=.21+random()*.38;
      cellFor(u,v).push([u,ground(u,v)+h*.43,v,1.1,h,1,angle,random()<.7?0x566836:0x907946]);
    }
  }
  const grass=foliageMaterial(blades(0),.12,65);
  for(const [cell,data] of tileMap){
    // Sample all habitats when a lower density draws only a prefix.
    for(let i=data.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [data[i],data[j]]=[data[j],data[i]];
    }
    const m=batch(plane,grass,data);m.computeBoundingSphere();
    groundCover.push({mesh:m,center:m.boundingSphere.center,range:m.boundingSphere.radius});
  }
  for(const [i,data] of [[1,stalks],[2,flowers]]){
    const m=batch(plane,foliageMaterial(blades(i),.17,56),data);
    groundCover.push({mesh:m,center:null,range:0});
  }
}
function updateGroundCover(x,z){
  for(const b of groundCover){
    const d=b.center?Math.hypot(x-b.center.x,z-b.center.z)-b.range:0;
    b.mesh.visible=d<plantRadius[plantLevel];
    b.mesh.count=Math.floor(b.mesh.instanceMatrix.count*plantDensity[plantLevel]);
  }
}
function setPlants(level,shadows){
  plantLevel=level;
  for(const m of groves)m.castShadow=shadows>=2;
}
function hedges(items,skip){
  const rng=seeded(682);
  const leaves=tex(256,(c,n)=>{
    const gradient=c.createLinearGradient(0,0,0,n);
    gradient.addColorStop(0,'#edeed1');gradient.addColorStop(1,'#454333');
    c.fillStyle=gradient;c.beginPath();c.ellipse(128,208,107,157,0,0,tau);c.fill();
    for(let i=0;i<7400;i++){
      const a=rng()*tau,d=Math.sqrt(rng()),x=125+115*d*Math.cos(a),y=208+172*d*Math.sin(a)+10*Math.sin(13*a);
      const gray=clamp(237-y*.53+(rng()-.5)*136,40,255);
      c.fillStyle='rgb('+gray+','+gray+','+gray*.85+')';
      c.fillRect(x,y,2+rng()*4,2+rng()*6);
    }
  },false);
  const foliage=[];
  for(const [x,y,z,w,h,d,a,color] of items){
    if(skip(x,z))continue;
    for(let i=0;i<3;i++)foliage.push([x,y+.68*h,z,w*2.15,h*1.66,1,a+i*1.047,color]);
  }
  groves.push(batch(new T.PlaneGeometry(),foliageMaterial(leaves,.024),foliage,true));
}
// One material per kind of tree and ground plant, for permanent and streamed plants.
const plantPlane=new T.PlaneGeometry();
for(let i=0;i<2;i++){
  const mat=foliageMaterial(crown(i),i?.009:.013);
  const original=mat.map;
  finishes.watch(mat,i?"silverFir":"broadleaf",set=>{
    mat.map=set?.Diffuse||original;mat.alphaTest=set?.Diffuse ? .265:.4;
    mat.color.setScalar(set?1.28:1);mat.useLeaf();mat.needsUpdate=true;
  });
  treeMaterials.push(mat);
}
const meadowMat=foliageMaterial(blades(0),.12,86),flowerMat=foliageMaterial(blades(2),.16,71);
