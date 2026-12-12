import { CANYON_PROPS } from './props.js';
import { canyonGroundRocks, drawCanyonGround } from './terrain.js';

export const CANYON_BIOME = {
  mainRoad: [[.2, -.09], [.6, .15], [.28, .42], [.52, .65], [.7, .85], [.83, .65], [.91, 1.11]],
  environment: {
    time: 'dusk', weather: { type: 'dust', intensity: .35, wind: [55, 12] },
    density: { rocks: 1.6, vegetation: .5, craters: .9, props: 1 }, vegetation: ['deadtree', 'scrub'],
    landing: [.24, .68],
    compounds: [[.79, .25, .84], [.53, .82, .72], [.17, .32, .5], [.84, .65, .48]],
    dryBeds: [{
      pts: [[.05, -.07], [.03, .26], [.48, .22], [.36, .51], [.28, .76], [.69, .65], [.67, 1.08]],
      width: 128,
      arms: [
        { at: .35, controls: [[.48, .31], [.54, .13], [.71, .14]], width: 68 },
        { at: .69, controls: [[.57, .56], [.64, .65], [.86, .51]], width: 82 }
      ]
    }],
    dryPonds: [
      [.71, .14, .047, .025, -.28],
      [.86, .51, .039, .023, .38],
      [.15, .82, .033, .021, -.48]
    ]
  },
  props: CANYON_PROPS,
  groundRocks: canyonGroundRocks,
  drawGround: drawCanyonGround
};
