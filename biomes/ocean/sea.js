// The ocean is shared by every map: `environment.sea` floods the top edge down to `shore` (share of the world height).
// `open` floods the whole map instead. `decks` adds oil platforms (see platform.js), `storm` (0..1) roughens the water.
// `quay` straightens the middle of the coast into a harbor wall of that half length.
import { TAU, clamp, seededRandom, borealisHalfWidth, BOREALIS } from '../../core.js';
import { tpPoly, tpRect, tpShadow, tpLiftedShadow, tpPoleShadow } from '../shared/draw.js';
import { drawDecks, drawDeckLights, drawPileFoam, insideDeck, onSeaLink, seaDeckGeometry } from './platform.js';

const FLOE_CELL = 172, SWELL_CELL = 96, HARBOR_DEPTH = 330;
const CONTAINER_COLORS = ['#7d4436', '#3f5f70', '#8a7440', '#4c6350', '#6d7478', '#5d4a5e'];

export function seaGeometry(spec, W, H, seed) {
  const random = seededRandom((seed ^ 0x6f1d2c3b) >>> 0), open = Boolean(spec.open), shore = open ? H : spec.shore * H, quay = spec.quay ?? 0, middle = W / 2;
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
  const isSea = (x, y, margin = 0) => open || y < edge(x) + margin;
  const { decks, links } = spec.decks ? seaDeckGeometry(spec.decks, W, H, random, edge) : { decks: [], links: [] };
  const onDeck = (x, y, margin = 0) => decks.some(deck => insideDeck(deck, x, y, margin)), onLink = (x, y) => links.some(link => onSeaLink(link, x, y));
  const reserved = (x, y, margin) => onLink(x, y) || (isSea(x, y, margin + 10) && !onDeck(x, y, margin + 26)) || (quay > 0 && Math.abs(x - middle) < quay + margin && y < shore + HARBOR_DEPTH + margin);
  return { shore, quay, middle, edge, cargo, cranes, reserved, seed, open, storm: spec.storm ?? 0, decks, links, isSea, onDeck, onLink, solids: decks.flatMap(deck => deck.solids) };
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
  if (sea.open) { drawOpenSea(c, sea, W, shadow); return; }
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
  if (sea.decks.length) drawDecks(c, sea, shadow, random);
  c.restore();
}

const blendTone = (a, b, t) => `rgb(${a.map((value, i) => Math.round(value + (b[i] - value) * t)).join(',')})`;

