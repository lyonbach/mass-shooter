import { seededRandom, clamp } from './core.js';
import { BIOMES, PROP_TYPES } from './biomes/index.js';
import { seaGeometry } from './biomes/ocean/sea.js';
import { VEHICLE_PAINT_DATA } from './vehicle-paint-data.js';
export { PROP_TYPES } from './biomes/index.js';

// An environment describes everything about a battlefield except the enemies:
// lighting, weather, terrain detail, water, roads, compounds and props.
// Coordinates are fractions of the world size so any mode (waves, missions or a
// future generator) can supply its own spec through `map.environment`.
// Missing fields fall back to the biome's defaults.
export const TIME_OF_DAY = {
  day: { tint: '#fff2cc', tintAlpha: 0, vignette: .22, shadow: [6, 8] },
  dawn: { tint: '#ffb87a', tintAlpha: .11, vignette: .3, shadow: [13, 6] },
  dusk: { tint: '#ff7a4a', tintAlpha: .15, vignette: .36, shadow: [16, 9] },
  night: { tint: '#050b18', tintAlpha: .58, sceneAlpha: .35, vignette: .62, shadow: [4, 5] }
};
export const WEATHER_TYPES = ['none', 'dust', 'fog', 'rain', 'overcast', 'blizzard'];
export const WEATHER_VISUALS = {
  fog: { density: 18, opacity: .48, veilAlpha: .16 },
  rain: { density: 820, opacity: .32, speed: 920, length: 46 }
};
// Solid footprints inside a compound, in its local units: [x, y, width, height]. Keep in step with Renderer.compound.
export const COMPOUND_BUILDINGS = [[-100, -82, 108, 62], [25, -80, 84, 116], [-100, 0, 62, 82], [-19, 62, 94, 48]];
export const COMPOUND_TILT = .08;
export const COMPOUND_SCALE = 1.3;
// Includes the perimeter fence and the offset roof art.
const COMPOUND_CLEARANCE = 190;

const BASE = {
  time: 'day',
  weather: { type: 'none', intensity: 0, wind: [0, 0] },
  density: { rocks: 1, vegetation: 1, craters: 1, props: 1 },
  vegetation: ['scrub'],
  landing: [.35, .37],
  compounds: [],
  roads: [],
  rivers: [],
  lakes: [],
  dryBeds: [],
  dryPonds: []
};
// Merge order: base defaults, layout defaults, then the level's own overrides.
export function environmentFor(map) {
  const biomeId = Object.hasOwn(BIOMES, map.tiles?.biome ?? map.layout) ? (map.tiles?.biome ?? map.layout) : 'desert';
  const biome = BIOMES[biomeId], layout = { ...biome.environment, ...biome.sites?.[map.site] }, paints = VEHICLE_PAINT_DATA[biomeId] || {};
  const own = map.environment || {};
  const env = {
    ...BASE, ...layout, vehiclePaint: paints.default ? { ...layout.vehiclePaint, ...paints.default } : layout.vehiclePaint,
    drawGround: biome.drawGround, drawMissionGround: biome.drawMissionGround, drawAtmosphere: biome.drawAtmosphere, ...own,
    weather: { ...BASE.weather, ...layout.weather, ...own.weather },
    density: { ...BASE.density, ...layout.density, ...own.density },
    groundRocks: map.tiles || layout.groundRocks === null ? undefined : biome.groundRocks,
    dryBeds: map.tiles ? [] : own.dryBeds ?? layout.dryBeds ?? BASE.dryBeds,
    dryPonds: map.tiles ? [] : own.dryPonds ?? layout.dryPonds ?? BASE.dryPonds,
    propPlacement: { ...biome.props.placement, ...own.propPlacement }
  };
  env.vehiclePaintOverrides = Object.fromEntries(Object.entries(paints).filter(([type]) => type !== 'default')
    .map(([type, paint]) => [type, { ...env.vehiclePaint, ...paint }]));
  const main = { pts: biome.mainRoad, curve: true, width: 76, shoulder: 105, surface: '#343f3288', edge: '#9a96754a', centre: true, surfaceType: 'asphalt' };
  const secondary = { pts: [[.72, -.04], [.72, .4], [.84, .48]], curve: false, width: 39, shoulder: 53, surface: '#424c3877', edge: '#9a967530', centre: false, surfaceType: 'dirt' };
  if (!own.roads) env.roads = layout.roads ?? [main, secondary];
  if (map.layoutTurn !== undefined && !env.fixedLayout) varyWaveLayout(env, map.seed, map.layoutTurn);
  env.time = TIME_OF_DAY[env.time] ? env.time : 'day';
  env.weather.type = WEATHER_TYPES.includes(env.weather.type) ? env.weather.type : 'none';
  env.weather.intensity = clamp(Number(env.weather.intensity) || 0, 0, 1);
  return env;
}

