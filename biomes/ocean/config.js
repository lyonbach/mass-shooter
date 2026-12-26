import { SHARED_PROP_PLACEMENT } from '../shared/props.js';
import { TUNDRA_BIOME } from '../tundra/config.js';
import { drawOceanAtmosphere } from './effects.js';

const coastRoad = { pts: [[-.06, .62], [.12, .6], [.24, .64], [.4, .61], [.56, .58], [.74, .66], [1.06, .6]], curve: true, width: 76, shoulder: 105, surface: '#343f3288', edge: '#9a96754a', centre: true, surfaceType: 'asphalt' };
const coastTrack = { pts: [[.43, .61], [.46, .78], [.44, 1.05]], curve: false, width: 39, shoulder: 53, surface: '#424c3877', edge: '#9a967530', centre: false, surfaceType: 'dirt' };
const openSea = { landing: [.5, .5], compounds: [], roads: [], dryBeds: [], dryPonds: [], vegetation: [], density: { rocks: 0, vegetation: 0, craters: 0, props: 1 }, groundRocks: null };

// `site` in levels.csv picks one of these. Coordinates are fixed: the sea keeps its place while decks, coast and trees follow the seed.
export const OCEAN_BIOME = {
  mainRoad: coastRoad.pts,
  environment: { ...TUNDRA_BIOME.environment, fixedLayout: true, weather: { type: 'blizzard', intensity: .7, wind: [96, 40] } },
  sites: {
    coast: {
      sea: { shore: .43, decks: { columns: 2, rows: 1, from: .07, to: .3, pier: true } },
      landing: [.62, .72], roads: [coastRoad, coastTrack], dryBeds: [], dryPonds: [[.83, .84, .06, .035, .3]], groveCount: 13,
      compounds: [[.16, .76, .74], [.74, .8, .7], [.3, .88, .5]]
    },
    platforms: { ...openSea, sea: { open: true, decks: { columns: 3, rows: 3, from: .02, to: .98, missing: 2 } } },
    open: { ...openSea, sea: { open: true } }
  },
  props: { types: {}, placement: { ...SHARED_PROP_PLACEMENT, compoundPool: [{ type: 'barrel', weight: 5 }, { type: 'crate', weight: 4 }] } },
  groundRocks: TUNDRA_BIOME.groundRocks,
  drawGround(c, scene) { if (!scene.geometry.sea?.open) TUNDRA_BIOME.drawGround(c, scene); },
  drawAtmosphere: drawOceanAtmosphere
};
