// Tokyo at full size, from survey data. The squares under data/ are written by
// tools/geo and must not be edited by hand. See TOKYO_MAP.md.
{
  const {names,labels,starts:places}=mapData.tokyo,quarters=labels.filter(l=>l[4]>0&&l[4]<3);
  const seen={x:Infinity,z:0,text:'Tokyo'};
  packedMap('tokyo','maps/tokyo/data/',{
    title:{tag:'Development preview',name:['Tokyo','Japan'],place:'Central Tokyo, full size'},seed:35668,
    surveyed:true,mountains:false,kmh:true,streetTitle:true,kits:'street-kit',traffic:[0,8,16,26,38],
    names:labels,places,atlas:{src:'maps/tokyo/data/map.png'},
    creditLine:'© OpenStreetMap contributors · Project PLATEAU (MLIT Japan) · Tokyo Metropolitan Government',
    creditNote:'The game uses processed copies of these data sets. They are simplified and combined, so the game is no survey or navigation map. Details are in TOKYO_MAP.md.',
    // The street under the car and the nearest quarter.
    district(x,z){
      if(Math.hypot(x-seen.x,z-seen.z)<8)return seen.text;
      seen.x=x;seen.z=z;return seen.text=this.whereabouts(x,z);
    },
    whereabouts(x,z){
      const road=chunkLand.surface(x,z,sim.y+.5,{}).road,known=road&&chunkLand.nearName(x,z,sim.y),name=known&&names[known-1];
      let best=null,far=1e9;for(const q of quarters){const d=(q[2]-x)**2+(q[3]-z)**2;if(d<far){far=d;best=q}}
      return (name?(name[1]||name[0])+', ':'')+(best?best[1]:'Tokyo');
    }
  });
  for(const s of places){starts[s.id]=s;destinations.push({id:s.id,name:s.name,description:s.description,x:s.x,z:s.z})}
  world.home=starts.shibuya||places[0];
}