function varyWaveLayout(env, seed, turn) {
  const random = seededRandom(seed ^ 0x27d4eb2d);
  const offsetX = (random() - .5) * .16, offsetY = (random() - .5) * .16;
  const angle = turn * Math.PI / 2;
  // Apply the same turn to roads, water and landmarks to keep crossings and clearances aligned.
  const transform = ([x, y]) => {
    x += Math.sin(Math.PI * clamp(x, 0, 1)) * offsetX;
    y += Math.sin(Math.PI * clamp(y, 0, 1)) * offsetY;
    if (turn === 1) return [1 - y, x];
    if (turn === 2) return [1 - x, 1 - y];
    if (turn === 3) return [y, 1 - x];
    return [x, y];
  };
  env.roads = env.roads.map(road => ({ ...road, pts: road.pts.map(transform) }));
  const transformRiver = river => ({
    ...river, pts: river.pts.map(transform),
    ...(river.arms && { arms: river.arms.map(arm => ({ ...arm, controls: arm.controls.map(transform) })) })
  });
  env.rivers = env.rivers.map(transformRiver);
  env.dryBeds = env.dryBeds.map(transformRiver);
  const transformBasin = ([x, y, rx, ry, rotation]) => [...transform([x, y]), rx, ry, rotation + angle];
  env.lakes = env.lakes.map(transformBasin);
  env.dryPonds = env.dryPonds.map(transformBasin);
  env.compounds = env.compounds.map(compound => [...transform(compound), compound[2]]);
  env.landing = transform(env.landing);
  if (env.dunes) env.dunes = {
    ...env.dunes, direction: (env.dunes.direction ?? -.28) + angle,
    density: (env.dunes.density ?? 1) * (.55 + random() * .7)
  };
}

const bezier = (a, b, c, d, t) => {
  const u = 1 - t;
  return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
    u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]];
};
// Flattens a chain of cubic segments (curve) or a polyline into pixel points.
export function sampleShape(pts, curve, W, H, steps = 24) {
  const px = pts.map(([x, y]) => [x * W, y * H]), out = [px[0]];
  if (!curve) return px;
  for (let i = 0; i + 3 < px.length; i += 3) {
    for (let s = 1; s <= steps; s++) out.push(bezier(px[i], px[i + 1], px[i + 2], px[i + 3], s / steps));
  }
  return out;
}

function distanceToPoints(points, x, y) {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i], dx = bx - ax, dy = by - ay;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

const RIVER_WIDTH_PROFILE = [.92, 1.28, .76, 1.34, .82, 1.12, .9];
const RIVER_ARM_PROFILE = [.68, 1, .77, .48, 0];

function riverGeometry(river, W, H) {
  const points = sampleShape(river.pts, true, W, H);
  const profile = river.backwater ? RIVER_ARM_PROFILE : RIVER_WIDTH_PROFILE;
  const sections = points.map(([x, y], i) => {
    const [ax, ay] = points[Math.max(0, i - 1)], [bx, by] = points[Math.min(i + 1, points.length - 1)];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const progress = i / Math.max(1, points.length - 1) * (profile.length - 1);
    const index = Math.min(Math.floor(progress), profile.length - 2), t = progress - index;
    const scale = profile[index] + (profile[index + 1] - profile[index]) * t * t * (3 - 2 * t);
    return { x, y, nx: (ay - by) / length, ny: (bx - ax) / length, half: river.width * scale / 2 };
  });
  return { ...river, points, sections, maxHalf: Math.max(...sections.map(section => section.half)) };
}

