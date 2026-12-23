import { TUNDRA_PROPS } from './props.js';
import { TUNDRA_VEHICLE_PAINT } from './vehicles.js';
import { drawTundraGround, tundraGroundRocks } from './terrain.js';
import { drawTundraAtmosphere } from './effects.js';

export const TUNDRA_BIOME = {
  mainRoad: [[-.06, .72], [.18, .65], [.34, .78], [.53, .46], [.66, .3], [.88, .42], [1.06, .18]],
  environment: {
    vehiclePaint: TUNDRA_VEHICLE_PAINT,
    compoundPaint: { roof: '#8ca0a2', roofLight: '#d6e2df', roofDark: '#52696f', wallLight: '#b8c9c7', wallDark: '#657d82', moss: '#dce9e760' },
    time: 'day', weather: { type: 'blizzard', intensity: .9, wind: [82, 18] },
    density: { rocks: 1.35, vegetation: 2.4, craters: .2, props: 1 }, vegetation: ['pine', 'scrub'],
    tundra: true, landing: [.76, .72],
    compounds: [[.18, .22, .78], [.47, .68, .86], [.81, .33, .62], [.28, .83, .48]],
    dryBeds: [{
      pts: [[.08, -.08], [.2, .16], [.12, .4], [.38, .57], [.57, .48], [.72, .69], [1.04, .79]],
      width: 92,
      arms: [{ at: .43, controls: [[.22, .28], [.39, .24], [.43, .38]], width: 52 }]
    }],
    dryPonds: [[.58, .18, .095, .05, -.22], [.84, .82, .07, .038, .3]]
  },
  props: TUNDRA_PROPS,
  groundRocks: tundraGroundRocks,
  drawGround: drawTundraGround,
  drawAtmosphere: drawTundraAtmosphere
};
