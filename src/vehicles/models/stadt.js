// Short rear overhang, straight sill and upright, deeply glazed tailgate.
coachDesigns.stadt={
  offset:-.042,clearance:.128,gap:.039,form:[.145,.109,.019,.018],power:0,hoodWidth:.683,
  roof:[-1.064,-.462,1.486,1.916,.891,.793,.046,.024,.815],drop:.019,frontSweep:.142,backSweep:.064,
  doors:[-.789,.093,.964],seatZ:.468,pillar:.399,sill:true,mirror:chrome,
  wheel:[5,.209,.201,.014,5],plate:[.494,'R  200'],dash:[.04,.043,.027,.052,graphite],
  body:[['F',.88,.654,.694],[-1.915,.963,.733,.754],[-1.677,.989,.789,.806],[-1.322,.997,.839,.832],
    [-.988,.975,.85,.856],[-.435,.959,.864,.872],[.532,.965,.891,.899],[1.001,.989,.903,.916],
    [1.328,.997,.915,.93],[1.787,.984,.915,.938],['R',.902,.866,.91]],
  nose({sides,intake,lightBox,bead,band,optic,satin,driving}){
    intake(-.402,.402,.466,.181,.002,0,1);
    band(satin,-.383,.383,.531,.55,.029);
    intake(-.454,.454,.173,.208,.062,0,3);
    for(const s of sides){
      const eye=lightBox(s*.372,s*.789,.478,.151,.02,.015);
      for(let j=0;j<2;j++){
        const x=.059+.435*j;
        optic(s*(.477+.177*j),.565,.049);
        bead(driving,.008,eye,[[x,.69],[x+.065,.217],[x+.333,.224],[x+.405,.62]]);
      }
      intake(.499*s,.742*s,.184,.193,-.026,.031,2);
    }
  },
  tail({sides,band,tip,lightBox,bead,line,rear,face,sample,satin}){
    band(fascia,-.774,.774,.132,.302,.014,.023,0,.009,.026);
    for(const s of sides){
      const bar=lightBox(.308*s,.779*s,.665,.155,.056,-.026);
      bead(tail,.014,bar,[[.073,.755],[.422,.718],[.879,.792],[.951,.521],[.804,.274],[.514,.312]]);
      for(let i=0;i<3;i++)bead(tail,.009,bar,[[.42+.129*i,.688],[.455+.129*i,.291]]);
      band(white,s*.346,s*.489,.702,.733,.028,.012,.019);
      tip(s*.461,.221,.044);tip(s*.559,.221,.044);
      line(rear,graphite,.003,sample(13,u=>face(s*(.609-.117*u),.891-.502*u,.008)));
    }
    line(rear,satin,.008,sample(12,u=>face((u-.5)*.925,.368,.009)));
  },
  detail({wing,trim,side,top,panel,count,line,sample,near,H,sides}){
    panel(wing,paint,count(40,10),count(16,6),(u,v)=>{
      const x=u*2-1,r=Math.sqrt(Math.max(0,1-x**12));
      return [.725*x,H-.061-.042*x*x+.023*r*Math.sin(v*tau),1.545+.173*r*Math.cos(v*tau)-.064*x*x];
    },true);
    line(wing,tail,.007,sample(9,u=>[.34*(u-.5),H-.06,1.718-.004*(u-.5)**2]));
    if(near){
      line(trim,graphite,.011,[[.09,.942,1.981],[.159,.987,1.944],[.464,.981,1.929]]);
      for(const s of sides)line(trim,graphite,.007,sample(14,u=>side(s,-.866+1.72*u,.239+.034*u,.006)));
    }
  }
};
