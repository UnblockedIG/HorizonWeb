// Hardware colours and headlight height. Body recipes live in models/
// and raijin.js. Performance data belongs to vehicles.js.
const patterns={
  kestrel:{alloy:0x515661,caliper:0xe21c06,head:.521},
  raijin:{alloy:0x363944,caliper:0xf17318,head:.605},
  rhein:{alloy:0xbec3cd,caliper:0x424445,head:.614},
  redwood:{alloy:0x292932,caliper:0xd51e19,head:.623},
  strata:{alloy:0x42414a,caliper:0xffcf18,head:.69},
  fulmine:{alloy:0x23252a,caliper:0xc5ff19,head:.53},
  minnow:{alloy:0xc3c7c6,caliper:0x363536,head:.728},
  boreal:{alloy:0xb98b35,caliper:0xd6f92e,head:.607},
  titan:{alloy:0x302d3a,caliper:0xef3917,head:.611},
  stadt:{alloy:0x343a42,caliper:0x2166bd,head:.565}
};
function liftLights(on,dt){
  if(model.id!=='minnow')return;
  for(const s of [-1,1]){
    const joint=mounts.get('pod'+s);
    joint.rotation.x=mix(joint.rotation.x,on?.81:0,dt?1-Math.exp(-dt*10):1);
  }
}
