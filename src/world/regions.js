// Absolute metres, north = -Z. A map file adds a region and a route builder
// before network.js. A region owns its terrain and portals.
const regions=[],builders=[],destinations=[],pads=[],lakes=[],starts={};
const tileSize=world.tile;
const tileKey=(x,z)=>cellId(Math.floor(x/tileSize),Math.floor(z/tileSize));
function addRegion(region,build){
  const {west,east,north,south}=region;
  if(regions.some(r=>r.id===region.id)||[west,east,north,south].some(n=>n%tileSize)||west>=east||north>=south)throw Error('Invalid region '+region.id);
  if(regions.some(r=>west<r.east&&east>r.west&&north<r.south&&south>r.north))throw Error('Overlapping regions');
  regions.push(region);if(build)builders.push(build);
}
function regionAt(x,z){
  for(const r of regions)if(x>=r.west&&x<r.east&&z>=r.north&&z<r.south)return r;
}
function bounds(){
  return {west:Math.min(...regions.map(r=>r.west)),east:Math.max(...regions.map(r=>r.east)),
    north:Math.min(...regions.map(r=>r.north)),south:Math.max(...regions.map(r=>r.south))};
}
// What every system may ask about a point. The map supplies the answers.
function ground(x,z){return world.ground(x,z)}
// Ground anywhere on the map, near or far, for drawing maps.
function farGround(x,z){return world.farGround?world.farGround(x,z):world.ground(x,z)}
// The highest ground or road that something at height y can rest on. In a
// tunnel that is the tunnel floor, not the street above it.
function floorAt(x,z,y){return world.floor(x,z,y)}
// The surface nearest to height y: a bridge deck, or the ground below it.
function deck(x,z,y){return world.deck(x,z,y)}
function unsafe(x,z,y){return world.unsafe(x,z,y)}
function district(x,z){return world.district(x,z)}
function forest(x,z){return world.forest(x,z)}
function waypoint(x,z){return world.waypoint(x,z)}
function markHeight(x,z,surface){return world.markHeight(x,z,surface)}
// Set contact data in place so suspension, tyres and effects share a surface.
function sampleContact(w,bodyY){world.contact(w,bodyY)}
function roadDist(x,z){return world.roadDist(x,z)}
provide({
  deck:(x,z)=>world.ground(x,z),floor:(x,z)=>world.ground(x,z),
  district:()=>world.name,forest:()=>false,
  waypoint:(x,z)=>recoveryPoint(x,z),
  markHeight:(x,z,surface)=>surface==='asphalt'?.083:surface==='gravel'?.051:.025,
  unsafe:(x,z,y)=>!Number.isFinite(x+z+y)||!regionAt(x,z)||y<ground(x,z)-3,
  // Height a car starts from. Fixed objects that hold it back, beyond the
  // round posts in `barriers`. Places cold enough to freeze first.
  startHeight:p=>p.deckY??p.y??ground(p.x,p.z),
  barrier(){},exposed:()=>false,
  // Lanes: which roads carry civilians, what controls a junction, and any
  // sideways taper of a slip road.
  civil:line=>!['race','dirt','gravel','access'].includes(line.kind),
  signal:()=>false,slip:()=>0,
  laneHeight:(car,x,z)=>deck(x,z,car.y??0)+.065,
  ambience:()=>({woods:false,town:false,lake:999}),
  precincts:[],outlines:()=>routes,labels:[],relief:()=>[52,82,71],
  dealerName:world.name,garageName:world.name
});
