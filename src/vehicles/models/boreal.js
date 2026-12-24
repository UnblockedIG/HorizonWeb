// High four-door greenhouse, raised intercooler duct and deep rally wing.
coachDesigns.boreal={
  offset:-.019,clearance:.151,gap:.051,form:[.134,.106,.037,.028],power:.019,hoodWidth:.657,
  roof:[-.982,-.491,.995,1.617,.88,.779,.046,.045,.901],drop:.014,frontSweep:.172,backSweep:.132,
  doors:[-.828,.108,.975],seatZ:.46,pillar:.458,sill:true,mirror:graphite,
  wheel:[10,0,-.101,.014,5],plate:[.568,'RX  245'],dash:[.063,.054,.029,.042,seat],
  body:[['F',.88,.672,.742],[-2.052,.956,.758,.809],[-1.7,.987,.818,.842],[-1.326,.997,.866,.873],
    [-1.016,.987,.873,.882],[-.389,.963,.883,.901],[.473,.968,.925,.949],[.958,.989,.944,.977],
    [1.32,.998,.968,.991],[1.689,.975,.966,.998],[1.96,.956,.953,.986],['R',.904,.899,.966]],
  nose({sides,intake,bead,lightBox,optic,satin,circle,band,driving}){
    const grille=intake(-.364,.364,.484,.223,-.049,0,2,-.016);
    bead(graphite,.015,grille,[[0,.918],[.044,.098],[.5,.043],[.951,.094],[1,.92]]);
    intake(-.416,.416,.207,.166,.036,0,2);
    for(const s of sides){
      const eye=lightBox(.418*s,.776*s,.513,.156,.035,.023);
      optic(s*.63,.607,.054);
      bead(driving,.01,eye,[[.053,.77],[.68,.964],[.966,.812],[.897,.29],[.535,.159]]);
      intake(.509*s,.743*s,.235,.201,.034,.016,3);
      circle(satin,.627*s,.329,.058,.029,.009);
      circle(led,.627*s,.329,.042,.031);
    }
  },
  tail({sides,lightBox,band,tip,bead}){
    for(const s of sides){
      const lamp=lightBox(s*.32,s*.796,.687,.176,.029,.014);
      bead(tail,.021,lamp,[[.074,.80],[.533,.813],[.92,.71],[.921,.346],[.703,.18],[.498,.2]]);
      band(white,.373*s,.564*s,.731,.77,.028,.011,.014);
      tip(s*.511,.246,.05);tip(s*.631,.246,.05);
    }
    band(fascia,-.761,.761,.168,.347,.016,.052,0,.018,-.012);
    band(lens,-.081,.081,.274,.321,.025);
  },
  detail(a){
    const {hood,top,sides,panel,count,line,sample,seal,meshwork,trim,side,near}=a;
    aero(a,.781,.262,.13,.571,paint,true);
    const scoop=(u,v)=>{
      const q=top(-1.664+.504*u,(v-.5)*(.891-.152*u),.004);
      q[1]+=.082*(1-u**1.4)*(1-(2*v-1)**8);return q;
    };
    panel(hood,paint,count(21,5),count(32,9),scoop,true);
    panel(hood,meshwork,count(26,8),4,(u,v)=>{
      const q=scoop(0,u);q[1]-=.081*v*(1-(2*u-1)**8);return q;
    });
    line(hood,paint,.008,sample(25,u=>scoop(0,u)));
    if(near)for(const s of sides)line(trim,graphite,.017,[side(s,-.928,.704,.006),side(s,-.865,.701,.006),side(s,-.846,.569,.006)]);
  }
};
