'use strict';
importScripts('costas.js','comercio.js?v=4c','sociedad.js?v=4c','motor.js?v=4c','gobierno.js?v=4c','actores.js?v=4c','credito.js?v=4c','expediente.js?v=4c','laboratorio.js?v=4c','acuerdos.js?v=4c','instituciones.js?v=4c','cuotas.js?v=4c','historia.js?v=4c','plaza.js?v=4c');
let world;
onmessage=({data})=>{
  try {
    if(data.paired){postMessage({result:Laboratorio.paired(data.paired,coasts)});return}
    if(data.experiment){postMessage({result:Laboratorio.run(data,coasts)});return}
    if(data.before!==undefined){postMessage(Gobierno.beforeDecision(data.history,coasts,data.before));return}
    if(data.history){postMessage(Gobierno.replay(data.history,coasts,data.day));return}
    if(data.start){
      if(data.point)world=Laboratorio.restore(data.point,coasts,data.verify);
      else {
        world=CivilSim.create(data.seed,coasts,data.large,data.stress);
        if(data.mode)Gobierno.start(world,data.mode,data.actor,undefined,data.strict);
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
