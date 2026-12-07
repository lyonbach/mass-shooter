import { FOREST_PROPS } from './props.js';
import { FOREST_VEHICLE_PAINT } from './vehicles.js';
import { drawForestGround } from './terrain.js';
import { drawForestAtmosphere } from './effects.js';

export const FOREST_BIOME = {
  mainRoad: [[-.05, .25], [.3, .15], [.45, .65], [.72, .5], [.9, .4], [.85, .75], [1.06, .8]],
  environment: {
    vehiclePaint: FOREST_VEHICLE_PAINT,
    compoundPaint: { roof: '#65765c', roofLight: '#89977a', roofDark: '#4b634e', wallLight: '#8c9072', wallDark: '#5e6e55', moss: '#354f3560' },
    time: 'dawn', weather: { type: 'fog', intensity: .4, wind: [10, 3] },
    density: { rocks: .6, vegetation: 1.8, craters: .4, props: 1 }, vegetation: ['tree', 'pine', 'scrub'],
    forest: { spacing: 64, broadleafChance: .8, broadleafScale: 1.3 },
    landing: [.68, .22],
    compounds: [[.78, .76, .84], [.38, .24, .72], [.13, .7, .5], [.57, .58, .48]],
    rivers: [{
      pts: [[.1, -.07], [.3, .2], [.06, .54], [.32, 1.07]], width: 105,
      arms: [
        { at: .46, controls: [[.145, .365], [.122, .435], [.07, .466]], width: 49 },
        { at: .69, controls: [[.237, .61], [.245, .704], [.318, .721]], width: 57 }
      ]
    }],
    lakes: [[.5, .86, .135, .09, .2]]
  },
  props: FOREST_PROPS,
  drawGround: drawForestGround,
  drawMissionGround: drawForestGround,
  drawAtmosphere: drawForestAtmosphere
};
