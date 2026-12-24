// Renderer-independent climate. Time constants are real driving seconds,
// independent of the player's choice of clock speed.
const weatherNames=['Clear','Partly cloudy','Overcast','Light rain','Heavy rain','Fog','Snow'];
const seasonNames=['Spring','Summer','Autumn','Winter'];
const forecasts=[
  [0,1,1,2,3,3,4,5],[0,0,0,1,1,2,3],[1,2,2,3,3,4,4,5],[0,1,2,5,6,6,6]
];
// Cloud cover, precipitation, fog, wind speed and snowfall.
const fronts=[[.04,0,0,.49,0],[.35,0,0,.72,0],[.86,0,.12,.95,0],[.87,.39,.22,1.2,0],
  [1,1,.58,2.1,0],[.76,0,1,.31,0],[.94,0,.47,1.04,1]];
class Climate{
  constructor(){
    this.random=seeded(7401);this.elapsed=this.days=0;this.auto=true;this.period=0;
    this.set(1,1,true);
  }
  set(id,season,immediate=false){
    this.season=season;this.id=id===6&&season!==3?3:id;
    this.countdown=98+this.random()*129;
    if(immediate){
      this.wet=fronts[this.id][1];this.blend(1);
    }
  }
  blend(t){
    const v=fronts[this.id];
    this.cloud=mix(this.cloud||0,v[0],t);this.rain=mix(this.rain||0,v[1],t);
    this.fog=mix(this.fog||0,v[2],t);this.wind=mix(this.wind||0,v[3],t);
    this.snow=mix(this.snow||0,v[4],t);
    this.spring=mix(this.spring||0,+(this.season===0),t);
    this.autumn=mix(this.autumn||0,+(this.season===2),t);
    this.winter=mix(this.winter||0,+(this.season===3),t);
  }
  step(h,rate){
    this.elapsed+=h;this.countdown-=h;
    if(this.period){
      this.days+=h*rate/86400;
      if(this.days>=this.period){
        this.days=0;this.set(this.id,(this.season+1)%4);this.countdown=0;
      }
    }
    if(this.auto&&this.countdown<=0){
      const bag=forecasts[this.season].filter(i=>i!==this.id);
      this.set(bag[Math.floor(this.random()*bag.length)],this.season);
    }
    this.blend(Math.min(1,h/5.2));
    this.wet=clamp(this.wet+h*(this.rain*.105-(1-this.rain)*(.009+.012*(1-this.cloud))),0,1);
  }
}

// Relative grip retention by tread. Columns are wet asphalt, loose wet
// ground, packed snow and ice. Base load and temperature still apply.
const retention=[
  [.76,.71,.56,.34],[.84,.74,.55,.32],[.78,.65,.48,.28],
  [.63,.52,.37,.25],[.43,.44,.29,.19],[.71,.62,.45,.29],
  [.81,.94,.74,.42],[.52,.48,.31,.22],[.87,.84,.89,.61]
];
function contactWeather(w,climate,compound=0){
  const [wet,mud,snow,ice]=retention[compound];
  const loose=w.surface!=='asphalt',water=climate.wet,frost=climate.winter;
  // Frost lingers on the exposed pass and lake span.
  const freezing=world.exposed(w);
  const glaze=freezing?smooth((Math.sin(w.x*.057+w.z*.029)+.3)*.85):0;
  const damp=loose?(w.surface==='gravel'&&!w.dirt?mix(mud,1,.38):mud):wet;
  const standing=loose?0:.065*water*water*smooth((Math.abs(w.long)-19)/25);
  w.condition=frost>.5?(glaze>.5?'Ice':'Snow'):water<.06?w.surface:loose?
    (w.surface==='grass'||w.dirt?'Mud':'Wet gravel'):water<.46?'Damp':'Wet';
  w.dragLoss=(loose?water*(w.dirt?.045:.022):water*.003)+frost*.009;
  return mix(mix(1,damp,water)-standing,mix(snow,ice,glaze),frost);
}
