'use strict';
importScripts('costas.js','motor.js');
let world;
onmessage = ({data}) => {
  if(data.start) {
    world=CivilSim.create(data.seed,coasts,data.large);
    CivilSim.advance(world,data.day);
    world.anchor=data.anchor;
    postMessage(world);
  } else {
    CivilSim.step(world,data.unit);
    postMessage({day:world.day,anchor:world.anchor,groups:world.groups});
  }
};
