import { clamp, seededRandom } from './core.js';

const MISSION_SURFACE_COLORS = {
  grass: [77, 96, 59], dryGrass: [119, 116, 76], soil: [107, 88, 60],
  gravel: [111, 113, 99], mud: [71, 65, 46]
};
const MISSION_BRIDGE_APPROACH = 200;
const missionTerrainSmooth = value => value * value * (3 - 2 * value);

function missionTerrainHash(x, y, seed) {
  let value = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

function missionTerrainNoise(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = missionTerrainSmooth(x - ix), fy = missionTerrainSmooth(y - iy);
  const a = missionTerrainHash(ix, iy, seed), b = missionTerrainHash(ix + 1, iy, seed);
  const c = missionTerrainHash(ix, iy + 1, seed), d = missionTerrainHash(ix + 1, iy + 1, seed);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

function missionSurfaceSample(tiles, x, y, W, H, seed) {
  // Warp in world space so neighboring tiles share irregular, seamless boundaries.
  const wx = x + (missionTerrainNoise(x / 240, y / 240, seed) - .5) * 230;
  const wy = y + (missionTerrainNoise(x / 240, y / 240, seed ^ 0x68bc21eb) - .5) * 230;
  const u = clamp(wx / W * tiles.columns - .5, 0, tiles.columns - 1);
  const v = clamp(wy / H * tiles.rows - .5, 0, tiles.rows - 1);
  const left = Math.floor(u), top = Math.floor(v), right = Math.min(left + 1, tiles.columns - 1), bottom = Math.min(top + 1, tiles.rows - 1);
  return {
    a: top * tiles.columns + left, b: top * tiles.columns + right,
    c: bottom * tiles.columns + left, d: bottom * tiles.columns + right,
    fx: missionTerrainSmooth(clamp((u - left - .2) / .6, 0, 1)),
    fy: missionTerrainSmooth(clamp((v - top - .2) / .6, 0, 1))
  };
}

export function fillRiverStrip(c, river, color, scale = 1, padding = 0, offset = null) {
  const sections = river.sections;
  const shifts = offset && sections.map(({ x, y }) => offset(x, y));
  c.beginPath();
  for (const side of [1, -1]) for (let i = 0; i < sections.length; i++) {
    const index = side === 1 ? i : sections.length - 1 - i;
    const { x, y, nx, ny, half } = sections[index];
    const edge = side * (half * scale + padding) + (shifts?.[index] ?? 0);
    c.lineTo(x + nx * edge, y + ny * edge);
  }
  c.closePath(); c.fillStyle = color; c.fill();
}

function drawMissionBanks(c, geometry, seed) {
  const offset = (x, y) => (missionTerrainNoise(x / 170, y / 170, seed) - .5) * 32;
  for (const river of geometry.rivers) {
    for (const [extra, color] of [[230, '#7f805b18'], [170, '#76694c24'], [110, '#67543938'], [55, '#4d422e66']]) {
      fillRiverStrip(c, river, color, 1, extra / 2, offset);
    }
  }
}

function drawMissionGroundDetail(c, map, W, H, geometry, bounds) {
  const { columns, rows, cells } = map.tiles, width = W / columns, height = H / rows;
  c.save(); c.lineWidth = 1;
  for (let row = Math.max(0, Math.floor((bounds.top - 16) / height)); row < Math.min(rows, Math.ceil((bounds.bottom + 16) / height)); row++) {
    for (let column = Math.max(0, Math.floor((bounds.left - 16) / width)); column < Math.min(columns, Math.ceil((bounds.right + 16) / width)); column++) {
      const cell = cells[row * columns + column], left = column * width, top = row * height;
      for (let i = 0; i < 65; i++) {
        const random = seededRandom((cell.seed ^ Math.imul(i + 1, 0x9e3779b9)) >>> 0);
        const x = left + random() * width, y = top + random() * height;
        if (x < bounds.left - 16 || x > bounds.right + 16 || y < bounds.top - 16 || y > bounds.bottom + 16) continue;
        if (geometry.blocked(x, y, { margin: 8 })) continue;
        const sample = missionSurfaceSample(map.tiles, x, y, W, H, map.seed);
        const source = cells[sample.fy < .5 ? (sample.fx < .5 ? sample.a : sample.b) : (sample.fx < .5 ? sample.c : sample.d)];
        const size = 1.5 + random() * 3, angle = (source.surfaceRotation ?? source.rotation ?? 0) * Math.PI / 2 + random() * .6;
        c.save(); c.translate(x, y); c.rotate(angle);
        if (source.material === 'grass' || source.material === 'dryGrass') {
          c.strokeStyle = source.material === 'grass' ? (i % 2 ? '#a1ac7355' : '#263d2855') : (i % 2 ? '#c1b67c55' : '#655e3855');
          c.beginPath();
          for (let blade = 0; blade < 3; blade++) { c.moveTo(blade * 2 - 2, 2); c.lineTo(blade * 3 - 4, -size - random() * 3); }
          c.stroke();
        } else if (source.material === 'gravel') {
          c.fillStyle = '#30362e40'; c.fillRect(-size, 0, size * 1.8, size);
          c.fillStyle = '#b7b6a166'; c.beginPath(); c.moveTo(-size, 0); c.lineTo(0, -size * .6); c.lineTo(size * .7, 0); c.closePath(); c.fill();
        } else {
          c.strokeStyle = source.material === 'mud' ? '#afa07526' : '#3f352c35';
          c.beginPath(); c.moveTo(-size * 2, 0); c.quadraticCurveTo(0, -size, size * 2, -size * .4); c.stroke();
        }
        c.restore();
      }
    }
  }
  c.restore();
}

export function drawMissionTerrain(c, map, W, H, geometry, bounds = { left: 0, top: 0, right: W, bottom: H }, overview = false) {
  // Align a haloed sampling lattice to the world, not to the current chunk.
  const resolution = overview ? Math.max(12, W / 512, H / 512) : 12;
  const left = (Math.floor(bounds.left / resolution) - 1) * resolution;
  const top = (Math.floor(bounds.top / resolution) - 1) * resolution;
  const surface = (c.canvas.ownerDocument || document).createElement('canvas');
  surface.width = Math.ceil((bounds.right - left) / resolution) + 1;
  surface.height = Math.ceil((bounds.bottom - top) / resolution) + 1;
  const context = surface.getContext('2d'), pixels = context.createImageData(surface.width, surface.height);
  const colors = map.tiles.cells.map(cell => MISSION_SURFACE_COLORS[cell.material].map(value => value + (cell.variant - 1.5) * 2));
  for (let py = 0; py < surface.height; py++) {
    for (let px = 0; px < surface.width; px++) {
      const x = left + (px + .5) * resolution, y = top + (py + .5) * resolution;
      const sample = missionSurfaceSample(map.tiles, x, y, W, H, map.seed), index = (py * surface.width + px) * 4;
      const broad = (missionTerrainNoise(x / 380, y / 380, map.seed ^ 0x27d4eb2d) - .5) * 17;
      const fine = (missionTerrainNoise(x / 38, y / 38, map.seed ^ 0x165667b1) - .5) * 8;
      for (let channel = 0; channel < 3; channel++) {
        const top = colors[sample.a][channel] * (1 - sample.fx) + colors[sample.b][channel] * sample.fx;
        const bottom = colors[sample.c][channel] * (1 - sample.fx) + colors[sample.d][channel] * sample.fx;
        pixels.data[index + channel] = top * (1 - sample.fy) + bottom * sample.fy + broad + fine;
      }
      pixels.data[index + 3] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  c.save(); c.imageSmoothingEnabled = true; c.drawImage(surface, left, top, surface.width * resolution, surface.height * resolution); c.restore();
  drawMissionBanks(c, geometry, map.seed);
  if (overview) return;
  for (let gy = Math.floor((bounds.top - 4) / 12); gy <= Math.floor(bounds.bottom / 12); gy++) {
    for (let gx = Math.floor((bounds.left - 4) / 12); gx <= Math.floor(bounds.right / 12); gx++) {
      const random = seededRandom((missionTerrainHash(gx, gy, map.seed ^ 0x6a09e667) * 4294967296) >>> 0);
      c.fillStyle = (gx + gy) % 2 ? '#d4cda31a' : '#17251a18';
      c.fillRect(gx * 12 + random() * 12, gy * 12 + random() * 12, 1 + random() * 3, 1 + random());
    }
  }
  drawMissionGroundDetail(c, map, W, H, geometry, bounds);
}

function drawMissionRoadTapers(c, geometry, shoulder) {
  const main = geometry.primaryRoad || geometry.roads[0];
  if (!main) return;
  const verge = shoulder ? (main.shoulder - main.width) / 2 : 0;
  c.fillStyle = shoulder ? main.edge : main.surface;
  for (const bridge of geometry.bridges) {
    c.save(); c.translate(bridge.x, bridge.y); c.rotate(bridge.angle);
    const end = bridge.length / 2, nearHalf = bridge.width / 2 + verge, farHalf = bridge.roadWidth / 2 + verge;
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1);
      c.beginPath(); c.moveTo(end - 8, -nearHalf); c.lineTo(end + MISSION_BRIDGE_APPROACH, -farHalf);
      c.lineTo(end + MISSION_BRIDGE_APPROACH, farHalf); c.lineTo(end - 8, nearHalf); c.closePath(); c.fill();
      c.restore();
    }
    c.restore();
  }
}

export function drawRoadWear(c, roads, seed, bounds, rain = 0) {
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  for (const road of roads) {
    const asphalt = road.surfaceType === 'asphalt';
    for (const side of [-1, 1]) {
      c.beginPath();
      road.points.forEach(([x, y], i) => {
        const before = road.points[Math.max(0, i - 1)], after = road.points[Math.min(road.points.length - 1, i + 1)];
        const angle = Math.atan2(after[1] - before[1], after[0] - before[0]), offset = side * road.width * .24;
        const px = x - Math.sin(angle) * offset, py = y + Math.cos(angle) * offset;
        if (i) c.lineTo(px, py); else c.moveTo(px, py);
      });
      c.strokeStyle = asphalt ? '#17201916' : '#45392340'; c.lineWidth = asphalt ? 9 : 13; c.stroke();
    }
    for (let i = 1; i < road.points.length; i++) {
      const [ax, ay] = road.points[i - 1], [bx, by] = road.points[i], dx = bx - ax, dy = by - ay, length = Math.hypot(dx, dy);
      if (!length) continue;
      const margin = road.width / 2 + 16;
      if (Math.max(ax, bx) + margin < bounds.left || Math.min(ax, bx) - margin > bounds.right || Math.max(ay, by) + margin < bounds.top || Math.min(ay, by) - margin > bounds.bottom) continue;
      const samples = Math.ceil(length / 7), nx = -dy / length, ny = dx / length;
      let first = 0, last = samples;
      for (const [a, delta, low, high] of [[ax, dx, bounds.left - margin, bounds.right + margin], [ay, dy, bounds.top - margin, bounds.bottom + margin]]) {
        if (!delta) continue;
        const t0 = (low - a) / delta, t1 = (high - a) / delta;
        first = Math.max(first, Math.floor(Math.min(t0, t1) * samples));
        last = Math.min(last, Math.ceil(Math.max(t0, t1) * samples));
      }
      const segmentSeed = seed ^ Math.imul(Math.round(ax), 374761393) ^ Math.imul(Math.round(ay), 668265263) ^ Math.imul(Math.round(bx), 1274126177) ^ Math.round(by);
      for (let step = first; step < last; step++) {
        const random = seededRandom((segmentSeed ^ Math.imul(step + 1, 0x9e3779b9)) >>> 0);
        const t = (step + random()) / samples, x = ax + dx * t, y = ay + dy * t;
        for (let grain = 0; grain < 4; grain++) {
          const offset = (random() - .5) * (road.width - 8), size = .6 + random() * 1.5;
          c.fillStyle = asphalt ? (grain % 2 ? '#c1c2b32a' : '#151d1826') : (grain % 2 ? '#cfbf9338' : '#423b2a30');
          c.fillRect(x + nx * offset, y + ny * offset, size, size * .7);
        }
        if (random() < .35) {
          const offset = (random() < .5 ? -1 : 1) * (road.width / 2 + random() * 3 - 1), size = 1 + random() * 4;
          c.fillStyle = asphalt ? '#a79c7966' : '#a69a6f55';
          c.fillRect(x + nx * offset, y + ny * offset, size, size * .7);
        }
        if (asphalt && random() < .045) {
          const offset = (random() - .5) * road.width * .6, size = 3 + random() * 8;
          c.strokeStyle = '#111a1838'; c.lineWidth = .8; c.beginPath();
          c.moveTo(x + nx * offset, y + ny * offset);
          c.lineTo(x + nx * (offset + 2) + dx / length * size, y + ny * (offset + 2) + dy / length * size); c.stroke();
        }
        if (rain > 0 && random() < .09 * rain) {
          const offset = (random() < .5 ? -1 : 1) * road.width * (.18 + random() * .11);
          const span = 5 + random() * 12, half = Math.min(2 + random() * 3, road.width * .1);
          c.save(); c.translate(x + nx * offset, y + ny * offset); c.rotate(Math.atan2(dy, dx));
          c.fillStyle = '#1728319c'; c.beginPath(); c.moveTo(-span, 0);
          c.bezierCurveTo(-span * .6, -half, span * .4, -half * 1.5, span, -.3);
          c.bezierCurveTo(span * .7, half * 1.35, -span * .4, half, -span, 0); c.fill();
          c.strokeStyle = '#afcbd661'; c.lineWidth = .8; c.beginPath();
          c.moveTo(-span * .65, -.5); c.quadraticCurveTo(0, -half, span * .58, -half * .45); c.stroke();
          c.restore();
        }
      }
    }
  }
  c.restore();
}

export function drawMissionRoads(c, geometry, map, W, H, bounds = { left: 0, top: 0, right: W, bottom: H }, overview = false) {
  const profiles = new Map();
  for (const road of geometry.roads) {
    const key = `${road.width}:${road.shoulder}:${road.surface}:${road.edge}`;
    if (!profiles.has(key)) profiles.set(key, []);
    profiles.get(key).push(road);
  }
  const trace = roads => {
    c.beginPath();
    for (const road of roads) road.points.forEach(([x, y], i) => { if (i) c.lineTo(x, y); else c.moveTo(x, y); });
  };
  const layers = [...profiles.values()].sort((a, b) => Number(a[0].surfaceType === 'asphalt') - Number(b[0].surfaceType === 'asphalt'));
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  // Paint complete layers, not individual pieces that overwrite neighboring joins.
  for (const [extra, alpha] of [[14, .12], [7, .22], [0, .45]]) {
    c.globalAlpha = alpha;
    for (const roads of layers) {
      trace(roads); c.lineWidth = roads[0].shoulder + extra; c.strokeStyle = roads[0].edge; c.stroke();
    }
  }
  drawMissionRoadTapers(c, geometry, true);
  c.globalAlpha = 1;
  for (const roads of layers) { trace(roads); c.lineWidth = roads[0].width; c.strokeStyle = roads[0].surface; c.stroke(); }
  drawMissionRoadTapers(c, geometry, false);
  if (!overview) drawRoadWear(c, geometry.roads, map.seed, bounds);
  c.beginPath(); c.rect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
  const { columns, rows, cells } = map.tiles, clearance = (geometry.primaryRoad || geometry.roads[0])?.width * .65 || 78;
  const width = W / columns, height = H / rows;
  for (let row = Math.max(0, Math.floor((bounds.top - clearance) / height)); row < Math.min(rows, Math.ceil((bounds.bottom + clearance) / height)); row++) {
    for (let column = Math.max(0, Math.floor((bounds.left - clearance) / width)); column < Math.min(columns, Math.ceil((bounds.right + clearance) / width)); column++) {
      const cell = cells[row * columns + column];
      let degree = 0;
      for (let d = 0; d < 4; d++) if (cell.mask & (1 << d)) degree++;
      if (degree < 3) continue;
      const x = (column + .5) * width, y = (row + .5) * height;
      c.moveTo(x + clearance, y); c.arc(x, y, clearance, 0, Math.PI * 2);
    }
  }
  c.clip('evenodd');
  trace(geometry.roads.filter(road => road.centre));
  c.strokeStyle = '#d5cc9b55'; c.lineWidth = 1.6; c.setLineDash([20, 28]); c.stroke();
  c.restore();
}

export function drawMissionBridgeGround(c, geometry, seed, overview = false) {
  for (const bridge of geometry.bridges) {
    const random = seededRandom((seed ^ Math.imul(Math.round(bridge.x), 374761393) ^ Math.imul(Math.round(bridge.y), 668265263)) >>> 0);
    c.save(); c.translate(bridge.x, bridge.y); c.rotate(bridge.angle);
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1);
      const start = bridge.length / 2, half = bridge.width / 2, farHalf = bridge.roadWidth / 2 + 30;
      const slope = c.createLinearGradient(start, 0, start + 210, 0);
      slope.addColorStop(0, '#9a916b88'); slope.addColorStop(1, '#9a916b00');
      c.fillStyle = slope; c.beginPath(); c.moveTo(start - 12, -half - 35); c.lineTo(start + 210, -farHalf);
      c.lineTo(start + 250, farHalf); c.lineTo(start - 12, half + 35); c.closePath(); c.fill();
      for (let i = 0; !overview && i < 95; i++) {
        const x = start + random() * 190, y = (random() - .5) * (bridge.width + 90), size = 1 + random() * 3;
        c.fillStyle = i % 2 ? '#bcb59a55' : '#3c3b3038'; c.fillRect(x, y, size, size * .6);
      }
      c.restore();
    }
    c.restore();
  }
}

