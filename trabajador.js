'use strict';
importScripts('costas.js','comercio.js?v=3i','sociedad.js?v=3i','motor.js?v=3i','gobierno.js?v=3i','actores.js?v=3i','credito.js?v=3i','expediente.js?v=3i','laboratorio.js?v=3i','acuerdos.js?v=3i','instituciones.js?v=3i','cuotas.js?v=3i','historia.js?v=3i','plaza.js?v=3i');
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
