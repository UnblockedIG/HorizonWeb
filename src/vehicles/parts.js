// Every panel extension follows the surface generator of the selected car.
// Preserve wheel radius when fitting a larger rim by reducing sidewall depth.
const rimStyles=[null,[6,0,.112,.022,5],[5,.245,-.123,.013,5],[12,0,.36,.013,5],[9,.126,.034,.008,5]];
const ceramic=std(0x212632,.26,.63),titanium=std(0x586ddc,.19,.87);
function applyFinish(p){
  const kind=p.build?.finish||($('finish').selectedIndex===1?3:1);
  const [roughness,metalness,clearcoat,coat,env]=[null,[.224,.48,1,.095,.91],[.19,.08,1,.056,1.05],[.72,.18,.08,.62,.42],[.25,.51,1,.08,1.08]][kind];
  const pearl=kind===4 ? .92 : 0;
  if(paint.iridescence!==pearl)paint.needsUpdate=true;
  Object.assign(paint,{roughness,metalness,clearcoat,clearcoatRoughness:coat,envMapIntensity:env,iridescence:pearl,iridescenceIOR:1.62});
}
function applyStance(p){
  if(!p.travel)return;
  car.position.y+=(p.F.ride+p.R.ride)*.5;
  car.rotation.x+=(p.F.ride-p.R.ride)/p.wheelbase;
}
function styleParts(p,parts){
  const b=p.build;
  if(!b)return;
  const hood=[null,fascia,black][b.hood],tip=[null,chrome,ceramic,titanium][b.tips];
  if(hood)parts.get('hood').traverse(o=>{if(o.material===paint)o.material=hood});
  if(tip){
    const g=parts.get('exhaust');
    g.traverse(o=>{if(o.material===exhaustSteel)o.material=tip});
    g.position.z=.017;
  }
}
function fitLip(p,t,group,edge,back){
  const n=back?p.build?.diffuser:p.build?.splitter;
  if(!n)return;
  const dir=back?1:-1;
  t.panel(group,fascia,t.count(46,12),4,(u,v,i,j)=>{
    const [x,y,z]=edge(u,0),flare=.2+.8*Math.sin(Math.PI*u)**.4;
    const reach=(back?.029:.045)*n*flare;
    return [x*(1+.03*Math.abs(2*u-1)**5),y+[.012,.006,-.015,-.017,.012][j],
      z+dir*[-.108,reach,reach-.006,-.112,-.108][j]];
  },back);
  if(back){
    for(let i=-n-1;i<=n+1;i++){
      const [x,y,z]=edge(.5+i*.063,0);
      const fin=soft(group,graphite,.014,.054,.25,x,y-.012,z-.099+n*.016,.005);
      fin.rotation.x=-.15;
    }
  }else if(n===2)for(const u of [.18,.82]){
    const [x,y,z]=edge(u,0);
    pipe(group,chrome,.006,[[x,y+.102,z-.018],[x,y+.007,z-.036],[x,y+.002,z-.069]]);
  }
}
function fitSkirt(p,t,g,s,edge){
  if(!p.build?.skirts)return;
  t.panel(g,p.build.skirts===2?paint:graphite,t.count(24,7),4,(u,v,i,j)=>{
    const [x,y,z]=edge(u),end=(2*u-1)**8;
    return [x+s*[-.045,.034,.033,-.044,-.045][j],y+[.012,.008,-.012,-.012,.012][j]+.031*end,z];
  },s>0);
}
function fitSpoiler(a){
  const p=a.p,n=p.build?.wing;
  if(!n)return;
  // Replace the factory foil on its original mount. The hatch spoiler
  // follows the roof edge rather than the much lower boot deck.
  for(const child of [...a.wing.children]){child.geometry?.dispose();a.wing.remove(child)}
  const edge=coachPack[p.id]?.head.lines.roof;
  if(edge)return roofSpoiler(a,edge,n);
  const wide=p.width*.47,low=p.id==='minnow'||p.id==='fulmine';
  const rise=n===2?(low?.221:.306):(low?.091:.145);
  aero(a,wide*(n===2?1:.91),rise,n===2?.134:.098,wide*.56,n===2?fascia:paint,n===2);
}

