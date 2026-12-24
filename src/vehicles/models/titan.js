// Tall belt, broad haunches and recessed four-lamp muscle-car fascia.
coachDesigns.titan={
  offset:.119,clearance:.126,gap:.044,form:[.113,.096,.023,.019],power:.031,hoodWidth:.693,
  roof:[-.861,-.266,.892,1.651,.843,.746,.038,.031,.871],drop:.013,frontSweep:.159,backSweep:.107,
  doors:[-.788,.768],seatZ:.584,pillar:.616,mirror:graphite,handle:graphite,
  wheel:[6,0,.042,.023,5],plate:[.484,'620  SC'],dash:[.063,.057,.029,.082,seat],
  body:[['F',.91,.79,.817],[-2.186,.975,.84,.846],[-1.836,.993,.88,.874],[-1.475,.997,.922,.905],
    [-1.004,.982,.924,.939],[-.411,.968,.944,.958],[.327,.964,.97,.984],[.969,.987,1.007,1.025],
    [1.45,.997,1.036,1.043],[2.026,.991,1.031,1.051],[2.382,.967,.991,1.023],['R',.926,.929,.981]],
  nose({sides,band,intake,optic,circle,satin,lightBox,near}){
    band(graphite,-.857,.857,.45,.758,.012,.018,0,.049);
    band(black,-.843,.843,.476,.742,.018,.01,0,.047);
    intake(-.411,.411,.496,.217,.01,0,1);
    intake(-.624,.624,.19,.173,.012,0,3);
    for(const s of sides){
      for(const x of [.519,.721]){
        circle(exhaustBlack,x*s,.611,.103,.019);
        optic(s*x,.611,.075);
        circle(led,x*s,.611,.087,.027,.006);
      }
      if(near){
        circle(graphite,.739*s,.279,.062,.02);
        circle(satin,.739*s,.279,.046,.023,.006);
      }
    }
  },
  tail({sides,band,lightBox,tip,bead}){
    band(black,-.864,.864,.651,.907,.016,.013,0,.036);
    for(const s of sides){
      const bar=lightBox(.147*s,.821*s,.68,.198,.003,.005);
      bead(tail,.014,bar,[[.04,.48],[.068,.781],[.494,.8],[.922,.783],[.966,.464],[.928,.201],[.449,.203],[.063,.213],[.04,.48]]);
      band(white,.183*s,.306*s,.747,.806,.026,0,0,.018);
      tip(s*.614,.249,.057,1.76);
    }
    band(fascia,-.848,.848,.141,.361,.019,.038,0,.017,-.036);
  },
  detail(a){
    const {sides,hood,panel,count,top,meshwork,line,sample,near}=a;
    aero(a,.834,.081,.104,.608,graphite);
    for(const s of sides)duct(a,s,-1.713,-1.232,.598,.081,graphite,5);
    const scoop=(u,v)=>{
      const q=top(-1.964+.716*u,(2*v-1)*(.357+.046*u),.004);
      q[1]+=.069*(1-u*u)*(1-(2*v-1)**6);return q;
    };
    panel(hood,paint,count(16,4),count(29,8),scoop,true);
    panel(hood,meshwork,count(21,7),5,(u,v)=>{
      const q=scoop(0,u);q[1]-=.069*v*(1-(2*u-1)**6);return q;
    });
    if(near)line(hood,graphite,.008,sample(21,u=>scoop(0,u)));
  }
};
