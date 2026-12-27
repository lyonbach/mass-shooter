// Icy oil platforms: decks standing in the sea, joined by bridges. Geometry is seeded; the art is baked, only flames and lights are live.
import { TAU, clamp } from '../../core.js';
import { tpPoly, tpRect, tpShadow, tpLiftedShadow, tpPoleShadow, tpRoof } from '../shared/draw.js';

const DECK_HEIGHT = 34, LINK_WIDTH = 112, LINK_OVERLAP = 62, LANE_HALF = 100, DECK_RIM = 46;
const DECK_MODULES = ['quarters', 'tanks', 'process', 'containers', 'crane', 'quarters', 'process', 'tanks'];
const DECK_CONTAINERS = ['#8a4536', '#3c6477', '#96773a', '#4f6a55', '#707b80'];
export const LAND = -1;

export function insideDeck(deck, x, y, margin = 0) {
  return Math.abs(x - deck.x) < deck.w / 2 - margin && Math.abs(y - deck.y) < deck.h / 2 - margin;
}
export function onSeaLink(link, x, y) {
  const along = link.vertical ? y - link.y : x - link.x, across = link.vertical ? x - link.x : y - link.y;
  return Math.abs(along) < link.length / 2 && Math.abs(across) < link.width / 2 - 6;
}
const deckDistance = (deck, x, y) => Math.hypot(Math.max(0, Math.abs(x - deck.x) - deck.w / 2), Math.max(0, Math.abs(y - deck.y) - deck.h / 2));

// `spec`: { columns, rows, from, to, missing, pier }. Rows share the band from..to (world height); `pier` ties the last row to the coast.
export function seaDeckGeometry(spec, W, H, random, coast) {
  const cellW = W / spec.columns, top = spec.from * H, cellH = (spec.to - spec.from) * H / spec.rows;
  const spread = (cell, size) => (random() - .5) * Math.max(0, Math.min(360, cell - size - 330));
  const columnX = Array.from({ length: spec.columns }, (_, i) => (i + .5) * cellW + spread(cellW, 1040));
  const rowY = Array.from({ length: spec.rows }, (_, j) => top + (j + .5) * cellH + spread(cellH, 800));
  let cells = columnX.flatMap((x, i) => rowY.map((y, j) => ({ i, j, x: x + (random() - .5) * 80, y: y + (random() - .5) * 80, w: 860 + random() * 180, h: 690 + random() * 110 })));
  const neighbours = list => list.flatMap((a, n) => list.slice(n + 1).filter(b => Math.abs(a.i - b.i) + Math.abs(a.j - b.j) === 1).map(b => [a, b]));
  const reaches = (list, pairs) => {
    const seen = new Set([list[0]]);
    for (let grown = true; grown;) { grown = false; for (const [a, b] of pairs) if (seen.has(a) !== seen.has(b)) { seen.add(a); seen.add(b); grown = true; } }
    return seen.size === list.length;
  };
  // Open water between the platforms: drop a few decks and bridges, but never split the network.
  for (let removed = 0, tries = 0; removed < (spec.missing ?? 0) && tries < 20; tries++) {
    const rest = cells.filter((_, n) => n !== Math.floor(random() * cells.length));
    if (rest.length === cells.length - 1 && reaches(rest, neighbours(rest))) { cells = rest; removed++; }
  }
  let pairs = spec.pier ? [] : neighbours(cells);
  for (const pair of [...pairs]) if (random() < .45) { const rest = pairs.filter(other => other !== pair); if (reaches(cells, rest)) pairs = rest; }
  const links = pairs.map(([a, b]) => {
    const vertical = a.i === b.i, [near, far] = (vertical ? a.y < b.y : a.x < b.x) ? [a, b] : [b, a];
    const start = (vertical ? near.y + near.h / 2 : near.x + near.w / 2) - LINK_OVERLAP, end = (vertical ? far.y - far.h / 2 : far.x - far.w / 2) + LINK_OVERLAP;
    const middle = (start + end) / 2, side = vertical ? (a.x + b.x) / 2 : (a.y + b.y) / 2;
    return { x: vertical ? side : middle, y: vertical ? middle : side, vertical, length: end - start, width: LINK_WIDTH, near: cells.indexOf(near), far: cells.indexOf(far) };
  });
  if (spec.pier) cells.forEach((deck, n) => {
    const start = deck.y + deck.h / 2 - LINK_OVERLAP, end = Math.max(coast(deck.x - 50), coast(deck.x), coast(deck.x + 50)) + 70;
    links.push({ x: deck.x, y: (start + end) / 2, vertical: true, length: end - start, width: LINK_WIDTH, near: n, far: LAND });
  });
  const decks = cells.map(({ x, y, w, h }, n) => furnishDeck({ x, y, w, h, n }, random));
  return { decks, links };
}

// Four module bays around a cross of driving lanes. `solids` block ground units.
function furnishDeck(deck, random) {
  const { x, y, w, h } = deck, bayW = w / 2 - LANE_HALF - DECK_RIM, bayH = h / 2 - LANE_HALF - DECK_RIM;
  const solids = [], modules = [], spots = [], first = Math.floor(random() * DECK_MODULES.length), pad = Math.floor(random() * 4), derrick = random() < .6 ? (pad + 2) % 4 : -1;
  for (let k = 0; k < 4; k++) {
    const sx = k % 3 === 0 ? -1 : 1, sy = k < 2 ? -1 : 1, mx = x + sx * (LANE_HALF + bayW / 2), my = y + sy * (LANE_HALF + bayH / 2);
    const kind = k === pad ? 'helipad' : k === derrick ? 'derrick' : DECK_MODULES[(first + k * 3) % DECK_MODULES.length];
    const module = { kind, x: mx, y: my, w: bayW, h: bayH, sx, sy, seed: random() * 100 };
    modules.push(module);
    const solid = (dx, dy, sw, sh) => solids.push({ x: mx + dx, y: my + dy, w: sw, h: sh });
    if (kind === 'quarters') solid(0, 0, bayW - 24, bayH - 20);
    else if (kind === 'tanks') { module.count = Math.max(2, Math.floor(bayW / 118)); solid(0, 0, module.count * 112, Math.min(bayH, 116)); }
    else if (kind === 'process') solid(0, 0, bayW - 16, bayH - 34);
    else if (kind === 'derrick') solid(0, 0, 150, 150);
    else if (kind === 'crane') { solid(-sx * 30, 0, 74, 74); spots.push({ x: mx + sx * 80, y: my + 50 }, { x: mx + sx * 96, y: my - 44 }); }
    else if (kind === 'containers') {
      module.boxes = [];
      for (let row = 0; row < Math.floor(bayH / 46); row++) for (let column = 0; column < Math.floor(bayW / 100); column++) {
        if (random() < .28) continue;
        const box = { x: mx - bayW / 2 + 52 + column * 98 + (random() - .5) * 6, y: my - bayH / 2 + 22 + row * 44, w: 88, h: 34, stack: 1 + Math.floor(random() * 3), color: Math.floor(random() * DECK_CONTAINERS.length) };
        module.boxes.push(box); solids.push({ x: box.x, y: box.y, w: box.w, h: box.h });
      }
    }
    if (kind !== 'helipad') spots.push({ x: mx - sx * (bayW / 2 + 16), y: my - sy * (bayH / 2 + 16) });
  }
  const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: x + a * (w / 2 - 4), y: y + b * (h / 2 - 4), size: 38 }));
  for (const leg of legs) solids.push({ x: leg.x, y: leg.y, w: leg.size * 2, h: leg.size * 2 });
  const flareSide = random() < .5 ? -1 : 1, flare = random() < .75 ? { side: flareSide, x: x + flareSide * (w / 2 + 128), y: y - h / 2 + 118, base: x + flareSide * (w / 2 - 22) } : null;
  return { ...deck, modules, solids, legs, flare, spots, pad: modules[pad], seed: random() * 1000 };
}

