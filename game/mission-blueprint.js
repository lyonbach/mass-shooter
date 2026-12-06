import { seededRandom, LEGACY_JET_TYPES } from '../core.js';

export const MISSION_BLUEPRINT_VERSION = 3;
export const MISSION_GRID = { columns: 64, rows: 64, tileSize: 400 };
export const MISSION_ENEMY_TYPES = ['tank', 'drone', 'artillery', 'kamikaze', 'aa', 'rocketSemi', 'warpig', 'frmFighter', 'rocketCarrier', 'rocketCarrierHeavy'];
export const MISSION_MAX_DEFENDERS = 2000;
export const MISSION_EDITOR_DRAFT_KEY = 'blackout.editor.draft';
export const MISSION_EDITOR_PLAY_KEY = 'blackout.editor.play';
export class MissionBlueprintError extends Error {}

function missionInteger(value, min, max, label) {
  if (!Number.isInteger(value) || value < min || value > max)
    throw new MissionBlueprintError(`${label} must be a whole number from ${min} to ${max}.`);
  return value;
}

export function createMissionBlueprint(seed, number = 1) {
  const random = seededRandom(seed), riverColumn = 28 + Math.floor(random() * 9), routeRow = 24 + Math.floor(random() * 17);
  const approach = 3 + Math.floor(random() * 5);
  return {
    version: MISSION_BLUEPRINT_VERSION, kind: 'bridge-assault', name: 'Bridge assault', seed,
    layout: { riverColumn, routeRow, insertionColumn: riverColumn - approach, crossingColumn: riverColumn + 1 },
    time: number % 3 === 0 ? 'night' : 'dusk', defenders: null, enemyCounts: null,
    objectives: [
      { type: 'reach', target: 'bridge', radius: 185 },
      { type: 'hold', target: 'crossing', radius: 185, seconds: 12 },
      { type: 'clear' },
      { type: 'boss', enemy: number % 3 === 0 ? 'commander' : 'boss' }
    ]
  };
}

export function validateMissionBlueprint(value) {
  if (!value || ![1, 2, MISSION_BLUEPRINT_VERSION].includes(value.version) || value.kind !== 'bridge-assault')
    throw new MissionBlueprintError('Expected a version 1, 2 or 3 bridge-assault mission blueprint.');
  if (typeof value.name !== 'string' || !value.name.trim() || value.name.trim().length > 80)
    throw new MissionBlueprintError('Mission name must contain 1 to 80 characters.');
  const seed = missionInteger(value.seed, 0, 0xffffffff, 'Seed'), layout = value.layout;
  if (!layout || typeof layout !== 'object') throw new MissionBlueprintError('Mission layout is missing.');
  const legacy = value.version === 1;
  const columns = legacy ? 11 : MISSION_GRID.columns, rows = legacy ? 9 : MISSION_GRID.rows;
  const riverColumn = missionInteger(layout.riverColumn, 3, columns - 4, 'River column');
  const routeRow = missionInteger(layout.routeRow, 1, rows - 2, 'Route row');
  const insertionColumn = missionInteger(layout.insertionColumn, 1, riverColumn - 1, 'Insertion column');
  const crossingColumn = missionInteger(layout.crossingColumn, riverColumn + 1, columns - 2, 'Far-bank column');
  const offsetX = legacy ? Math.floor((MISSION_GRID.columns - columns) / 2) : 0;
  const offsetY = legacy ? Math.floor((MISSION_GRID.rows - rows) / 2) : 0;
  if (!['day', 'dawn', 'dusk', 'night'].includes(value.time)) throw new MissionBlueprintError('Choose a valid time of day.');
  if (value.defenders !== null) missionInteger(value.defenders, 0, MISSION_MAX_DEFENDERS, 'Defender count');
  let enemyCounts = null;
  if (value.enemyCounts !== undefined && value.enemyCounts !== null) {
    if (value.version !== MISSION_BLUEPRINT_VERSION) throw new MissionBlueprintError('Per-type enemy counts require a version 3 blueprint.');
    if (typeof value.enemyCounts !== 'object' || Array.isArray(value.enemyCounts) ||
      Object.keys(value.enemyCounts).some(type => !MISSION_ENEMY_TYPES.includes(type) && !Object.hasOwn(LEGACY_JET_TYPES, type)))
      throw new MissionBlueprintError(`Enemy counts may include only: ${MISSION_ENEMY_TYPES.join(', ')}.`);
    if (value.defenders !== null) throw new MissionBlueprintError('Use either per-type enemy counts or an automatic defender total, not both.');
    const counts = { ...value.enemyCounts };
    for (const [legacyType, type] of Object.entries(LEGACY_JET_TYPES)) {
      if (!Object.hasOwn(counts, legacyType)) continue;
      if (Object.hasOwn(counts, type)) throw new MissionBlueprintError(`Use only ${type}, not both ${type} and ${legacyType}.`);
      counts[type] = counts[legacyType];
      delete counts[legacyType];
    }
    enemyCounts = Object.fromEntries(MISSION_ENEMY_TYPES.map(type => {
      const count = Object.hasOwn(counts, type) ? counts[type] : ['warpig', 'frmFighter', 'rocketCarrier', 'rocketCarrierHeavy'].includes(type) ? 0 : undefined;
      return [type, missionInteger(count, 0, MISSION_MAX_DEFENDERS, `${type} count`)];
    }));
    missionInteger(Object.values(enemyCounts).reduce((total, count) => total + count, 0), 0, MISSION_MAX_DEFENDERS, 'Total defender count');
  }
  const objectives = value.objectives;
  if (!Array.isArray(objectives) || objectives.length !== 4 ||
    objectives.some((objective, i) => objective?.type !== ['reach', 'hold', 'clear', 'boss'][i]) ||
    objectives[0].target !== 'bridge' || objectives[1].target !== 'crossing')
    throw new MissionBlueprintError('Bridge assaults require Reach bridge, Hold far bank, Clear defenders and Defeat boss, in that order.');
  const reachRadius = missionInteger(objectives[0].radius, 80, 300, 'Bridge capture radius');
  const holdRadius = missionInteger(objectives[1].radius, 80, 300, 'Far-bank capture radius');
  const seconds = missionInteger(objectives[1].seconds, 1, 180, 'Hold duration');
  if (!['boss', 'commander'].includes(objectives[3].enemy)) throw new MissionBlueprintError('Choose Goliath or Goliath Commander.');
  if (objectives[3].enemy === 'commander' && value.time !== 'night')
    throw new MissionBlueprintError('Goliath Commander missions require night lighting.');
  return {
    version: MISSION_BLUEPRINT_VERSION, kind: 'bridge-assault', name: value.name.trim(), seed,
    layout: { riverColumn: riverColumn + offsetX, routeRow: routeRow + offsetY, insertionColumn: insertionColumn + offsetX, crossingColumn: crossingColumn + offsetX },
    time: value.time, defenders: value.defenders, enemyCounts,
    objectives: [
      { type: 'reach', target: 'bridge', radius: reachRadius },
      { type: 'hold', target: 'crossing', radius: holdRadius, seconds },
      { type: 'clear' },
      { type: 'boss', enemy: objectives[3].enemy }
    ]
  };
}
