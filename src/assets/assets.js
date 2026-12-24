// A lease pins the resource and its dependencies. Clone a model's scene
// for transforms, keeping immutable geometry and materials shared.
class AssetStore {
  constructor(manifest){
    this.files=manifest.files;
    this.cache=new Map();
    this.pending=0;this.total=0;this.failed=0;
  }
  progress(start,failed=false){
    const el=document.getElementById('assetProgress');
    clearTimeout(this.hide);
    if(start){
      if(!this.pending)this.total=this.failed=0;
      this.pending++;this.total++;
    }else this.pending--;
    if(failed)this.failed++;
    el.hidden=false;
    el.textContent='Assets '+(this.total-this.pending)+' / '+this.total+
      (this.failed?' · Using fallback':'');
    if(!this.pending)this.hide=setTimeout(()=>el.hidden=true,this.failed?4000:800);
  }
  acquire(id,level=surfaces.level,context=null){
    if(!Object.hasOwn(this.files,id))return {ready:Promise.resolve(null),release(){}};
    const spec=this.files[id];
    // Two tiers can use the very same authored map. Keep its image, upload
    // and lease when switching tiers. Ordinary pack textures may resample.
    const key=JSON.stringify([id,spec.type==='surface'?assetVariant(spec,level):level]);
    let entry=this.cache.get(key);
    if(!entry){
      const controller=new AbortController(),owned=new Set(),dependencies=[];
      const scope={
        signal:controller.signal,
        own(value){owned.add(value);return value},
        texture:name=>{
          if(this.files[name]?.type!=='texture')throw Error('Expected texture '+name);
          const lease=this.acquire(name,level);
          dependencies.push(lease);
          return lease.ready;
        }
      };
      entry={refs:0,dispose(){
        controller.abort();
        for(const item of owned)item.dispose();
        for(const lease of dependencies)lease.release();
        owned.clear();dependencies.length=0;
      }};
      this.cache.set(key,entry);
      this.progress(true);
      entry.ready=this.load(spec,level,context,scope).catch(error=>{
        if(entry.refs)console.warn('Asset unavailable',id,error.message);
        return null;
      }).then(value=>{
        this.progress(false,!value&&!!entry.refs);
        if(!entry.refs||!value){entry.dispose();return null}
        return value;
      });
    }
    entry.refs++;
    let released=false;
    return {ready:entry.ready,release:()=>{
      if(released)return;
      released=true;
      if(--entry.refs===0){this.cache.delete(key);entry.dispose()}
    }};
  }
  async load(spec,level,context,scope){
    if(spec.type==='material'){
      const options={...spec.factors};
      for(const key of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap']){
        if(spec[key]){
          options[key]=await scope.texture(spec[key]);
          if(!options[key])throw Error('Missing '+key);
        }
      }
      return scope.own(new T.MeshStandardMaterial(options));
    }
    if(spec.type==='audio'&&!context)throw Error('Audio decoding requires a Web Audio context');
    if(spec.type==="surface"){
      const path=assetVariant(spec,level);
      return assetTexture(await surfaceImage(path,scope.signal),level,spec,scope);
    }
    const url=assetURL(assetVariant(spec,level));
    const response=await assetFetch(url,scope.signal);
    if(spec.type==='texture')return assetTexture(await response.blob(),level,spec,scope);
    const bytes=await response.arrayBuffer();
    switch(spec.type){
      case 'model':return readModel(bytes,url,level,scope);
      case 'hdr':return scope.own(readEnvironment(bytes));
      case 'audio':return context.decodeAudioData(bytes);
      default:throw Error('Unknown asset type');
    }
  }
}
const assets=new AssetStore(assetManifest);
const assetRoot=new URL('assets/',document.baseURI);
function assetURL(path,base=assetRoot){
  if(typeof path!=='string'||!path||path.startsWith('/')||/[:\\%?#]/.test(path))throw Error('Expected local path');
  const url=new URL(path,base);
  if(!url.href.startsWith(assetRoot.href))throw Error('Outside asset folder');
  return url;
}
async function assetFetch(url,signal){
  if(url.protocol==='file:')throw Error('Use static HTTP for optional packs');
  const response=await fetch(url,{signal,mode:'same-origin',redirect:'error'});
  if(!response.ok)throw Error('HTTP '+response.status);
  return response;
}
