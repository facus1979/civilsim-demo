'use strict';
importScripts('costas.js','comercio.js?v=2b','sociedad.js?v=2b','motor.js?v=2b','gobierno.js?v=2b','actores.js?v=2b','credito.js?v=2b','expediente.js?v=2b','laboratorio.js?v=2b');
let world;
onmessage=({data})=>{
  try {
    if(data.experiment){postMessage({result:Laboratorio.run(data,coasts)});return}
    if(data.history){postMessage(Gobierno.replay(data.history,coasts,data.day));return}
    if(data.start){
      if(data.point)world=Laboratorio.restore(data.point,coasts,data.verify);
      else {
        world=CivilSim.create(data.seed,coasts,data.large,data.stress);
        if(data.mode)Gobierno.start(world,data.mode,data.actor);
        CivilSim.advance(world,data.day);world.anchor=data.anchor;
      }
      postMessage(world);
    }else{
      if(data.action)Gobierno.command(world,data.action);
      else if(data.years){
        for(let i=0;i<data.years&&!world.game?.pending;i++)CivilSim.step(world,'year');
      }else CivilSim.step(world,data.unit);
      postMessage({...Laboratorio.state(world),anchor:world.anchor});
    }
  }catch(err){postMessage({error:err.message,rejected:!!data.action})}
};