function drawOpenSea(c, sea, W, shadow) {
  const H = sea.shore, { storm } = sea, random = seededRandom((sea.seed ^ 0x2b7e1516) >>> 0);
  c.save();
  const depth = c.createLinearGradient(0, 0, W, H);
  depth.addColorStop(0, blendTone([35, 82, 99], [20, 46, 60], storm)); depth.addColorStop(.5, blendTone([25, 65, 82], [14, 36, 49], storm)); depth.addColorStop(1, blendTone([31, 75, 91], [18, 43, 56], storm));
  c.fillStyle = depth; c.fillRect(0, 0, W, H);
  // Broad depth and current patches break up the plain water.
  for (let i = 0; i < 90; i++) {
    const x = random() * W, y = random() * H, r = 180 + random() * 420, tone = i % 3 ? '7,27,38' : '86,146,160', patch = c.createRadialGradient(0, 0, 0, 0, 0, r);
    patch.addColorStop(0, `rgba(${tone},${i % 3 ? .3 : .16})`); patch.addColorStop(1, `rgba(${tone},0)`);
    c.save(); c.translate(x, y); c.rotate(.3 + random() * .5); c.scale(1.6, .6); c.fillStyle = patch; c.fillRect(-r, -r, r * 2, r * 2); c.restore();
  }
  c.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = random() * W, y = random() * H, length = 14 + random() * 60; c.strokeStyle = i % 2 ? '#0a2835' : '#7db0bd'; c.globalAlpha = .07 + random() * .1; c.lineWidth = 1 + random() * 2;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + length / 2, y - 5, x + length, y + length * .22); c.stroke();
  }
  // Long wind-blown foam lanes appear as the storm builds.
  for (let i = 0; i < storm * 420; i++) {
    let x = random() * W, y = random() * H; c.strokeStyle = '#cfe5ea'; c.globalAlpha = .05 + random() * .12 * storm; c.lineWidth = 1 + random() * 3; c.beginPath(); c.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += 34 + random() * 40; y += 3 + random() * 20; c.lineTo(x, y); } c.stroke();
  }
  c.globalAlpha = 1;
  drawDecks(c, sea, shadow, random);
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
  if (!sea.open && top > sea.shore + 110) return;
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) time = 0;
  const { storm } = sea, view = { left, right, top, bottom }, floor = sea.open ? world.height : sea.shore + 100;
  c.save(); c.beginPath();
  if (sea.open) c.rect(left, top, right - left, bottom - top);
  else { c.moveTo(left, -40); traceCoast(c, sea, left, right); c.lineTo(right + 20, -40); c.closePath(); }
  c.clip();
  if (sea.decks.length) {
    // Everything that moves on the water passes under the decks and bridges.
    c.beginPath(); c.rect(left, top - 80, right - left, bottom - top + 160);
    for (const { x, y, w, h } of sea.decks) { const l = x - w / 2, t = y - h / 2; [[l + 34, t], [l, t + 34], [l, t + h - 34], [l + 34, t + h], [l + w - 34, t + h], [l + w, t + h - 34], [l + w, t + 34], [l + w - 34, t]].forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath(); }
    c.clip('evenodd');
    c.beginPath(); c.rect(left, top - 80, right - left, bottom - top + 160);
    for (const { x, y, vertical, length, width } of sea.links) { const w = vertical ? width + 12 : length, h = vertical ? length : width + 12; c.rect(x - w / 2, y - h / 2, w, h); }
    c.clip('evenodd');
    c.beginPath(); c.rect(left, top - 80, right - left, bottom - top + 160);
    for (const deck of sea.decks) for (const { x, y, size } of deck.legs) c.rect(x - size, y - size, size * 2, size * 2);
    c.clip('evenodd');
    c.beginPath(); c.rect(left, top - 80, right - left, bottom - top + 160);
    for (const { x, y, w, flare } of sea.decks) for (const dy of [-150, 150]) { const bx = x + (flare ? -flare.side : 1) * (w / 2 + 19); c.moveTo(bx + 15, y + dy); c.ellipse(bx, y + dy, 15, 41, 0, 0, TAU); }
    for (const { flare } of sea.decks) if (flare) { const { x, y, base } = flare, start = Math.min(x, base) - (x < base ? 9 : 0); c.rect(start, y - 14, Math.abs(x - base) + 9, 28); }
    c.clip('evenodd');
  }
  if (renderer.settings.effects && storm > .05) drawRollers(c, view, storm, time);
  if (renderer.settings.effects) {
    c.lineCap = 'round';
    const bands = [[], [], []];
    for (let i = Math.floor(left / SWELL_CELL); i * SWELL_CELL < right; i++) for (let j = Math.floor(top / 48); j * 48 < Math.min(bottom, floor); j++) {
      const phase = (time / (2.8 + floeHash(i, j, 3) * 2.4) + floeHash(i, j, 4)) % 1, fade = Math.sin(phase * Math.PI);
      bands[Math.min(2, Math.floor(fade * 3))].push([i * SWELL_CELL + floeHash(i, j, 1) * SWELL_CELL + phase * 13, j * 48 + floeHash(i, j, 2) * 44 + phase * 9, (11 + floeHash(i, j, 5) * 24) * (1 + storm * .7)]);
    }
    bands.forEach((band, i) => {
      for (const [color, shift, width] of [['#06202c', 3, 3.4], ['#a6cfd8', 0, 1.3]]) {
        c.globalAlpha = (i + .6) * .13; c.strokeStyle = color; c.lineWidth = width; c.beginPath();
        for (const [x, y, half] of band) { c.moveTo(x - half, y + shift); c.quadraticCurveTo(x, y - 7 + shift, x + half, y + 1 + shift); }
        c.stroke();
      }
    });
    if (storm > .3) drawWhitecaps(c, view, storm, time);
    if (sea.decks.length) drawPileFoam(c, sea, view, time);
  }
  if (!sea.open) for (let i = 0; i < 3; i++) {
    const pulse = (time * .16 + i / 3) % 1;
    c.globalAlpha = Math.sin(pulse * Math.PI) * .5; c.strokeStyle = '#d9eef2'; c.lineWidth = 2 + pulse * 2.5;
    c.beginPath(); traceCoast(c, sea, left, right, -30 + pulse * 30); c.stroke();
  }
  const ship = g.enemies.find(enemy => enemy.shipParts), drift = time * 5;
  for (let i = Math.floor((left - drift) / FLOE_CELL) - 1; i * FLOE_CELL + drift < right + 60; i++) for (let j = -1; j * FLOE_CELL < Math.min(bottom, floor); j++) {
    if (floeHash(i, j, 11) < (sea.open ? .7 : .24)) continue;
    const size = 17 + floeHash(i, j, 12) ** 2 * 48, x = (i + .2 + floeHash(i, j, 13) * .6) * FLOE_CELL + drift;
    let y = (j + .2 + floeHash(i, j, 14) * .6) * FLOE_CELL + Math.sin(time * (.35 + storm * .5) + i * 2.1 + j) * (4 + storm * 9);
    if (ship) {
      const dx = x - ship.x, limit = BOREALIS.halfLength - 1, beyond = Math.max(0, Math.abs(dx) - limit);
      if (beyond < size) {
        const reach = (borealisHalfWidth(clamp(dx, -limit, limit)) + size + 8) * Math.sqrt(1 - beyond / size), dy = y - ship.y;
        if (Math.abs(dy) < reach) y = ship.y + (dy < 0 ? -reach : reach);
      }
    }
    const alpha = sea.open ? 1 : clamp((sea.edge(x) - size * .75 - y) / 26, 0, 1);
    if (alpha <= 0 || y < top - 80 || y > bottom + 40) continue;
    const turn = floeHash(i, j, 15) * TAU + Math.sin(time * .1 + i) * .12;
    const flat = .58 + floeHash(i, j, 17) * .34, corners = 11, shape = Array.from({ length: corners }, (_, k) => {
      const a = (k + floeHash(i * 13 + k, j, 18) * .7) / corners * TAU, r = size * (.72 + floeHash(i * 13 + k, j, 16) * .36), px = Math.cos(a) * r * 1.1, py = Math.sin(a) * r * flat;
      return [px * Math.cos(turn) - py * Math.sin(turn), px * Math.sin(turn) + py * Math.cos(turn)];
    }), at = (scale, dx = 0, dy = 0) => shape.map(([px, py]) => [px * scale + dx, py * scale + dy]);
    c.save(); c.translate(x, y);
    // Ice below the waterline glows turquoise; storm swell washes over the edge.
    c.globalAlpha = alpha * .3; tpPoly(c, at(1.24, 2, 6), '#5fb3c0'); c.globalAlpha = alpha * .45; tpPoly(c, at(1.12, 1, 5), '#4e9fb0'); c.globalAlpha = alpha;
    if (storm > .3) { const wash = Math.sin(time * 1.3 + i * 3 + j) * .5 + .5; c.globalAlpha = alpha * wash * storm * .7; tpPoly(c, at(1.12 + wash * .06, 2, 2), null, '#e6f5f8', 2.5); c.globalAlpha = alpha; }
    tpPoly(c, at(1.02, .5, 3.5), '#5d93a6'); tpPoly(c, at(1.01, 0, 1.6), '#98bfcd'); tpPoly(c, shape, '#cbdce4', '#f5fbfc', 1.2);
    // Rounded snow cover, lit from the upper left.
    const cover = (scale, shift, color) => { const path = at(scale, -size * shift, -size * shift), mid = k => [(path[k % corners][0] + path[(k + 1) % corners][0]) / 2, (path[k % corners][1] + path[(k + 1) % corners][1]) / 2]; c.fillStyle = color; c.beginPath(); c.moveTo(...mid(corners - 1)); for (let k = 0; k < corners; k++) c.quadraticCurveTo(...path[k], ...mid(k)); c.fill(); };
    cover(.8, .02, '#dce8ed'); cover(.55, .08, '#f3f8fa');
    if (size > 30) { c.strokeStyle = '#6fa2b5'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(...shape[0]); c.lineTo(shape[0][0] * .45, shape[0][1] * .3 + 4); c.lineTo(size * .06, -size * .06); c.lineTo(...shape[6]); c.moveTo(size * .06, -size * .06); c.lineTo(shape[3][0] * .7, shape[3][1] * .7); c.stroke(); }
    if (size > 24) for (let k = 0; k < 4; k++) { const a = turn + k * 1.7, d = size * (1.25 + floeHash(i + k, j, 19) * .4), q = 2.5 + floeHash(i, j + k, 20) * 4, bx = Math.cos(a) * d, by = Math.sin(a) * d * .8; tpPoly(c, [[bx - q, by], [bx - q * .3, by - q * .8], [bx + q, by - q * .3], [bx + q * .6, by + q * .7]], '#d5e4ea', '#7fb0c0', .8); }
    c.restore();
  }
  c.restore();
  if (sea.decks.length) drawDeckLights(c, sea, view, time, renderer.env, renderer.settings.effects);
}

