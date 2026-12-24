// Caledon's twenty events and four championships.
const stripLine={kind:'strip',width:9,pts:[{x:-312,z:207},{x:-312,z:-195.336}]};
defineEvent('launch','Westford Launch','Drag',stripLine,'Hold your lane and launch on green. A standing quarter mile.',{grid:1,spacing:65});
defineEvent('darran','Run to the Quay','Sprint','Darran Link','Sweep east to the water on a dry afternoon.',{grade:'A'});
defineEvent('glen','Glenmere Club','Circuit',{pts:track.pts,width:4.5,kind:'loop'},'Two laps through the lakeside switchbacks.',{laps:2,spacing:40,grade:'A'});
defineEvent('shore','Saltwater Run','Sprint','Shore Road','Chase the morning light down to Darran Beach.',{hour:7,weather:1});
defineEvent('mill','Mill to Birch','Sprint','Mill Lane','Thread the long farm bends. Expect autumn showers.',{hour:18,weather:3,season:2,unlock:1,grade:'S1'});
defineEvent('north','North Shore Classic','Sprint','Loch North','A fast return along the northern lakeshore.',{reverse:true,unlock:4,grid:7,weight:1.09});
defineEvent('braeside','Braeside Grand Prix','Circuit','Braeside Circuit','Late braking and long straights on a closed circuit.',{laps:2,unlock:2,grid:7,spacing:65});
defineEvent('market','Market Square Cup','Circuit',townCourse([[-1000,-300],[-700,-300],[-700,0],[-1300,0],[-1300,-300],[-1000,-300]]),'Three laps of the town perimeter. Brake before each right turn.',{laps:3,spacing:42,grade:'A',weather:1,hour:19,unlock:1});
defineEvent('afterdark','High Street Lights','Street',townCourse([[-1300,-150],[-850,-150],[-850,-300],[-700,-300],[-700,220]]),'Street lamps mark the turns. Watch for the left at the shops.',{hour:22,spacing:45,grid:4});
defineEvent('grid','Briarwick Switch','Street',townCourse([[-1150,220],[-1150,-300],[-850,-300],[-850,0],[-710,0]]),'A wet approach and a pair of sharp turns.',{hour:20,weather:4,unlock:2,spacing:42,grid:4});
defineEvent('express','Midnight Express','Street','A82','A closed eastbound carriageway under the stars.',{start:200,end:3230,hour:0,grid:7,unlock:3});
defineEvent('return','Rain Line','Drag',stripLine,'Race south in a downpour. Traction matters more than power.',{reverse:true,grid:1,spacing:65,weather:4,hour:17,unlock:1});
defineEvent('birch','Birch Trail Dash','Rally','Birch Trail','A short introduction to loose surfaces.',{grade:'A',grid:3});
defineEvent('rowan','Rowan Forest Stage','Rally','Rowan Rally','A twisting gravel stage beneath the autumn canopy.',{season:2,weather:3,unlock:2,spacing:55});
defineEvent('ice','Frostbound','Rally','Rowan Rally','Climb back through the forest on snow. Try winter tyres.',{season:3,weather:6,reverse:true,unlock:5,hour:8,spacing:55,weight:1.14});
defineEvent('tor','Cairn Slide','Drift','Cairn Tor','Link the mountain hairpins without leaving the course.',{targets:[500,1500,3200],grid:0,spacing:48,end:2130});
defineEvent('ridge','Heather Drift','Drift','Heather Ridge','Carry smooth slides between damp ridge bends.',{targets:[500,1400,3000],grid:0,weather:3,unlock:2,spacing:55});
defineEvent('beam','Western Flash','Trap','Raceway Drive','Build speed through the bend and cross the beam.',{targets:[85,130,170],grid:0,end:630});
defineEvent('downs','Downs Radar','Trap','South Downs','Tune gearing for the downhill run.',{targets:[95,125,160],grid:0,start:420,end:1120});
defineEvent('jet','Eastbound Jet','Trap','A82','Measure terminal speed on a clear stretch of the A82.',{targets:[165,220,270],grid:0,start:1980,end:3100,unlock:2});
// Three rounds each, on one difficulty against one named field.
cupList.push(
  {id:'newcomers',name:'Caledon Newcomers',events:['darran','glen','shore'],unlock:2,purse:18000,
    description:'Two sprints to the water with two laps of Glenmere between them. Built for starter cars.'},
  {id:'town',name:'Briarwick Lights',events:['market','afterdark','express'],unlock:4,purse:25000,
    description:'Town corners after sunset, then the empty motorway.'},
  {id:'loose',name:'Loose Surface Trophy',events:['birch','rowan','ice'],unlock:5,purse:28000,
    description:'Dust, wet gravel and snow. One car for all three.'},
  {id:'masters',name:'Caledon Masters',events:['north','braeside','express'],unlock:8,purse:36000,
    description:'Seven rivals over the fastest roads in the region.'}
);
