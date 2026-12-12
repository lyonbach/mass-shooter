import { TAU, seededRandom } from '../../core.js';
import { fillRiverStrip } from '../../terrain.js';

const CANYON_ROCK_LAYERS = [
  [24, '#4b30394a'],
  [17, '#704247'],
  [11, '#91574d'],
  [5, '#ab6a56'],
  [0, '#bd7e61']
];

function canyonHillLayers(x, y, radius, stretch, angle, random) {
  const phase = random() * TAU, cos = Math.cos(angle), sin = Math.sin(angle);
  const rim = Array.from({ length: 24 }, (_, i) => {
    const theta = i / 24 * TAU;
    const ridge = .88 + Math.cos(theta * 3 + phase) * .14 + Math.sin(theta * 5 - phase) * .065;
    const dx = Math.cos(theta) * radius * ridge, dy = Math.sin(theta) * radius * (stretch + .19) * ridge;
    return [dx * cos - dy * sin, dx * sin + dy * cos];
  });
  return [[1.06, 26, 33], [1, 14, 16], [.85, 6, 8], [.66, -2, -4], [.46, -11, -17], [.26, -18, -30]]
    .map(([scale, ox, oy], level) => rim.map(([dx, dy], i) => {
      const inset = scale * (1 + Math.sin(i * 1.65 + level * .72 + phase) * .048);
      return [x + dx * inset + ox, y + dy * inset + oy];
    }));
}

export function canyonGroundRocks(width, height, seed, blocked) {
  const random = seededRandom(seed ^ 0x5ca17e);
  const hillRandom = seededRandom(seed ^ 0x4b3efa);
  const cell = 440, rocks = [], hills = [];
  for (let y = cell / 2; y < height; y += cell) {
    for (let x = cell / 2; x < width; x += cell) {
      const cx = x + (random() - .5) * 210, cy = y + (random() - .5) * 210;
      const radius = 72 + random() * 85, stretch = .45 + random() * .28;
      const angle = random() * Math.PI, heightScale = .8 + random() * .8;
      const outline = Array.from({ length: 10 }, (_, i) => {
        const theta = (i + random() * .45) * Math.PI / 5;
        const distance = radius * (.74 + random() * .26);
        const dx = Math.cos(theta) * distance, dy = Math.sin(theta) * distance * stretch;
        return [cx + dx * Math.cos(angle) - dy * Math.sin(angle), cy + dx * Math.sin(angle) + dy * Math.cos(angle)];
      });
      if (blocked(cx, cy, { margin: radius + 24 * heightScale })) continue;
      const candidate = hillRandom() < .24, hillRadius = Math.max(235, radius * 2.45);
      if (candidate && hills.length < 7) {
        const [shadow, ...faces] = canyonHillLayers(cx, cy, hillRadius, stretch, angle, hillRandom);
        const clearance = Math.max(...[shadow, ...faces].flat().map(([px, py]) => Math.hypot(px - cx, py - cy)));
        if (cx > clearance && cy > clearance && cx < width - clearance && cy < height - clearance &&
            !blocked(cx, cy, { margin: clearance }) &&
            hills.every(hill => Math.hypot(cx - hill.x, cy - hill.y) > clearance + hill.clearance + 260)) {
          hills.push({ x: cx, y: cy, shadow, faces, clearance, hill: true });
          continue;
        }
      }
      const [shadow, ...faces] = CANYON_ROCK_LAYERS.map(([depth]) => {
        const offset = depth * heightScale;
        return outline.map(([px, py]) => [px + offset * .45, py + offset]);
      });
      rocks.push({ x: cx, y: cy, shadow, faces, clearance: radius + 24 * heightScale });
    }
  }
  return [...hills, ...rocks.filter(rock => hills.every(hill =>
    Math.hypot(rock.x - hill.x, rock.y - hill.y) > hill.clearance + rock.clearance + 70))];
}

function canyonRockPath(c, points) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
  c.closePath();
}

