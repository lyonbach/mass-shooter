import { seededRandom, mapForWave, COMMANDER } from '../core.js';
import { environmentFor, environmentGeometry } from '../environment.js';
import { createMissionBlueprint, validateMissionBlueprint, MISSION_GRID } from './mission-blueprint.js';

export const MISSION_WORLD = { width: MISSION_GRID.columns * MISSION_GRID.tileSize, height: MISSION_GRID.rows * MISSION_GRID.tileSize };
export class MissionMapError extends Error {}
const MISSION_COLUMNS = MISSION_GRID.columns, MISSION_ROWS = MISSION_GRID.rows;
const MISSION_DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const MISSION_TILES = [
  { kind: 'open', mask: 0, weight: 18 },
  { kind: 'scrub', mask: 0, weight: 8 },
  { kind: 'compound', mask: 0, weight: 2 },
  ...Array.from({ length: 15 }, (_, i) => ({ kind: 'road', mask: i + 1, weight: 1 })),
  { kind: 'river', mask: 0, weight: 1 },
  { kind: 'bridge', mask: 10, weight: 1 }
];

function missionSocket(tile, direction) {
  if ((tile.kind === 'river' || tile.kind === 'bridge') && direction % 2 === 0) return 'water';
  return tile.mask & (1 << direction) ? 'road' : 'land';
}

const MISSION_COMPATIBILITY = MISSION_DIRECTIONS.map((_, direction) => MISSION_TILES.map(tile =>
  MISSION_TILES.reduce((mask, candidate, id) => missionSocket(tile, direction) === missionSocket(candidate, (direction + 2) % 4) ? mask | (1 << id) : mask, 0)));

function propagateMission(grid, pending, changed) {
  while (pending.length) {
    const index = pending.pop(), x = index % MISSION_COLUMNS, y = Math.floor(index / MISSION_COLUMNS);
    for (let direction = 0; direction < 4; direction++) {
      const [dx, dy] = MISSION_DIRECTIONS[direction], nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= MISSION_COLUMNS || ny < 0 || ny >= MISSION_ROWS) continue;
      const next = ny * MISSION_COLUMNS + nx;
      let compatible = 0, options = grid[index];
      while (options) {
        const bit = options & -options;
        compatible |= MISSION_COMPATIBILITY[direction][31 - Math.clz32(bit)]; options ^= bit;
      }
      const allowed = grid[next] & compatible;
      if (!allowed) return false;
      if (allowed !== grid[next]) { grid[next] = allowed; pending.push(next); changed?.(next); }
    }
  }
  return true;
}

