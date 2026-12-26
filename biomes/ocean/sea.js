// The ocean is shared by every map: `environment.sea` floods the top edge down to `shore` (share of the world height).
// `quay` straightens the middle of the coast into a harbor wall of that half length.
import { TAU, clamp, seededRandom, borealisHalfWidth, BOREALIS } from '../../core.js';
import { tpPoly, tpRect, tpShadow, tpLiftedShadow, tpPoleShadow } from '../shared/draw.js';

const FLOE_CELL = 172, SWELL_CELL = 96, HARBOR_DEPTH = 330;
const CONTAINER_COLORS = ['#7d4436', '#3f5f70', '#8a7440', '#4c6350', '#6d7478', '#5d4a5e'];

export function seaGeometry(spec, W, H, seed) {
  const random = seededRandom((seed ^ 0x6f1d2c3b) >>> 0), shore = spec.shore * H, quay = spec.quay ?? 0, middle = W / 2;
  const phases = [random() * TAU, random() * TAU, random() * TAU];
  const edge = x => {
    const wild = quay ? clamp((Math.abs(x - middle) - quay) / 300, 0, 1) : 1, ease = wild * wild * (3 - 2 * wild);
    return shore + ease * (55 * Math.sin(x / 310 + phases[0]) + 28 * Math.sin(x / 127 + phases[1]) + 12 * Math.sin(x / 53 + phases[2]));
  };
  const cargo = [], cranes = [], pick = () => CONTAINER_COLORS[Math.floor(random() * CONTAINER_COLORS.length)];
  if (quay) for (const side of [-1, 1]) {
    for (let x = 300; x < quay - 60; x += 92) for (const row of [0, 1, 2]) {
      if (random() < .38) continue;
      cargo.push({ x: middle + side * x, y: shore + 138 + row * 44 + (random() - .5) * 5, w: 78, h: 30, stack: 1 + Math.floor(random() * 3), color: pick(), top: pick() });
    }
    cranes.push({ x: middle + side * 560, y: shore + 52, side });
  }
  const reserved = (x, y, margin) => y < edge(x) + margin + 10 || (quay > 0 && Math.abs(x - middle) < quay + margin && y < shore + HARBOR_DEPTH + margin);
  return { shore, quay, middle, edge, cargo, cranes, reserved, seed };
}

function traceCoast(c, sea, left, right, offset = 0) {
  for (let x = left; x <= right + 20; x += 20) c.lineTo(x, sea.edge(x) + offset);
}

function fillSea(c, sea, left, right, offset, color) {
  c.fillStyle = color; c.beginPath(); c.moveTo(left, -40); traceCoast(c, sea, left, right, offset);
  c.lineTo(right + 20, -40); c.closePath(); c.fill();
}

// Static water, coast and harbor, baked into the terrain tiles.
export function drawSea(c, sea, W, shadow) {
  const { shore, quay, middle } = sea, random = seededRandom((sea.seed ^ 0x2b7e1516) >>> 0);
  c.save();
  // Wet snow hems the natural coast.
  fillSea(c, sea, 0, W, 26, '#8fa5b04d'); fillSea(c, sea, 0, W, 13, '#c7d8df88'); fillSea(c, sea, 0, W, 5, '#e4eef2');
  const depth = c.createLinearGradient(0, 0, 0, shore);
  depth.addColorStop(0, '#102a38'); depth.addColorStop(.55, '#173b4a'); depth.addColorStop(1, '#2b5b69');
  fillSea(c, sea, 0, W, 0, depth);
  fillSea(c, sea, 0, W, -34, '#17394866'); fillSea(c, sea, 0, W, -85, '#12314077');
  // Broken shelf ice.
  for (let x = 10; x < W; x += 34 + random() * 38) {
    if (Math.abs(x - middle) < quay + 40) continue;
    const y = sea.edge(x) - 4 + random() * 10, size = 13 + random() * 20, turn = random() * TAU;
    const plate = Array.from({ length: 6 }, (_, i) => { const a = turn + i / 6 * TAU, r = size * (.7 + random() * .45); return [x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * .75]; });
    tpPoly(c, plate.map(([px, py]) => [px + 3, py + 5]), '#0d273544');
    tpPoly(c, plate, '#c9dce4', '#f3fafc', 1.2);
  }
  if (quay) drawHarbor(c, sea, shadow, random);
  c.restore();
}

