'use strict';
importScripts('costas.js','comercio.js?v=0e1','sociedad.js?v=0e1','motor.js?v=0e1','laboratorio.js?v=0e1');
let world;
onmessage=({data})=>{
  try {
    if(data.experiment){postMessage({result:Laboratorio.run(data,coasts)});return}
    if(data.start){
      if(data.point)world=Laboratorio.restore(data.point,coasts,data.verify);
      else {
        world=CivilSim.create(data.seed,coasts,data.large,data.stress);
        CivilSim.advance(world,data.day);world.anchor=data.anchor;
      }
      postMessage(world);
    }else{
      if(data.years){
        for(let i=0;i<data.years;i++)CivilSim.step(world,'year');
      }else CivilSim.step(world,data.unit);
      postMessage({...Laboratorio.state(world),anchor:world.anchor});
    }
  }catch(err){postMessage({error:err.message})}
};