let foamSprites = null;
// Lacy foam crescents: dense along the breaking edge (bottom), torn open where the wave has passed (top).
function foamSprite(index) {
  foamSprites ??= Array.from({ length: 5 }, (_, n) => {
    const canvas = document.createElement('canvas'), w = canvas.width = 260, h = canvas.height = 110, f = canvas.getContext('2d'), random = seededRandom(7919 * (n + 3));
    const edge = u => h - 16 - 26 * Math.abs(u) ** 1.8 - Math.sin(u * 5 + n) * 5;
    f.fillStyle = '#f2fafb';
    for (let i = 0; i < 1100; i++) {
      const u = random() * 2 - 1, v = random() ** 2.6, taper = (1 - u * u) ** .7, r = (1 - v) * 4.6 * taper + .5; f.globalAlpha = (1 - v) ** 1.2 * .5 * taper + .03;
      f.beginPath(); f.arc(w / 2 + u * (w / 2 - 12) - v * 16, edge(u) - v * 70 * taper, r, 0, TAU); f.fill();
    }
    f.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 150; i++) { const u = random() * 2 - 1, v = .1 + random() * .9; f.globalAlpha = .35 + random() * .6; f.beginPath(); f.ellipse(w / 2 + u * (w / 2 - 14) - v * 16, edge(u) - v * 66, 3 + random() * 8 * v, 1.5 + random() * 4, .2, 0, TAU); f.fill(); }
    return canvas;
  });
  return foamSprites[index % 5];
}
function stampFoam(c, x, y, width, angle, alpha, index) {
  c.save(); c.translate(x, y); c.rotate(angle); c.globalAlpha = alpha; const height = width * 110 / 260; c.drawImage(foamSprite(index), -width / 2, -height * .84, width, height); c.restore();
}