// Next point for a ground unit on its way to `target`: along the lanes and over the bridges, never into the water.
export function seaRoute(sea, unit, target) {
  const { decks, links } = sea, nodeAt = (x, y) => {
    if (!sea.isSea(x, y, 0)) return LAND;
    let best = 0, gap = sea.open ? Infinity : y < sea.edge(x) ? sea.edge(x) - y : 0;
    if (!sea.open) best = LAND;
    decks.forEach((deck, n) => { const d = deckDistance(deck, x, y); if (d < gap) { gap = d; best = n; } });
    return best;
  };
  if (!decks.length) return target;
  const goal = nodeAt(target.x, target.y), standing = decks.findIndex(deck => insideDeck(deck, unit.x, unit.y, 4));
  const crossing = standing < 0 ? links.find(link => onSeaLink(link, unit.x, unit.y)) : null;
  const steps = new Map([[goal, 0]]), queue = [goal];
  while (queue.length) { const node = queue.shift(); for (const { near, far } of links) for (const [a, b] of [[near, far], [far, near]]) if (a === node && !steps.has(b)) { steps.set(b, steps.get(a) + 1); queue.push(b); } }
  const end = (link, node) => { const reach = link.length / 2 * (node === link.near ? -1 : 1); return link.vertical ? { x: link.x, y: link.y + reach } : { x: link.x + reach, y: link.y }; };
  if (crossing) return end(crossing, (steps.get(crossing.near) ?? 99) < (steps.get(crossing.far) ?? 99) ? crossing.near : crossing.far);
  const from = standing >= 0 ? standing : nodeAt(unit.x, unit.y);
  if (from === goal) {
    if (from === LAND) return target;
    const deck = decks[from], inset = 74;
    return { x: clamp(target.x, deck.x - deck.w / 2 + inset, deck.x + deck.w / 2 - inset), y: clamp(target.y, deck.y - deck.h / 2 + inset, deck.y + deck.h / 2 - inset) };
  }
  const exits = links.filter(link => link.near === from || link.far === from).map(link => ({ link, next: link.near === from ? link.far : link.near }))
    .sort((a, b) => (steps.get(a.next) ?? 99) - (steps.get(b.next) ?? 99));
  if (!exits.length) return target;
  const { link, next } = exits[0], entry = end(link, from), beside = Math.abs(link.vertical ? unit.x - link.x : unit.y - link.y);
  if (onSeaLink(link, unit.x, unit.y)) return end(link, next);
  if (from === LAND) return entry;
  // Line up in the driving lane before heading for the bridge.
  const deck = decks[from];
  return beside < link.width * .4 ? end(link, next) : link.vertical
    ? Math.abs(unit.y - deck.y) < LANE_HALF ? { x: link.x, y: unit.y } : { x: Math.abs(unit.x - deck.x) < LANE_HALF ? link.x : unit.x, y: deck.y }
    : Math.abs(unit.x - deck.x) < LANE_HALF ? { x: unit.x, y: link.y } : { x: deck.x, y: Math.abs(unit.y - deck.y) < LANE_HALF ? link.y : unit.y };
}

function driftPath(c, x, y, rx, ry, seed, turn = 0) {
  const points = Array.from({ length: 12 }, (_, i) => {
    const a = i / 12 * TAU, r = 1 + Math.sin(seed * 3.1 + i * 2.3) * .16 + Math.sin(seed * 1.7 + i * 4.9) * .1, px = Math.cos(a) * rx * r, py = Math.sin(a) * ry * r;
    return [x + px * Math.cos(turn) - py * Math.sin(turn), y + px * Math.sin(turn) + py * Math.cos(turn)];
  }), middle = i => { const a = points[i % 12], b = points[(i + 1) % 12]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  c.beginPath(); c.moveTo(...middle(11)); for (let i = 0; i < 12; i++) c.quadraticCurveTo(...points[i], ...middle(i)); c.closePath();
}
// Rounded drift: soft contact shadow, bluish foot and a bright sunlit crown. Long drifts are built from uneven overlapping mounds.
function snowPatch(c, x, y, rx, ry, seed, turn = 0) {
  const alpha = c.globalAlpha, low = Math.min(rx, ry), long = Math.max(rx, ry), ratio = long / low, count = ratio > 1.9 ? Math.min(7, Math.round(ratio * 1.15)) : 1, roll = i => { const v = Math.sin(seed * 12.9 + i * 78.2) * 43758.5; return v - Math.floor(v); };
  const lobes = Array.from({ length: count }, (_, i) => {
    if (count === 1) return [x, y, rx, ry, seed];
    const t = (i + .5) / count * 2 - 1, along = (t + (roll(i) - .5) * .5 / count) * (long - low * .8), across = (roll(i + 9) - .5) * low * .5, size = low * (.62 + roll(i + 20) * .5) * (1 - Math.abs(t) * .35), reach = Math.max(size, long / count * 1.35), [dx, dy] = rx >= ry ? [along, across] : [across, along];
    return [x + dx * Math.cos(turn) - dy * Math.sin(turn), y + dx * Math.sin(turn) + dy * Math.cos(turn), rx >= ry ? reach : size, rx >= ry ? size : reach, seed + i * 1.7];
  });
  const layer = (color, scale, shift, bend = 0) => { c.fillStyle = color; for (const [px, py, lx, ly, n] of lobes) { driftPath(c, px + low * shift, py + low * shift * 1.35, lx * scale, ly * scale, n + bend, turn); c.fill(); } };
  c.globalAlpha = alpha * .16; layer('#20394a', 1.05, .16); c.globalAlpha = alpha; layer('#bccfd9', 1, 0); layer('#dde8ed', .87, -.06); layer('#f7fbfc', .6, -.14, .4);
}
// Thin blown snow with a feathered edge.
function snowVeil(c, x, y, rx, ry, seed, alpha, turn = .3) {
  const before = c.globalAlpha; c.fillStyle = '#e6eff3';
  for (let k = 0; k < 14; k++) { c.globalAlpha = before * alpha * .085; driftPath(c, x, y, rx * (1.08 - k * .055), ry * (1.08 - k * .055), seed, turn); c.fill(); }
  c.globalAlpha = before;
}
function softSpot(c, x, y, rx, ry, color, alpha, turn = 0) {
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color); g.addColorStop(.45, `${color}a0`); g.addColorStop(1, `${color}00`); c.globalAlpha *= alpha; c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
}
function hazardBand(c, x, y, w, h) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = '#e0ab35'; c.fillRect(x, y, w, h); c.strokeStyle = '#20282c'; c.lineWidth = 7;
  c.beginPath(); for (let k = -h; k < w + h; k += 18) { c.moveTo(x + k, y + h + 2); c.lineTo(x + k + h + 4, y - 2); } for (let k = 18; w < h && k < h + w; k += 18) { c.moveTo(x - 2, y + k + 2); c.lineTo(x + w + 2, y + k - w - 2); } c.stroke(); c.restore();
}
function deckDisc(c, x, y, r, fill, stroke, width = 1.4) {
  c.beginPath(); c.arc(x, y, r, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}
function deckPipe(c, points, width, color) {
  c.lineJoin = 'round'; c.lineCap = 'butt';
  for (const [dx, dy, tone, size] of [[2.5, 4, '#14202766', width], [0, 0, '#1f292e', width + 1.6], [0, 0, color, width], [-width * .16, -width * .18, '#ffffff66', width * .26]]) {
    c.strokeStyle = tone; c.lineWidth = size; c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)); c.stroke();
  }
}

