// Long nose, twin roof scallops, a pinched waist and rising ducktail.
coachDesigns.kestrel={
  offset:.008,clearance:.114,gap:.037,form:[.224,.164,.055,.052],power:.012,hoodWidth:.58,
  roof:[-.709,-.17,.725,1.503,.815,.681,.038,.031,.89],bubble:.014,drop:.026,frontSweep:.206,backSweep:.196,
  doors:[-.632,.715],seatZ:.514,pillar:.692,handle:graphite,mirror:graphite,
  wheel:[5,.198,-.139,.013,5],plate:[.467,'R6  300'],dash:[.055,.046,.052,.046,fascia],
  body:[['F',.834,.533,.614],[-2.05,.911,.648,.644],[-1.74,.974,.773,.687],[-1.32,.997,.823,.724],
    [-.947,.956,.813,.767],[-.58,.911,.783,.812],[.03,.9,.799,.82],[.573,.942,.844,.851],
    [1.01,.985,.925,.905],[1.33,.998,.943,.907],[1.739,.981,.888,.912],[1.99,.938,.855,.948],['R',.857,.804,.9]],
  nose({sides,intake,band,lightBox,optic,bead,line,sample,high,front,seal,driving}){
    intake(-.394,.394,.182,.259,.129,0,0,-.014);
    band(paint,-.039,.039,.189,.453,.031,-.011);
    for(const s of sides){
      const inlet=intake(s*.453,s*.729,.177,.249,-.038,.033,2);
      bead(graphite,.012,inlet,[[0,.02],[.36,.01],[.92,.02],[1,.15],[1,.97]]);
      const lamp=lightBox(.348*s,.767*s,.437,.097,.046,.028);
      for(let k=0;k<(high?4:2);k++)optic(s*(.47+k*.068),.502+.009*k,.028);
      bead(driving,.008,lamp,[[0,.55],[.14,.105],[.42,.093],[.89,.1],[1,.53]]);
      line(front,seal,.005,sample(10,u=>lamp(.13+.82*u,.94,.003)));
    }
  },
  tail({sides,lightBox,bead,band,tip,near,face,line,rear,seal}){
    band(fascia,-.763,.763,.159,.366,.018,.07,0,.017,-.045);
    for(const s of sides){
      tip(s*.559,.243,.074);
      const light=lightBox(.287*s,.769*s,.678,.123,.008,.035);
      bead(tail,.015,light,[[.05,.77],[.39,.61],[.85,.69],[.94,.5],[.845,.27],[.54,.26],[.35,.38]]);
      if(near)line(rear,seal,.004,[face(s*.302,.66,.018),face(s*.436,.618,.018),face(s*.779,.617,.018)]);
    }
    band(white,-.077,.077,.236,.285,.031,-.021);
    band(tail,-.124,.124,.305,.322,.032);
  },
  detail(a){
    const {R,wing,panel,count,top,line,near,sides,side,trim,seal,hood}=a;
    panel(wing,paint,count(44,12),count(16,6),(u,v)=>{
      const x=2*u-1,z=R-.113+.093*Math.cos(tau*v);
      const q=top(z,.852*x);
      q[1]+=(1-x**6)*(.027+.026*Math.sin(tau*v)+.025*Math.cos(tau*v));return q;
    },true);
    if(near)for(const s of sides){
      flankDuct(a,s,.631,.275,.209,.455,.08,graphite);
      line(trim,seal,.009,[side(s,-.838,.702,.005),side(s,-.668,.731,.005),side(s,-.594,.764,.005)]);
      line(hood,seal,.006,[top(-1.43,s*.91,.005),top(-1.29,s*.918,.006),top(-1.077,s*.909,.006)]);
    }
  }
};
