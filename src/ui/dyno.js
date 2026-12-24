// The chart samples the same torque interpolation and boost demand as Drive.
// The table runs separate, automatic, assists-on cars on the Westford strip.
function plotBuild(stock,p,gears){
  const canvas=workElement(editor,'canvas');
  canvas.width=780;canvas.height=gears?278:407;
  canvas.setAttribute('aria-label',gears?'Speed at the rev limit for each gear':'Full throttle steady power, torque and gauge pressure against engine speed');
  const c=canvas.getContext('2d'),left=66,right=752,top=20,bottom=canvas.height-57;
  const blue='#7cdeff',orange='#ff8652',mint='#74ebc0';
  const cars=[stock,p],maxRPM=Math.ceil(Math.max(...cars.map(x=>x.limit))/1000)*1000;
  const speeds=cars.map(x=>x.ratios.slice(1).map((_,j)=>gearSpeed(x,j+1)));
  const limit=gears?Math.ceil(Math.max(...speeds.flat())/100)*100:Math.ceil(Math.max(...cars.flatMap(x=>[x.hp,buildStats(x).torque,manifold(x)]))/100)*100;
  const point=(x,y)=>[left+x*(right-left),bottom-y*(bottom-top)];
  c.fillStyle='#0a121c';c.fillRect(0,0,780,canvas.height);
  c.font='600 23px Barlow, sans-serif';c.fillStyle='#b1c2d2';c.lineWidth=2;
  const div=gears?4:5;
  for(let j=0;j<=div;j++){
    const [x,y]=point(0,j/div);c.strokeStyle='#283542';c.beginPath();c.moveTo(x,y);c.lineTo(right,y);c.stroke();
    c.textAlign='right';c.fillText(Math.round(limit*j/div),x-10,y+7);
  }
  c.textAlign='center';
  const count=gears?speeds[0].length:Math.ceil(maxRPM/2000);
  for(let j=gears?1:0;j<=count;j++){
    const x=point(gears?(j-.5)/count:j/count,0)[0];
    c.fillText(gears?'G'+j:Math.round(maxRPM*j/count),x,bottom+36);
  }
  cars.forEach((car,index)=>{
    c.globalAlpha=index?1:.56;
    if(gears){
      c.fillStyle=index?mint:'#abbfd3';
      speeds[index].forEach((v,j)=>{
        const [x,y]=point((j+.5)/count,v/limit);
        c.fillRect(x+(index?2:-25),y,23,bottom-y);
      });
    }else for(const [key,color] of [['hp',orange],['torque',blue],['boost',mint]]){
      if(!manifold(car)&&key==='boost')continue;
      c.lineWidth=index?5:3;c.strokeStyle=color;c.setLineDash(index?[]:[10,8]);c.beginPath();
      for(let j=0;j<=155;j++){
        const rpm=mix(car.idle,car.limit,j/155);
        c.lineTo(...point(rpm/maxRPM,dynoPoint(car,rpm)[key]/limit));
      }
      c.stroke();
    }
  });
}
function renderDyno(stock,p){
  workElement(editor,'h3','Engine · full throttle');
  const legend=workLine();
  for(const [txt,colour] of [['Power · hp','#ff8652'],['Torque · Nm','#7cdeff'],['Boost · kPa','#74ebc0']])
    workElement(legend,'span',txt).style.color=colour;
  plotBuild(stock,p,false);
  workNote('RPM  /  Dashed stock · Solid preview. Steady engine output before transmission losses. Boost lag appears during the strip test.');
  workElement(editor,'h3','Gear limits · km/h');
  plotBuild(stock,p,true);
  workNote('Grey stock · Green preview. Theoretical speeds at the limiter.');
  const grid=workElement(editor,'div','','benchGrid');
  function row(...cells){for(const text of cells)workElement(grid,'span',text)}
  row('Westford','Stock','Preview');
  const a=buildStats(stock),b=buildStats(p);
  row('Class',a.grade+' '+a.rating,b.grade+' '+b.rating);
  row('Peak power',stock.hp+' hp',p.hp+' hp');
  row('Mass',stock.mass+' kg',p.mass+' kg');
  row('Peak torque',a.torque+' Nm',b.torque+' Nm');
  const run=workButton(workLine(),'Run simulated tests',()=>{
    run.disabled=true;run.textContent='Testing…';
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!run.isConnected)return;
      const samples=[stripSample(stock,120),stripSample(p,120)];
      for(const [title,k,unit,digits] of [['0–100 km/h','sprint','s',2],['0–60 mph','sixty','s',2],['0–100 mph','hundred','s',2],
        ['¼ mile','quarter','s',2],['Trap speed','trap','km/h',1],['100–0 km/h','stop','m',1],['120 s peak','peak','km/h',1]]){
        row(title,...samples.map(sample=>sample[k]?sample[k].toFixed(digits)+' '+unit:'—'));
      }
      run.textContent='Simulation complete';run.scrollIntoView({block:'nearest'});
    }));
  });
  workNote('Automatic, assists on, standing start. The straight repeats for the speed test. Results come from a separate simulation. The green gate on the road times 400 m.');
  workElement(editor,'h3','Apply & test drive');
  for(const [text,key] of [['Westford strip','drag'],['A82 expressway','motorway'],['Braeside circuit','circuit']]){
    workButton(workLine(),text,()=>{if(journey.career)checkout(key);else if(closeFleet(true))travel(key)});
  }
}
