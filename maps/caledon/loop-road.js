// The Glenmere loop is part of the permanent ground, not of a streamed tile.
function layLoop(){
  const mats=roadSurfaces;
  const pts=track.pts;
  function strip(start,end,a,b,m,lift,across=1){
    const geo=grid(end-start,across,(i,j)=>{
      const p=pts[(i+start)%pts.length];
      let off=mix(a,b,j/across);
      if(!m&&(!j||j===across))off+=Math.sin(4*p.s)*.104+.088*Math.cos(p.s*2.36);
      const x=p.x+Math.cos(p.a)*off,z=p.z+Math.sin(p.a)*off;
      const distance=i+start===pts.length?track.length:p.s;
      const u=m===2?(off+5)*.33:m?j/across:off*.21;
      return [x,ground(x,z)+lift,z,u,distance*200/track.length];
    });
    return mesh(scene,geo,mats[m]);
  }
  for(let i=0;i<pts.length;i+=360){
    const end=Math.min(i+360,pts.length);
    combineParts(scene,[-1,1].map(side=>strip(i,end,side*4.27,side*5.22,0,.032,3)));
    strip(i,end,-4.5,4.5,1,.055,14);
    const lines=[-1,1].map(s=>strip(i,end,s*4.19,s*4.3,2,.077));
    for(let j=Math.ceil(i/9)*9;j<end && j+3<pts.length;j+=9)
      lines.push(strip(j,j+3,-.074,.074,2,.077));
    combineParts(scene,lines);
  }
}
layLoop();
