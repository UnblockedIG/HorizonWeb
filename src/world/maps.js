// The loaded map. Shared code asks `world` for anything that depends on where
// the player is. docs/WORLD_ENGINE.md lists every member and who reads it.
const world=(()=>{
  const ready=Object.keys(mapList).filter(id=>mapList[id].status==='ready');
  const known=id=>typeof id==='string'&&Object.hasOwn(mapList,id);
  // The menu offers preview maps too, so a saved choice of one must hold.
  const offered=id=>known(id)&&['ready','preview'].includes(mapList[id].status);
  // The portable file carries one map.
  if(window.onlyMap)return {id:onlyMap,...mapList[onlyMap]};
  const asked=/[?&]map=([a-z][a-z0-9-]*)/.exec(location.search)?.[1];
  let stored=null;
  try{stored=localStorage.getItem('horizon.map')}catch{}
  const id=known(asked)?asked:offered(stored)?stored:ready[0];
  return {id,...mapList[id]};
})();
// Filled by the index file of a map that is read from packs.
const mapData={};
// Test maps leave the player's saves, settings and routes alone.
world.scratch=world.status==='test';
world.preview=world.status==='preview';
// The loading bar also counts the map's own scripts.
if(typeof bootTotal==='number')bootTotal+=Object.values(world.files).flat().length;
function defineMap(parts){return Object.assign(world,parts)}
// Fill in what a map did not define itself.
function provide(parts){for(const k in parts)world[k]??=parts[k]}
// Writes a stage of the map into the page, in order, before the next script.
function includeMap(stage,root=''){
  for(const file of world.files[stage]||[])document.write('<script src="'+root+file+'"><\/script>');
}
const readyMaps=()=>Object.entries(mapList).filter(([,m])=>m.status==='ready'||m.status==='preview').map(([id,m])=>({id,name:m.name,label:m.label||m.name,note:m.note||''}));
// Changing maps is a new page, so nothing of the old map can stay in memory.
function openMapPage(id){
  if(id===world.id||!readyMaps().some(m=>m.id===id))return;
  try{localStorage.setItem('horizon.map',id)}catch{}
  location.search='';location.reload();
}