function drawCanyonDryPonds(c, ponds, seed) {
  const random = seededRandom(seed ^ 0x64df73);
  for (const { x, y, rx, ry, rotation } of ponds) {
    c.save();
    c.translate(x, y);
    c.rotate(rotation);
    const phase = random() * TAU;
    const rim = Array.from({ length: 48 }, (_, i) => {
      const angle = i / 48 * TAU;
      const swell = 1 + .09 * Math.sin(angle * 3 + phase) + .045 * Math.cos(angle * 5 - phase);
      return [Math.cos(angle) * rx * swell, Math.sin(angle) * ry * swell];
    });
    for (const [scale, color] of [[1.12, '#a16d543d'], [1, '#855b50'], [.91, '#d8a67d'], [.81, '#ad795d'], [.69, '#c69472']]) {
      const inset = (1 - scale) * ry;
      canyonRockPath(c, rim.map(([px, py]) => [px * scale - inset * .24, py * scale + inset * .2]));
      c.fillStyle = color;
      c.fill();
    }
    c.clip();
    for (let row = -ry * .75; row <= ry * .75; row += 18) {
      for (let col = -rx * .75; col <= rx * .75; col += 20) {
        const px = col + (random() - .5) * 12, py = row + (random() - .5) * 9;
        const size = 4 + random() * 8;
        c.strokeStyle = '#76514870';
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(px - size, py - size * .45);
        c.lineTo(px, py);
        c.lineTo(px + size, py - size * .6);
        c.moveTo(px, py);
        c.lineTo(px + size * .17, py + size);
        c.stroke();
      }
    }
    c.restore();
  }
}

function drawCanyonDryBeds(c, beds, seed) {
  const random = seededRandom(seed ^ 0x76ab91);
  const drift = (x, y) => Math.sin(x * .017 + y * .013 + seed) * 7;
  for (const [width, color] of [[1.32, '#ba846048'], [1.16, '#e2a77b66'], [1, '#865b51'], [.84, '#ab795d'], [.62, '#c4916c']]) {
    for (const bed of beds) fillRiverStrip(c, bed, color, width, 0, drift);
  }
  c.lineJoin = 'round';
  for (const bed of beds) {
    for (let i = 1; i < bed.sections.length; i++) {
      const a = bed.sections[i - 1], b = bed.sections[i];
      const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
      if (!length) continue;
      const tx = dx / length, ty = dy / length, nx = -ty, ny = tx;
      for (let j = 0, count = Math.ceil(length / 23); j < count; j++) {
        const t = (j + .15 + random() * .7) / count, half = a.half + (b.half - a.half) * t;
        if (half < 12) continue;
        const px = a.x + dx * t, py = a.y + dy * t, center = drift(px, py);
        for (const side of [-1, 1]) {
          const inset = (.7 + random() * .23) * half * side + center;
          const x = px + nx * inset, y = py + ny * inset, reach = 4 + random() * 10;
          c.strokeStyle = side === 1 ? '#f3bc8977' : '#633f4690';
          c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(x - tx * reach, y - ty * reach);
          c.quadraticCurveTo(x - nx * side * 4, y - ny * side * 4, x + tx * reach, y + ty * reach);
          c.stroke();
        }
        for (let k = 0; k < 3; k++) {
          const lateral = center + (k - 1 + (random() - .5) * .8) * half * .43;
          const x = px + nx * lateral, y = py + ny * lateral, size = Math.min(half * .24, 4 + random() * 8);
          c.strokeStyle = '#704b465e';
          c.lineWidth = 1.1;
          c.beginPath();
          c.moveTo(x - tx * size, y - ty * size);
          c.lineTo(x, y);
          c.lineTo(x + (tx + nx) * size, y + (ty + ny) * size);
          c.moveTo(x, y);
          c.lineTo(x - nx * size, y - ny * size);
          c.stroke();
        }
      }
    }
  }
}

function drawCanyonScree(c, rock, geometry, random) {
  const base = rock.faces[0];
  for (let i = 0; i < 32; i++) {
    const edge = Math.floor(random() * base.length);
    const [ax, ay] = base[edge], [bx, by] = base[(edge + 1) % base.length];
    const t = random(), px = ax + (bx - ax) * t, py = ay + (by - ay) * t;
    const dx = px - rock.x, dy = py - rock.y, length = Math.hypot(dx, dy) || 1;
    const scatter = 5 + random() ** 2 * 36, x = px + dx / length * scatter, y = py + dy / length * scatter;
    const size = 1.6 + random() * 4.2;
    if (geometry.blocked(x, y, { margin: size }) || geometry.rockHit(x, y, x, y, size)) continue;
    c.fillStyle = '#52343b63';
    canyonRockPath(c, [[x - size, y], [x - size * .5, y - size * .45], [x + size * .65, y - size * .32],
      [x + size, y + size * .35], [x - size * .25, y + size * .64]]);
    c.fill();
    c.fillStyle = i % 3 ? '#d798716f' : '#f1b58b87';
    canyonRockPath(c, [[x - size, y], [x - size * .48, y - size * .65], [x + size * .65, y - size * .32], [x + size * .2, y + size * .18]]);
    c.fill();
  }
}

