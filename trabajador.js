'use strict';
importScripts('costas.js','motor.js?v=0b1');
let world;
onmessage = ({data}) => {
  if(data.start) {
    world=CivilSim.create(data.seed,coasts,data.large,data.stress);
    CivilSim.advance(world,data.day);
    world.anchor=data.anchor;
    postMessage(world);
  } else {
    CivilSim.step(world,data.unit);
    const {day,anchor,groups,trips,moves,travelConsumed}=world;
    postMessage({day,anchor,groups,trips,moves,travelConsumed});
  }
};
