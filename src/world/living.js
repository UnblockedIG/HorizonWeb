// Light on the ground below a lamp, and windows with someone home.
// Created after all other scenery materials: where faces touch, the last one drawn shows.
const lightPool=new T.MeshBasicMaterial({map:tex(96,c=>{
  const glow=c.createRadialGradient(48,48,0,48,48,48);
  glow.addColorStop(0,'#fff2ca');glow.addColorStop(.42,'#ffd79777');glow.addColorStop(1,'#ffae6500');
  c.fillStyle=glow;c.fillRect(0,0,96,96);
},false),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0});
lightPool.visible=false;
const inhabited=std(0x9fbcd5,.29,.2,{emissive:0xffb25b,emissiveIntensity:0});
// Glue for the active free-roam session. The isolated A82 trial uses its own Drive.
const living={
  weather:new Climate(),fall:new Precipitation(),
  people:new Promenade(),
  traffic:new Traffic(),streets:new Streets(),
  rate:30,
  configure(source,p){
    const w=this.weather,init=!this.ready;
    if(!init&&!worldOptions.includes(source))return;
    this.ready=true;
    if(source==='season'&&$('season').selectedIndex!==3&&$('front').selectedIndex===6)$('front').selectedIndex=3;
    if($('front').selectedIndex===6)$('season').selectedIndex=3;
    if(init||source==='season'||source==='front')w.set($('front').selectedIndex,$('season').selectedIndex,init);
    if(source==='season'||source==='seasonDays')w.days=0;
    this.rate=+$('clockRate').value;w.period=+$('seasonDays').value;w.auto=$('autoSky').checked;
    this.fall.enabled=$('particles').checked;
    this.fall.rainQuality=$('rainLevel').selectedIndex;this.fall.snowQuality=$('snowLevel').selectedIndex;
    wetDetail.value=+$('wetReflections').checked;
    this.volume=+$('ambience').value/100;$('ambienceLabel').value=$('ambience').value+'%';
    this.people.level=$('peopleDensity').selectedIndex;this.people.last=-1;
    if(this.traffic.density!==$('trafficDensity').selectedIndex){
      this.traffic.density=$('trafficDensity').selectedIndex;this.restart(p);
    }
  },
  sync(){
    $('season').selectedIndex=this.weather.season;$('front').selectedIndex=this.weather.id;
    $('hour').value=graphics.clock;$('clockLabel').value=clockText(graphics.clock);
    $('conditions').textContent=seasonNames[this.weather.season]+' · '+weatherNames[this.weather.id];
  },
  light(trial){
    daylight(graphics.transition,trial?null:this.weather);
    const w=this.weather;
    scene.fog.density=graphics.fog+(trial?0:.009*w.fog+.009*w.fog**4);
    wind.value.set(trial?.72:w.wind,-.22);
    if(trial)surfaceClimate.value.set(0,0,0,0);
    else surfaceClimate.value.set(w.wet,w.spring,w.autumn,w.winter);
    const night=skyState.value.y;
    inhabited.emissiveIntensity=night*.92;
    lightPool.visible=night>.05;lightPool.opacity=night*.42;
  },
  restart(p){p.climate=this.weather;this.traffic.restart(p)},
  scenario(density,id,season,hour){
    this.traffic.density=density;this.weather.set(id,season,true);
    this.weather.auto=false;this.rate=0;
    graphics.clock=graphics.transition=hour;reflections.invalid=true;
  },
  step(p,h,contact=true){
    const w=this.weather,was=w.id,season=w.season;w.step(h,this.rate);p.climate=w;
    if(was!==w.id||season!==w.season)this.sync();
    if(this.rate){
      graphics.clock=(graphics.clock+this.rate*h/3600)%24;
      if(graphics.transition>23&&graphics.clock<1)graphics.transition=graphics.clock;
    }
    this.traffic.step(p,h,contact,1-.18*w.wet-.29*w.winter-.22*w.fog)
  },
  draw(trial){
    shiftOrigin(camera.position);
    const field=race?.field||this.traffic;
    this.fall.draw(this.weather,field.cars,trial);
    if(!trial)reflections.observeSky(graphics.transition,this.weather);
    this.people.draw(this.traffic.time,sim,trial);
    if(trial){this.streets.group.visible=false;return}
    this.streets.draw(field,skyState.value.y>.18||this.weather.fog>.24);
  }
};
living.traffic.outside=b=>living.streets.outside(b);
if(world.chunks){
  chunkLanes.onRemove=lanes=>living.traffic.drop(lanes);
  chunkLanes.onLink=lanes=>living.traffic.relink(lanes);
}
reflections.hidden.push(living.fall.group,living.streets.group,living.people.group);