function watercourseGeometry(river, W, H) {
  const main = riverGeometry(river, W, H);
  const arms = (river.arms ?? []).map(({ at, controls, width }) => {
    const [x, y] = main.points[Math.round(at * (main.points.length - 1))];
    return riverGeometry({ pts: [[x / W, y / H], ...controls], width, backwater: true }, W, H);
  });
  return [...arms, main];
}

function riverSegmentContains(segment, x, y, margin) {
  const { points: [[ax, ay], [bx, by]], from, to } = segment;
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  const half = from.half + (to.half - from.half) * t + margin;
  return half > 0 && (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2 < half ** 2;
}

function intersection(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a[0] + t * r[0], y: a[1] + t * r[1], angle: Math.atan2(r[1], r[0]) } : null;
}

function sweptPolygonHit(from, to, points, margin) {
  const [x, y] = from, [tx, ty] = to;
  const moving = x !== tx || y !== ty, path = [from, to];
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[j], b = points[i];
    if ((a[1] > y) !== (b[1] > y) && x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])) inside = !inside;
    const edge = [a, b];
    if (distanceToPoints(edge, x, y) <= margin) return true;
    if (moving && (intersection(from, to, a, b) || distanceToPoints(edge, tx, ty) <= margin ||
        distanceToPoints(path, a[0], a[1]) <= margin || distanceToPoints(path, b[0], b[1]) <= margin)) return true;
  }
  return inside;
}

function geometryBuckets(items, boundsFor, size = 400) {
  const buckets = new Map(), empty = [];
  function add(item) {
    const b = boundsFor(item);
    for (let x = Math.floor(b.left / size); x <= Math.floor(b.right / size); x++)
      for (let y = Math.floor(b.top / size); y <= Math.floor(b.bottom / size); y++) {
        const key = `${x},${y}`;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(item);
      }
  }
  function near(x, y, margin = 0) {
    const left = Math.floor((x - margin) / size), right = Math.floor((x + margin) / size);
    const top = Math.floor((y - margin) / size), bottom = Math.floor((y + margin) / size);
    if (left === right && top === bottom) return buckets.get(`${left},${top}`) ?? empty;
    const found = new Set();
    for (let column = left; column <= right; column++)
      for (let row = top; row <= bottom; row++)
        for (const item of buckets.get(`${column},${row}`) ?? empty) found.add(item);
    return [...found];
  }
  for (const item of items) add(item);
  return { add, near };
}

function dryRoadBridges(road, inDryBed) {
  const spans = [];
  let crossing = [], previous;
  const finish = () => {
    if (crossing.length >= 2) spans.push({ points: crossing, width: road.bridgeWidth ?? road.width, centre: road.centre });
    crossing = [];
  };
  for (let i = 1; i < road.points.length; i++) {
    const [ax, ay] = road.points[i - 1], [bx, by] = road.points[i];
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 6);
    for (let j = i === 1 ? 0 : 1; j <= steps && steps > 0; j++) {
      const t = j / steps, point = [ax + (bx - ax) * t, ay + (by - ay) * t];
      if (inDryBed(...point)) {
        if (!crossing.length && previous) crossing.push(previous);
        crossing.push(point);
      } else if (crossing.length) {
        crossing.push(point);
        finish();
      }
      previous = point;
    }
  }
  finish();
  return spans;
}

