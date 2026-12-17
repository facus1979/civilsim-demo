'use strict';
importScripts('costas.js','comercio.js?v=4a','sociedad.js?v=4a','motor.js?v=4a','gobierno.js?v=4a','actores.js?v=4a','credito.js?v=4a','expediente.js?v=4a','laboratorio.js?v=4a','acuerdos.js?v=4a','instituciones.js?v=4a','cuotas.js?v=4a','historia.js?v=4a','plaza.js?v=4a');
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
        Historia.configure(world,data.scenario);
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
