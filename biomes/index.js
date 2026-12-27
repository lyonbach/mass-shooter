import { SHARED_PROP_TYPES } from './shared/props.js';
import { DESERT_BIOME } from './desert/config.js';
import { FOREST_BIOME } from './forest/config.js';
import { CANYON_BIOME } from './canyon/config.js';
import { TUNDRA_BIOME } from './tundra/config.js';
import { OCEAN_BIOME } from './ocean/config.js';

export const BIOMES = { desert: DESERT_BIOME, forest: FOREST_BIOME, canyon: CANYON_BIOME, tundra: TUNDRA_BIOME, ocean: OCEAN_BIOME };
export const PROP_TYPES = { ...SHARED_PROP_TYPES };

for (const [biome, config] of Object.entries(BIOMES)) {
  for (const hook of ['drawGround', 'drawMissionGround', 'drawAtmosphere']) {
    if (config[hook] !== undefined && typeof config[hook] !== 'function')
      throw new Error(`Invalid biome ${hook} renderer: ${biome}`);
  }
  for (const [type, definition] of Object.entries(config.props.types)) {
    if (Object.hasOwn(PROP_TYPES, type)) throw new Error(`Duplicate prop type ${type} in ${biome}`);
    PROP_TYPES[type] = definition;
  }
}
for (const [type, definition] of Object.entries(PROP_TYPES)) {
  if (!Number.isFinite(definition.health) || definition.health <= 0 || !Number.isFinite(definition.radius) || definition.radius <= 0 ||
    !Number.isFinite(definition.points) || definition.points < 0 || typeof definition.draw !== 'function')
    throw new Error(`Invalid prop definition: ${type}`);
  if (definition.statistic && !['barrelsDestroyed', 'cratesDestroyed'].includes(definition.statistic))
    throw new Error(`Invalid prop statistic: ${type}`);
  if (definition.drawDestroyed !== undefined && typeof definition.drawDestroyed !== 'function')
    throw new Error(`Invalid destroyed prop renderer: ${type}`);
  if (definition.customShadow !== undefined && typeof definition.customShadow !== 'boolean')
    throw new Error(`Invalid prop shadow setting: ${type}`);
  if (definition.flammable !== undefined && typeof definition.flammable !== 'boolean')
    throw new Error(`Invalid prop flammability: ${type}`);
  if (definition.destructionEffect !== undefined && !['fuel', 'wood', 'sand', 'concrete'].includes(definition.destructionEffect))
    throw new Error(`Invalid prop destruction effect: ${type}`);
  if (definition.placementRadius !== undefined && (!Number.isFinite(definition.placementRadius) || definition.placementRadius < definition.radius))
    throw new Error(`Invalid prop placement radius: ${type}`);
  if (definition.explosive && ![definition.explosionRadius, definition.explosionDamage, definition.chainDamage].every(value => Number.isFinite(value) && value > 0))
    throw new Error(`Invalid prop explosion: ${type}`);
  for (const companion of definition.cluster ?? []) {
    if ((companion.type && !Object.hasOwn(PROP_TYPES, companion.type)) || !Array.isArray(companion.offset) ||
      companion.offset.length !== 2 || !companion.offset.every(Number.isFinite) ||
      (companion.chance !== undefined && (!Number.isFinite(companion.chance) || companion.chance < 0 || companion.chance > 1)))
      throw new Error(`Invalid prop cluster: ${type}`);
  }
}
for (const [biome, { props: { placement } }] of Object.entries(BIOMES)) {
  if (![placement.compoundCount.min, placement.compoundCount.extra, placement.roadCount].every(value => Number.isFinite(value) && value >= 0))
    throw new Error(`Invalid prop counts: ${biome}`);
  for (const pool of [placement.compoundPool, placement.roadPool]) {
    if (!Array.isArray(pool) || !pool.length || pool.some(entry => !Object.hasOwn(PROP_TYPES, entry.type) || !Number.isFinite(entry.weight) || entry.weight <= 0) ||
      !Number.isFinite(pool.reduce((sum, entry) => sum + entry.weight, 0)))
      throw new Error(`Invalid prop pool: ${biome}`);
  }
  for (const landmark of placement.landmarks ?? []) {
    if (!['road', 'compound'].includes(landmark.anchor) || !Object.hasOwn(PROP_TYPES, landmark.type) ||
      !Number.isInteger(landmark.count) || landmark.count < 0 || landmark.count > 32)
      throw new Error(`Invalid prop landmark: ${biome}`);
  }
}
