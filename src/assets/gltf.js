// Static glTF 2.0 subset. Vehicle motion is driven by chassis and wheel
// transforms in the game. Reject unsupported required features as a unit.
async function readModel(bytes,url,level,scope){
  const header=new DataView(bytes),decoder=new TextDecoder();
  let json=bytes,bin;
  if(header.getUint32(0,true)===0x46546c67){
    if(header.getUint32(4,true)!==2||header.getUint32(8,true)!==bytes.byteLength)throw Error('GLB header');
    for(let i=12;i<bytes.byteLength;){
      const length=header.getUint32(i,true),type=header.getUint32(i+4,true);
      i+=8;
      if(i+length>bytes.byteLength)throw Error('Truncated GLB');
      if(type===0x4e4f534a)json=bytes.slice(i,i+length);
      if(type===0x004e4942)bin=bytes.slice(i,i+length);
      i+=length;
    }
  }
  const doc=JSON.parse(decoder.decode(json));
  if(doc.asset?.version!=='2.0'||doc.extensionsRequired?.length)throw Error('Unsupported glTF version or required extension');
  async function resource(uri){
    if(uri.startsWith('data:')){
      const comma=uri.indexOf(',');
      if(!uri.slice(0,comma).endsWith(';base64'))throw Error('Expected base64');
      return Uint8Array.from(atob(uri.slice(comma+1)),v=>v.charCodeAt(0)).buffer;
    }
    return (await assetFetch(assetURL(uri,url),scope.signal)).arrayBuffer();
  }
  const buffers=[];
  for(const b of doc.buffers||[]){
    const data=b.uri?await resource(b.uri):bin;
    if(!data||data.byteLength<b.byteLength)throw Error('Missing glTF buffer');
    buffers.push(data);
  }
  function view(id){
    const v=doc.bufferViews[id];
    return new Uint8Array(buffers[v.buffer],v.byteOffset||0,v.byteLength);
  }
  const attributes=new Map();
  function attribute(id){
    if(attributes.has(id))return attributes.get(id);
    const a=doc.accessors[id],v=doc.bufferViews[a.bufferView];
    const ArrayType={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
    const size={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
    if(a.sparse||!ArrayType||!size||!Number.isInteger(a.count)||a.count<1)throw Error('Unsupported accessor');
    const data=view(a.bufferView),offset=a.byteOffset||0,unit=ArrayType.BYTES_PER_ELEMENT;
    const stride=v.byteStride||unit*size,length=(a.count-1)*stride+unit*size;
    if(offset<0||stride<unit*size||stride%unit||offset+length>data.byteLength)throw Error('Invalid accessor range');
    let values=new ArrayType(data.buffer,data.byteOffset+offset,length/unit);
    if(stride>unit*size){
      const packed=new ArrayType(a.count*size);
      for(let i=0;i<a.count;i++){
        const start=i*stride/unit;
        packed.set(values.subarray(start,start+size),i*size);
      }
      values=packed;
    }
    const result=new T.BufferAttribute(values,size,!!a.normalized);
    attributes.set(id,result);
    return result;
  }
  const textures=new Map(),materials=new Map(),meshes=new Map();
  async function texture(ref,srgb=false){
    const channel=ref.texCoord||0,key=[ref.index,srgb,channel].join('/');
    if(textures.has(key))return textures.get(key);
    const t=doc.textures[ref.index],image=doc.images[t.source];
    const sampler=doc.samplers?.[t.sampler]||{};
    const wrap=n=>({33071:T.ClampToEdgeWrapping,33648:T.MirroredRepeatWrapping}[n]??T.RepeatWrapping);
    const data=image.uri?await resource(image.uri):view(image.bufferView);
    const map=await assetTexture(new Blob([data],{type:image.mimeType||''}),level,
      {srgb,flipY:false,wrapS:wrap(sampler.wrapS),wrapT:wrap(sampler.wrapT)},scope);
    map.channel=channel;
    textures.set(key,map);
    return map;
  }
  async function material(id,vertexColors){
    const key=id+'/'+vertexColors;
    if(materials.has(key))return materials.get(key);
    const m=id===undefined?{}:doc.materials[id],p=m.pbrMetallicRoughness||{};
    const base=p.baseColorFactor||[1,1,1,1];
    const mat=scope.own(new T.MeshStandardMaterial({
      vertexColors,color:new T.Color().fromArray(base),opacity:m.alphaMode==='OPAQUE'||!m.alphaMode?1:base[3],
      metalness:p.metallicFactor??1,roughness:p.roughnessFactor??1,
      emissive:new T.Color().fromArray(m.emissiveFactor||[0,0,0]),
      side:m.doubleSided?T.DoubleSide:T.FrontSide,transparent:m.alphaMode==='BLEND',
      depthWrite:m.alphaMode!=='BLEND',alphaTest:m.alphaMode==='MASK'?(m.alphaCutoff??.5):0
    }));
    mat.name=m.name||'';
    if(p.baseColorTexture)mat.map=await texture(p.baseColorTexture,true);
    if(p.metallicRoughnessTexture)mat.metalnessMap=mat.roughnessMap=await texture(p.metallicRoughnessTexture);
    if(m.normalTexture){
      mat.normalMap=await texture(m.normalTexture);
      mat.normalScale.setScalar(m.normalTexture.scale??1);
    }
    if(m.occlusionTexture){
      mat.aoMap=await texture(m.occlusionTexture);
      mat.aoMapIntensity=m.occlusionTexture.strength??1;
    }
    if(m.emissiveTexture)mat.emissiveMap=await texture(m.emissiveTexture,true);
    materials.set(key,mat);
    return mat;
  }
  async function meshGroup(id){
    if(meshes.has(id))return meshes.get(id).clone();
    const group=new T.Group();
    for(const p of doc.meshes[id].primitives){
      if((p.mode??4)!==4||p.targets)throw Error('Expected static triangles');
      const geo=scope.own(new T.BufferGeometry());
      const names={POSITION:'position',NORMAL:'normal',TANGENT:'tangent',TEXCOORD_0:'uv',TEXCOORD_1:'uv1',COLOR_0:'color'};
      for(const [key,name] of Object.entries(names)){
        if(key in p.attributes)geo.setAttribute(name,attribute(p.attributes[key]));
      }
      const pos=geo.attributes.position;
      if(pos?.itemSize!==3||Object.values(geo.attributes).some(a=>a.count!==pos.count))throw Error('Invalid mesh attributes');
      if(p.indices!==undefined){
        const index=attribute(p.indices);
        if(index.itemSize!==1||![5121,5123,5125].includes(doc.accessors[p.indices].componentType)||
          index.array.some(i=>i>=pos.count))throw Error('Invalid triangle index');
        geo.setIndex(index);
      }
      if(!geo.attributes.normal)geo.computeVertexNormals();
      const mat=await material(p.material,!!geo.attributes.color);
      const part=new T.Mesh(geo,mat);
      part.castShadow=part.receiveShadow=true;for(const m of [part.material].flat())receiveSun(m);
      group.add(part);
    }
    meshes.set(id,group);
    return group;
  }
  const seen=new Set();
  async function node(id){
    const n=doc.nodes[id];
    if(seen.has(id)||n.skin!==undefined)throw Error('Invalid hierarchy or skin');
    seen.add(id);
    const obj=n.mesh===undefined?new T.Group():await meshGroup(n.mesh);
    obj.name=n.name||'';
    if(n.matrix)new T.Matrix4().fromArray(n.matrix).decompose(obj.position,obj.quaternion,obj.scale);
    else{
      if(n.translation)obj.position.fromArray(n.translation);
      if(n.rotation)obj.quaternion.fromArray(n.rotation);
      if(n.scale)obj.scale.fromArray(n.scale);
    }
    for(const child of n.children||[])obj.add(await node(child));
    return obj;
  }
  const root=new T.Group();
  for(const id of doc.scenes[doc.scene??0].nodes)root.add(await node(id));
  if(!meshes.size)throw Error('Empty model');
  return root;
}