const MODULE_ART = {
  helipad(c, m, shadow, random) {
    const r = Math.min(m.w, m.h) / 2 - 8, ring = scale => Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * TAU; return [m.x + Math.cos(a) * r * scale, m.y + Math.sin(a) * r * scale]; }), octagon = ring(1.06), net = ring(1.17);
    tpShadow(c, net, shadow, 12); tpPoly(c, net, '#26323799', '#8c9aa0', 1.5);
    c.strokeStyle = '#a9b6ba70'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 8; i++) for (let k = 0; k < 9; k++) { const mix = (list, t) => [list[i][0] + (list[(i + 1) % 8][0] - list[i][0]) * t, list[i][1] + (list[(i + 1) % 8][1] - list[i][1]) * t]; c.moveTo(...mix(octagon, k / 9)); c.lineTo(...mix(net, k / 9)); } c.stroke();
    const paint = c.createRadialGradient(m.x - r * .3, m.y - r * .3, 4, m.x, m.y, r * 1.1); paint.addColorStop(0, '#44665f'); paint.addColorStop(1, '#2c4643'); tpPoly(c, octagon, paint, '#eef3f3', 4);
    c.save(); c.beginPath(); octagon.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.clip();
    for (let i = 0; i < 260; i++) { c.fillStyle = i % 2 ? '#ffffff16' : '#0c1a1a2a'; c.fillRect(m.x + (random() - .5) * r * 2.2, m.y + (random() - .5) * r * 2.2, 1 + random() * 2, 1 + random() * 2); }
    c.strokeStyle = '#1b2b2a88'; c.lineWidth = 4; c.lineCap = 'round'; for (let i = 0; i < 7; i++) { const x = m.x + (random() - .5) * r * .8, y = m.y + (random() - .5) * r * .7, l = 12 + random() * 26; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + l * .16); c.moveTo(x, y + 15); c.lineTo(x + l, y + 15 + l * .16); c.stroke(); } c.lineCap = 'butt';
    deckDisc(c, m.x, m.y, r * .76, null, '#1b2b2a66', 9); deckDisc(c, m.x, m.y, r * .76, null, '#efc344', 6); deckDisc(c, m.x, m.y, r * .5, null, '#ffffff40', 2);
    c.fillStyle = '#f3f7f7'; c.fillRect(m.x - r * .28, m.y - r * .34, r * .13, r * .68); c.fillRect(m.x + r * .15, m.y - r * .34, r * .13, r * .68); c.fillRect(m.x - r * .2, m.y - r * .07, r * .4, r * .14);
    for (let i = 0; i < 6; i++) { const a = 2.5 + random() * 2.6, d = r * (.82 + random() * .25); snowPatch(c, m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, 20 + random() * 24, 9 + random() * 9, m.seed + i, a + Math.PI / 2); }
    for (let i = 0; i < 9; i++) snowVeil(c, m.x + (random() - .5) * r * 1.8, m.y + (random() - .5) * r * 1.8, 16 + random() * 30, 6 + random() * 11, i, .5, .35);
    c.restore();
    for (let i = 0; i < 16; i++) { const a = octagon[i >> 1], b = octagon[((i >> 1) + 1) % 8], t = i % 2 / 2; deckDisc(c, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 4.2, '#1a2226'); deckDisc(c, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 2.3, i % 2 ? '#fff0b8' : '#7dffb0'); }
  },
  quarters(c, m, shadow, random) {
    const w = m.w - 24, h = m.h - 20, x0 = m.x - w / 2, y0 = m.y - h / 2, x1 = x0 + w, y1 = y0 + h, split = x0 + w * .58;
    tpShadow(c, tpRect(x0, y0, x1, y1), shadow, 34);
    tpRoof(c, x0, y0, x1, y1, shadow, { edge: '#8b4530', roof: '#8d9ca3', inset: 7 });
    c.strokeStyle = '#5d6c73'; c.lineWidth = 1.2; c.beginPath(); for (let x = split + 20; x < x1 - 10; x += 26) { c.moveTo(x, y0 + 8); c.lineTo(x, y1 - 8); } c.moveTo(split, m.y); c.lineTo(x1 - 8, m.y); c.stroke();
    // Raised floor: segmented roof, skylights glowing from inside, windows along the rim.
    const ux0 = x0 + 15, uy0 = y0 + 15, uy1 = y1 - 15; tpShadow(c, tpRect(ux0, uy0, split, uy1), shadow, 14); tpRoof(c, ux0, uy0, split, uy1, shadow, { edge: '#a5523a', roof: '#a9b8be', inset: 8 });
    c.strokeStyle = '#74858c'; c.lineWidth = 1.2; c.beginPath(); for (let x = ux0 + 30; x < split - 10; x += 28) { c.moveTo(x, uy0 + 9); c.lineTo(x, uy1 - 9); } c.stroke();
    for (let x = ux0 + 12; x < split - 14; x += 17) for (const y of [uy0 + 1, uy1 - 6]) { c.fillStyle = '#2b1d14'; c.fillRect(x, y, 11, 5); c.fillStyle = random() < .78 ? '#ffd98a' : '#4b5a61'; c.fillRect(x + 1, y + 1, 9, 3); }
    for (let i = 0; i < 2; i++) { const x = ux0 + 26 + i * 58, y = uy0 + 24; tpPoly(c, tpRect(x, y, x + 36, y + 17), '#2f3b41', '#e9f0f2', 1.5); const lit = c.createLinearGradient(x, y, x + 36, y + 17); lit.addColorStop(0, '#fff0bd'); lit.addColorStop(1, '#e79d45'); c.fillStyle = lit; for (let k = 0; k < 3; k++) c.fillRect(x + 3 + k * 11, y + 3, 9, 11); }
    deckPipe(c, [[split - 2, y1 - 34], [split + 26, y1 - 34], [split + 26, y0 + 26], [x1 - 12, y0 + 26]], 6, '#c3a04a');
    for (const [dx, dy] of [[.72, .5], [.87, .5], [.87, .78]]) {
      const ux = x0 + w * dx, uy = y0 + h * dy; tpShadow(c, tpRect(ux - 16, uy - 14, ux + 16, uy + 14), shadow, 9);
      tpPoly(c, tpRect(ux - 16, uy - 14, ux + 16, uy + 14), '#6f7f86', '#232e33', 1.5); c.fillStyle = '#a3b1b7'; c.fillRect(ux - 15, uy - 13, 30, 3); deckDisc(c, ux, uy, 10.5, '#1b2529', '#c0ccd0', 1.8);
      c.strokeStyle = '#7e8e95'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + m.seed; c.moveTo(ux, uy); c.quadraticCurveTo(ux + Math.cos(a) * 5, uy + Math.sin(a) * 5, ux + Math.cos(a + .5) * 9, uy + Math.sin(a + .5) * 9); } c.stroke(); deckDisc(c, ux, uy, 2.6, '#d5dee1');
    }
    const dish = [split - 32, m.y + 12]; tpPoleShadow(c, ...dish, shadow, 26, 7); const bowl = c.createRadialGradient(dish[0] + 6, dish[1] + 6, 2, ...dish, 21); bowl.addColorStop(0, '#ffffff'); bowl.addColorStop(.7, '#c5d2d7'); bowl.addColorStop(1, '#7f9097'); deckDisc(c, ...dish, 20, bowl, '#3d4b51', 1.5);
    c.strokeStyle = '#4a585e'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; c.moveTo(dish[0] + Math.cos(a) * 17, dish[1] + Math.sin(a) * 17); c.lineTo(...dish); } c.stroke(); deckDisc(c, ...dish, 3.4, '#d8683c', '#3a2018', 1);
    const mast = [x1 - 22, y0 + 46]; tpPoleShadow(c, ...mast, shadow, 90, 3); deckDisc(c, ...mast, 6, '#b9512f', '#4a2015', 1.5); deckDisc(c, ...mast, 2.4, '#ffd2c4');
    snowPatch(c, ux0 + 44, uy1 - 18, 40, 11, m.seed); snowPatch(c, ux0 + 14, uy0 + 34, 9, 24, m.seed + 5); snowPatch(c, split - 26, uy0 + 14, 30, 7, m.seed + 8); snowPatch(c, split + 14, y0 + 48, 9, 30, m.seed + 2); snowPatch(c, x1 - 36, y1 - 12, 32, 7, m.seed + 6); snowPatch(c, x0 + 30, y1 + 2, 48, 8, m.seed + 9);
  },
  tanks(c, m, shadow, random) {
    const r = Math.min(52, m.h / 2 - 6), start = m.x - (m.count - 1) * 56;
    tpPoly(c, tpRect(start - r - 8, m.y - r - 7, start + (m.count - 1) * 112 + r + 8, m.y + r + 7), '#46525899', '#7d8b91', 3);
    for (let i = 0; i < m.count; i++) {
      const x = start + i * 112, ring = Array.from({ length: 24 }, (_, k) => [x + Math.cos(k / 24 * TAU) * r, m.y + Math.sin(k / 24 * TAU) * r]);
      tpShadow(c, ring, shadow, 32); deckDisc(c, x, m.y, r, '#a4b0b4', '#2e393e', 2);
      const dome = c.createRadialGradient(x - r * .4, m.y - r * .45, 2, x, m.y, r); dome.addColorStop(0, '#ffffff'); dome.addColorStop(.55, '#dbe5e8'); dome.addColorStop(1, '#8fa0a7'); deckDisc(c, x, m.y, r - 4, dome);
      c.strokeStyle = '#6d7d8466'; c.lineWidth = 1; c.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; c.moveTo(x + Math.cos(a) * 9, m.y + Math.sin(a) * 9); c.lineTo(x + Math.cos(a) * (r - 5), m.y + Math.sin(a) * (r - 5)); } c.stroke();
      c.strokeStyle = '#b5502f'; c.lineWidth = 4; c.beginPath(); c.arc(x, m.y, r - 7, .2 + random(), 1.8 + random() * 2); c.stroke();
      c.fillStyle = '#48565c'; c.font = 'bold 15px Arial'; c.textAlign = 'center'; c.fillText(`T${i + 1}`, x - r * .42, m.y + r * .5);
      // Spiral stair around the shell and a rail on the roof.
      c.strokeStyle = '#1f292d'; c.lineWidth = 7; c.beginPath(); c.arc(x, m.y, r + 2, 3.5, 5.3); c.stroke(); c.strokeStyle = '#d8a23a'; c.lineWidth = 4.5; c.setLineDash([2.5, 2]); c.stroke(); c.setLineDash([]); deckDisc(c, x, m.y, r * .34, null, '#5f6f76', 1.4);
      deckDisc(c, x, m.y, 8, '#56646a', '#20292d'); snowPatch(c, x + r * .3, m.y + r * .42, r * .5, r * .22, m.seed + i * 4, -.6); snowPatch(c, x - r * .5, m.y - r * .5, r * .34, r * .15, m.seed + i, -.8);
      if (i) deckPipe(c, [[x - 56 - 9, m.y], [x - 56 + 9, m.y]], 8, '#c39a3b');
    }
  },
  process(c, m, shadow, random) {
    const x0 = m.x - m.w / 2 + 8, x1 = m.x + m.w / 2 - 8, y0 = m.y - m.h / 2 + 17, y1 = m.y + m.h / 2 - 17, colors = ['#b9c4c8', '#c39a3b', '#a8543a', '#7f929b'];
    tpShadow(c, tpRect(x0, y0, x1, y1), shadow, 16); tpPoly(c, tpRect(x0, y0, x1, y1), '#4a575d', '#1f292d', 2);
    c.strokeStyle = '#2c373c'; c.lineWidth = 1; c.beginPath(); for (let x = x0 + 9; x < x1; x += 9) { c.moveTo(x, y0); c.lineTo(x, y1); } c.stroke();
    for (let i = 0, y = y0 + 14; y < y0 + (y1 - y0) * .5; i++, y += 15) deckPipe(c, [[x0 - 5, y], [x0 + (x1 - x0) * (.35 + random() * .4), y], [x0 + (x1 - x0) * .8, y + (random() < .5 ? 15 : 0)], [x1 + 5, y + 6]], 7 + random() * 4, colors[i % 4]);
    // Separators lying on the lower half, plus a column with a warm service light.
    for (let x = x0 + 48; x < x1 - 60; x += 104) {
      const y = y1 - 28; tpShadow(c, tpRect(x - 40, y - 16, x + 40, y + 16), shadow, 14);
      c.fillStyle = '#2a353a'; c.beginPath(); c.roundRect(x - 43, y - 18, 86, 36, 18); c.fill();
      const steel = c.createLinearGradient(0, y - 17, 0, y + 17); steel.addColorStop(0, '#f2f7f8'); steel.addColorStop(.4, '#c3ced2'); steel.addColorStop(1, '#6e7e85'); c.fillStyle = steel; c.beginPath(); c.roundRect(x - 41, y - 16, 82, 32, 16); c.fill();
      c.fillStyle = '#4d5a60'; c.fillRect(x - 24, y - 17, 5, 34); c.fillRect(x + 19, y - 17, 5, 34); snowPatch(c, x - 4, y - 7, 22, 5, m.seed + x);
    }
    for (let k = 0; k < 4; k++) { const x = x0 + 34 + k * (x1 - x0 - 60) / 3.4, y = y0 + 14 + k % 3 * 15; deckDisc(c, x + 1.5, y + 2.5, 7, '#10181c80'); deckDisc(c, x, y, 6, null, '#c8382a', 2.6); c.strokeStyle = '#c8382a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke(); }
    const cx = x1 - 30, cy = y1 - 30; tpPoleShadow(c, cx, cy, shadow, 60, 28); deckDisc(c, cx, cy, 18, '#8b999f', '#222c30', 2); deckDisc(c, cx - 2, cy - 3, 12, '#e6edef'); deckDisc(c, cx, cy, 4, '#38444a');
    snowPatch(c, x0 + 22, y1 - 6, 26, 8, m.seed + 2);
  },
  derrick(c, m, shadow) {
    const half = 74, top = 20, [sx, sy] = shadow, corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]], levels = 5;
    const base = tpRect(m.x - half - 10, m.y - half - 10, m.x + half + 10, m.y + half + 10); tpShadow(c, base, shadow, 10); tpPoly(c, base, '#3a464b', '#151d20', 2.5);
    c.strokeStyle = '#2a3439'; c.lineWidth = 1; c.beginPath(); for (let k = -half; k <= half; k += 8) { c.moveTo(m.x + k, m.y - half); c.lineTo(m.x + k, m.y + half); } c.stroke();
    hazardBand(c, m.x - half - 8, m.y - half - 8, half * 2 + 16, 7); hazardBand(c, m.x - half - 8, m.y + half + 1, half * 2 + 16, 7);
    // Drill floor: racked pipe, winch and rotary table below the tower.
    for (let k = 0; k < 7; k++) deckPipe(c, [[m.x - half + 12 + k * 7, m.y + 18], [m.x - half + 12 + k * 7, m.y + half - 8]], 5, k % 2 ? '#9aa8ad' : '#b98b3c');
    tpPoly(c, tpRect(m.x + 24, m.y - half + 10, m.x + half - 8, m.y - 26), '#c39a3b', '#2f2612', 2); deckDisc(c, m.x + 45, m.y - 44, 11, '#4b585e', '#1a2226', 2); deckDisc(c, m.x + 45, m.y - 44, 4, '#aab7bc');
    deckDisc(c, m.x, m.y, 30, '#222c30', '#8e9ca2', 3); for (let k = 0; k < 8; k++) deckDisc(c, m.x + Math.cos(k / 8 * TAU) * 22, m.y + Math.sin(k / 8 * TAU) * 22, 2.4, '#aab7bc'); deckDisc(c, m.x, m.y, 12, '#090e10', '#d8a23a', 3);
    c.strokeStyle = '#142b3850'; c.lineWidth = 6; c.beginPath(); for (const [a, b] of corners) { c.moveTo(m.x + a * half, m.y + b * half); c.lineTo(m.x + sx * 13 + a * 12, m.y + sy * 13 + b * 12); } for (let i = 1; i < 5; i++) { const t = i / 5, r = half + (12 - half) * t; c.rect(m.x + sx * 13 * t - r, m.y + sy * 13 * t - r, r * 2, r * 2); } c.stroke();
    // Each level sits higher: thinner, brighter and closer to the middle.
    const size = level => half + (top - half) * (level / levels) ** .82, tone = t => `rgb(${Math.round(112 + 130 * t)},${Math.round(44 + 72 * t)},${Math.round(27 + 39 * t)})`;
    for (let level = 0; level < levels; level++) {
      const a = size(level), b = size(level + 1), t = level / (levels - 1), width = 5.4 - t * 2;
      for (const [color, extra] of [['#120d0b', 2.4], [tone(t), 0]]) {
        c.strokeStyle = color; c.lineWidth = width + extra; c.beginPath(); c.rect(m.x - a, m.y - a, a * 2, a * 2); for (const [p, q] of corners) { c.moveTo(m.x + p * a, m.y + q * a); c.lineTo(m.x + p * b, m.y + q * b); } c.stroke();
        c.lineWidth = width * .45 + extra * .5; c.beginPath(); corners.forEach(([p, q], i) => { const [u, v] = corners[(i + 1) % 4]; c.moveTo(m.x + p * a, m.y + q * a); c.lineTo(m.x + (p + u) / 2 * b, m.y + (q + v) / 2 * b); c.lineTo(m.x + u * a, m.y + v * a); }); c.stroke();
      }
    }
    tpPoly(c, tpRect(m.x - top, m.y - top, m.x + top, m.y + top), '#5b686e', '#1a2226', 2.5); for (const k of [-9, 0, 9]) { tpPoly(c, tpRect(m.x + k - 3, m.y - 13, m.x + k + 3, m.y + 13), '#d8a23a', '#3a2c10', 1.2); }
    snowPatch(c, m.x - top + 7, m.y - top + 4, 15, 5, m.seed + 4); snowPatch(c, m.x - half + 14, m.y + half + 4, 34, 9, m.seed); snowPatch(c, m.x + half + 6, m.y - half + 24, 9, 28, m.seed + 2); snowPatch(c, m.x - half - 6, m.y - 14, 8, 26, m.seed + 7);
  },
  crane(c, m, shadow, random) {
    const x = m.x - m.sx * 30, y = m.y, angle = Math.atan2(m.sy * .55, m.sx) + (random() - .5) * .5, reach = 225, tipX = x + Math.cos(angle) * reach, tipY = y + Math.sin(angle) * reach;
    tpPoly(c, tpRect(x - 38, y - 38, x + 38, y + 38), '#56636a', '#263136', 2); deckDisc(c, x, y, 31, '#2f3a3f', '#99a7ad', 3);
    c.save(); c.translate(x + shadow[0] * 4, y + shadow[1] * 4); c.rotate(angle); c.fillStyle = '#1f3c4a50'; c.fillRect(-44, -9, reach + 44, 18); c.restore();
    c.save(); c.translate(x, y); c.rotate(angle);
    tpPoly(c, tpRect(-54, -19, -20, 19), '#66747a', '#20292d', 1.5); tpPoly(c, tpRect(-22, -21, 24, 21), '#d8a23a', '#4a3a1c', 1.8); c.fillStyle = '#9fd3e2'; c.fillRect(12, 6, 10, 12);
    tpPoly(c, [[20, -12], [reach, -5], [reach, 5], [20, 12]], '#5c471e', '#2c2412', 1.4);
    c.strokeStyle = '#e8b64a'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(20, -11); c.lineTo(reach, -4.5); c.moveTo(20, 11); c.lineTo(reach, 4.5);
    for (let k = 20, up = 1; k < reach - 12; k += 14, up = -up) { const a = 11 - (k - 20) / reach * 7, b = 11 - (k - 6) / reach * 7; c.moveTo(k, a * up); c.lineTo(k + 14, -b * up); } c.stroke();
    snowPatch(c, -6, -13, 15, 6, m.seed); snowPatch(c, -38, 8, 13, 8, m.seed + 3); c.restore();
    deckDisc(c, tipX, tipY, 6, '#2a3135', '#e8b64a', 2);
  },
  containers(c, m, shadow) {
    for (const box of m.boxes) {
      const x0 = box.x - box.w / 2, y0 = box.y - box.h / 2, x1 = x0 + box.w, y1 = y0 + box.h;
      tpShadow(c, tpRect(x0, y0, x1, y1), shadow, 7 + box.stack * 8); tpPoly(c, tpRect(x0, y0, x1, y1), DECK_CONTAINERS[box.color], '#1c2225', 1.6);
      c.fillStyle = '#00000028'; for (let x = x0 + 5; x < x1 - 2; x += 6) c.fillRect(x, y0 + 2, 2, box.h - 4);
      c.fillStyle = '#ffffff38'; c.fillRect(x0 + 1, y0 + 1, box.w - 2, 2);
      c.fillStyle = '#12181b'; for (const cx of [x0, x1 - 5]) for (const cy of [y0, y1 - 5]) c.fillRect(cx, cy, 5, 5);
      c.fillStyle = '#ffffffb0'; c.fillRect(x1 - 27, y1 - 13, 17, 3); c.fillRect(x1 - 27, y1 - 8, 11, 2);
      snowPatch(c, x0 + 24 + Math.abs(box.x * 7 % 26), y0 + 8, 24 + Math.abs(box.y % 9), 7, box.x); snowPatch(c, x0 + 7, y1 - 10, 7, 9, box.y);
    }
  }
};

