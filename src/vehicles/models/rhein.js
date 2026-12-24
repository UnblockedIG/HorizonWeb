// Upright glasshouse, short front overhang, crisp sill and kicked quarter light.
coachDesigns.rhein={
  offset:.104,clearance:.132,gap:.036,form:[.117,.099,.026,.019],power:.029,hoodWidth:.63,
  roof:[-.856,-.379,.839,1.453,.872,.768,.036,.038,.902],drop:.019,frontSweep:.149,backSweep:.135,
  doors:[-.759,.614],seatZ:.493,pillar:.583,sill:true,handle:chrome,
  wheel:[8,.048,.016,.009,5],plate:[.529,'32S  46'],dash:[.036,.036,.023,.061,graphite],
  body:[['F',.891,.714,.757],[-1.955,.964,.758,.785],[-1.64,.988,.789,.799],[-1.34,.997,.817,.818],
    [-1.08,.98,.828,.839],[-.64,.958,.84,.864],[.38,.958,.866,.885],[.886,.981,.89,.913],
    [1.375,.997,.926,.939],[1.928,.974,.932,.946],['R',.922,.883,.918]],
  nose({sides,band,intake,optic,lightBox,line,front,sample,near,face,satin,circle}){
    intake(-.507,.507,.196,.185,.072,0,2);
    for(const s of sides){
      const surround=intake(.026*s,.284*s,.529,.164,-.02);
      line(front,satin,.009,[[0,0],[0,.96],[.39,1],[.94,.99],[1,.69],[1,.07],[.69,.01],[0,0]].map(([u,v])=>surround(u,v,.008)));
      if(near)for(let j=1;j<=7;j++)line(front,graphite,.006,[surround(j/8,.08,.009),surround(j/8,.95,.009)]);
      lightBox(.327*s,.775*s,.526,.158,.014,.009);
      for(const x of [.437,.612]){
        optic(x*s,.614,.071);
        circle(led,s*x,.614,.061,.035,.004);
      }
      band(satin,s*.703,s*.77,.544,.667,.026,.004);
      intake(.57*s,.743*s,.21,.131,-.02,.017);
      optic(.65*s,.285,.045);
      line(front,graphite,.014,sample(11,u=>face(s*(.297+.456*u),.463,.012)));
    }
  },
  tail({sides,band,lightBox,tip,bead,line,face,sample,rear}){
    band(graphite,-.541,.541,.166,.292,.018,.064);
    for(const s of sides){
      const light=lightBox(.382*s,.797*s,.666,.166,.007,-.014);
      bead(tail,.023,light,[[.062,.24],[.47,.24],[.93,.24]]);
      bead(tail,.013,light,[[.09,.81],[.53,.81],[.92,.81]]);
      band(white,.398*s,.575*s,.746,.781,.028,.005,.004);
      tip(.241*s,.231,.042);tip(.339*s,.231,.042);
      line(rear,graphite,.013,sample(13,u=>face(s*(.022+.756*u),.404,.011)));
    }
  },
  detail({R,top,wing,side,sides,sample,line,near,trim,seal,satin}){
    line(wing,paint,.02,sample(25,u=>top(R-.049,(u-.5)*1.76,.013)),8);
    if(near)for(const s of sides){
      const vent=u=>side(s,-.938+.173*u,.648+.011*u,.007);
      line(trim,seal,.028,sample(7,vent));
      for(const y of [-.011,.011])line(trim,satin,.005,sample(7,u=>{
        const q=vent(u);q[0]+=s*.026;q[1]+=y;return q;
      }));
      line(trim,graphite,.009,sample(27,u=>side(s,-.978+1.946*u,.423+.014*u,.006)));
    }
  }
};