// Hatch spoilers continue the modelled roof line: nine heights from the centre
// out, at two stations. The adjustable one adds a raised blade on two stands.
function roofSpoiler(a,edge,n){
  const half=edge[8][0],z0=edge[0][2],z1=edge[9][2],mat=n===2?fascia:paint;
  const roof=(x,z)=>{
    const f=Math.min(7.999,Math.abs(x)/half*8),i=Math.floor(f),y0=mix(edge[i][1],edge[i+1][1],f-i),y1=mix(edge[9+i][1],edge[10+i][1],f-i);
    return y1+(y1-y0)/(z1-z0)*(z-z1);
  };
  const end=1.852,lift=n===2?.004:.034;
  const rows=[[z0,-.003],[z0+.012,.0014],[z1,.004],[1.70,.007+lift*.2],[end-.04,.006+lift*.8],[end-.006,.006+lift],[end,lift],[end-.006,lift-.012],[1.72,-.030],[1.64,-.018]];
  a.panel(a.wing,mat,a.count(38,10),rows.length-1,(u,v,i,j)=>{
    const x=(2*u-1)*half,[z,y]=rows[j],s=Math.max(0,(z-1.62)/(end-1.62));
    return [x,roof(x,Math.min(z,1.80))+y,z-s*(.05*(2*u-1)**2+.055*Math.abs(2*u-1)**9)];
  },true).castShadow=true;
  if(a.near)a.line(a.wing,tail,.0055,a.sample(9,u=>[(u-.5)*.34,roof(0,1.80)-.030,end-.046]));
  if(n!==2)return;
  const y=roof(0,1.72)+.092,wide=.515;
  a.panel(a.wing,mat,a.count(38,10),a.count(16,7),(u,v)=>{
    const x=2*u-1,r=Math.sqrt(Math.max(0,1-x**18));
    return [x*wide,y-.020*x*x+r*(.013*Math.sin(tau*v)+.012*Math.cos(tau*v)),1.765-.040*x*x+.082*r*Math.cos(tau*v)];
  },true).castShadow=true;
  for(const s of [-1,1]){
    soft(a.wing,graphite,.012,.098,.085,s*.27,y-.046,1.735,.005).rotation.x=-.12;
    if(a.near)soft(a.wing,mat,.009,.062,.196,s*(wide+.002),y-.022,1.728,.004);
  }
}

// One generated wrapping map for the selected compound. Use the factory
// texture on stock tyres and release the optional map at every swap.
function tyreMarkings(p){
  if(rubber.map!==tread)surfaces.release(rubber.map);
  rubber.map=tread;
  const k=p.build?.compound;
  if(!k)return;
  const map=tex(1024,(c,w,h)=>{
    c.fillStyle='#b3b4b6';c.fillRect(0,0,w,h);
    c.fillStyle=c.strokeStyle='#54555a';
    const grooves=[0,4,3,2,0,3,2,0,5][k];
    for(let i=0;i<grooves;i++)c.fillRect(0,(.5+.07*(i-(grooves-1)/2))*h,w,5);
    if(grooves)for(let x=-32;x<=w;x+=k===6?32:16)for(const s of [-1,1]){
      c.lineWidth=k===6?8:3;c.beginPath();c.moveTo(x,h*.5);
      c.lineTo(x+11,h*(.5+.115*s));c.lineTo(x+(k===6?5:14),h*(.5+.194*s));c.stroke();
    }
    c.fillStyle=k===4||k===7?'#ffd86e':'#f1f2f2';c.font='bold 19px sans-serif';
    for(const y of [62,h-48])for(let j=0;j<4;j++)c.fillText('HW  /  '+compounds[k].toUpperCase(),j*256+9,y);
  },true,384);
  rubber.map=surfaces.add(map);
  if(surfaces.level>=0&&surfaces.level<2){
    const c=document.createElement('canvas'),stride=1<<(2-surfaces.level);
    c.width=1024/stride;c.height=384/stride;
    c.getContext('2d').drawImage(map.image,0,0,c.width,c.height);map.image=c;
  }
}