function drawHarbor(c, sea, shadow, random) {
  const { shore, quay, middle } = sea, left = middle - quay, right = middle + quay;
  // Packed snow yard behind the concrete apron.
  c.fillStyle = '#5b67703d'; c.fillRect(left + 8, shore + 60, right - left - 16, 218);
  c.fillStyle = '#0b1d2799'; c.fillRect(left, shore - 13, right - left, 13);
  c.fillStyle = '#747d80'; c.fillRect(left, shore, right - left, 104);
  for (let x = left; x < right; x += 50) for (const row of [0, 1]) {
    c.fillStyle = ['#7f888b', '#6b7477', '#788184', '#838b8c'][Math.floor(random() * 4)];
    c.fillRect(x + 1, shore + 10 + row * 47, 48, 45);
    if (random() < .5) { c.fillStyle = '#e6eef155'; c.beginPath(); c.ellipse(x + random() * 50, shore + 14 + random() * 82, 12 + random() * 20, 4 + random() * 8, 0, 0, TAU); c.fill(); }
  }
  c.fillStyle = '#aeb5b4'; c.fillRect(left, shore, right - left, 7);
  c.fillStyle = '#c79b3a'; for (let x = left + 6; x < right; x += 34) c.fillRect(x, shore + 9, 22, 3.4);
  // Crane rails, tire fenders and bollards.
  for (const y of [shore + 24, shore + 80]) { c.fillStyle = '#343b3f'; c.fillRect(left, y - 2.5, right - left, 5); c.fillStyle = '#a7aeb0'; c.fillRect(left, y - .7, right - left, 1.4); }
  for (let x = left + 40; x < right; x += 80) {
    c.fillStyle = '#15191b'; c.beginPath(); c.arc(x, shore - 4, 9, 0, TAU); c.fill();
    c.fillStyle = '#3a4146'; c.beginPath(); c.arc(x, shore - 4, 4, 0, TAU); c.fill();
    tpPoleShadow(c, x + 38, shore + 14, shadow, 5, 7);
    c.fillStyle = '#23282b'; c.beginPath(); c.arc(x + 38, shore + 14, 5.5, 0, TAU); c.fill();
    c.fillStyle = '#c0a04f'; c.beginPath(); c.arc(x + 37, shore + 13, 3, 0, TAU); c.fill();
  }
  for (const box of sea.cargo) {
    const x0 = box.x - box.w / 2, y0 = box.y - box.h / 2, x1 = x0 + box.w, y1 = y0 + box.h;
    tpShadow(c, tpRect(x0, y0, x1, y1), shadow, 7 + box.stack * 7);
    if (box.stack > 1) tpPoly(c, tpRect(x0 - 2, y0 - 1.5, x1 + 2, y1 + 1.5), box.color, '#1c2225', 1);
    tpPoly(c, tpRect(x0, y0, x1, y1), box.top, '#1c2225', 1.2);
    c.fillStyle = '#00000026'; for (let x = x0 + 5; x < x1 - 2; x += 6) c.fillRect(x, y0 + 2, 2, box.h - 4);
    c.fillStyle = '#ffffff2e'; c.fillRect(x0 + 1, y0 + 1, box.w - 2, 2);
    c.fillStyle = '#e9f1f4c0'; c.beginPath(); c.ellipse(x0 + 18 + random() * 40, y0 + 9, 13 + random() * 12, 6, 0, 0, TAU); c.fill();
  }
  for (const { x, y, side } of sea.cranes) {
    const yellow = '#b98d33', dark = '#5c4720', portal = tpRect(x - 48, y - 34, x + 48, y + 34);
    const start = side > 0 ? x - 210 : x - 90, end = side > 0 ? x + 90 : x + 210, boom = tpRect(start, y - 8, end, y + 8);
    tpLiftedShadow(c, portal, shadow, 22, '#1f3c4a30'); tpLiftedShadow(c, boom, shadow, 40);
    for (const lx of [-48, 40]) for (const ly of [-36, 26]) tpPoly(c, tpRect(x + lx, y + ly, x + lx + 9, y + ly + 11), '#2a2f31', '#101314', 1);
    c.strokeStyle = dark; c.lineWidth = 9; c.strokeRect(x - 43, y - 29, 86, 58); c.strokeStyle = yellow; c.lineWidth = 5.5; c.strokeRect(x - 43, y - 29, 86, 58);
    tpPoly(c, boom, '#4a3a1c', dark, 1.5);
    c.strokeStyle = yellow; c.lineWidth = 2.6; c.beginPath(); c.moveTo(start, y - 7); c.lineTo(end, y - 7); c.moveTo(start, y + 7); c.lineTo(end, y + 7);
    for (let step = start, up = 1; step < end - 14; step += 15, up = -up) { c.moveTo(step, y + 7 * up); c.lineTo(step + 15, y - 7 * up); }
    c.stroke();
    const weight = x + side * 62;
    tpPoly(c, tpRect(weight - 18, y - 13, weight + 18, y + 13), '#586166', '#20272a', 1.2);
    tpPoly(c, tpRect(x - 13, y + 9, x + 13, y + 27), '#c9a043', '#4a3a1c', 1.2); c.fillStyle = '#9fd3e2'; c.fillRect(x - 9, y + 20, 18, 5);
    c.fillStyle = '#eef5f7b0'; c.fillRect(x - 40, y - 33, 80, 3);
  }
}

const floeHash = (x, y, salt) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(salt, 1442695041);
  h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296;
};

