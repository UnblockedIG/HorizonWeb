// Descriptors only. Provide real oriented gates for future route consumers.
// Civilian exclusions on race and loose roads do not remove their road shapes.
function routeGates(name,spacing){
  const line=routes.find(r=>r.name===name);
  if(!line)return [];
  const gates=[];
  for(const p of line.pts){
    if(gates.length&&p.s-gates.at(-1).s<spacing&&p!==line.pts.at(-1))continue;
    gates.push({x:p.x,z:p.z,a:p.angle,s:p.s,width:line.width*2});
  }
  return gates;
}
const eventSites={
  circuit:routeGates('Braeside Circuit',145),sprint:routeGates('Loch North',200),
  dirt:routeGates('Rowan Rally',140),drift:routeGates('Cairn Tor',85),
  speedTrap:routeGates('A82',320).slice(3,4),
  drag:[207,-193].map(z=>({x:-317,z,a:0,width:9,s:207-z})),
  dealer:townSites.dealer,garage:townSites.garage
};
