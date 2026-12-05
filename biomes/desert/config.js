import { DESERT_PROPS } from './props.js';
import { drawDesertDunes } from './terrain.js';
import { drawDesertAtmosphere } from './effects.js';
import { DESERT_VEHICLE_PAINT } from './vehicles.js';

export const DESERT_BIOME = {
  mainRoad: [[-.05, .68], [.24, .43], [.43, .9], [.65, .61], [.84, .36], [.91, .56], [1.06, .24]],
  environment: {
    vehiclePaint: DESERT_VEHICLE_PAINT,
    dunes: { density: 1, direction: -.28 },
    time: 'day', weather: { type: 'dust', intensity: .5, wind: [38, 6] },
    density: { rocks: 1, vegetation: .8, craters: 1.2, props: 1 }, vegetation: ['scrub', 'cactus'],
    landing: [.35, .37],
    compounds: [[.8, .2, .84], [.14, .8, .72], [.52, .3, .5], [.68, .68, .48]],
    lakes: [[.2, .2, .05, .045, -.3]]
  },
  props: DESERT_PROPS,
  drawGround: drawDesertDunes,
  drawAtmosphere: drawDesertAtmosphere
};