// Long storm waves: a lit back, a foaming crest and a dark trough travelling with the wind.
function drawRollers(c, { left, right, top, bottom }, storm, time) {
  const spacing = 250, slope = .34, travel = time * (34 + storm * 52), step = 40, from = Math.floor(left / step) * step - step;
  c.lineCap = 'butt'; c.lineJoin = 'round';
  for (let n = Math.floor((top - right * slope - travel) / spacing) - 1; n * spacing + travel < bottom - left * slope + 80; n++) {
    const crest = x => n * spacing + travel + x * slope + Math.sin(x / 210 + n * 1.9 + time * .3) * 26 + Math.sin(x / 83 + n * 4.1) * 9;
    // A swell rises and dies along its length instead of running as one endless band.
    const body = (offset, thick, sign) => {
      const near = [], far = [];
      for (let x = from; x <= right + step; x += step) { const lift = .45 + .55 * Math.sin(x / 330 + n * 2.7 - time * .12) ** 2, y = crest(x); near.push([x, y + sign * offset]); far.push([x, y + sign * (offset + thick * lift)]); }
      c.beginPath(); near.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); far.reverse().forEach(([x, y]) => c.lineTo(x, y)); c.fill();
    };
    c.fillStyle = '#020f17'; c.globalAlpha = .035 + storm * .075; for (const thick of [26, 46, 68, 92]) body(0, thick * (.6 + storm * .4), 1);
    c.fillStyle = '#6fb4c2'; c.globalAlpha = .02 + storm * .045; for (const thick of [18, 36, 60, 90]) body(0, thick * (.6 + storm * .4), -1);
    if (storm < .4) continue;
    const foam = (storm - .4) / .6, cell = 105;
    c.strokeStyle = '#c7e6ec'; c.globalAlpha = .1 + foam * .16; c.lineWidth = 1.6; c.beginPath(); for (let x = from; x <= right + step; x += step) x === from ? c.moveTo(x, crest(x)) : c.lineTo(x, crest(x)); c.stroke();
    for (let i = Math.floor(left / cell) - 1; i * cell < right + cell; i++) {
      const cycle = time / 5 + floeHash(i, n, 31), life = Math.sin(cycle % 1 * Math.PI), roll = floeHash(i + Math.floor(cycle) * 7, n, 32);
      if (roll > .3 + foam * .55) continue;
      const x = (i + floeHash(i, n, 33)) * cell, y = crest(x); if (y < top - 60 || y > bottom + 80) continue;
      stampFoam(c, x, y + 5, (90 + floeHash(i, n, 34) * 120) * (.7 + foam * .4), Math.atan2(crest(x + 20) - crest(x - 20), 40), life * (.5 + foam * .45), i + n * 3 + 500);
    }
  }
  c.globalAlpha = 1;
}

