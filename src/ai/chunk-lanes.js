// Lanes of the loaded chunks. A street and the junction it leads to can lie in
// different chunks, so links between lanes are rebuilt at a junction whenever
// a chunk around it arrives or leaves. Same lane fields as lanes.js.
const chunkLanes={
  nodes:new Map(),chunks:new Map(),tiles:new Map(),lanes:new Set(),
  kinds:['street','lane','street','avenue','ramp','motorway'],
  node(id){
    let n=this.nodes.get(id);
    if(!n)this.nodes.set(id,n={id,x:0,z:0,in:[],out:[],bans:[]});
    return n;
  },
  add(c){
    const made=[],touched=new Set(),spots=[];
    for(const n of c.data.nodes){const m=this.node(n.id);m.x=c.x+n.x;m.z=c.z+n.z;m.known=true}
    for(const t of c.data.turns){const n=this.node(t.node);n.bans.push({...t,chunk:c});touched.add(n)}
    for(const r of c.data.roads){
      const from=this.node(r.from),to=this.node(r.to),line={kind:this.kinds[r.cls]||'street',name:'Street',width:r.half,lanes:r.fwd+r.back,speed:r.speed,oneWay:!r.back,road:r};
      touched.add(from);touched.add(to);
      const path=chunkTools.trace(r.pts),wide=r.lane||2*r.half/(r.fwd+r.back),side=r.lane?wide*(r.fwd+r.back)/2:r.half,first=path[0],last=path.at(-1);
      for(const [n,p] of [[from,first],[to,last]])if(!n.known){n.x=c.x+p.x;n.z=c.z+p.z}
      for(const back of [false,true])for(let k=0,n=back?r.back:r.fwd;k<n;k++){
        const o=(back?1:-1)*(r.lane?roomFor(r,side-wide*(k+.5)):side-wide*(k+.5)),list=back?path.slice().reverse():path;
        const l={from:back?to:from,to:back?from:to,index:k,count:n,line,offset:back?-o:o,next:[],speed:r.speed/3.6,chunk:c};
        const whole=pathData(list.map(p=>({x:c.x+p.x+p.nx*o,y:p.y,z:c.z+p.z+p.nz*o})));
        const room=g=>Math.min(whole.length*.4,g),a=room(back?r.gapB:r.gapA),b=whole.length-room(back?r.gapA:r.gapB);
        const end=d=>{const p=lanePose(whole,d);return {x:p.x,y:p.laneY,z:p.z}};
        Object.assign(l,pathData([end(a),...whole.points.filter(p=>p.distance>a+.05&&p.distance<b-.05),end(b)]));
        const rule=back?r.endA:r.endB;
        l.axis=Math.abs(Math.sin(l.points.at(-1).a))>.7?0:1;
        l.control=['free','signal','yield','stop','merge','signal'][rule]||'free';
        // Surveyed junctions say which streets share a green, and when it starts.
        if(c.data.version===2){l.axis=rule===5?1:0;l.phase=back?r.phaseA:r.phaseB}
        // Everyone with the same green may cross at once.
        l.phased=l.control==='signal';
        l.cross=line.kind!=='motorway'&&!r.level||l.control==='merge';
        // Two expressway lanes side by side allow a change of lane.
        if(line.kind==='motorway'&&k===1){l.other=made.at(-1);l.other.other=l}
        made.push(l);l.from.out.push(l);l.to.in.push(l);this.lanes.add(l);
        for(let d=8;d<l.length-10;d+=29){
          const p={...lanePose(l,d),lane:l,d},key=tileKey(p.x,p.z);
          if(!this.tiles.has(key))this.tiles.set(key,[]);
          this.tiles.get(key).push(p);spots.push(key);
        }
      }
    }
    this.chunks.set(c,{made,touched,spots:new Set(spots),signals:made.filter(l=>l.phased&&!l.index)});
    for(const n of touched)this.link(n);
  },
  remove(c){
    const own=this.chunks.get(c);if(!own)return;
    this.chunks.delete(c);
    const gone=new Set(own.made);
    for(const l of own.made){l.dead=true;this.lanes.delete(l)}
    for(const key of own.spots){
      const left=this.tiles.get(key).filter(p=>!gone.has(p.lane));
      if(left.length)this.tiles.set(key,left);else this.tiles.delete(key);
    }
    for(const n of own.touched){
      n.in=n.in.filter(l=>!l.dead);n.out=n.out.filter(l=>!l.dead);n.bans=n.bans.filter(b=>b.chunk!==c);
      if(n.in.length||n.out.length)this.link(n);else this.nodes.delete(n.id);
    }
    this.onRemove?.(own.made);
  },
  // Which lanes lead on from each lane that arrives here.
  link(n){
    // Where the usual rule leaves a lane without a way on, such as two lanes
    // that bend into one, a second look lets it take what there is.
    for(const spare of [false,true])for(const l of n.in){
      if(!spare)l.next=[];else if(l.next.length||l.other?.next.length)continue;
      const a=l.points.at(-1),far=l.count-1;
      for(const next of n.out){
        if(next.to===l.from)continue;
        if(n.bans.some(b=>b.from===l.line.road.id&&b.to===next.to.id))continue;
        const b=next.points[0],angle=turnAngle(b.a-a.a);
        if(Math.abs(angle)>2.6)continue;
        // The kerb lane turns left, the inner lane turns right, both go on.
        const left=angle<-.6,right=angle>.6;
        if(spare?next.index!==Math.min(l.index,next.count-1):left?l.index||next.index:right?l.index!==far||next.index!==next.count-1:next.index!==Math.min(l.index,next.count-1))continue;
        const k=Math.max(.2,Math.hypot(b.x-a.x,b.z-a.z)*(.34+.11*Math.abs(angle))),pts=[];
        for(let j=0;j<=8;j++){
          const t=j/8,u=1-t;
          pts.push({x:mix(a.x,b.x,smooth(t))+3*k*t*u*(u*Math.sin(a.a)-t*Math.sin(b.a)),y:mix(a.y,b.y,t),
            z:mix(a.z,b.z,smooth(t))-3*k*t*u*(u*Math.cos(a.a)-t*Math.cos(b.a))});
        }
        const link=pathData(pts);
        l.next.push({...link,next,angle,speed:Math.min(next.speed,l.speed,Math.sqrt(3.9*link.length/(.01+Math.abs(angle))))});
      }
    }
    for(const l of n.in){
      // Nobody turns round on the spot where there is another way on.
      const calm=l.next.filter(w=>Math.abs(w.angle)<2||w.length>2.5*Math.abs(w.angle));
      if(calm.length)l.next=calm;
    }
    for(const l of n.in)l.mustMerge=!l.next.length&&!!l.other?.next.length;
    this.onLink?.(n.in);
  },
  // Signal heads near a point, where the map lists them. Otherwise one stands
  // at each stop line.
  heads(p,reach=325){
    const out=[];
    for(const c of this.chunks.keys())if(c.data.heads?.length&&Math.max(Math.abs(c.x-p.x),Math.abs(c.z-p.z))<reach+chunkLand.tile/2)for(const h of c.data.heads)out.push({x:c.x+h.x,y:h.y,z:c.z+h.z,yaw:h.yaw,axis:h.axis,phase:h.phase});
    return out;
  },
  // Lanes that end at a signal near a point.
  near(p,reach=325){
    const out=[];
    for(const [c,own] of this.chunks)if(own.signals.length&&Math.max(Math.abs(c.x-p.x),Math.abs(c.z-p.z))<reach+chunkLand.tile/2)out.push(...own.signals);
    return out;
  }
};
