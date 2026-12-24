// What an installed build looks like under the bonnet. Renderer-independent.
// Names match the groups of the engine bay model: slot plus variant.
const partList=k=>catalogue[k][0];
const tierOf=[0,0,2,3];   // Filters and pipes that look the same at the first step.
// Cars built from the shared part library. Each names what differs from this.
const commonBay={
  cover:'bonnet',panel:'hood',always:['tub','block','radiator','dress'],
  names:{airbox:['Factory airbox','Airbox with a panel filter','Cone filter and heat shield','Carbon airbox'],
    cover:['Factory engine cover'],
    duct:['Factory intake duct',,'Alloy intake pipe','Carbon intake pipe'],
    single:['Factory turbocharger','Quick-spool turbocharger','Sport turbocharger','High-flow turbocharger'],
    twin:['Twin turbochargers','Quick-spool twin turbochargers','Sport twin turbochargers','High-flow twin turbochargers'],
    blower:['Supercharger','Quick-response supercharger','Sport supercharger','High-flow supercharger'],
    cross:['Factory charge pipes','Silicone charge couplings','Alloy charge pipes, vent valve','Titanium charge pipes, gold valve'],
    pipes:['Twin charge pipes','Silicone charge couplings','Alloy charge pipes, vent valve','Titanium charge pipes, gold valve'],
    chill:['Charge cooler circuit','Larger charge cooler pump','Alloy charge cooler reservoir','Race charge cooler reservoir'],
    headers:['Factory manifold and heat shield',,'Tubular steel manifold','Titanium manifold'],
    coils:['Factory coil packs','High-energy coil packs','Sport coil packs','Race coil packs'],
    hoses:['Rubber coolant hoses','Silicone coolant hoses','High-flow coolant hoses'],
    tank:['Plastic expansion tank',,'Alloy expansion tank'],oil:[,,,'Remote oil filter and cooler lines'],
    rails:[,,'Sport fuel rail','Race fuel rail'],brace:[,'Alloy strut brace','Triangulated strut brace']},
  buried:{headers:['single','twin','feed','inlet','brace','cover'],single:['feed','brace','cover'],twin:['inlet','brace','cover'],oil:['cross','pipes','chill']},
  slots:{intake:['airbox','duct'],exhaust:['headers'],fuel:['rails'],ignition:['coils'],cooling:['tank','hoses','oil'],
    induction:['single','twin','blower','duct'],charger:['single','twin','blower'],intercooler:['cross','pipes','chill'],suspension:['brace']},
  // The groups shown for a build. t is the kind of induction fitted.
  layout(n,t){
    const parts=['coils'+n.ignition,'headers'+tierOf[n.exhaust],'hoses'+Math.min(2,n.cooling),'tank'+(n.cooling>1?2:0),'airbox'+n.intake],pipe=tierOf[n.intake];
    if(n.cooling===3)parts.push('oil3');
    if(n.fuel>1)parts.push('rails'+n.fuel);
    if(n.suspension)parts.push('brace'+[0,1,2,2,1][n.suspension]);
    if(t==='supercharged')parts.push('blower'+n.charger,'chill'+n.intercooler,'suck'+pipe);
    else{
      parts.push('manifold');
      if(t==='NA')parts.push('duct'+pipe);
      else if(t==='turbo')parts.push('single'+n.charger,'cross'+n.intercooler,'feed'+pipe);
      else parts.push('twin'+n.charger,'pipes'+n.intercooler,'inlet'+pipe);
    }
    // The plastic lid fits the factory engine only and hides coils and rails.
    if(t===this.factory&&!n.ignition&&n.fuel<2)parts.push('cover0');
    return parts;
  }
};
const sharedBay=spec=>{
  const bay={...commonBay,...spec};
  for(const k of ['names','buried','slots'])bay[k]={...commonBay[k],...spec[k]};
  return bay;
};
// view: where the inspection camera rests. It sits behind the car for facing -1.
const engineBays={
  stadt:sharedBay({code:'S20 2.0 turbo I4',factory:'turbo',view:{centre:[0,.70,-1.42],reach:1.75}}),
  kestrel:sharedBay({code:'K30 3.0 turbo I6',factory:'turbo',view:{centre:[0,.70,-1.47],reach:1.9}}),
  rhein:sharedBay({code:'S32 3.2 straight six',factory:'NA',view:{centre:[0,.70,-1.50],reach:1.85},
    names:{duct:['Factory intake bellows',,'Alloy intake pipe','Carbon intake pipe'],brace:['Factory strut brace','Alloy strut brace','Triangulated strut brace'],
      single:['Turbocharger','Quick-spool turbocharger','Sport turbocharger','High-flow turbocharger'],cross:['Charge pipes','Silicone charge couplings','Alloy charge pipes, vent valve','Titanium charge pipes, gold valve']},
    layout(n,t){const parts=commonBay.layout.call(this,n,t);return n.suspension?parts:[...parts,'brace0']}}),
  redwood:sharedBay({code:'5.0 cross-plane V8',factory:'NA',view:{centre:[0,.74,-1.52],reach:2.0},
    names:{cover:['Factory coil covers'],duct:['Factory intake bellows',,'Alloy intake pipe','Carbon intake pipe'],brace:['Factory stamped brace','Alloy strut brace','Triangulated strut brace'],
      single:['Turbocharger','Quick-spool turbocharger','Sport turbocharger','High-flow turbocharger'],cross:['Charge pipes','Silicone charge couplings','Alloy charge pipes, vent valve','Titanium charge pipes, gold valve'],
      headers:['Factory manifolds and heat shields',,'Tubular steel headers','Titanium headers'],rails:[,,'Sport fuel rails','Race fuel rails']},
    layout(n,t){const parts=commonBay.layout.call(this,n,t);return n.suspension?parts:[...parts,'brace0']}}),
  minnow:sharedBay({code:'1.6 twin-cam four',factory:'NA',view:{centre:[0,.62,-1.22],reach:1.55},
    names:{duct:['Factory intake hose',,'Alloy intake pipe','Carbon intake pipe'],coils:['Factory coil pack and plug leads','High-energy coil pack and leads','Coil-on-plug conversion','Race coil-on-plug kit'],
      single:['Turbocharger','Quick-spool turbocharger','Sport turbocharger','High-flow turbocharger'],cross:['Charge pipes','Silicone charge couplings','Alloy charge pipes, vent valve','Titanium charge pipes, gold valve'],
      tank:['Plastic coolant bottle',,'Alloy coolant tank']},
    // Bare cam cover. There is no plastic lid to take off.
    layout(n,t){return commonBay.layout.call(this,n,t).filter(g=>g!=='cover0')}}),
  boreal:sharedBay({code:'2.5 turbo flat four',factory:'turbo',view:{centre:[0,.72,-1.50],reach:1.9},
    names:{duct:['Factory intake hose',,'Alloy intake pipe','Carbon intake pipe'],feed:['Factory turbo inlet hose',,'Alloy turbo inlet pipe','Carbon turbo inlet pipe'],
      cross:['Factory top-mount intercooler','Top-mount intercooler, silicone couplings','Bar-and-plate top-mount intercooler','Race top-mount intercooler, gold valve'],
      pipes:['Top-mount intercooler with twin inlets','Twin-inlet intercooler, silicone couplings','Bar-and-plate twin-inlet intercooler','Race twin-inlet intercooler, gold valve'],
      headers:['Factory headers',,'Tubular steel headers','Titanium headers'],riser:['Factory up-pipe and heat shield',,'Steel up-pipe with lagging','Titanium up-pipe with gold wrap'],
      tank:['Coolant header tank',,'Alloy header tank'],rails:[,,'Sport fuel rails','Race fuel rails']},
    slots:{exhaust:['headers','riser']},buried:{headers:['single','twin','cross','pipes','manifold','blower','airbox'],riser:['cross','pipes','brace'],single:['cross','riser','brace'],twin:['pipes','riser','brace']},
    // The riser joins the headers to a turbo. There is no plastic engine cover.
    layout(n,t){const parts=commonBay.layout.call(this,n,t).filter(g=>g!=='cover0');return t==='turbo'||t==='twin turbo'?[...parts,'riser'+tierOf[n.exhaust]]:parts}}),
  titan:sharedBay({code:'6.2 supercharged V8',factory:'supercharged',view:{centre:[0,.74,-1.56],reach:2.05},
    names:{cover:['Factory coil covers'],suck:['Factory intake bellows',,'Alloy intake pipe','Carbon intake pipe'],duct:['Factory-style intake bellows',,'Alloy intake pipe','Carbon intake pipe'],
      blower:['Factory twin-screw supercharger','Quick-response supercharger','Sport supercharger','High-flow supercharger'],chill:['Factory charge cooler bottle','Larger charge cooler pump','Alloy charge cooler reservoir','Race charge cooler reservoir'],
      single:['Turbocharger','Quick-spool turbocharger','Sport turbocharger','High-flow turbocharger'],cross:['Charge pipes','Silicone charge couplings','Alloy charge pipes, vent valve','Titanium charge pipes, gold valve'],
      headers:['Factory manifolds and heat shields',,'Tubular steel headers','Titanium headers'],tank:['Coolant bottle',,'Alloy coolant tank'],rails:[,,'Sport fuel rails','Race fuel rails']},
    slots:{intake:['airbox','duct','suck'],induction:['single','twin','blower','duct']},buried:{headers:['single','twin','feed','inlet','brace','cover','suck','airbox','chill'],blower:['brace']}}),
  // The heads and exhausts sit under the car's hips, out of sight on the real
  // car as well. Those parts use the marked cutaway view.
  strata:sharedBay({code:'4.0 flat six',factory:'NA',cover:'engine lid',panel:'cover',carries:['wing'],view:{centre:[0,.72,1.74],reach:1.7,facing:-1,deck:1.12},
    always:['tub','block','dress'],cutaway:['headers'],
    names:{airbox:['Factory twin-mouth airbox','Airbox with panel filters','Twin cone filters and heat shields','Carbon airbox'],cover:['Factory injector covers'],
      duct:['Factory throttle duct',,'Alloy throttle pipe','Carbon throttle pipe'],
      single:['Turbocharger','Quick-spool turbocharger','Sport turbocharger','High-flow turbocharger'],cross:['Charge pipes','Silicone charge couplings','Alloy charge pipes, vent valve','Titanium charge pipes, gold valve'],
      headers:['Factory headers and silencer',,'Steel race headers','Titanium headers'],rails:[,,'Sport fuel rails','Race fuel rails'],
      brace:[,'Alloy rear tower brace','Triangulated rear tower brace'],tank:['Coolant bottle',,'Alloy coolant tank'],
      suck:['Blower inlet duct',,'Alloy blower inlet','Carbon blower inlet']},
    slots:{intake:['airbox','duct','suck']},buried:{headers:['tub','block','manifold','dress','airbox','duct','cover','coils','rails','single','twin','feed','inlet','cross','pipes','blower','chill','suck','brace','hoses','tank','oil'],single:['feed','brace'],twin:['inlet','brace'],coils:['cover','brace','hoses']}}),
  // The exhaust runs under the airboxes, so it uses the cutaway view too.
  fulmine:sharedBay({code:'5.2 V10',factory:'NA',cover:'engine cover',panel:'cover',view:{centre:[0,.76,1.27],reach:1.62,facing:-1,deck:1.06},
    always:['tub','block','dress'],cutaway:['headers'],
    names:{airbox:['Factory ribbed airbox cover','Twin airboxes with panel filters','Twin cone filters and heat shields','Twin carbon airboxes'],cover:['Factory coil covers'],
      duct:['Factory throttle hoses',,'Alloy throttle pipes','Carbon throttle pipes'],
      single:['Turbocharger','Quick-spool turbocharger','Sport turbocharger','High-flow turbocharger'],cross:['Charge pipes','Silicone charge couplings','Alloy charge pipes, vent valve','Titanium charge pipes, gold valve'],
      headers:['Factory manifolds and silencer',,'Steel race headers','Titanium headers'],rails:[,,'Sport fuel rails','Race fuel rails'],
      brace:['Factory cross brace','Alloy cross brace','Triangulated cross brace'],tank:['Coolant bottle',,'Alloy coolant tank'],
      suck:['Blower inlet hoses',,'Alloy blower inlets','Carbon blower inlets']},
    slots:{intake:['airbox','duct','suck']},buried:{headers:['tub','block','manifold','dress','airbox','duct','cover','coils','rails','single','twin','feed','inlet','cross','pipes','blower','chill','suck','brace','hoses','tank','oil'],single:['feed','brace','cross','airbox'],twin:['inlet','brace','pipes','airbox'],coils:['cover','brace','hoses'],tank:['brace']},
    layout(n,t){const parts=commonBay.layout.call(this,n,t);return n.suspension?parts:[...parts,'brace0']}}),
  raijin:{
    code:'VX38 3.8 V6',cover:'bonnet',panel:'hood',view:{centre:[0,.74,-1.45],reach:1.9},
    pairs:['airbox','feed','twin','headers','coils','rails','pipes'],
    always:['tub','block','radiator','filler','steer','dress'],
    // The groups shown for a build. t is the kind of induction fitted.
    layout(n,t){
      const parts=['coils'+n.ignition,'headers'+[0,0,2,3][n.exhaust],'hoses'+Math.min(2,n.cooling),'tank'+(n.cooling>1?2:0)];
      if(n.cooling===3)parts.push('oil3');
      if(n.fuel>1)parts.push('rails'+n.fuel);
      if(n.suspension)parts.push('brace'+[0,1,2,2,1][n.suspension]);
      if(t==='supercharged')parts.push('blower'+n.charger,'airbox'+n.intake);
      else{
        parts.push('runners','cover'+(n.intake===3?3:0));
        if(t==='turbo')parts.push('single'+n.charger,'cross'+n.intercooler);
        else{
          parts.push('airbox'+n.intake);
          if(t==='NA')parts.push('ducts');
          else parts.push('twin'+n.charger,'pipes'+n.intercooler,'feed'+[0,0,2,3][n.intake]);
        }
      }
      return parts;
    },
    // Component names, by group. The garage shows these beside the preview.
    names:{airbox:['Paper-element airboxes','Airboxes with panel filters','Cone filters and heat shields','Carbon airboxes'],
      cover:['Red-tray intake plenum',,,'Carbon intake plenum'],
      twin:['Factory twin turbochargers','Quick-spool twin turbochargers','Sport twin turbochargers','High-flow twin turbochargers'],
      single:['Single turbocharger','Quick-spool single turbocharger','Sport single turbocharger','High-flow single turbocharger'],
      blower:['Twin-screw supercharger','Quick-response supercharger','Sport supercharger','High-flow supercharger'],
      ducts:['Naturally aspirated intake ducts'],
      pipes:['Factory charge pipes','Silicone charge couplings','Alloy charge pipes, vent valves','Titanium charge pipes, gold valves'],
      cross:['Factory crossover pipe','Silicone crossover couplings','Alloy crossover pipe','Titanium crossover pipe'],
      headers:['Cast manifolds, heat shields',,'Tubular steel manifolds','Titanium manifolds'],
      coils:['Factory coil packs','High-energy coil packs','Sport coil packs','Race coil packs'],
      hoses:['Rubber coolant hoses','Silicone coolant hoses','High-flow coolant hoses'],
      tank:['Plastic expansion tank',,'Alloy expansion tank'],oil:[,,,'Remote oil filter and cooler lines'],
      rails:[,,'Sport fuel rails','Race fuel rails'],brace:[,'Alloy strut brace','Triangulated strut brace']},
    // Parts mounted low, and what has to fade for a clear look at them.
    buried:{twin:['pipes','airbox','feed','dress','brace','rails','headers'],headers:['pipes','airbox','feed','dress','brace','rails','ducts','cross','blower'],oil:['pipes','hoses','cross']},
    // Which slots each part changes, most telling first.
    slots:{intake:['airbox','cover'],exhaust:['headers'],fuel:['rails'],ignition:['coils'],cooling:['tank','hoses','oil'],
      induction:['single','blower','ducts','twin'],charger:['twin','single','blower'],intercooler:['pipes','cross'],suspension:['brace']}
  }
};
const slotOf=g=>g.replace(/\d+$/,''),variantOf=g=>+(g.match(/\d+$/)?.[0]||0);
function engineParts(stock,build){
  const bay=engineBays[stock.id];
  if(!bay)return null;
  const b=validatedBuild(stock,build),n={};
  for(const k of ['intake','exhaust','fuel','ignition','cooling','charger','intercooler','suspension'])n[k]=b[k]||0;
  return new Set([...bay.always,...bay.layout(n,inductionType(stock,b))]);
}
// Groups an option adds when it is fitted to a build. Empty for internal parts.
function partChange(stock,build,k,n){
  const now=engineParts(stock,{...build,[k]:0}),next=engineParts(stock,{...build,[k]:n});
  return now?[...next].filter(g=>!now.has(g)):[];
}
// The groups to look at for a part, whether or not it differs from stock.
function partGroupsInView(stock,build,k){
  const bay=engineBays[stock.id],shown=engineParts(stock,build);
  if(!bay?.slots[k])return [];
  for(const slot of bay.slots[k]){
    const list=[...shown].filter(g=>slotOf(g)===slot);
    if(list.length)return list;
  }
  return [];
}
// Groups to fade while a part is inspected.
function partsInTheWay(stock,build,k){
  const bay=engineBays[stock.id],list=k?partGroupsInView(stock,build,k):[],over=list.length&&bay.buried[slotOf(list[0])]||[];
  return new Set([...engineParts(stock,build)||[]].filter(g=>over.includes(slotOf(g))));
}
// True when a part shows only because the rest of the engine is see-through.
function seenThrough(stock,build,k){
  const bay=engineBays[stock.id],list=partGroupsInView(stock,build,k);
  return !!list.length&&(bay.cutaway||[]).includes(slotOf(list[0]));
}
function componentName(stock,build,k){
  const bay=engineBays[stock.id],b=build||{},list=partGroupsInView(stock,b,k);
  const name=list.map(g=>bay.names[slotOf(g)]?.[variantOf(g)]).find(Boolean);
  return name||partList(k)+' · '+partOptions(stock,k)[b[k]||0];
}
// Every engine part with its place in the bay. Internal parts never get
// invented scenery. The inspection list reports them instead.
function engineReport(stock,build){
  const b=validatedBuild(stock,build);
  return [...partGroups.Engine,...partGroups.Induction].filter(k=>k!=='charger'&&k!=='intercooler'||inductionType(stock,b)!=='NA').map(k=>({
    key:k,label:partList(k),option:partOptions(stock,k)[b[k]||0],level:b[k]||0,
    visible:partGroupsInView(stock,b,k).length>0,name:componentName(stock,b,k)}));
}
// Measured difference an option makes to the compiled car.
function partEffects(stock,build,k,n){
  const a=compileBuild(stock,{...build,[k]:0}),b=compileBuild(stock,{...build,[k]:n}),out=[];
  const torque=p=>Math.max(...p.torque),row=(label,x,y,unit,step=1)=>{
    const d=Math.round((y-x)/step)*step;
    if(d)out.push(label+' '+(d>0?'+':'−')+Math.abs(+d.toFixed(2))+unit);
  };
  row('Power',a.hp,b.hp,' hp');row('Torque',torque(a),torque(b),' Nm');row('Weight',a.mass,b.mass,' kg');
  row('Throttle response',100,100*b.response/a.response,'%');row('Rev limit',a.limit,b.limit,' rpm',10);
  row('Boost',a.pressureKpa??manifold(a)??0,b.pressureKpa??manifold(b)??0,' kPa');
  if(a.spool&&b.spool)row('Spool speed',100,100*b.spool/a.spool,'%');
  return out;
}
