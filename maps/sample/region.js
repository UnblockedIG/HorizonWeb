// The sample area: a small invented neighbourhood that went through the whole
// data conversion (tools/geo). It proves that a map can be read from files. It
// is never offered to players and holds no real geographic data.
packedMap('sample','maps/sample/data/',{
  title:{tag:'Engine test',name:['Sample','Area'],place:'Not a real place'},seed:9,
  kits:'street-kit',district:()=>'Sample area',traffic:[0,6,12,20,30],relief:()=>[74,82,88]
});
Object.assign(starts,{
  home:{x:-60,z:0,a:Math.PI/2,offset:4.9},
  bridge:{x:-240,z:-300,a:Math.PI,offset:4.9},
  tunnel:{x:240,z:-300,a:Math.PI,offset:4.9}
});
world.home=starts.home;