function drawSeaLink(c, link, shadow, random) {
  c.save(); c.translate(link.x, link.y);
  const [sx, sy] = shadow, k = DECK_HEIGHT / 10, half = link.length / 2, wide = link.width / 2;
  c.fillStyle = '#04141d73'; if (link.vertical) c.fillRect(-wide + sx * k, -half, link.width, link.length); else c.fillRect(-half, -wide + sy * k, link.length, link.width);
  // The rest is drawn along +x, turned for vertical bridges.
  if (link.vertical) c.rotate(Math.PI / 2);
  for (const [x, y] of linkPiles(link)) { deckDisc(c, x, y, 19, '#8fc0cc66'); deckDisc(c, x, y, 13, '#3d494f', '#141c20', 2.5); deckDisc(c, x - 2, y - 2, 8, '#84949b'); snowPatch(c, x - 1, y - 2, 6, 5, x); }
  tpPoly(c, tpRect(-half, -wide - 5, half, wide + 5), '#5f6e75', '#141c20', 2.5); c.fillStyle = '#414d53'; c.fillRect(-half, -wide + 3, link.length, link.width - 6);
  c.strokeStyle = '#2c363b'; c.lineWidth = 1; c.beginPath(); for (let x = -half + 8; x < half; x += 8) { c.moveTo(x, -wide + 3); c.lineTo(x, wide - 3); } c.stroke();
  c.strokeStyle = '#71808799'; c.lineWidth = 3; c.beginPath(); for (let x = -half + 60; x < half; x += 96) { c.moveTo(x, -wide + 3); c.lineTo(x, wide - 3); } c.stroke();
  // Snow piles against the railings, wheels keep two grooves open.
  c.save(); c.beginPath(); c.rect(-half, -wide + 3, link.length, link.width - 6); c.clip();
  for (let x = -half; x < half; x += 46) snowVeil(c, x + random() * 40, (random() - .5) * 80, 44 + random() * 44, 12 + random() * 16, x, .6, 0);
  c.globalAlpha = .5; c.fillStyle = '#39454b'; for (const y of [-25, 15]) c.fillRect(-half, y, link.length, 10); c.globalAlpha = 1;
  for (let x = -half + 10; x < half; x += 38 + random() * 42) for (const side of [-1, 1]) if (random() < .72) snowPatch(c, x, side * (wide - 5), 28 + random() * 34, 7 + random() * 7, x + side);
  c.restore();
  for (const y of [-wide, wide]) {
    c.strokeStyle = '#141c20'; c.lineWidth = 9; c.beginPath(); c.moveTo(-half, y); c.lineTo(half, y); c.stroke(); c.strokeStyle = '#dba53f'; c.lineWidth = 2; c.beginPath(); c.moveTo(-half, y - 3.4); c.lineTo(half, y - 3.4); c.moveTo(-half, y + 3.4); c.lineTo(half, y + 3.4);
    for (let x = -half, up = 1; x < half - 11; x += 11, up = -up) { c.moveTo(x, y + 3 * up); c.lineTo(x + 11, y - 3 * up); } c.stroke();
    for (let x = -half + 40; x < half; x += 74 + random() * 60) snowPatch(c, x, y - 1, 15 + random() * 14, 3.4, x);
  }
  for (const x of [-half, half - 13]) hazardBand(c, x, -wide + 4, 13, link.width - 8);
  c.restore();
}
function linkPiles(link) {
  const piles = []; for (let x = -link.length / 2 + 95; x < link.length / 2 - 60; x += 190) for (const side of [-1, 1]) piles.push([x, side * (link.width / 2 + 9)]);
  return piles;
}
const lampSpots = deck => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [deck.x + a * (LANE_HALF + 8), deck.y + b * (LANE_HALF + 8)]);

