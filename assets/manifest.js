// Map variants are independent local WebP payloads in classic script wrappers.
// This permits on-demand decoding from file: without privileged file access.
const assetManifest={files:{},vehicles:{}};
const scans={
  broadleaf:2048,silverFir:2048,
  asphalt_02:4096,asphalt_track:2048,gravel_road:2048,brown_mud:1024,
  grass_ground:2048,leafy_grass:1024,withered_grass:1024,forest_ground_04:1024,
  rock_face:2048,sandy_gravel:1024,pine_bark:1024,brick_wall_001:1024,
  old_stone_wall:1024,grey_roof_tiles:1024,brushed_concrete:1024,
  oak_wood_planks:1024,brown_leather:1024,metal_plate:1024
};
for(const [name,max] of Object.entries(scans)){
  function register(channel,limit){
    const variants={},id=name+'-'+channel;
    for(let side=512;side<=limit;side*=2)variants[side]='surfaces/'+id+'-'+side+'.js';
    assetManifest.files[id]={type:'surface',variants,srgb:channel==='Diffuse',
      // Two scans mix several hues in one 4x4 block and stay full precision. The rest measured 38.9 dB or better.
      pack:channel==='Diffuse'?(name==='broadleaf'||name==='silverFir'?'leaf':name==='leafy_grass'||name==='grey_roof_tiles'?'plain':'colour'):channel==='nor_gl'?'normal':name==='metal_plate'?'plain':'pair'};
  }
  if(name!=='metal_plate'&&name!=='brown_leather')register('Diffuse',max);
  if(["broadleaf","silverFir","leafy_grass",'withered_grass','forest_ground_04','sandy_gravel'].includes(name))continue;
  register('nor_gl',name==='asphalt_02'?2048:1024);
  register('arm',1024);
  if(name==='asphalt_02')register('Displacement',1024);
}
