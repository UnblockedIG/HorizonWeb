// One complete snapshot per write. Sandbox keeps its original garage keys.
const economy={
  prices:{stadt:0,minnow:12000,rhein:28000,boreal:35000,redwood:45000,kestrel:55000,titan:75000,raijin:115000,strata:180000,fulmine:250000},
  start:5000,
  costs:{
    intake:[500,950,1800],exhaust:[750,1550,2600],fuel:[600,1200,2200],ignition:[500,850,1400],
    cams:[2000,3500,5800],valves:[2000,3000,4200],pistons:[2200,4400,7200],block:[3000,6600,11000],
    cooling:[550,1100,1850],ecu:[1000,1750,3000],induction:[5000,7500,10000],charger:[4000,7500,13000],
    intercooler:[950,1800,3000],clutch:[750,1450,2250],transmission:[3000,4500,6000],shaft:[900,1850,3000],
    diff:[1350,2250,3900],layout:[5500],compound:[1500,2100,2800,3750,2100,2350,2900,1900],
    brakes:[1500,2400,3750],suspension:[2000,4100,3100,3600],weight:[2000,4500,7500],
    wheel:[750,1300,1900,3000],rim:[850,1300,750],paint:[450],alloy:[300],caliper:[250]
  },
  part(p,k,n){
    if(!n)return 0;
    const levels=this.costs[k],base=levels?levels[colourKeys.includes(k)?0:n-1]:Math.max(250,partPrice(k,n));
    return Math.round(base*(1+Math.min(.32,this.prices[p.id]/400000))/25)*25;
  },
  rewards:{Sprint:[2000,8000],Street:[2000,8000],Circuit:[3000,12000],Drag:[1000,5000],
    Rally:[2000,10000],Drift:[500,4000],Trap:[250,2000]},
  difficulty:[.72,.84,1,1.12,1.24,1.4]
};
const credits=n=>n.toLocaleString('en-GB')+' CR';
function newProfile(){
  return {version:1,balance:economy.start,earned:0,spent:0,parts:0,selected:'stadt',
    cars:{stadt:{active:{},owned:[],slots:[]}},records:{},cups:{},difficulty:1,grid:5,starts:0,wins:0,finishes:0,skills:0};
}
function itemKey(k,v){return k+'='+String(v).toLowerCase()}
function checkProfile(raw){
  const fail=()=>{throw Error('Unsupported or damaged save. Keep the original and import a valid v1 backup.')};
  if(!raw||raw.length>2000000)fail();
  const s=JSON.parse(raw);
  if(s?.version!==1||!s.cars?.stadt||!Object.hasOwn(s.cars,s.selected))fail();
  for(const k of ['balance','earned','spent','parts','difficulty','grid','starts','wins','finishes','skills'])
    if(!Number.isSafeInteger(s[k])||s[k]<0)fail();
  if(s.balance!==economy.start+s.earned-s.spent||s.grid>7||s.grid<1||s.difficulty>5)fail();
  for(const obj of [s.cars,s.records,s.cups]){
    if(!obj||typeof obj!=='object'||Array.isArray(obj))fail();
    for(const key of Object.keys(obj))if(!/^[a-z][a-z0-9-]{0,45}$/.test(key)||key in Object.prototype)fail();
  }
  for(const [id,c] of Object.entries(s.cars)){
    if(!Object.hasOwn(vehicles,id)||!Array.isArray(c?.owned)||!Array.isArray(c.slots)||c.slots.length>12)fail();
    const p=vehicles[id];
    const valid=b=>{
      if(!b||typeof b!=='object'||Array.isArray(b))fail();
      const cleaned=validatedBuild(p,b);
      for(const k of Object.keys(b))if(k!=='tune'&&cleaned[k]!==b[k])fail();
      return cleaned;
    };
    c.active=valid(c.active);
    for(const key of c.owned){
      const [k,v]=key.split('=');
      if(!Object.hasOwn(catalogue,k)||!v)fail();
      if(colourKeys.includes(k)?!/^#[a-f0-9]{6}$/.test(v):!(Number.isInteger(+v)&&+v>0&&+v<partOptions(p,k).length))fail();
    }
    for(const [k,v] of Object.entries(c.active))if(k!=='tune'&&!c.owned.includes(itemKey(k,v)))fail();
    c.slots=c.slots.map(slot=>{
      if(typeof slot?.name!=='string'||!slot.name.trim())fail();
      return {name:slot.name.slice(0,32),build:valid(slot.build)};
    });
  }
  for(const r of Object.values(s.records)){
    if(!r||!['count','place','time','score','lap'].every(k=>Number.isFinite(r[k])&&r[k]>=0))fail();
    if(r.splits!=null&&(!Array.isArray(r.splits)||r.splits.length>400||!r.splits.every(n=>Number.isFinite(n)&&n>=0)))fail();
  }
  for(const c of Object.values(s.cups)){
    if(!c||!Number.isSafeInteger(c.stage)||c.stage<0||c.stage>2||!Number.isSafeInteger(c.points)||c.points<0)fail();
    // Fields added with championships. Earlier snapshots only held stage and points.
    c.level??=1;c.count??=0;c.best??=0;c.rivals??=[];
    if(![c.level,c.count,c.best].every(n=>Number.isSafeInteger(n)&&n>=0)||c.level>5||
      !Array.isArray(c.rivals)||c.rivals.length>7||!c.rivals.every(n=>Number.isSafeInteger(n)&&n>=0))fail();
  }
  return s;
}
const journey={
  career:false,key:'horizon.career.v1',sandboxKey:'horizon.sandbox.events.v1',data:newProfile(),raw:null,
  read(key){try{return storage.getItem(key)}catch{return null}},
  init(){
    this.raw=this.read(this.sandboxKey);
    try{this.data=checkProfile(this.raw)}catch{this.data=newProfile()}
  },
  // Reject stale tabs before committing. Install in memory only after storage accepts the snapshot.
  commit(change){
    const key=this.career?this.key:this.sandboxKey;
    const next=JSON.parse(JSON.stringify(this.data));
    change(next);
    const raw=JSON.stringify(next),clean=checkProfile(raw);
    if(this.read(key)!==this.raw)throw Error('Save changed in another tab. Reload before continuing.');
    try{storage.setItem(key,raw)}catch{
      if(this.career)throw Error('Save failed. Check browser storage. Nothing charged.');
    }
    this.data=clean;this.raw=this.read(key);
  },
  debit(s,n){
    if(!Number.isSafeInteger(n)||n<0||n>s.balance)throw Error('Insufficient credits or invalid price.');
    s.balance-=n;s.spent+=n;
  },
  award(s,n){
    if(!this.career)return;
    if(!Number.isSafeInteger(n)||n<=0)throw Error('Invalid reward.');
    s.balance+=n;s.earned+=n;
  },
  buy(id){
    if(!this.career||!Object.hasOwn(economy.prices,id)||this.data.cars[id])throw Error('Unavailable vehicle.');
    this.commit(s=>{
      this.debit(s,economy.prices[id]);
      s.cars[id]={active:{},slots:[],owned:[]};
    });
  },
  quote(p){
    const c=this.data.cars[p.id],items=[];
    if(!c)throw Error('Purchase this vehicle first.');
    for(const [k,v] of Object.entries(p.build||{})){
      if(k==='tune'||c.owned.includes(itemKey(k,v)))continue;
      items.push({key:itemKey(k,v),name:catalogue[k][0],cost:economy.part(p,k,v)});
    }
    return {items,total:items.reduce((a,x)=>a+x.cost,0)};
  },
  install(p){
    const bill=this.quote(p);
    this.commit(s=>{
      this.debit(s,bill.total);
      s.selected=p.id;s.parts+=bill.items.length;
      const c=s.cars[p.id];c.active=p.build||{};
      c.owned.push(...bill.items.map(i=>i.key));
    });
  }
};
