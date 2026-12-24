// Rear-engine roof arc, raised headlamp wings, swan-neck track aero.
coachDesigns.strata={
  offset:.057,clearance:.105,gap:.036,form:[.239,.182,.047,.035],power:-.019,hoodWidth:.487,
  roof:[-.902,-.254,.506,1.69,.811,.686,.044,.047,.866],drop:.018,frontSweep:.196,backSweep:.142,
  doors:[-.736,.656],seatZ:.47,pillar:.652,mirror:graphite,handle:graphite,
  wheel:[9,0,-.045,.012,1],plate:[.462,'RS  400'],dash:[.034,.045,.031,.042,fascia],
  body:[['F',.813,.487,.504],[-2.054,.911,.623,.589],[-1.741,.962,.761,.666],[-1.28,.997,.819,.716],
    [-1.053,.978,.819,.746],[-.766,.925,.789,.781],[-.037,.901,.767,.805],[.568,.944,.814,.846],
    [1.179,.998,.906,.915],[1.569,.997,.876,.879],[1.956,.974,.786,.827],['R',.878,.694,.739]],
  nose({sides,intake,band,bead,near,seal,meshwork}){
    intake(-.369,.369,.16,.226,.051);
    for(const s of sides){
      const inlet=intake(s*.398,s*.729,.166,.241,-.018,.024,2);
      bead(led,.01,inlet,[[.09,.89],[.477,.89],[.94,.87]]);
      if(near)band(graphite,.064*s,.343*s,.422,.455,.019,.018,-.002);
    }
  },
  tail({band,lightBox,tip,sides,bead,near,seal,meshwork}){
    band(seal,-.774,.774,.563,.671,.014,.023,0,.018,.026);
    band(tail,-.752,.752,.617,.642,.022,.001,0,.003,.026);
    for(const s of sides){
      const bar=lightBox(.423*s,.778*s,.553,.104,.041,.009);
      bead(tail,.013,bar,[[.02,.76],[.44,.764],[.939,.81],[.865,.22],[.203,.29]]);
      band(white,s*.483,s*.695,.593,.614,.029,.007,.019);
      tip(.076*s,.228,.061);
    }
    band(fascia,-.78,.78,.113,.331,.014,.042,0,.014,.042);
    if(near)band(meshwork,-.413,.413,.301,.367,.019,.038);
  },
  detail(a){
    const {sides,hood,top,F,seal,satin,driving,projector,clear,near,high,line,trim,count,sample}=a;
    aero(a,.884,.342,.142,.389,fascia,true);
    for(const s of sides){
      // Sample the full lamp assembly on the inclined nose so the lower
      // rim remains flush where the outer wing sweeps towards the wheel.
      const ellipse=(u,r,h,dx=0,dz=0)=>{
        const z=F+.337+.218*(r*Math.sin(tau*u)+dz);
        const x=.612+.126*(r*Math.cos(tau*u)+dx);
        return top(z,s*x/top(z,1)[0],h);
      };
      const disc=(mat,r,h,dx=0,dz=0)=>a.panel(hood,mat,count(44,12),count(6,2),
        (u,v)=>ellipse(u,r*v,h,dx,dz),s>0);
      disc(seal,1,.009);
      line(hood,paint,.011,sample(count(32,12),u=>ellipse(u,1,.012)));
      line(hood,satin,.005,sample(count(32,12),u=>ellipse(u,.89,.014)));
      disc(projector,.806,.013);
      disc(led,.283,.019);
      if(near){
        disc(clear,.88,.023);
        for(const dx of sides)for(const dy of sides)disc(driving,.118,.018,dx*.46,dy*.459);
        duct(a,s,-1.413,-1.024,.877,.054,graphite,6);
        line(trim,seal,.009,sample(7,u=>top(1.766+.238*u,s*.577,.006)));
      }
      if(high)for(let k=0;k<8;k++)line(trim,graphite,.011,sample(9,u=>top(1.792+.207*u,s*(.043+.068*k),.006)));
    }
  }
};