// Moving surface: swell, foam at the coast and drifting floes that part around a ship.
export function drawSeaSurface(renderer, c, g, time) {
  const sea = renderer.geometry?.sea; if (!sea) return;
  const { camera, viewport, world } = g, zoom = camera.zoom || 1, left = Math.max(0, camera.x - 60), right = Math.min(world.width, camera.x + viewport.width / zoom + 60);
  const top = Math.max(0, camera.y - 60), bottom = camera.y + viewport.height / zoom + 60;
  if (top > sea.shore + 110) return;
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) time = 0;
  c.save(); c.beginPath(); c.moveTo(left, -40); traceCoast(c, sea, left, right); c.lineTo(right + 20, -40); c.closePath(); c.clip();
  if (renderer.settings.effects) {
    c.lineCap = 'round';
    const bands = [[], [], []];
    for (let i = Math.floor(left / SWELL_CELL); i * SWELL_CELL < right; i++) for (let j = Math.floor(top / 48); j * 48 < Math.min(bottom, sea.shore + 100); j++) {
      const phase = (time / (2.8 + floeHash(i, j, 3) * 2.4) + floeHash(i, j, 4)) % 1, fade = Math.sin(phase * Math.PI);
      bands[Math.min(2, Math.floor(fade * 3))].push([i * SWELL_CELL + floeHash(i, j, 1) * SWELL_CELL + phase * 13, j * 48 + floeHash(i, j, 2) * 44 + phase * 9, 11 + floeHash(i, j, 5) * 24]);
    }
    bands.forEach((band, i) => {
      for (const [color, shift, width] of [['#06202c', 3, 3.4], ['#a6cfd8', 0, 1.3]]) {
        c.globalAlpha = (i + .6) * .13; c.strokeStyle = color; c.lineWidth = width; c.beginPath();
        for (const [x, y, half] of band) { c.moveTo(x - half, y + shift); c.quadraticCurveTo(x, y - 7 + shift, x + half, y + 1 + shift); }
        c.stroke();
      }
    });
  }
  for (let i = 0; i < 3; i++) {
    const pulse = (time * .16 + i / 3) % 1;
    c.globalAlpha = Math.sin(pulse * Math.PI) * .5; c.strokeStyle = '#d9eef2'; c.lineWidth = 2 + pulse * 2.5;
    c.beginPath(); traceCoast(c, sea, left, right, -30 + pulse * 30); c.stroke();
  }
  const ship = g.enemies.find(enemy => enemy.shipParts), drift = time * 5;
  for (let i = Math.floor((left - drift) / FLOE_CELL) - 1; i * FLOE_CELL + drift < right + 60; i++) for (let j = -1; j * FLOE_CELL < Math.min(bottom, sea.shore + 90); j++) {
    if (floeHash(i, j, 11) < .24) continue;
    const size = 17 + floeHash(i, j, 12) ** 2 * 48, x = (i + .2 + floeHash(i, j, 13) * .6) * FLOE_CELL + drift;
    let y = (j + .2 + floeHash(i, j, 14) * .6) * FLOE_CELL + Math.sin(time * .35 + i * 2.1 + j) * 4;
    if (ship) {
      const dx = x - ship.x, limit = BOREALIS.halfLength - 1, beyond = Math.max(0, Math.abs(dx) - limit);
      if (beyond < size) {
        const reach = (borealisHalfWidth(clamp(dx, -limit, limit)) + size + 8) * Math.sqrt(1 - beyond / size), dy = y - ship.y;
        if (Math.abs(dy) < reach) y = ship.y + (dy < 0 ? -reach : reach);
      }
    }
    const alpha = clamp((sea.edge(x) - size * .75 - y) / 26, 0, 1);
    if (alpha <= 0 || y < top - 80 || y > bottom + 40) continue;
    const turn = floeHash(i, j, 15) * TAU + Math.sin(time * .1 + i) * .12;
    const shape = Array.from({ length: 8 }, (_, k) => { const a = turn + k / 8 * TAU, r = size * (.74 + floeHash(i * 8 + k, j, 16) * .32); return [Math.cos(a) * r, Math.sin(a) * r * .82]; });
    c.save(); c.translate(x, y); c.globalAlpha = alpha;
    tpPoly(c, shape.map(([px, py]) => [px * 1.07 + 3, py * 1.07 + 6]), '#071d2880');
    tpPoly(c, shape.map(([px, py]) => [px * 1.05, py * 1.05 + 2.5]), '#6fa3b4');
    tpPoly(c, shape, '#cfdfe6', '#f2fafc', 1.3);
    tpPoly(c, shape.map(([px, py]) => [px * .62 - size * .06, py * .6 - size * .07]), '#e6f0f3');
    if (size > 34) { c.strokeStyle = '#8fb3c1'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(shape[0][0] * .9, shape[0][1] * .9); c.lineTo(size * .08, -size * .1); c.lineTo(shape[4][0] * .8, shape[4][1] * .8); c.stroke(); }
    c.restore();
  }
  c.restore();
}
