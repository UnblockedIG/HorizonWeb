// Continuous, permanent stone plinths are independent of scenery streaming.
const precincts=[
  {x:-1076,z:-158.35,w:94,d:3.5,side:-1},
  {x:-1076,z:-136,w:66,d:15,side:1,square:true},
  {x:-1225,z:-8.35,w:78,d:3.5,side:-1},
  {x:-773,z:8.35,w:70,d:3.5,side:1},
  {x:-923,z:-141.65,w:64,d:3.5,side:1},
  {x:-1077,z:211.65,w:48,d:3.5,side:-1},
  {x:-778,z:-291.65,w:62,d:3.5,side:1}
];
const townSites={dealer:{x:-925,z:-181},fuel:{x:-775,z:-176},garage:starts.garage};
function guardPrecincts(p){
  if(p.x> -650||p.x< -1360)return;
  const s=Math.sin(p.a),c=Math.cos(p.a),spec=p.spec;
  const offset=(.5-spec.bias)*spec.wheelbase;
  const w=(Math.abs(s)*spec.length+Math.abs(c)*spec.width)*.5;
  const d=(Math.abs(c)*spec.length+Math.abs(s)*spec.width)*.5;
  for(const z of precincts){
    const dx=p.x+s*offset-z.x,dz=p.z-c*offset-z.z;
    const ex=z.w*.5+w+.12-Math.abs(dx),ez=z.d*.5+d+.12-Math.abs(dz);
    if(ex<=0||ez<=0)continue;
    const x=ex<ez?Math.sign(dx)||1:0,v=x?0:Math.sign(dz)||1;
    p.x+=x*ex;p.z+=v*ez;
    const a=x*s-v*c,b=x*c+v*s,hit=Math.max(0,-(a*p.u+b*p.v));
    p.u+=a*hit;p.v+=b*hit;p.hit=Math.max(p.hit,Math.min(1,hit/10));
    p.yaw*=.68;
  }
}
defineMap({
  precincts,barrier:guardPrecincts,footPath,
  dealer:townSites.dealer,garage:townSites.garage
});
// Local pedestrian paths never reach an edge, even at a turnaround.
function footPath(zone,i,t){
  const side=zone.side,walk=i%3===0,sit=zone.square&&i%3===1;
  const a=i*3.87+t*.084;
  const x=zone.x+(sit?((i-1)/3%3-1)*7+((i-1)/9|0)*1.4-.7:walk?Math.sin(a)*(zone.w*.5-2):((i*17)%47/47-.5)*(zone.w-4));
  const z=zone.z+side*(zone.square?(walk?-5.6:sit?1:-2):walk?-.56:.48);
  return {x,z,walk,sit,angle:walk?Math.PI/2*Math.tanh(Math.cos(a)*20):(side>0?Math.PI:0)+(i%2?.56:-.56)};
}
