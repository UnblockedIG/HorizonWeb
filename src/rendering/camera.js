const lean=new V(),offset=new V();
const aim=new V(),eye=new V(),upAxis=new V(0,1,0);
function positionCamera(dt){
  const p=car.position,angle=sim.a;
  // An open bonnet is seen from outside, whichever view is selected.
  const inspecting=engineView.blend>0;
  car.visible=view!==3||inspecting;
  vehicleDetail(graphics.level!==0&&canvas.height>420);
  const boost=comfort.calm?0:clamp(Math.abs(sim.u)/50,0,1);
  camera.fov=Number($('fov').value)+(view===0||view===FREE_LOOK?boost*6:view===1?7:0);
  camera.up.copy(upAxis);
  vehicleArt.sync(view===1&&!inspecting,view===0||view>3||inspecting);
  if(view===0||view>3)chaseAngle+=Math.atan2(Math.sin(angle-chaseAngle),Math.cos(angle-chaseAngle))*(1-Math.exp(-9*comfort.camera*dt));
  if(view===FREE_LOOK)freeLook.place(dt,boost);
  else if(view===0||view===4){
    const a=view===0?chaseAngle:angle+driveTime*.42;
    const distance=(view===0?5.95+boost*.67:6.36)+(model.length-4.44)*.5;
    const s=Math.sin(a),c=Math.cos(a);
    const x=p.x-s*distance,z=p.z+c*distance;
    const y=view===0?2.18:1.54;
    camera.position.set(x,Math.max(floorAt(x,z,p.y)+1.05,p.y+y-(view===0?sim.pitch*3.4:0)),z);
    const lead=view===0?3.6:0;
    aim.set(p.x+Math.sin(angle)*lead,p.y+.62+sim.pitch*lead,p.z-Math.cos(angle)*lead);
  }else{
    if(view===1){
      offset.set(clamp(-sim.ay*.002,-.025,.025),clamp(-sim.heave*.015,-.018,.018),clamp(sim.ax*.003,-.035,.03));
      if(comfort.calm)offset.set(0,0,0);
      lean.lerp(offset,1-Math.exp(-7*dt));
      const art=vehicleArt.active;
      if(art?.cabin&&art.spec.eye)eye.fromArray(art.spec.eye);
      else if(model.id==='raijin')eye.set(.367,cabins.raijin[6],.228);
      else eye.set(.367,1.152,.219).multiply(interior.scale);
      eye.add(lean);
    }
    if(view===2)eye.set(0,model.height*.796,-model.wheelbase*.354);
    if(view===3)eye.set(0,.437,-model.length*.5-.137);
    camera.position.copy(eye).applyQuaternion(car.quaternion).add(p);
    camera.up.applyQuaternion(car.quaternion);
    aim.set(0,view===1?-.082:-.051,-1).applyQuaternion(car.quaternion).add(camera.position);
  }
  camera.lookAt(aim);camera.updateProjectionMatrix();
  if(inspecting){
    // From inside the car there is no path round it. Cut instead.
    if(view>0&&view<4)engineView.blend=+engineView.on;
    car.updateMatrixWorld();engineView.apply(camera,car,40);
    camera.position.y=Math.max(camera.position.y,deck(camera.position.x,camera.position.z,p.y)+.25);
  }
  sky.position.copy(camera.position);
}
