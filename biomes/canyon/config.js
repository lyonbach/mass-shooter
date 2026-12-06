import { CANYON_PROPS } from './props.js';

export const CANYON_BIOME = {
  mainRoad: [[.2, -.09], [.6, .15], [.28, .42], [.52, .65], [.7, .85], [.83, .65], [.91, 1.11]],
  environment: {
    time: 'dusk', weather: { type: 'dust', intensity: .35, wind: [55, 12] },
    density: { rocks: 1.6, vegetation: .5, craters: .9, props: 1 }, vegetation: ['deadtree', 'scrub'],
    landing: [.24, .68],
    compounds: [[.79, .25, .84], [.53, .82, .72], [.17, .32, .5], [.84, .65, .48]]
  },
  props: CANYON_PROPS
};
