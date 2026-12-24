// One record per vehicle. Only the whitelisted build inputs survive reload.
// A failed write never invalidates the active in-memory car.
const library=new Map();
function buildKey(p){return 'horizon.build.v1.'+p.id}
function buildRecord(p){
  if(library.has(p.id))return library.get(p.id);
  const record={version:1,id:p.id,active:{},slots:[]};
  if(journey.career){
    const c=journey.data.cars[p.id];
    if(c){record.active=c.active;record.slots=JSON.parse(JSON.stringify(c.slots))}
    library.set(p.id,record);return record;
  }
  try{
    const raw=JSON.parse(storage.getItem(buildKey(p)));
    if(raw?.version===1&&raw.id===p.id){
      record.active=validatedBuild(p,raw.active);
      if(Array.isArray(raw.slots))for(const s of raw.slots.slice(0,12)){
        if(typeof s?.name==='string'&&s.name.trim()&&s.build&&typeof s.build==='object'){
          record.slots.push({name:s.name.trim().slice(0,32),build:validatedBuild(p,s.build)});
        }
      }
    }
  }catch{}
  library.set(p.id,record);return record;
}
function persistBuild(p){
  if(journey.career){
    try{journey.commit(s=>{s.cars[p.id].slots=buildRecord(p).slots});return true}
    catch{library.delete(p.id);return false}
  }
  try{storage.setItem(buildKey(p),JSON.stringify(buildRecord(p)));return true}
  catch{return false}
}
function installedCar(stock){return compileBuild(stock,buildRecord(stock).active)}
function decodeBuild(p,text){
  if(text.length>32768)throw Error('Build exceeds 32 KB');
  const raw=JSON.parse(text);
  if(raw?.version!==1||raw.id!==p.id||!raw.build||typeof raw.build!=='object'||Array.isArray(raw.build))
    throw Error('Choose a version 1 file for '+p.name);
  const clean=validatedBuild(p,raw.build);
  if(Object.keys(raw.build).length&&!Object.keys(clean).length)throw Error('No valid changes in file');
  return clean;
}
