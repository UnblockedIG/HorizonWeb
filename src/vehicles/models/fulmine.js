// Cab-forward wedge, angular light tunnels, shoulder intakes and engine cover.
coachDesigns.fulmine={
  offset:-.059,clearance:.102,gap:.031,form:[.182,.109,.027,.055],power:-.021,hoodWidth:.455,
  roof:[-1.238,-.362,.534,1.154,.836,.682,.026,.024,.843],drop:.015,frontSweep:.183,backSweep:.12,
  doors:[-.811,.568],seatZ:.441,pillar:.665,handle:graphite,mirror:fascia,
  wheel:[5,.242,.135,.016,5],plate:[.478,'V10  52'],dash:[.039,.069,.026,.064,fascia],
  body:[['F',.838,.408,.458],[-2.059,.931,.546,.505],[-1.795,.978,.667,.588],[-1.361,.998,.768,.669],
    [-1.051,.958,.778,.719],[-.532,.922,.761,.735],[.261,.921,.803,.786],[.83,.97,.891,.864],
    [1.315,.998,.926,.907],[1.791,.985,.876,.858],['R',.916,.767,.814]],
  nose({sides,intake,band,bead,lightBox}){
    intake(-.294,.294,.139,.121,-.059);
    for(const s of sides){
      const vent=intake(s*.386,s*.783,.141,.175,-.021,.017);
      bead(paint,.016,vent,[[.08,.94],[.285,.119],[.75,.116],[.937,.926]]);
      band(fascia,s*.285,s*.423,.115,.327,.023,.051,.009);
      const slit=lightBox(.459*s,.799*s,.322,.082,.031,.033);
      bead(led,.009,slit,[[.03,.11],[.471,.61],[.971,.706]]);
    }
  },
  tail({sides,intake,band,lightBox,bead,tip}){
    band(graphite,-.858,.858,.578,.759,.015,.032,0,.019,.009);
    for(const s of sides){
      const bar=lightBox(.314*s,.84*s,.624,.111,.018,.038);
      for(let j=0;j<3;j++){
        const a=.06+.29*j;
        bead(tail,.011,bar,[[a,.189],[a+.137,.525],[a,.857]]);
        bead(tail,.01,bar,[[a+.133,.525],[a+.273,.537]]);
      }
      band(white,.18*s,.298*s,.657,.686,.024,.012);
      intake(.33*s,.822*s,.349,.211,.046,.003);
      tip(.536*s,.237,.055,1.14);tip(.687*s,.237,.055,1.14);
    }
    band(fascia,-.804,.804,.118,.319,.021,.027,0,.02,.024);
  },
  detail(a){
    const {sides,seal,hood,top,near,trim,strip,count,line,driving,clear,F,sample,rear,panel,high}=a;
    for(const s of sides){
      flankDuct(a,s,.48,.204,.389,.484,.153,fascia);
      const lamp=(u,v,h=0)=>top(F+.047+.547*u,s*mix(.521+.411*u,.957,v),.011+h);
      panel(hood,seal,count(14,4),6,(u,v)=>lamp(u,v),s>0);
      if(near){
        const points=[[.085,.232],[.362,.45],[.237,.891]];
        line(hood,driving,.011,points.map(([u,v])=>lamp(u,v,.008)));
        line(hood,led,.009,[lamp(.36,.45,.008),lamp(.62,.519,.008),lamp(.898,.58,.008)]);
        panel(hood,clear,13,5,(u,v)=>lamp(u,v,.02));
      }
      if(high)for(let i=0;i<3;i++){
        const x=s*(.131+.091*i);
        strip(rear,seal,8,u=>[x,.098,1.814+.389*u],u=>[x,.136+.134*u,1.814+.389*u]);
      }
    }
    const path=(u,v)=>top(1.296+.743*u,(2*v-1)*(.611+.113*u),.01);
    panel(trim,seal,count(14,4),count(18,6),path);
    if(near)for(let i=1;i<=8;i++)line(trim,graphite,.021,sample(11,v=>path(i/9,v)));
  }
};