function drawCanyonCap(c, { x, y }, outline, random) {
  const top = Math.min(...outline.map(point => point[1])), bottom = Math.max(...outline.map(point => point[1]));
  c.save();
  canyonRockPath(c, outline);
  c.clip();
  const light = c.createLinearGradient(x - 35, top, x + 35, bottom);
  light.addColorStop(0, '#f3bd9280');
  light.addColorStop(.5, '#d08e6b18');
  light.addColorStop(1, '#623f4a66');
  c.fillStyle = light;
  c.fill();

  const left = Math.min(...outline.map(point => point[0])), right = Math.max(...outline.map(point => point[0]));
  for (let i = 0; i < 7; i++) {
    const band = top + (bottom - top) * (i + .4 + random() * .3) / 7;
    const bend = 5 + random() * 13, skew = (random() - .5) * 32;
    c.strokeStyle = i % 3 ? '#f7be8f36' : '#814e4f48';
    c.lineWidth = i % 3 ? 1.5 : 2.5;
    c.beginPath();
    c.moveTo(left, band);
    c.bezierCurveTo(x - 34, band - bend, x + 25, band + bend, right, band + skew);
    c.stroke();
  }

  const first = Math.floor(random() * outline.length);
  for (let i = 0; i < 3; i++) {
    const [px, py] = outline[(first + i * 3) % outline.length], dx = x - px, dy = y - py;
    const reach = .36 + random() * .42, kink = (random() - .5) * .35;
    const jx = px + dx * reach * .56 - dy * kink, jy = py + dy * reach * .56 + dx * kink;
    c.strokeStyle = '#69424a99';
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(jx, jy);
    c.lineTo(px + dx * reach, py + dy * reach);
    c.moveTo(jx, jy);
    c.lineTo(jx + dx * .13 + dy * .16, jy + dy * .13 - dx * .16);
    c.stroke();
  }
  c.restore();
}

function drawCanyonHill(c, rock, random) {
  const { shadow, faces } = rock;
  canyonRockPath(c, shadow);
  c.fillStyle = '#4b303966';
  c.fill();
  const colors = ['#875649', '#a16450', '#b77a5c', '#c48a66', '#d29a74'];
  for (const [level, outer] of faces.entries()) {
    canyonRockPath(c, outer);
    c.fillStyle = colors[level];
    c.fill();
    const inner = faces[level + 1];
    if (!inner) break;
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length;
      const [ax, ay] = outer[i], [bx, by] = outer[j];
      const dx = bx - ax, dy = by - ay;
      const light = (dx - dy * .65) / (Math.hypot(dx, dy) || 1);
      canyonRockPath(c, [outer[i], outer[j], inner[j], inner[i]]);
      c.fillStyle = light > 0 ? '#f9bc86' : '#4e303e';
      c.globalAlpha = .08 + Math.abs(light) * .29;
      c.fill();
      c.globalAlpha = 1;
      if (i % 2 === 0) {
        const [ix, iy] = inner[i], bend = (random() - .5) * 14;
        c.beginPath();
        c.moveTo(ix, iy);
        c.lineTo((ix + ax) / 2 + bend, (iy + ay) / 2);
        c.lineTo(ax, ay);
        c.strokeStyle = '#663e4080';
        c.lineWidth = 1.5 + random();
        c.stroke();
      }
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(bx, by);
      c.strokeStyle = light > 0 ? '#f0b88599' : '#613d46aa';
      c.lineWidth = 1.6;
      c.stroke();
    }
  }
  const summit = faces.at(-1), [x, y] = summit.reduce(([sx, sy], [px, py]) =>
    [sx + px / summit.length, sy + py / summit.length], [0, 0]);
  drawCanyonCap(c, { x, y }, summit, random);
}

export function drawCanyonGround(c, { seed, geometry }) {
  const detail = seededRandom(seed ^ 0x7b325f);
  c.save();
  drawCanyonDryPonds(c, geometry.dryPonds, seed);
  drawCanyonDryBeds(c, geometry.dryBeds, seed);
  for (const rock of geometry.groundRocks) drawCanyonScree(c, rock, geometry, detail);
  for (const rock of geometry.groundRocks) {
    if (rock.hill) {
      drawCanyonHill(c, rock, detail);
      continue;
    }
    const { shadow, faces } = rock;
    for (const [layer, points] of [shadow, ...faces].entries()) {
      const [, color] = CANYON_ROCK_LAYERS[layer];
      c.fillStyle = color;
      canyonRockPath(c, points);
      c.fill();
      if (layer > 0) {
        c.strokeStyle = '#ffc18a40';
        c.lineWidth = 1.4;
        c.stroke();
      }
    }

    const outline = faces.at(-1);
    drawCanyonCap(c, rock, outline, detail);
    c.beginPath();
    const [edgeX, edgeY] = outline[0];
    c.moveTo(edgeX, edgeY);
    for (const [px, py] of outline.slice(1, 5)) c.lineTo(px, py);
    c.strokeStyle = '#e4aa8177';
    c.lineWidth = 2;
    c.stroke();
  }
  c.restore();
}
