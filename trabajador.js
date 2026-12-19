'use strict';
importScripts('costas.js','comercio.js?v=4f','sociedad.js?v=4f','motor.js?v=4f','gobierno.js?v=4f','actores.js?v=4f','credito.js?v=4f','expediente.js?v=4f','laboratorio.js?v=4f','acuerdos.js?v=4f','instituciones.js?v=4f','cuotas.js?v=4f','historia.js?v=4g','plaza.js?v=4f');
let world,trial=false;
onmessage=({data})=>{
  try {
    if(data.book){postMessage({result:Enciclopedia.consult(data.book,coasts,data.day,data.trial)});return}
    if(data.paired){postMessage({result:Laboratorio.paired(data.paired,coasts)});return}
    if(data.experiment){postMessage({result:Laboratorio.run(data,coasts)});return}
    if(data.before!==undefined){postMessage(Gobierno.beforeDecision(data.history,coasts,data.before,data.trial));return}
    if(data.history){postMessage(Gobierno.replay(data.history,coasts,data.day,data.trial));return}
    if(data.start){
      trial=!!(data.trial&&data.point&&!data.verify);
      if(data.point)world=Laboratorio.restore(data.point,coasts,data.verify);
      else {
        world=CivilSim.create(data.seed,coasts,data.large,data.stress);
        if(data.mode)Gobierno.start(world,data.mode,data.actor,undefined,data.strict);
        Historia.configure(world,data.scenario);
        CivilSim.advance(world,data.day);world.anchor=data.anchor;
      }
      postMessage(world);
    }else{
      if(data.action)Gobierno.command(world,data.action,trial);
      else if(data.years){
        for(let i=0;i<data.years&&!world.game?.pending;i++)CivilSim.step(world,'year');
      }else CivilSim.step(world,data.unit);
      postMessage({...Laboratorio.state(world),anchor:world.anchor});
    }
  }catch(err){postMessage({error:err.message,rejected:!!data.action})}
};