function collapseMission(random, riverColumn, routeRow) {
  const grid = Uint32Array.from({ length: MISSION_COLUMNS * MISSION_ROWS }, (_, index) => {
    const x = index % MISSION_COLUMNS, y = Math.floor(index / MISSION_COLUMNS);
    return MISSION_TILES.reduce((mask, tile, id) => {
      if (x === riverColumn) return tile.kind === (y === routeRow ? 'bridge' : 'river') ? mask | (1 << id) : mask;
      if (tile.kind === 'river' || tile.kind === 'bridge') return mask;
      if (tile.kind === 'compound' && (Math.abs(y - routeRow) <= 1 || x === 0 || x === MISSION_COLUMNS - 1 || y === 0 || y === MISSION_ROWS - 1)) return mask;
      for (let d = 0; d < 4; d++) {
        const [dx, dy] = MISSION_DIRECTIONS[d];
        if ((x + dx < 0 || x + dx >= MISSION_COLUMNS || y + dy < 0 || y + dy >= MISSION_ROWS) && tile.mask & (1 << d)) return mask;
      }
      if (y === routeRow && x >= 1 && x <= MISSION_COLUMNS - 2) {
        const required = (x > 1 ? 8 : 0) | (x < MISSION_COLUMNS - 2 ? 2 : 0);
        if ((tile.mask & required) !== required) return mask;
      }
      return mask | (1 << id);
    }, 0);
  });
  if (!propagateMission(grid, Array.from({ length: grid.length }, (_, index) => index))) return null;
  const heap = [], statistics = new Map(), noise = Float64Array.from(grid, () => random() * .0001);
  function domain(mask) {
    if (statistics.has(mask)) return statistics.get(mask);
    let total = 0, logarithms = 0, options = mask;
    while (options) {
      const bit = options & -options, weight = MISSION_TILES[31 - Math.clz32(bit)].weight;
      total += weight; logarithms += weight * Math.log(weight); options ^= bit;
    }
    const result = { total, entropy: Math.log(total) - logarithms / total };
    statistics.set(mask, result); return result;
  }
  function enqueue(index) {
    const mask = grid[index];
    if (!(mask & (mask - 1))) return;
    const entry = { index, mask, score: domain(mask).entropy + noise[index] };
    let at = heap.length; heap.push(entry);
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (heap[parent].score <= entry.score) break;
      heap[at] = heap[parent]; at = parent;
    }
    heap[at] = entry;
  }
  function select() {
    while (heap.length) {
      const first = heap[0], last = heap.pop();
      if (heap.length) {
        let at = 0;
        while (at * 2 + 1 < heap.length) {
          let child = at * 2 + 1;
          if (child + 1 < heap.length && heap[child + 1].score < heap[child].score) child++;
          if (heap[child].score >= last.score) break;
          heap[at] = heap[child]; at = child;
        }
        heap[at] = last;
      }
      if (grid[first.index] === first.mask) return first.index;
    }
    return -1;
  }
  for (let i = 0; i < grid.length; i++) enqueue(i);
  for (;;) {
    const selected = select();
    if (selected < 0) return Array.from(grid, mask => MISSION_TILES[31 - Math.clz32(mask)]);
    let roll = random() * domain(grid[selected]).total, options = grid[selected], choice = 0;
    while (options) {
      const bit = options & -options;
      if ((roll -= MISSION_TILES[31 - Math.clz32(bit)].weight) < 0) { choice = bit; break; }
      options ^= bit;
    }
    if (!choice) return null;
    grid[selected] = choice;
    if (!propagateMission(grid, [selected], enqueue)) return null;
  }
}

function missionRoadComponent(tiles, start) {
  const visited = new Set([start]), pending = [start];
  while (pending.length) {
    const index = pending.pop(), tile = tiles[index], x = index % MISSION_COLUMNS, y = Math.floor(index / MISSION_COLUMNS);
    for (let d = 0; d < 4; d++) {
      if (!(tile.mask & (1 << d))) continue;
      const [dx, dy] = MISSION_DIRECTIONS[d], nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= MISSION_COLUMNS || ny < 0 || ny >= MISSION_ROWS) continue;
      const next = ny * MISSION_COLUMNS + nx;
      if (!visited.has(next) && tiles[next].mask & (1 << ((d + 2) % 4))) { visited.add(next); pending.push(next); }
    }
  }
  return visited;
}

