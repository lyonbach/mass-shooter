import { MAPS, BOREALIS } from '../core.js';
import { POWERUPS } from './powerups.js';

// World size in screens per axis: 2x2 screens of forest around a one-screen clearing.
export const TEST_RANGE_SCREENS = 2;
const CORRIDOR_HALF_WIDTH = 120;
// Units drive this far into the clearing before they may stop, so they never block the corridor mouth.
const CORRIDOR_EXIT_DEPTH = 90;
const testRangeRoad = pts => ({ pts, curve: false, width: 60, shoulder: 84, surface: '#5a4f3988', edge: '#9a96753a', centre: false, surfaceType: 'dirt' });

export const TEST_RANGE_MAP = {
  ...MAPS.find(map => map.layout === 'forest'),
  seed: 40417,
  environment: {
    time: 'day', weather: { type: 'none', intensity: 0, wind: [0, 0] },
    density: { rocks: .6, vegetation: 1.8, craters: .3, props: 0 },
    landing: [.5, .5], compounds: [], rivers: [], lakes: [],
    roads: [testRangeRoad([[-.2, .5], [1.2, .5]]), testRangeRoad([[.5, -.2], [.5, 1.2]])],
    clearing: { halfWidth: .25, halfHeight: .25, corridor: CORRIDOR_HALF_WIDTH }
  }
};

const LAST_TUNDRA_MAP = MAPS.findLast(map => map.layout === 'tundra');
// BOREALIS needs its berth, so testing it swaps the forest for a frozen shore of the same size.
const TEST_SHORE_MAP = {
  ...LAST_TUNDRA_MAP, seed: 60611,
  environment: {
    ...LAST_TUNDRA_MAP.environment, ...BOREALIS.arena, sea: { ...BOREALIS.arena.sea, shore: .45 },
    density: { rocks: .8, vegetation: 1.2, craters: 0, props: 0 }, landing: [.5, .72], compounds: [], groveCount: 5,
    roads: [testRangeRoad([[-.2, .88], [1.2, .88]])]
  }
};
export const testRangeMap = enemy => enemy === 'borealis' ? TEST_SHORE_MAP : TEST_RANGE_MAP;

// Ground enemies queue in a random corridor, at the first free spot outside the camera view.
export function corridorSpawnPoint(g, bounds, radius) {
  const { width: W, height: H } = g.world, { halfWidth, halfHeight } = TEST_RANGE_MAP.environment.clearing;
  const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]], first = Math.floor(Math.random() * 4);
  for (let i = 0; i < 4; i++) {
    const [dx, dy] = directions[(first + i) % 4];
    const start = dx ? W * halfWidth : H * halfHeight, end = (dx ? W : H) / 2 + 700;
    for (let d = start + radius; d < end; d += 30) {
      const x = W / 2 + dx * d, y = H / 2 + dy * d;
      if (x > bounds.left && x < bounds.right && y > bounds.top && y < bounds.bottom) continue;
      if (Math.hypot(x - g.player.x, y - g.player.y) <= g.testRange.distance) continue;
      if (g.enemies.some(e => e.health > 0 && !e.movingVehicle.airborne && Math.hypot(x - e.x, y - e.y) < radius + e.radius + 24)) continue;
      return { x, y };
    }
  }
  return null;
}

// Heads for the middle of the map until the unit has left its corridor; null once it is in the clearing.
export function corridorGoal(e, world) {
  if (!e.inCorridor) return null;
  const { halfWidth, halfHeight } = TEST_RANGE_MAP.environment.clearing, inset = e.radius * .5 + CORRIDOR_EXIT_DEPTH;
  const goal = { x: world.width / 2, y: world.height / 2 };
  if (Math.abs(e.x - goal.x) < world.width * halfWidth - inset && Math.abs(e.y - goal.y) < world.height * halfHeight - inset) {
    e.inCorridor = false;
    return null;
  }
  return goal;
}

const TIMED_POWERUPS = { shield: 'shieldTime', rapidFire: 'rapidFireTime', doubleCannon: 'doubleCannonTime', incendiary: 'incendiaryTime', minigun: 'minigunTime' };
export function sustainUnlimitedPowerup(g) {
  if (!g.testRange?.unlimited) return;
  const p = g.player, type = g.testRange.powerup;
  if (TIMED_POWERUPS[type]) p[TIMED_POWERUPS[type]] = POWERUPS[type].duration;
  else if (type === 'repair') p.health = p.maxHealth;
  else if (type === 'rockets') p.rockets = p.maxRockets;
  else if (type === 'basicRockets' && p.basicRockets <= 0) p.basicRockets = POWERUPS.basicRockets.ammo;
}
