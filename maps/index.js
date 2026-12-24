// Every map the game can load. One map is loaded per page, because its files
// share the page's scope with the engine. Add ?map=<id> to the address to open
// one directly.
//   status 'ready'   offered to players
//   status 'preview' offered to players for Sandbox driving only: no career,
//                    the same garage and settings, its own waypoints
//   status 'test'    engine tests only: never listed, never saves
//   label, note      how the title screen offers it
//   tile             side of one streamed square in metres
//   chunks           true for a map of streamed chunks instead of tiles
//   files            scripts by stage. land and sites hold no graphics, so the
//                    simulation tests can load them too.
const mapList={
  caledon:{name:'Caledon',status:'ready',label:'British Countryside',note:'Caledon, Scotland. Career, events and free driving.',tile:200,files:{
    land:['maps/caledon/land.js','maps/caledon/region.js'],
    sites:['maps/caledon/precincts.js','maps/caledon/event-sites.js','maps/caledon/trials.js'],
    look:['maps/caledon/look.js'],
    scenery:['maps/caledon/loop-road.js','maps/caledon/settlements.js','maps/caledon/vegetation.js','maps/caledon/roadside.js',
      'maps/caledon/proving.js','maps/caledon/neighbourhoods.js','maps/caledon/places.js'],
    events:['maps/caledon/events.js']
  }},
  // The test city takes &tile=128 or 512 to compare chunk sizes.
  stress:{name:'Stress city',status:'test',tile:+(/[?&]tile=(128|512)\b/.exec(location.search)||[])[1]||256,chunks:true,files:{land:['maps/stress/city.js','maps/stress/region.js'],sites:['maps/stress/trials.js']}},
  // Written by tools/geo from survey data. See TOKYO_MAP.md.
  tokyo:{name:'Tokyo, Japan',status:'preview',label:'Tokyo, Japan — Development Preview',note:'Central Tokyo at full size, 8 × 8 km. Sandbox driving in all ten cars.',tile:256,chunks:true,files:{land:['maps/tokyo/data/index.js','maps/tokyo/region.js'],look:['maps/tokyo/data/signs.js']}},
  // Output of the geographic converter, from invented sources.
  sample:{name:'Sample area',status:'test',tile:256,chunks:true,files:{land:['maps/sample/data/index.js','maps/sample/region.js']}}
};
