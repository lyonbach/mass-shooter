import { VALLEY_PROPS } from './props.js';

export const VALLEY_BIOME = {
  mainRoad: [[-.05, .25], [.3, .15], [.45, .65], [.72, .5], [.9, .4], [.85, .75], [1.06, .8]],
  environment: {
    time: 'dawn', weather: { type: 'fog', intensity: .5, wind: [10, 3] },
    density: { rocks: .6, vegetation: 1.5, craters: .4, props: 1 }, vegetation: ['tree', 'pine', 'scrub'],
    landing: [.68, .22],
    compounds: [[.78, .76, .84], [.38, .24, .72], [.17, .7, .5], [.57, .52, .48]],
    rivers: [{ pts: [[.1, -.07], [.3, .2], [.06, .54], [.32, 1.07]], width: 105 }],
    lakes: [[.5, .86, .06, .04, .2]]
  },
  props: VALLEY_PROPS
};