function drawDeckPlate(c, deck, shadow, random) {
  const { x, y, w, h } = deck, x0 = x - w / 2, y0 = y - h / 2, x1 = x0 + w, y1 = y0 + h, cut = 34;
  const outline = [[x0 + cut, y0], [x1 - cut, y0], [x1, y0 + cut], [x1, y1 - cut], [x1 - cut, y1], [x0 + cut, y1], [x0, y1 - cut], [x0, y0 + cut]];
  // Brash ice collects around the platform; the deck throws a long shadow on the water.
  for (let i = 0; i < 120; i++) {
    const side = Math.floor(random() * 4), t = random(), out = 6 + random() ** 1.7 * 74, px = side % 2 ? (side === 1 ? x1 + out : x0 - out) : x0 + t * w, py = side % 2 ? y0 + t * h : side ? y1 + out : y0 - out, size = 4 + random() ** 2.4 * 26, turn = random() * TAU, flat = .6 + random() * .35;
    const plate = Array.from({ length: 9 }, (_, k) => { const a = turn + (k + random() * .6) / 9 * TAU, r = size * (.72 + random() * .4); return [px + Math.cos(a) * r, py + Math.sin(a) * r * flat]; });
    softSpot(c, px, py, size * 1.7, size * 1.5, '#7fc3cf', .3); tpPoly(c, plate.map(([a, b]) => [a + 1.5, b + 3.5]), '#4f8797'); tpPoly(c, plate, '#cbdde5', '#f3fafb', 1);
    if (size > 12) snowPatch(c, px - 1, py - 1, size * .5, size * .36, i, turn);
  }
  tpLiftedShadow(c, outline, shadow, DECK_HEIGHT, '#04141d8c');
  drawLifeboats(c, deck, shadow);
  tpPoly(c, outline, '#2f3a40', '#10171a', 5);
  c.save(); c.beginPath(); outline.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath(); c.clip();
  c.fillStyle = '#5f6e75'; c.fillRect(x0 + 6, y0 + 6, w - 12, h - 12);
  // Welded steel plates with bright upper seams, rivets and rust.
  for (let px = x0 + 6; px < x1; px += 62) for (let py = y0 + 6; py < y1; py += 62) {
    c.fillStyle = ['#627179', '#586870', '#5d6c74', '#68777e', '#546269'][Math.floor(random() * 5)]; c.fillRect(px + 1, py + 1, 60, 60); c.fillStyle = '#93a3a955'; c.fillRect(px + 1, py + 1, 60, 1.5); c.fillRect(px + 1, py + 1, 1.5, 60); c.fillStyle = '#1e292e70'; c.fillRect(px + 1, py + 60, 61, 1.8); c.fillRect(px + 60, py + 1, 1.8, 61);
    c.fillStyle = '#2b373c'; for (const [a, b] of [[6, 6], [55, 6], [6, 55], [55, 55]]) c.fillRect(px + a, py + b, 2.4, 2.4);
    if (random() < .2) softSpot(c, px + random() * 60, py + random() * 60, 12 + random() * 24, 9 + random() * 16, '#8a4a2c', .5, random() * 3);
  }
  // Painted work areas below the modules.
  for (const m of deck.modules) {
    const l = m.x - m.w / 2 - 8, t = m.y - m.h / 2 - 8; c.globalAlpha = .55; c.fillStyle = m.kind === 'helipad' ? '#3f5a57' : (Math.floor(deck.seed) + (m.sx > 0)) % 2 ? '#74463a' : '#3e5c5b'; c.fillRect(l, t, m.w + 16, m.h + 16); c.globalAlpha = .75; c.strokeStyle = '#e6edee'; c.lineWidth = 2.5; c.strokeRect(l, t, m.w + 16, m.h + 16); c.globalAlpha = 1;
    for (let i = 0; i < 9; i++) softSpot(c, l + random() * m.w, t + random() * m.h, 10 + random() * 26, 8 + random() * 16, '#66757c', .8);
  }
  // Non-skid driving lanes.
  c.fillStyle = '#404c52'; c.fillRect(x0, y - 62, w, 124); c.fillRect(x - 62, y0, 124, h);
  for (let i = 0; i < 1500; i++) { const across = i % 2, along = random(), off = (random() - .5) * 122; c.fillStyle = i % 3 ? '#1f292d66' : '#8b9aa055'; c.fillRect(across ? x0 + along * w : x + off, across ? y + off : y0 + along * h, 2, 1.4); }
  c.strokeStyle = '#dfe7e9b0'; c.lineWidth = 3; c.beginPath(); for (const q of [-62, 62]) { for (const [from, to] of [[x0 + 24, x - 62], [x + 62, x1 - 24]]) { c.moveTo(from, y + q); c.lineTo(to, y + q); } for (const [from, to] of [[y0 + 24, y - 62], [y + 62, y1 - 24]]) { c.moveTo(x + q, from); c.lineTo(x + q, to); } } c.stroke();
  c.strokeStyle = '#e5b443c0'; c.lineWidth = 4; c.setLineDash([26, 20]); c.beginPath(); c.moveTo(x - 74, y); c.lineTo(x0 + 24, y); c.moveTo(x + 74, y); c.lineTo(x1 - 24, y); c.moveTo(x, y - 74); c.lineTo(x, y0 + 24); c.moveTo(x, y + 74); c.lineTo(x, y1 - 24); c.stroke(); c.setLineDash([]);
  deckDisc(c, x, y, 50, '#39454a', '#e5b443', 5); c.fillStyle = '#e8eeefd0'; c.font = 'bold 38px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${'ABCDEFGHJ'[deck.n % 9]}${1 + Math.floor(deck.seed % 9)}`, x, y + 2); c.textBaseline = 'alphabetic';
  for (const [gx, gy] of [[-150, -52], [150, 52], [-52, 130], [52, -130]]) { tpPoly(c, tpRect(x + gx - 16, y + gy - 6, x + gx + 16, y + gy + 6), '#11181b', '#8696a0', 1.5); c.fillStyle = '#7d8d94'; for (let k = -12; k < 14; k += 6) c.fillRect(x + gx + k, y + gy - 5, 2, 10); }
  // Utility pipes follow the rim behind a hazard line.
  c.strokeStyle = '#e0ab35'; c.lineWidth = 5; c.setLineDash([24, 14]); c.strokeRect(x0 + 29, y0 + 29, w - 58, h - 58); c.setLineDash([]);
  for (const [points, color] of [[[[x0 + 60, y0 + 15], [x - 80, y0 + 15]], '#a8543a'], [[[x + 80, y1 - 15], [x1 - 60, y1 - 15]], '#c39a3b'], [[[x0 + 15, y + 80], [x0 + 15, y1 - 60]], '#9fb0b7'], [[[x1 - 15, y0 + 60], [x1 - 15, y - 80]], '#a8543a']]) deckPipe(c, points, 7, color);
  // Wind-packed snow: a soft cover first, then solid drifts along rims and in the lee of everything tall.
  for (let i = 0; i < 95; i++) { const px = x0 + random() * w, py = y0 + random() * h, lane = Math.abs(px - x) < 70 || Math.abs(py - y) < 70; snowVeil(c, px, py, 40 + random() * 80, 16 + random() * 32, i + deck.seed, lane ? .3 : .75); }
  c.globalAlpha = .42; c.strokeStyle = '#2c373c'; c.lineWidth = 9; for (const q of [-30, 17]) { c.beginPath(); c.moveTo(x0, y + q); c.bezierCurveTo(x - 160, y + q + 9, x + 160, y + q - 8, x1, y + q); c.moveTo(x + q, y0); c.bezierCurveTo(x + q - 8, y - 140, x + q + 9, y + 140, x + q, y1); c.stroke(); } c.globalAlpha = 1;
  for (const m of deck.modules) if (m.kind !== 'helipad') { snowPatch(c, m.x + (random() - .5) * m.w * .5, m.y + m.h / 2 + 1, m.w * (.2 + random() * .16), 10 + random() * 6, m.seed); snowPatch(c, m.x + m.w / 2 + 1, m.y + (random() - .5) * m.h * .4, 10 + random() * 6, m.h * (.16 + random() * .14), m.seed + 3); }
  for (let i = 0; i < 46; i++) { const flat = i % 2, px = flat ? x0 + random() * w : i % 4 ? x0 + 9 : x1 - 9, py = flat ? (i % 4 === 1 ? y0 + 9 : y1 - 9) : y0 + random() * h; if (Math.abs(px - x) < 74 || Math.abs(py - y) < 74) continue; snowPatch(c, px, py, flat ? 26 + random() * 46 : 8 + random() * 9, flat ? 8 + random() * 9 : 22 + random() * 38, i + deck.seed); }
  for (let i = 0; i < 30; i++) { const px = x0 + random() * w, py = y0 + random() * h; if (Math.abs(px - x) < 90 || Math.abs(py - y) < 90) continue; const size = 14 + random() * 26; snowVeil(c, px, py, size * 1.7, size * .95, i, .8); snowPatch(c, px, py, size, size * .55, i * 3 + deck.seed, .3); }
  c.restore();
  // Railing with posts.
  c.strokeStyle = '#1d262a'; c.lineWidth = 5; c.beginPath(); outline.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath(); c.stroke(); c.strokeStyle = '#e0b04a'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#f0d07a'; for (let px = x0 + cut; px <= x1 - cut; px += 34) { c.fillRect(px - 2, y0 - 3, 4, 6); c.fillRect(px - 2, y1 - 3, 4, 6); } for (let py = y0 + cut; py <= y1 - cut; py += 34) { c.fillRect(x0 - 3, py - 2, 6, 4); c.fillRect(x1 - 3, py - 2, 6, 4); }
}

