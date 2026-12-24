// Metres, kilograms, seconds. Heading zero faces -Z and turns clockwise.
const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
const mix = (a,b,t) => a+(b-a)*t;
const smooth = t => (t=clamp(t,0,1), t*t*(3-2*t));
const STEP = 1/120;
function seeded(seed) {
  return () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296);
}
function insideArea(x,z,b,pad=0){
  return Math.abs(x-b.x)<=b.w/2+pad&&Math.abs(z-b.z)<=b.d/2+pad;
}