function missionSurfaceCells(tiles, seed) {
  const random = seededRandom(seed ^ 0x7f4a7c15), materials = ['grass', 'grass', 'dryGrass', 'soil', 'gravel'];
  const regions = Array.from({ length: Math.ceil(MISSION_COLUMNS * MISSION_ROWS / 16) }, () => ({
    x: random() * MISSION_COLUMNS, y: random() * MISSION_ROWS,
    material: materials[Math.floor(random() * materials.length)]
  }));
  return tiles.map((tile, index) => {
    const x = index % MISSION_COLUMNS + .5, y = Math.floor(index / MISSION_COLUMNS) + .5;
    const nearest = regions.reduce((a, b) => Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b);
    const cellSeed = (seed ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0, detail = seededRandom(cellSeed);
    const material = tile.kind === 'river' || tile.kind === 'bridge' ? 'mud' :
      tile.kind === 'compound' ? 'gravel' : tile.kind === 'road' ? 'soil' : tile.kind === 'scrub' ? 'grass' : nearest.material;
    return { kind: tile.kind, mask: tile.mask, material, variant: Math.floor(detail() * 4), surfaceRotation: Math.floor(detail() * 4), seed: cellSeed };
  });
}

function missionRoadNetwork(tiles, routeRow, point) {
  const centres = tiles.map((_, index) => point(index % MISSION_COLUMNS, Math.floor(index / MISSION_COLUMNS)));
  const links = tiles.map((tile, index) => MISSION_DIRECTIONS.flatMap(([dx, dy], direction) => {
    if (!(tile.mask & (1 << direction))) return [];
    const x = index % MISSION_COLUMNS + dx, y = Math.floor(index / MISSION_COLUMNS) + dy;
    if (x < 0 || x >= MISSION_COLUMNS || y < 0 || y >= MISSION_ROWS) return [];
    return [y * MISSION_COLUMNS + x];
  }));
  const edge = (a, b) => Math.min(a, b) * tiles.length + Math.max(a, b), used = new Set();
  const main = Array.from({ length: MISSION_COLUMNS - 2 }, (_, x) => routeRow * MISSION_COLUMNS + x + 1);
  for (let i = 1; i < main.length; i++) used.add(edge(main[i - 1], main[i]));
  const road = (pts, primary = false) => ({
    pts, curve: false, width: primary ? 120 : 84, shoulder: primary ? 144 : 104,
    surface: primary ? '#444844' : '#807258', edge: primary ? '#8b8268' : '#766e53', centre: primary,
    surfaceType: primary ? 'asphalt' : 'dirt',
    ...(primary ? { bridgeWidth: COMMANDER.radius * 2 + 32 } : {})
  });
  const roads = [road(main.map(index => centres[index]), true)];
  function roundedPoints(path) {
    const closed = path[0] === path[path.length - 1] && links[path[0]].length === 2 && !main.includes(path[0]);
    const count = path.length - Number(closed), points = [];
    for (let i = 0; i < count; i++) {
      const current = centres[path[i]];
      if (!closed && (i === 0 || i === count - 1)) { points.push(current); continue; }
      const before = centres[path[(i + count - 1) % count]], after = centres[path[(i + 1) % count]];
      if ((current[0] - before[0]) * (after[1] - current[1]) === (current[1] - before[1]) * (after[0] - current[0])) {
        points.push(current); continue;
      }
      const entry = current.map((value, axis) => value + (before[axis] - value) * .22);
      const exit = current.map((value, axis) => value + (after[axis] - value) * .22);
      points.push(entry);
      for (let step = 1; step <= 8; step++) {
        const t = step / 8, u = 1 - t;
        points.push(current.map((value, axis) => u * u * entry[axis] + 2 * u * t * value + t * t * exit[axis]));
      }
    }
    if (closed) points.push(points[0]);
    return points;
  }
  function trace(start, next) {
    const path = [start];
    let previous = start, current = next;
    while (!used.has(edge(previous, current))) {
      used.add(edge(previous, current)); path.push(current);
      if (links[current].length !== 2) break;
      const following = links[current].find(index => index !== previous);
      previous = current; current = following;
    }
    roads.push(road(roundedPoints(path)));
  }
  for (let index = 0; index < links.length; index++) {
    if (links[index].length === 2 && !main.includes(index)) continue;
    for (const next of links[index]) if (!used.has(edge(index, next))) trace(index, next);
  }
  for (let index = 0; index < links.length; index++)
    for (const next of links[index]) if (!used.has(edge(index, next))) trace(index, next);
  return roads;
}

function missionRiver(riverX, crossingY, seed, authored) {
  if (authored) return { pts: [[riverX, -.05], [riverX, .32], [riverX, .68], [riverX, 1.05]], width: 130, bridgeExtension: 160 };
  const random = seededRandom(seed ^ 0x5b8d9f1b);
  const width = 105 + random() * 70;
  const bend = () => riverX + (random() - .5) * .5 / MISSION_COLUMNS;
  // Keep the crossing straight and the bends inside the reserved river column.
  const reach = 1 / MISSION_ROWS, north = crossingY - reach, south = crossingY + reach;
  const pts = [[bend(), -.05], [bend(), north * .35], [riverX, north - .07], [riverX, north],
    [riverX, north + reach / 2], [riverX, south - reach / 2], [riverX, south],
    [riverX, south + .07], [bend(), south + (1 - south) * .65], [bend(), 1.05]];
  return { pts, width, bridgeExtension: 160 };
}

export function generateMissionMap(seed, number, blueprint = null) {
  const design = validateMissionBlueprint(blueprint ?? createMissionBlueprint(seed, number));
  if (design.seed !== seed) throw new MissionMapError('Map seed must match the mission blueprint.');
  const random = seededRandom(seed), { riverColumn, routeRow, insertionColumn, crossingColumn } = design.layout;
  // Default landmark selection used the first two draws before terrain collapse.
  random(); random();
  let tiles;
  for (let attempt = 0; attempt < 16; attempt++) {
    tiles = collapseMission(random, riverColumn, routeRow);
    if (tiles) {
      const connected = missionRoadComponent(tiles, routeRow * MISSION_COLUMNS + 1);
      if (connected.has(routeRow * MISSION_COLUMNS + MISSION_COLUMNS - 2)) {
        tiles = tiles.map((tile, index) => tile.mask && !connected.has(index) ? MISSION_TILES[0] : tile);
        break;
      }
    }
    tiles = null;
  }
  if (!tiles) throw new MissionMapError(`Mission map generation failed for seed ${seed}`);
  const point = (x, y) => [(x + .5) / MISSION_COLUMNS, (y + .5) / MISSION_ROWS];
  const roads = missionRoadNetwork(tiles, routeRow, point);
  const compounds = [], spawnPoints = [];
  tiles.forEach((tile, index) => {
    const x = index % MISSION_COLUMNS, y = Math.floor(index / MISSION_COLUMNS), centre = point(x, y);
    if (tile.kind === 'compound') compounds.push([...centre, .6]);
    else if (tile.kind !== 'river' && tile.kind !== 'bridge' && x > 0 && x < MISSION_COLUMNS - 1 && y > 0 && y < MISSION_ROWS - 1) spawnPoints.push(centre);
  });
  const riverX = (riverColumn + .5) / MISSION_COLUMNS, base = mapForWave(number);
  const map = {
    ...base, seed,
    tiles: { biome: 'forest', columns: MISSION_COLUMNS, rows: MISSION_ROWS, cells: missionSurfaceCells(tiles, seed) },
    landmarks: { insertion: point(insertionColumn, routeRow), bridge: point(riverColumn, routeRow), crossing: point(crossingColumn, routeRow), exit: point(MISSION_COLUMNS - 2, routeRow) },
    spawnPoints,
    environment: {
      time: design.time,
      weather: { type: 'none', intensity: 0 },
      density: { rocks: 1.5, vegetation: 1.5, craters: 1, props: 1 },
      vegetation: ['tree', 'pine', 'scrub'], landing: point(insertionColumn, routeRow), compounds, roads, lakes: [],
      rivers: [missionRiver(riverX, point(riverColumn, routeRow)[1], seed, blueprint !== null)]
    }
  };
  const geometry = environmentGeometry(environmentFor(map), MISSION_WORLD.width, MISSION_WORLD.height, seed);
  const [sx, sy] = point(1, routeRow), [ex] = map.landmarks.exit;
  for (let x = sx * MISSION_WORLD.width; x <= ex * MISSION_WORLD.width; x += 24) {
    if (geometry.inWater(x, sy * MISSION_WORLD.height, COMMANDER.radius / 2) ||
      geometry.inBuilding(x, sy * MISSION_WORLD.height, COMMANDER.radius + 22))
      throw new MissionMapError(`Blocked mission route for seed ${seed}`);
  }
  return map;
}