// Free-fall lifeboats hang outside the rail.
function drawLifeboats(c, deck, shadow) {
  const side = deck.flare ? -deck.flare.side : 1, bx = deck.x + side * (deck.w / 2 + 19);
  for (const dy of [-150, 150]) {
    const y = deck.y + dy; tpPoly(c, tpRect(Math.min(bx, bx - side * 22), y - 31, Math.max(bx, bx - side * 22), y - 26), '#59676d', '#141c20', 1.2); tpPoly(c, tpRect(Math.min(bx, bx - side * 22), y + 26, Math.max(bx, bx - side * 22), y + 31), '#59676d', '#141c20', 1.2);
    c.save(); c.translate(bx + shadow[0] * 2.4, y + shadow[1] * 2.4); c.fillStyle = '#04141d70'; c.beginPath(); c.ellipse(0, 0, 14, 40, 0, 0, TAU); c.fill(); c.restore();
    c.save(); c.translate(bx, y); const hull = c.createLinearGradient(-14, 0, 14, 0); hull.addColorStop(0, '#ffa45c'); hull.addColorStop(.5, '#ee6a26'); hull.addColorStop(1, '#9c3a12'); c.fillStyle = hull; c.strokeStyle = '#3a170a'; c.lineWidth = 1.8; c.beginPath(); c.ellipse(0, 0, 14, 40, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#ffffffc0'; c.fillRect(-12, 6, 24, 3); c.fillStyle = '#1b262b'; c.beginPath(); c.roundRect(-7, -25, 14, 10, 3); c.fill(); c.fillStyle = '#9fd3e2'; c.fillRect(-5, -23, 10, 3); snowPatch(c, -2, 20, 8, 10, y); c.restore();
  }
}

function drawDeckLeg(c, leg, shadow) {
  const { x, y, size } = leg, body = tpRect(x - size, y - size, x + size, y + size), inner = size - 13;
  tpPoleShadow(c, x, y, shadow, 95, size * 1.5); tpPoly(c, body, '#3b474c', '#12191c', 3);
  tpPoly(c, tpRect(x - size + 4, y - size + 4, x + size - 4, y + size - 4), '#b9512f', '#5a2616', 1.5); tpPoly(c, tpRect(x - inner, y - inner, x + inner, y + inner), '#141d21', '#2b363b', 2);
  c.strokeStyle = '#d8683c'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(x - inner, y - inner); c.lineTo(x + inner, y + inner); c.moveTo(x + inner, y - inner); c.lineTo(x - inner, y + inner); c.stroke();
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { deckDisc(c, x + a * (size - 6), y + b * (size - 6), 8, '#59676d', '#151d20', 1.5); deckDisc(c, x + a * (size - 6) - 1, y + b * (size - 6) - 2, 4.6, '#f1f6f7'); }
  snowPatch(c, x - 4, y - size + 4, size * .6, 6, x); snowPatch(c, x - size + 4, y + 6, 5, size * .45, y); snowPatch(c, x + size * .35, y + size - 4, size * .4, 5, x + y);
  c.fillStyle = '#ffffff30'; c.fillRect(x - size + 6, y - size + 6, size * 2 - 12, 2);
}

export function drawDecks(c, sea, shadow, random) {
  for (const deck of sea.decks) drawDeckPlate(c, deck, shadow, random);
  for (const link of sea.links) drawSeaLink(c, link, shadow, random);
  for (const deck of sea.decks) {
    if (deck.flare) {
      const { x, y, base, side } = deck.flare; c.strokeStyle = '#04141d66'; c.lineWidth = 12; c.beginPath(); c.moveTo(base + shadow[0] * 3, y + shadow[1] * 3); c.lineTo(x + shadow[0] * 5, y + shadow[1] * 5); c.stroke();
      tpPoly(c, [[base, y - 13], [x, y - 5], [x, y + 5], [base, y + 13]], '#39444a', '#151d20', 1.5); c.strokeStyle = '#c9d3d6'; c.lineWidth = 2; c.beginPath(); c.moveTo(base, y - 12); c.lineTo(x, y - 4); c.moveTo(base, y + 12); c.lineTo(x, y + 4);
      for (let k = 0, up = 1; k < Math.abs(x - base) - 10; k += 13, up = -up) { const a = 12 - k * .05, b = 12 - (k + 13) * .05; c.moveTo(base + side * k, y + a * up); c.lineTo(base + side * (k + 13), y - b * up); } c.stroke(); deckDisc(c, x, y, 9, '#20292d', '#8b999f', 2);
    }
    for (const module of deck.modules) MODULE_ART[module.kind](c, module, shadow, random);
    for (const leg of deck.legs) drawDeckLeg(c, leg, shadow);
    for (const [x, y] of lampSpots(deck)) { tpPoleShadow(c, x, y, shadow, 34, 3); deckDisc(c, x, y, 8, '#2b363b', '#11181b', 1.5); deckDisc(c, x, y, 5, '#8c9aa0'); deckDisc(c, x, y, 3, '#fff1c4'); }
  }
}

// Foam breaking around legs and bridge piles. Drawn inside the water clip, so steel stays clean.
export function drawPileFoam(c, sea, view, time) {
  const { storm } = sea, seen = (x, y) => x > view.left - 90 && x < view.right + 90 && y > view.top - 90 && y < view.bottom + 90;
  const ring = (x, y, r, seed) => {
    if (!seen(x, y)) return;
    for (let k = 0; k < 2; k++) {
      const age = (time * (.3 + storm * .35) + k / 2 + seed) % 1, reach = r * (1 + age * (.34 + storm * .3)), fade = (1 - age) * Math.min(1, age * 5) * (.5 + storm * .35);
      c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, d = reach * (1 + Math.sin(a * 3 + seed * 40 + time) * .05 + Math.sin(a * 5 - time * 1.6 + k) * .035), px = x + Math.cos(a) * d + age * 7, py = y + Math.sin(a) * d + age * 5; i ? c.lineTo(px, py) : c.moveTo(px, py); }
      for (const [width, alpha] of [[r * .34, .22], [r * .2, .38], [r * .1, .4]]) { c.globalAlpha = fade * alpha; c.lineWidth = width; c.stroke(); }
    }
  };
  c.strokeStyle = '#e4f3f6'; c.lineJoin = 'round';
  for (const deck of sea.decks) for (const [i, leg] of deck.legs.entries()) ring(leg.x, leg.y, leg.size * 1.3, i * .27 + deck.seed % 1);
  for (const link of sea.links) for (const [along, across] of linkPiles(link)) ring(link.x + (link.vertical ? -across : along), link.y + (link.vertical ? along : across), 17, Math.abs(along * .013) % 1);
  c.globalAlpha = 1;
}