// Small breakers between the big waves: thin see-through streaks with foam torn off by the wind.
function drawWhitecaps(c, { left, right, top, bottom }, storm, time) {
  const cell = 150, foam = new Path2D(), torn = new Path2D();
  for (let i = Math.floor(left / cell) - 1; i * cell < right; i++) for (let j = Math.floor(top / cell) - 1; j * cell < bottom; j++) {
    if (floeHash(i, j, 21) > storm * .8) continue;
    const cycle = time / (2.6 + floeHash(i, j, 22) * 2) + floeHash(i, j, 23), phase = cycle % 1, turn = Math.floor(cycle), swell = Math.sin(phase * Math.PI);
    if (swell < .15) continue;
    const x = (i + floeHash(i + turn, j, 24)) * cell + phase * 46, y = (j + floeHash(i, j + turn, 25)) * cell + phase * 34, half = (16 + floeHash(i, j, 26) * 34) * swell;
    foam.moveTo(x - half, y + 2 - half * .3); foam.quadraticCurveTo(x + half * .15, y - 9 * swell, x + half, y + 3 + half * .3);
    for (let k = 0; k < 4; k++) { const from = x - half + k / 3 * half * 1.8; torn.moveTo(from, y - half * .2 + k * half * .16 - 4); torn.lineTo(from - (10 + k * 5) * swell, y - half * .3 + k * half * .16 - 12 * swell); }
  }
  c.lineCap = 'round'; c.strokeStyle = '#eef8fa'; c.globalAlpha = .35 + storm * .35; c.lineWidth = 2.6 + storm * 1.6; c.stroke(foam);
  c.globalAlpha = .16 + storm * .2; c.lineWidth = 1.4; c.stroke(torn); c.globalAlpha = 1;
}
