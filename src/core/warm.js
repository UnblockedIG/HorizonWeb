// Compile shaders before they are needed. Switching on the headlights changes
// every lit program in the world. The first dusk used to freeze for about 0.8 s.
// Issue a few at a time behind the menus, or between frames while driving.
const warm={
  queue:[],seen:new Set(),timer:0,compiled:0,
  key(o,lit){
    const g=o.geometry.attributes,m=o.material;
    return [m.uuid,m.version,+lit,+!!o.isInstancedMesh,+!!o.instanceColor,+o.receiveShadow,Object.keys(g).join()].join();
  },
  request(){
    this.queue.length=0;
    const seen=this.seen;
    scene.traverse(o=>{
      if(!o.isMesh&&!o.isPoints&&!o.isLine||Array.isArray(o.material))return;
      for(const lit of [false,true])if(!seen.has(this.key(o,lit)))this.queue.push([o,lit]);
    });
    if(this.queue.length&&!this.timer)this.timer=setTimeout(()=>this.step(),30);
  },
  step(){
    this.timer=0;
    // The garage borrows the car and its lamps. Wait until they are back.
    if(panel==='fleet'){this.timer=setTimeout(()=>this.step(),500);return}
    const end=performance.now()+2.5,shown=beams[0]?.visible;
    // Output conversion depends on the bound target, as in a real frame.
    renderer.setRenderTarget(film.target||null);
    while(this.queue.length&&performance.now()<end){
      const [o,lit]=this.queue.shift(),key=this.key(o,lit);
      if(this.seen.has(key))continue;
      this.seen.add(key);
      for(const b of beams)b.visible=lit;
      renderer.compile(o,camera,scene);this.compiled++;
    }
    for(const b of beams)b.visible=shown;
    renderer.setRenderTarget(null);
    if(this.queue.length)this.timer=setTimeout(()=>this.step(),state==='drive'?12:4);
    else if(this.seen.size>3000)this.seen.clear();
  }
};