const DAYLIGHT_GLOW = { day: .42, dawn: .7, dusk: .8, night: 1 };

// Gas flares with smoke, steam from the plants, obstruction lights and lane lamps.
export function drawDeckLights(c, sea, view, time, env, effects) {
  const windX = env.weather.wind[0], strength = DAYLIGHT_GLOW[env.time] ?? .7, gust = clamp(windX / 90, .3, 1.6);
  const seen = (x, y, r) => x > view.left - r && x < view.right + r && y > view.top - r && y < view.bottom + r;
  const glow = (x, y, r, color, alpha) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(.4, `${color.slice(0, 7)}66`); g.addColorStop(1, `${color.slice(0, 7)}00`); c.globalAlpha = alpha; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  c.save();
  if (effects) for (const deck of sea.decks) {
    if (!seen(deck.x, deck.y, 800)) continue;
    if (deck.flare && seen(deck.flare.x, deck.flare.y, 420)) for (let i = 0; i < 9; i++) { const age = (time * .24 + i / 9) % 1; glow(deck.flare.x + 60 + age * 300 * gust, deck.flare.y - 12 - age * 46 + Math.sin(i * 2.7 + time * .6) * 16 * age, 20 + age * 58, '#1c2023', Math.sin(Math.min(1, age * 4) * Math.PI / 2) * (1 - age) * .5); }
    for (const m of deck.modules) if (m.kind === 'process' || m.kind === 'quarters') {
      const x = m.kind === 'process' ? m.x + m.w / 2 - 38 : m.x + (m.w - 24) * .22, y = m.kind === 'process' ? m.y + m.h / 2 - 47 : m.y; if (!seen(x, y, 260)) continue;
      for (let i = 0; i < 6; i++) { const age = (time * .38 + i / 6 + m.seed) % 1; glow(x + age * 130 * gust, y - age * 26 + Math.sin(i * 3 + time) * 6 * age, 9 + age * 34, '#f2f7f9', (1 - age) * Math.min(1, age * 6) * .5); }
    }
  }
  c.globalCompositeOperation = 'lighter';
  for (const deck of sea.decks) {
    if (!seen(deck.x, deck.y, 760)) continue;
    for (const [i, leg] of deck.legs.entries()) { const pulse = Math.max(0, Math.sin(time * 2.4 + deck.seed + i * .4)) ** 6; if (seen(leg.x, leg.y, 60)) { glow(leg.x, leg.y, 50, '#ff3a26', (.2 + pulse * .8) * strength); glow(leg.x, leg.y, 9, '#ffd2c4', .4 + pulse * .6); } }
    for (const [x, y] of lampSpots(deck)) if (seen(x, y, 120)) { glow(x, y, 118, '#ffb95c', .42 * strength); glow(x, y, 11, '#fff3d0', .8); }
    if (!deck.flare || !seen(deck.flare.x, deck.flare.y, 300)) continue;
    const { x, y } = deck.flare, flicker = 1 + Math.sin(time * 17 + deck.seed) * .1 + Math.sin(time * 29) * .07;
    glow(x + 20, y, 250 * flicker, '#ff7a28', .5 * strength + .12);
    // Broken reflection on the swell.
    c.strokeStyle = '#ffb25a'; c.lineCap = 'round'; for (let i = 0; i < 12; i++) { const px = x + 15 + Math.sin(i * 5.3 + deck.seed) * 85, py = y + 26 + i * 11, l = 7 + Math.abs(Math.sin(i * 2.1 + time * 3)) * 18; if (sea.onDeck(px, py, -20)) continue; c.globalAlpha = (1 - i / 13) * .5 * strength; c.lineWidth = 2.4; c.beginPath(); c.moveTo(px - l, py); c.quadraticCurveTo(px, py - 4, px + l, py + 1); c.stroke(); }
    for (let i = 0, count = effects ? 16 : 7; i < count; i++) {
      const age = (time * 1.4 + i / count) % 1, px = x + age * 118 * gust, py = y - age * 20 + Math.sin(time * 9 + i * 2.4) * 11 * age, r = (23 - age * 13) * flicker;
      glow(px, py, r * 1.6, age < .22 ? '#fff0b0' : age < .6 ? '#ff9a2c' : '#d93a14', (1 - age) * .7);
    }
  }
  c.restore();
}
