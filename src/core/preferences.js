const aids=["tcs","abs","esc","assist"];
const worldOptions=['trafficDensity','peopleDensity','clockRate','seasonDays','season','front','autoSky','rainLevel','snowLevel','particles','wetReflections','ambience'];
const opts=[...worldOptions,"quality","transmission",...aids,"fov","volume","stats","debug",...graphicsOptions,...inputOptions,
  'steerSense','gasSense','brakeSense','camSense','uiScale','calm','engineVolume','cueVolume',
  'lookSense','lookFlipX','lookFlipY','lookCentre','lookDistance','lookSmooth'];
$('calm').checked=matchMedia('(prefers-reduced-motion: reduce)').matches;
try{
  const prefs=JSON.parse(storage.getItem('horizon.settings')||'{}');
  // Pre-5.1 Ultra inherited the global checkbox, even on first selection.
  if(typeof prefs.dynamic==='boolean'&&(prefs.graphicsVersion===1||prefs.quality!=='Ultra'))graphics.savedDynamic=prefs.dynamic;
  if("assists" in prefs)for(const id of aids)prefs[id]??=prefs.assists;
  for(const id of opts)if(id in prefs&&($(id).tagName!=="SELECT"||Array.from($(id).options).some(o=>o.value===prefs[id])))$(id)[$(id).type==='checkbox'?'checked':'value']=prefs[id];
  keymap.load(prefs.keys);
  if(prefs.pad)for(const i in codes){
    const c=prefs.pad[i];if(c===''||boundActions.includes(c)||c==='Escape')codes[i]=c;
  }
  // In 0.2.0 tire effects were independent of the main graphics preset.
  if('effects' in prefs && !('resolution' in prefs) && $('quality').selectedIndex<4){
    const level=$('quality').selectedIndex,effects=$('effects').selectedIndex;
    if(effects!==profiles[level].effects){
      preset(level);$('effects').selectedIndex=effects;$('quality').value='Custom';
    }
  }
}catch{}
function save(){
  const prefs={graphicsVersion:1};
  for(const id of opts)prefs[id]=$(id).type==='checkbox'?$(id).checked:$(id).value;
  prefs.keys=keymap.changes();prefs.pad=codes;
  try{storage.setItem('horizon.settings',JSON.stringify(prefs))}catch{}
}
