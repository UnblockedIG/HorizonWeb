// Earth to map. Transverse Mercator on the GRS80 ellipsoid, which the Japanese
// datum JGD2011 uses, as Kruger's series to the fourth order (well below a
// millimetre inside a city). x runs east and z runs south from the origin, in
// metres. Plane Rectangular zone IX is the same projection with its origin at
// 36 N, 139 50' E and a scale of 0.9999. A map uses its own centre and a scale
// of 1, so one metre in the game is one metre on the ground.
function makeProjection({lat,lon,scale=1}){
  const a=6378137,f=1/298.257222101,n=f/(2-f),n2=n*n,n3=n2*n,n4=n3*n,e=Math.sqrt(f*(2-f)),deg=Math.PI/180;
  const A=a/(1+n)*(1+n2/4+n4/64);
  const up=[n/2-2/3*n2+5/16*n3+41/180*n4,13/48*n2-3/5*n3+557/1440*n4,61/240*n3-103/140*n4,49561/161280*n4];
  const down=[n/2-2/3*n2+37/96*n3-n4/360,n2/48+n3/15-437/1440*n4,17/480*n3-37/840*n4,4397/161280*n4];
  const plane=(la,lo)=>{
    const p=la*deg,l=(lo-lon)*deg,s=Math.sin(p),t=Math.sinh(Math.atanh(s)-e*Math.atanh(e*s));
    const xi=Math.atan2(t,Math.cos(l)),eta=Math.atanh(Math.sin(l)/Math.hypot(1,t));
    let north=xi,east=eta;
    up.forEach((k,i)=>{const j=2*(i+1);north+=k*Math.sin(j*xi)*Math.cosh(j*eta);east+=k*Math.cos(j*xi)*Math.sinh(j*eta)});
    return [east*A*scale,north*A*scale];
  };
  const base=plane(lat,lon)[1];
  return {
    lat,lon,scale,
    toMap(la,lo){const [x,y]=plane(la,lo);return {x,z:base-y}},
    toEarth(x,z){
      const xi=(base-z)/(A*scale),eta=x/(A*scale);let p=xi,q=eta;
      down.forEach((k,i)=>{const j=2*(i+1);p-=k*Math.sin(j*xi)*Math.cosh(j*eta);q-=k*Math.cos(j*xi)*Math.sinh(j*eta)});
      // From the conformal latitude back to the real one.
      const t=Math.sin(p)/Math.hypot(Math.sinh(q),Math.cos(p));let s=t;
      for(let i=0;i<6;i++){
        const g=Math.sinh(e*Math.atanh(e*s/Math.hypot(1,s))),v=s*Math.hypot(1,g)-g*Math.hypot(1,s);
        s+=(t-v)/Math.hypot(1,v)*(1+(1-e*e)*s*s)/((1-e*e)*Math.hypot(1,s));
      }
      return {lat:Math.atan(s)/deg,lon:lon+Math.atan2(Math.sinh(q),Math.cos(p))/deg};
    }
  };
}