// Pixel-space geometry shared by the renderer (drawing) and prop placement.
export function environmentGeometry(env, W, H, seed = 1) {
  const roads = env.roads.map(road => ({ ...road, points: sampleShape(road.pts, road.curve, W, H) }));
  const rivers = env.rivers.flatMap(river => watercourseGeometry(river, W, H));
  // Dry crossings are drawn separately so they never redirect water navigation.
  const dryBeds = (env.dryBeds ?? []).flatMap(bed => watercourseGeometry(bed, W, H));
  const basinGeometry = ([x, y, rx, ry, rotation]) => ({ x: x * W, y: y * H, rx: rx * W, ry: ry * W, rotation });
  const lakes = env.lakes.map(basinGeometry), dryPonds = (env.dryPonds ?? []).map(basinGeometry);
  // Any map can border the sea: `env.sea` switches on the shared ocean along its top edge.
  const storm = env.weather.type === 'blizzard' ? env.weather.intensity : env.weather.intensity * .25;
  const sea = env.sea ? seaGeometry({ storm: env.fixedLayout ? storm : 0, ...env.sea }, W, H, seed) : null;
  const landing = { x: env.landing[0] * W, y: env.landing[1] * H };
  const segments = (paths, halfWidth) => paths.flatMap(path => path.points.slice(1).map((point, index) => ({
    points: [path.points[index], point], half: halfWidth(path)
  })));
  const segmentBounds = segment => ({
    left: Math.min(segment.points[0][0], segment.points[1][0]) - segment.half - 8,
    top: Math.min(segment.points[0][1], segment.points[1][1]) - segment.half - 8,
    right: Math.max(segment.points[0][0], segment.points[1][0]) + segment.half + 8,
    bottom: Math.max(segment.points[0][1], segment.points[1][1]) + segment.half + 8
  });
  const roadIndex = geometryBuckets(segments(roads, road => road.shoulder / 2), segmentBounds);
  const nearRoad = (x, y, margin) => roadIndex.near(x, y, margin)
    .some(road => distanceToPoints(road.points, x, y) < road.half + margin);
  const compounds = env.compounds
    .map(([x, y, scale]) => ({ x: x * W, y: y * H, scale: scale * COMPOUND_SCALE }))
    .filter(({ x, y, scale }) => !nearRoad(x, y, COMPOUND_CLEARANCE * scale));
  const watercourseIndex = (courses, scale = 1) => geometryBuckets(courses.flatMap(river => river.sections.slice(1).map((to, i) => {
    const from = river.sections[i];
    return { points: [river.points[i], river.points[i + 1]], from: { half: from.half * scale },
      to: { half: to.half * scale }, half: Math.max(from.half, to.half) * scale };
  })), segmentBounds);
  const riverIndex = watercourseIndex(rivers);
  const dryIndex = watercourseIndex(dryBeds, 1.16);
  const inDryBed = (x, y) => dryIndex.near(x, y, 16).some(segment => riverSegmentContains(segment, x, y, 16)) ||
    dryPonds.some(pond => {
      const cos = Math.cos(pond.rotation), sin = Math.sin(pond.rotation), dx = x - pond.x, dy = y - pond.y;
      return ((dx * cos + dy * sin) / (pond.rx * 1.14 + 12)) ** 2 + ((dy * cos - dx * sin) / (pond.ry * 1.14 + 12)) ** 2 < 1;
    });
  // Frozen/dry basins stay drivable, but nothing should grow on them.
  const onDryBasin = (x, y, margin) => dryIndex.near(x, y, margin + 16).some(segment => riverSegmentContains(segment, x, y, margin + 16)) ||
    dryPonds.some(pond => {
      const cos = Math.cos(pond.rotation), sin = Math.sin(pond.rotation), dx = x - pond.x, dy = y - pond.y;
      return ((dx * cos + dy * sin) / (pond.rx * 1.14 + 12 + margin)) ** 2 + ((dy * cos - dx * sin) / (pond.ry * 1.14 + 12 + margin)) ** 2 < 1;
    });
  const dryBridges = dryBeds.length || dryPonds.length ? roads.flatMap(road => dryRoadBridges(road, inDryBed)) : [];
  const compoundIndex = geometryBuckets(compounds, compound => {
    const radius = COMPOUND_CLEARANCE * compound.scale;
    return { left: compound.x - radius, top: compound.y - radius, right: compound.x + radius, bottom: compound.y + radius };
  });
  const bridges = [];
  for (const road of roads) {
    for (const river of rivers) {
      let found = null;
      for (let i = 1; i < road.points.length && !found; i++) {
        for (let j = 1; j < river.points.length && !found; j++) {
          found = intersection(road.points[i - 1], road.points[i], river.points[j - 1], river.points[j]);
        }
      }
      if (found) bridges.push({ ...found, length: river.maxHalf * 2 + (river.bridgeExtension ?? 70), width: road.bridgeWidth ?? road.width, roadWidth: road.width });
    }
  }
  const blocked = (x, y, { margin = 0, roads: avoidRoads = true, allowMapEdge = false } = {}) => {
    if (x < 0 || y < 0 || x > W || y > H) return true;
    if (!allowMapEdge && (x < 50 || y < 110 || x > W - 50 || y > H - 50)) return true;
    if (Math.hypot(x - landing.x, y - landing.y) < 135 + margin) return true;
    if (sea?.reserved(x, y, margin)) return true;
    for (const compound of compoundIndex.near(x, y, margin)) if (Math.hypot(x - compound.x, y - compound.y) < 150 * compound.scale + margin) return true;
    for (const lake of lakes) {
      const cos = Math.cos(-lake.rotation), sin = Math.sin(-lake.rotation), dx = x - lake.x, dy = y - lake.y;
      const lx = (dx * cos - dy * sin) / (lake.rx + margin + 10), ly = (dx * sin + dy * cos) / (lake.ry + margin + 10);
      if (lx * lx + ly * ly < 1) return true;
    }
    for (const river of riverIndex.near(x, y, margin)) if (riverSegmentContains(river, x, y, margin + 8)) return true;
    return avoidRoads && nearRoad(x, y, margin);
  };
  const groundRocks = env.groundRocks?.(W, H, seed, (x, y, options) => Boolean(sea?.isSea(x, y, options?.margin)) ||
    blocked(x, y, { ...options, roads: false }) || nearRoad(x, y, options.margin + 32) ||
      dryPonds.some(pond => Math.hypot(pond.x - x, pond.y - y) < Math.max(pond.rx, pond.ry) * 1.15 + options.margin)) ?? [];
  const rockIndex = geometryBuckets(groundRocks.map(rock => {
    const points = rock.faces.flat();
    return { rock, left: Math.min(...points.map(p => p[0])), right: Math.max(...points.map(p => p[0])),
      top: Math.min(...points.map(p => p[1])), bottom: Math.max(...points.map(p => p[1])) };
  }), bounds => bounds);
  const rockHit = (x, y, tx, ty, margin) => {
    if (!groundRocks.length) return;
    const left = Math.min(x, tx) - margin, right = Math.max(x, tx) + margin;
    const top = Math.min(y, ty) - margin, bottom = Math.max(y, ty) + margin;
    const from = [x, y], to = [tx, ty];
    return rockIndex.near((x + tx) / 2, (y + ty) / 2, Math.max(Math.abs(tx - x), Math.abs(ty - y)) / 2 + margin)
      .find(b => b.right >= left && b.left <= right && b.bottom >= top && b.top <= bottom &&
        b.rock.faces.some(face => sweptPolygonHit(from, to, face, margin)))?.rock;
  };
  // Water that ground units cannot enter; bridge decks are walkable.
  const onBridge = (x, y) => Boolean(sea?.onLink(x, y)) || bridges.some(b => {
    const cos = Math.cos(-b.angle), sin = Math.sin(-b.angle), dx = x - b.x, dy = y - b.y;
    return Math.abs(dx * cos - dy * sin) < b.length / 2 && Math.abs(dx * sin + dy * cos) < b.width / 2 + 4;
  });
  const inWater = (x, y, margin = 0) => {
    if (onBridge(x, y)) return false;
    if (sea?.isSea(x, y, margin) && !sea.onDeck(x, y, margin)) return true;
    for (const lake of lakes) {
      const cos = Math.cos(-lake.rotation), sin = Math.sin(-lake.rotation), dx = x - lake.x, dy = y - lake.y;
      const lx = (dx * cos - dy * sin) / (lake.rx + margin), ly = (dx * sin + dy * cos) / (lake.ry + margin);
      if (lx * lx + ly * ly < 1) return true;
    }
    return riverIndex.near(x, y, margin).some(river => riverSegmentContains(river, x, y, margin));
  };
  // Hovercraft ride on water and pass under the sea bridges; only the oil platforms stop them.
  const afloat = (x, y) => sea ? sea.isSea(x, y) && !sea.onDeck(x, y) : inWater(x, y);
  const hoverBlocked = (x, y, margin = 0) => Boolean(sea?.onDeck(x, y, -margin)) ||
    Boolean(sea?.decks.some(deck => deck.legs.some(leg => Math.abs(x - leg.x) < leg.size + margin && Math.abs(y - leg.y) < leg.size + margin)));
  // Direction away from an oil platform closer than `reach`, with how near it is (0..1).
  const platformNormal = (x, y, reach) => {
    for (const deck of sea?.decks ?? []) {
      const dx = x - deck.x, dy = y - deck.y, ox = Math.sign(dx) * Math.max(0, Math.abs(dx) - deck.w / 2), oy = Math.sign(dy) * Math.max(0, Math.abs(dy) - deck.h / 2), gap = Math.hypot(ox, oy);
      if (gap > 0 && gap < reach) return { x: ox / gap, y: oy / gap, near: 1 - gap / reach };
    }
    return null;
  };
  // World-space rectangles (centre, half size, rotation) used for ground collision.
  const buildings = compounds.flatMap(k => COMPOUND_BUILDINGS.map(([bx, by, bw, bh]) => {
    const cos = Math.cos(COMPOUND_TILT), sin = Math.sin(COMPOUND_TILT), mx = bx + bw / 2, my = by + bh / 2;
    return { x: k.x + (mx * cos - my * sin) * k.scale, y: k.y + (mx * sin + my * cos) * k.scale, hw: bw / 2 * k.scale, hh: bh / 2 * k.scale, angle: COMPOUND_TILT };
  }));
  if (sea) buildings.push(...[...sea.cargo, ...sea.solids].map(({ x, y, w, h }) => ({ x, y, hw: w / 2, hh: h / 2, angle: 0 })));
  const buildingIndex = geometryBuckets(buildings, b => {
    const cos = Math.abs(Math.cos(b.angle)), sin = Math.abs(Math.sin(b.angle));
    const width = cos * b.hw + sin * b.hh, height = sin * b.hw + cos * b.hh;
    return { left: b.x - width, top: b.y - height, right: b.x + width, bottom: b.y + height };
  });
  const inBuilding = (x, y, margin = 0) => buildingIndex.near(x, y, margin * Math.SQRT2).some(b => {
    const cos = Math.cos(-b.angle), sin = Math.sin(-b.angle), dx = x - b.x, dy = y - b.y;
    return Math.abs(dx * cos - dy * sin) < b.hw + margin && Math.abs(dx * sin + dy * cos) < b.hh + margin;
  });
  // Trees are placed from the seed so the renderer draws them and ground units collide with the same set.
  const trees = [], woods = env.vegetation.filter(k => k === 'tree' || k === 'pine');
  if (woods.length) {
    // Reuse seeded prop placement before growing the forest, so structures keep their sites.
    const structures = env.propPlacement ? generateProps(env, W, H, seed, { roads, compounds, blocked })
      .filter(prop => PROP_TYPES[prop.type].clearsCanopy) : [];
    const clearings = geometryBuckets(structures, prop => {
      const radius = PROP_TYPES[prop.type].placementRadius;
      return { left: prop.x - radius, top: prop.y - radius, right: prop.x + radius, bottom: prop.y + radius };
    });
    const r = seededRandom((seed ^ 0x51ed270b) >>> 0), amount = env.density.vegetation;
    const allowMapEdge = Boolean(env.forest || env.tundra);
    // An open rounded rectangle in the middle, plus tree-free corridors along every road.
    const inClearing = (x, y, margin) => {
      const { halfWidth, halfHeight, corridor } = env.clearing, corner = 90;
      const dx = Math.max(0, Math.abs(x - W / 2) - W * halfWidth + corner), dy = Math.max(0, Math.abs(y - H / 2) - H * halfHeight + corner);
      return Math.hypot(dx, dy) < corner + margin || roads.some(road => distanceToPoints(road.points, x, y) < corridor + margin);
    };
    const add = (x, y, size) => {
      if (sea?.isSea(x, y, size) || blocked(x, y, { margin: size, allowMapEdge })) return;
      const roll = r(), chance = env.forest?.broadleafChance;
      const kind = chance !== undefined && woods.includes('tree') && woods.includes('pine')
        ? (roll < chance ? 'tree' : 'pine') : woods[Math.floor(roll * woods.length)];
      const treeSeed = r();
      if (kind === 'tree') size *= env.forest?.broadleafScale ?? 1;
      const crown = size * 1.06;
      if (env.clearing && inClearing(x, y, size * .8)) return;
      if (blocked(x, y, { margin: size, allowMapEdge }) || onDryBasin(x, y, size * .7)) return;
      if (compoundIndex.near(x, y, crown).some(k => Math.hypot(x - k.x, y - k.y) < COMPOUND_CLEARANCE * k.scale + crown)) return;
      if (clearings.near(x, y, crown).some(p => Math.hypot(x - p.x, y - p.y) < PROP_TYPES[p.type].placementRadius + crown)) return;
      trees.push({ x, y, size, kind, seed: treeSeed, radius: size * ((env.forest || env.tundra) ? .8 : .6), crown });
    };
    if (env.forest) {
      const spacing = env.forest.spacing;
      for (let row = 0; row * spacing < H; row++) {
        const top = row * spacing, cellHeight = Math.min(spacing, H - top);
        for (let column = 0; column * spacing < W; column++) {
          const left = column * spacing, cellWidth = Math.min(spacing, W - left);
          const x = left + (.5 + (r() - .5) * .3) * cellWidth;
          const y = top + (.5 + (r() - .5) * .3) * cellHeight;
          add(x, y, spacing * (.72 + r() * .2));
        }
      }
    } else if (env.tundra) {
      const groveRandom = seededRandom((seed ^ 0x3d4a21) >>> 0), groves = Array.from({ length: env.groveCount ?? 22 }, () => ({
        x: groveRandom() * W, y: groveRandom() * H, rx: 340 + groveRandom() * 420, ry: 280 + groveRandom() * 360
      }));
      const spacing = 82;
      for (let row = 0; row * spacing < H; row++) {
        for (let column = 0; column * spacing < W; column++) {
          const x = column * spacing + (r() - .5) * spacing * .5;
          const y = row * spacing + (r() - .5) * spacing * .5;
          const inGrove = groves.some(grove =>
            ((x - grove.x) / grove.rx) ** 2 + ((y - grove.y) / grove.ry) ** 2 < 1);
          if (!inGrove || r() < .15) continue;
          add(x, y, spacing * (.45 + r() * .28));
        }
      }
    } else {
      for (let g = 0, groves = Math.round(4 * amount); g < groves; g++) {
        const cx = r() * W, cy = r() * H, spread = 70 + r() * 80, count = 6 + Math.floor(r() * 7);
        for (let i = 0; i < count; i++) {
          const a = r() * Math.PI * 2, d = Math.sqrt(r()) * spread;
          add(cx + Math.cos(a) * d, cy + Math.sin(a) * d * .8, 19 + r() * 18);
        }
      }
      for (let i = 0, loners = Math.round(10 * amount); i < loners; i++) add(r() * W, r() * H, 15 + r() * 14);
    }
    trees.sort((p, q) => p.y - q.y);
  }
  const treeIndex = geometryBuckets(trees, tree => ({
    left: tree.x - tree.crown, top: tree.y - tree.crown, right: tree.x + tree.crown, bottom: tree.y + tree.crown
  }), 128);
  const treeAt = (x, y, margin = 0) => treeIndex.near(x, y, margin).find(tree => Math.hypot(tree.x - x, tree.y - y) < tree.radius + margin);
  const crownsNear = (x, y, margin = 0) => treeIndex.near(x, y, margin).filter(tree => Math.hypot(tree.x - x, tree.y - y) < tree.crown + margin);
  return { sea, roads, rivers, lakes, dryBeds, dryPonds, compounds, landing, bridges, dryBridges, trees, buildings, groundRocks, blocked, inWater, afloat, hoverBlocked, platformNormal, inBuilding, onBridge, treeAt, crownsNear, rockHit };
}

