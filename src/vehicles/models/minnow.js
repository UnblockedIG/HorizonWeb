// Open tub, narrow shoulders and hinged lamps. The cover follows the exact
// bonnet patch in its stowed position. Both views share one pair of pivots.
coachDesigns.minnow={
  offset:.014,clearance:.132,gap:.038,form:[.226,.174,.036,.018],power:.031,hoodWidth:.71,
  roof:[-.644,-.21,.135,.935,.863,.74,.033,.022,.867],drop:0,frontSweep:.155,backSweep:.055,
  doors:[-.592,.651],seatZ:.472,handle:chrome,sill:true,
  wheel:[7,0,.028,.018,4],plate:[.539,'NA  160'],dash:[.027,.018,.043,.035,seat],
  body:[['F',.766,.431,.511],[-1.747,.923,.574,.576],[-1.491,.967,.664,.626],[-1.131,.998,.703,.669],
    [-.811,.984,.711,.709],[-.524,.948,.704,.719],[.257,.941,.694,.713],[.82,.977,.741,.745],
    [1.125,.998,.753,.746],[1.491,.988,.737,.749],[1.779,.934,.714,.73],['R',.846,.628,.688]],
  nose({sides,intake,lightBox,bead,band,driving,satin}){
    const mouth=intake(-.401,.401,.217,.145,-.031,0,0,.037);
    bead(graphite,.007,mouth,[[.032,.538],[.194,.46],[.5,.39],[.805,.46],[.967,.536]]);
    for(const s of sides){
      lightBox(.373*s,.616*s,.393,.061,.008,.018);
      band(driving,s*.403,s*.568,.407,.436,.026,.015,.007,.011);
      band(satin,s*.568,s*.612,.411,.436,.026,.004);
    }
  },
  tail({sides,lightBox,bead,circle,tip,band}){
    for(const s of sides){
      band(graphite,s*.297,s*.677,.451,.619,.016,0,.003,.081);
      circle(lens,.541*s,.54,.076,.023);
      circle(tail,.541*s,.54,.053,.029,.014);
      circle(lens,.388*s,.543,.054,.023);
      circle(white,.388*s,.543,.036,.029);
    }
    tip(.504,.203,.048);
  },
  detail({sides,attach,top,seal,line,panel,count,sample,near,wing,W}){
    for(const s of sides){
      const pivot=attach('pod'+s),x=s*.497,z=-1.424,y=top(z,s*.614)[1]+.009;
      pivot.position.set(x,y,z);
      const lid=(u,v)=>{
        const px=x+(v-.5)*.239,pz=z-.275*u;
        const q=top(pz,px/top(pz,1)[0],.012);
        return [px-x,q[1]-y,pz-z];
      };
      panel(pivot,paint,count(11,4),count(11,4),lid);
      for(const v of [0,1]){
        line(pivot,seal,.003,sample(7,u=>lid(u,v)));
        panel(pivot,seal,7,2,(u,k)=>{
          const q=lid(u,v);q[1]-=.133*k*u;q[2]+=.14*k*u;return q;
        });
      }
      panel(pivot,seal,10,3,(v,k)=>{
        const q=lid(1,v);q[1]-=.133*k;q[2]+=.14*k;return q;
      });
      line(pivot,seal,.003,sample(8,u=>lid(1,u)));
      const h=lid(1,.5)[1]-.061;
      ring(pivot,chrome,.076,.007,0,h,-.214).rotation.x=-.81;
      mesh(pivot,new T.CircleGeometry(.071,32),led,0,h,-.217).rotation.x=Math.PI-.81;
      if(near)ring(pivot,graphite,.081,.007,0,h,-.213).rotation.x=-.81;
    }
    line(wing,tail,.009,sample(9,u=>top(1.747,(u-.5)*.276,.011)));
  }
};
