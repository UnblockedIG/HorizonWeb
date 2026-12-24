// Deep shark nose, long fastback and a full-width black rear light panel.
coachDesigns.redwood={
  offset:.066,clearance:.122,gap:.039,form:[.161,.117,.033,.03],power:.046,hoodWidth:.618,
  roof:[-.766,-.154,.513,1.611,.836,.711,.035,.033,.876],drop:.023,frontSweep:.194,backSweep:.175,
  doors:[-.686,.725],seatZ:.566,pillar:.704,mirror:graphite,
  wheel:[10,0,.127,.016,5],plate:[.482,'GT  500'],dash:[.049,.057,.039,.071,graphite],
  body:[['F',.867,.687,.766],[-2.08,.948,.783,.802],[-1.719,.979,.838,.826],[-1.346,.998,.859,.843],
    [-1.005,.966,.842,.854],[-.51,.938,.831,.866],[.227,.935,.851,.889],[.809,.97,.913,.929],
    [1.299,.997,.964,.953],[1.893,.977,.947,.946],['R',.918,.879,.909]],
  nose({sides,band,intake,lightBox,bead,optic,line,front,satin,sample}){
    const grille=intake(-.418,.418,.414,.294,-.103,0,0,.016);
    line(front,graphite,.012,sample(20,u=>grille(u,1,.008)));
    intake(-.503,.503,.176,.137,.069);
    for(const s of sides){
      const eye=lightBox(s*.486,s*.815,.51,.145,.055,.014);
      optic(s*.706,.623,.057);
      for(let i=0;i<3;i++)bead(led,.007,eye,[[.11+i*.107,.21],[.184+i*.107,.86]]);
      bead(satin,.005,eye,[[.07,.93],[.57,.96],[.94,.87]]);
      intake(s*.568,s*.763,.217,.178,-.059,.043,2);
      band(led,s*.603,s*.778,.372,.403,.03,.009,.037);
    }
  },
  tail({sides,band,tip,bead,circle,satin}){
    band(graphite,-.838,.838,.618,.863,.014,.021);
    circle(satin,0,.743,.071,.022,.007);
    for(const s of sides){
      for(let i=0;i<3;i++){
        const x=.418+i*.144;
        const shell=band(lens,x*s,(x+.088)*s,.638,.842,.024,.002,.005,.018);
        bead(tail,.023,shell,[[.37,.12],[.61,.5],[.37,.89]]);
      }
      band(white,.308*s,.397*s,.69,.733,.027);
      tip(.554*s,.253,.052);tip(.677*s,.253,.052);
    }
    band(fascia,-.81,.81,.143,.349,.014,.02,0,.02,-.015);
  },
  detail(a){
    const {sides,top,R,wing,line,sample,near,side,trim}=a;
    line(wing,paint,.023,sample(27,u=>top(R-.083,1.776*(u-.5),.018)),8);
    for(const s of sides){
      duct(a,s,-1.864,-1.52,.498,.088,graphite,4);
      if(near)line(trim,chrome,.005,sample(9,u=>side(s,-.904+.106*u,.661,.009)));
    }
  }
};