function pickEnvironmentProp(pool, roll) {
  const total = pool.reduce((sum, entry) => sum + entry.weight, 0);
  let weight = 0;
  for (const entry of pool) {
    weight += entry.weight;
    if (roll < weight / total) return entry.type;
  }
  throw new Error('Invalid prop pool weights');
}

// Props are neutral by default; a mission may set `hostile` so destroying one awards its points.
// Seeded props: clusters beside compounds and along the main road.
// The same seed always yields the same layout, so missions can replay a map.
export function generateProps(env, W, H, seed = 1, geometry = environmentGeometry(env, W, H, seed)) {
  const r = seededRandom((seed ^ 0x9e3779b9) >>> 0), props = [];
  const occupied = geometryBuckets([], p => ({ left: p.x - p.radius, top: p.y - p.radius, right: p.x + p.radius, bottom: p.y + p.radius }), 64);
  const density = clamp(env.density.props, 0, 3);
  const placement = env.propPlacement;
  const place = (type, x, y, rot = r() * Math.PI * 2, avoidRoads = true) => {
    const stats = PROP_TYPES[type], margin = stats.placementRadius ?? stats.radius;
    if (stats.placementRadius && (x < 50 + margin || y < 110 + margin || x > W - 50 - margin || y > H - 50 - margin)) return;
    if (geometry.blocked(x, y, { margin, roads: avoidRoads })) return;
    if (occupied.near(x, y, margin + 3).some(p => Math.hypot(p.x - x, p.y - y) < p.radius + margin + 3)) return;
    props.push({ id: props.length, type, x, y, rot, health: stats.health, maxHealth: stats.health, radius: stats.radius, points: stats.points, hostile: false, destroyed: false });
    occupied.add(props[props.length - 1]);
    return props[props.length - 1];
  };
  const placeCompanions = (type, x, y, rot) => {
    const definition = PROP_TYPES[type], cos = definition.rotateCluster ? Math.cos(rot) : 1, sin = definition.rotateCluster ? Math.sin(rot) : 0;
    for (const companion of definition.cluster ?? []) {
      const chance = companion.chance ?? 1, [dx, dy] = companion.offset;
      if (chance === 1 || r() > 1 - chance)
        place(companion.type ?? type, x + dx * cos - dy * sin, y + dx * sin + dy * cos, definition.rotateCluster ? rot : undefined);
    }
  };
  for (const compound of geometry.compounds) {
    const count = Math.round((placement.compoundCount.min + r() * placement.compoundCount.extra) * density);
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2, d = (150 + r() * 50) * compound.scale + 12, x = compound.x + Math.cos(a) * d, y = compound.y + Math.sin(a) * d;
      const roll = r();
      const type = pickEnvironmentProp(placement.compoundPool, roll);
      place(type, x, y, a + Math.PI / 2);
      placeCompanions(type, x, y, a + Math.PI / 2);
    }
  }
  for (const deck of geometry.sea?.decks ?? []) for (const spot of deck.spots) {
    const count = Math.round((1 + r() * 2) * density);
    for (let i = 0; i < count; i++) place(pickEnvironmentProp(placement.compoundPool, r()), spot.x + (r() - .5) * 70, spot.y + (r() - .5) * 56);
  }
  const road = geometry.roads[0];
  if (road) {
    const count = Math.round(placement.roadCount * density);
    for (let i = 0; i < count; i++) {
      const index = 2 + Math.floor(r() * (road.points.length - 4)), [x, y] = road.points[index], [nx, ny] = road.points[index + 1];
      const angle = Math.atan2(ny - y, nx - x), side = r() > .5 ? 1 : -1, offset = road.shoulder / 2 + 14 + r() * 16;
      const px = x - Math.sin(angle) * offset * side, py = y + Math.cos(angle) * offset * side;
      const roll = r();
      place(pickEnvironmentProp(placement.roadPool, roll), px, py, angle);
    }
  }
  for (const landmark of placement.landmarks ?? []) {
    const anchors = landmark.anchor === 'compound' ? geometry.compounds : road ? [road] : [];
    const count = Math.round(landmark.count * density), stats = PROP_TYPES[landmark.type], margin = stats.placementRadius ?? stats.radius;
    for (const anchor of anchors) for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 16; attempt++) {
        let x, y, rot;
        if (landmark.anchor === 'compound') {
          const angle = r() * Math.PI * 2, offset = 150 * anchor.scale + margin + 20;
          x = anchor.x + Math.cos(angle) * offset; y = anchor.y + Math.sin(angle) * offset; rot = angle + Math.PI / 2;
        } else {
          const index = Math.floor((i + r()) / count * (anchor.points.length - 1));
          const [px, py] = anchor.points[index], [nx, ny] = anchor.points[index + 1];
          const angle = Math.atan2(ny - py, nx - px), side = r() > .5 ? 1 : -1, offset = anchor.shoulder / 2 + margin + 20 + r() * 24;
          x = px - Math.sin(angle) * offset * side; y = py + Math.cos(angle) * offset * side; rot = angle + (side < 0 ? Math.PI : 0);
        }
        if (!place(landmark.type, x, y, rot)) continue;
        placeCompanions(landmark.type, x, y, rot);
        break;
      }
    }
  }
  return props;
}
