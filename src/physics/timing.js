// Crossings measured in simulation seconds. Both axles must stay on the test straight.
class DragTimer {
  reset(){
    this.armed=false;this.elapsed=0;this.result=null;this.speed=0;
  }
  step(d,h){
    if(this.epoch!==d.epoch){this.reset();this.epoch=d.epoch;this.previous=d.z}
    if(!world.strip)return;
    const {area,from,to}=world.strip;
    const inside=d.wheels.every(w=>insideArea(w.x,w.z,area));
    if(!inside||d.z>from){
      this.reset();this.armed=inside&&d.z>from;
    }else if(this.armed&&!this.result){
      const length=this.previous-d.z;
      const dt=length>0?h*clamp((Math.min(from,this.previous)-Math.max(to,d.z))/length,0,1):h;
      this.elapsed+=dt;
      if(d.z<=to){this.result=this.elapsed;this.speed=Math.round(Math.hypot(d.u,d.v)*2.23694)}
    }
    this.previous=d.z;
  }
  display(el,d){
    el.hidden=!this.armed||this.epoch!==d.epoch;
    if(el.hidden)return;
    el.textContent=this.result?'400 M   ·   '+this.result.toFixed(2)+' s   ·   '+this.speed+' MPH    /    BRAKE':
      this.elapsed?Math.max(0,Math.round(d.z-world.strip.to))+' M   ·   '+this.elapsed.toFixed(2)+' s':'400 M   /   CROSS THE GREEN GATE';
  }
}
const timer=new DragTimer();
