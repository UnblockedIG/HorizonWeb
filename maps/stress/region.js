// The test city as a map. Address options:
//   ?map=stress&size=8|16|32   side in kilometres (8)
//   &at=far                    start near the far corner instead of the middle
//   &density=light|peak        fewer buildings than central Tokyo, or as many
//                              as in its densest square kilometre
// It uses no Tokyo data and is never offered to players.
const cityAsk=new URLSearchParams(location.search);
const citySize=({8:8192,16:16384,32:32768})[cityAsk.get('size')]||8192;
const cityPlots=({light:1,peak:7})[cityAsk.get('density')]||1.6;
const stressCity=makeStressCity(citySize,world.tile,cityPlots);
// The pattern repeats every 2,048 m, so the last whole block of the far corner
// holds the same work as the middle.
const cityFar=(citySize/4096-1)*2048;
function cityPlace(x,z,offset,lift=0,turn=0){
  const [u,v]=stressCity.warp(x,z),step=turn===1?[0,-2]:turn===2?[-2,0]:turn===3?[0,2]:[2,0],[p,q]=stressCity.warp(x+step[0],z+step[1]);
  return {x:u,z:v,y:stressCity.height(u,v)+lift+.05,a:Math.atan2(p-u,v-q),offset};
}
addRegion({id:'city',west:-citySize/2,east:citySize/2,north:-citySize/2,south:citySize/2,seed:77});
{
  const at=stressCity.at,o=cityAsk.get('at')==='far'?cityFar:0;
  Object.assign(starts,{
    // An avenue, a side street, the deck of an expressway, and an underpass.
    centre:cityPlace(at(2)+20,at(0),5.55),
    far:cityPlace(at(2)+20+cityFar,at(0)+cityFar,5.55),
    lane:cityPlace(at(1)+20+o,at(3)+o,1.35),
    deck:cityPlace(at(2)+o+20,at(8)+o-4.4,2,9.5),
    tunnel:cityPlace(at(0)+o,at(3)+o,5.55,0,1)
  });
}
chunkMap({
  title:{tag:'Engine test',name:['Stress','City'],place:'Not a real place'},
  seed:77,home:cityAsk.get('at')==='far'?starts.far:starts.centre,
  source:{make:makeStressCity,args:[citySize,world.tile,cityPlots]},
  farGround:(x,z)=>stressCity.height(x,z),relief:()=>[74,82,88],
  kits:'street-kit',district:()=>'Stress city '+citySize/1024+' km',
  traffic:[0,16,40,80,120]
});