export function drawMissionBridgeDetails(c, geometry) {
  for (const bridge of geometry.bridges) {
    c.save(); c.translate(bridge.x, bridge.y); c.rotate(bridge.angle);
    const half = bridge.width / 2, end = bridge.length / 2;
    const halfAt = distance => half + (bridge.roadWidth / 2 - half) * Math.min(distance / MISSION_BRIDGE_APPROACH, 1);
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1);
      for (const bank of [-1, 1]) {
        c.fillStyle = '#a4a18c'; c.fillRect(end - 16, bank * half - 5, 16, 10);
        c.fillStyle = '#333a3155'; c.fillRect(end - 16, bank * half + 3, 16, 2);
        c.strokeStyle = '#d1bc7155'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(end + 28, bank * (halfAt(28) - 14)); c.lineTo(end + 85, bank * (halfAt(85) - 14)); c.stroke();
        for (let i = 0; i < 4; i++) {
          const x = 30 + i * 13;
          c.beginPath(); c.moveTo(end + x, bank * (halfAt(x) - 17)); c.lineTo(end + x + 11, bank * (halfAt(x + 11) - 30)); c.stroke();
        }
        c.strokeStyle = '#18221b35'; c.lineWidth = 2;
        for (const offset of [-4, 4]) {
          c.beginPath(); c.moveTo(end + 5, bank * halfAt(5) * .45 + offset); c.lineTo(end + 175, bank * halfAt(175) * .45 + offset); c.stroke();
        }
      }
      c.strokeStyle = '#e0d3a055'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(end + 58, -halfAt(58) * .48); c.lineTo(end + 58, halfAt(58) * .48); c.stroke();
      c.restore();
    }
    c.restore();
  }
}
