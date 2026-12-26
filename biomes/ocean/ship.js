import { TAU, BOREALIS, borealisHalfWidth, clamp, seededRandom } from '../../core.js';
import { WEAPON_MUZZLE_TIME, LAUNCHER_IGNITION_TIME } from '../../game/constants.js';
import { tpPoly, tpRect, tpShadow, tpLiftedShadow, tpPoleShadow } from '../shared/draw.js';

const SHIP_SPRITE = { halfWidth: 930, halfHeight: 190, resolution: 2 };
// The hull breaks in two here, right behind the engine room.
const BREAK_X = -130;
const HATCH_SCALE = .8;
const MOORINGS = [-690, -350, 60, 420];
const PORT_GLOW = '#ff9a3c';

const shipDisc = (c, x, y, r, fill, stroke, width = 1) => {
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
};
// Mixes a hex color towards white (k > 0) or black (k < 0).
function shipTone(hex, k) {
  const value = parseInt(hex.slice(1), 16), goal = k > 0 ? 255 : 0, amount = Math.min(1, Math.abs(k));
  return `rgb(${[value >> 16, value >> 8 & 255, value & 255].map(v => Math.round(v + (goal - v) * amount)).join(',')})`;
}
// Raised armor seen from above: sloped sides shaded by their facing to the sun, then a flat top.
function shipBlock(c, points, slope, color, light, top = color, line = '#0d1417') {
  const cx = points.reduce((sum, p) => sum + p[0], 0) / points.length, cy = points.reduce((sum, p) => sum + p[1], 0) / points.length;
  const inner = points.map(([x, y]) => { const d = Math.hypot(x - cx, y - cy) || 1, k = Math.max(.15, 1 - slope * 1.3 / d); return [cx + (x - cx) * k, cy + (y - cy) * k]; });
  tpPoly(c, points, color, line, 2);
  points.forEach((a, i) => {
    const j = (i + 1) % points.length, b = points[j], mx = (a[0] + b[0]) / 2 - cx, my = (a[1] + b[1]) / 2 - cy;
    let nx = b[1] - a[1], ny = a[0] - b[0]; const length = Math.hypot(nx, ny) || 1, side = nx * mx + ny * my < 0 ? -1 : 1; nx *= side / length; ny *= side / length;
    const tone = shipTone(color, (nx * light[0] + ny * light[1]) * .38 - .12); tpPoly(c, [a, b, inner[j], inner[i]], tone, tone, .6);
  });
  tpPoly(c, inner, top, '#ffffff30', 1);
  return inner;
}
const chamfer = (x0, y0, x1, y1, k) => [[x0 + k, y0], [x1 - k, y0], [x1, y0 + k], [x1, y1 - k], [x1 - k, y1], [x0 + k, y1], [x0, y1 - k], [x0, y0 + k]];
const turnedLight = (light, a) => [light[0] * Math.cos(a) + light[1] * Math.sin(a), light[1] * Math.cos(a) - light[0] * Math.sin(a)];
const octagon = (x, y, r) => Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * TAU; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });

function shipOutline(inset = 0, from = -BOREALIS.halfLength + 1, to = BOREALIS.halfLength - 1) {
  const north = [], south = [];
  for (let x = from; ; x = Math.min(to, x + (Math.abs(x) > 760 ? 10 : 40))) {
    const width = Math.max(0, borealisHalfWidth(x) - inset);
    if (width > 0) { north.push([x, -width]); south.push([x, width]); }
    if (x >= to) break;
  }
  return [...north, ...south.reverse()];
}

function shipSprite(renderer, charred) {
  renderer.borealisSprites ??= {};
  const key = `${charred ? 'char' : 'live'}:${renderer.env?.time ?? 'day'}`;
  if (renderer.borealisSprites[key]) return renderer.borealisSprites[key];
  const { halfWidth, halfHeight, resolution } = SHIP_SPRITE, canvas = (renderer.canvas.ownerDocument || document).createElement('canvas');
  canvas.width = halfWidth * 2 * resolution; canvas.height = halfHeight * 2 * resolution;
  const c = canvas.getContext('2d'); c.scale(resolution, resolution); c.translate(halfWidth, halfHeight);
  const { shadow, light } = renderer.localSun(0); drawShipBody(c, charred, shadow, light);
  return renderer.borealisSprites[key] = canvas;
}

function drawShipBody(c, charred, shadow, light) {
  const random = seededRandom(60060), tone = (live, burnt) => charred ? burnt : live, line = '#0c1316';
  const deck = tone('#3f5f61', '#211f1e'), work = tone('#6d4038', '#241b19'), steel = tone('#83939a', '#35312f'), steelDark = tone('#2b373d', '#131111'), pale = tone('#c9d3d6', '#3d3836'), red = tone('#b5402b', '#2e1b17'), snow = tone('#f0f7fa', '#4a4643'), yellow = tone('#e0ac35', '#40331b');
  // Flared hull: waterline, red ice belt, black strake, pale bulwark cap.
  tpPoly(c, shipOutline(0), tone('#4f1a15', '#160d0b'), line, 2); tpPoly(c, shipOutline(3), red); tpPoly(c, shipOutline(9), tone('#7c2a1e', '#1f1311')); tpPoly(c, shipOutline(12), '#11191d'); tpPoly(c, shipOutline(15), pale); tpPoly(c, shipOutline(18.5), steelDark); tpPoly(c, shipOutline(21), deck);
  const path = inset => { c.beginPath(); shipOutline(inset).forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };
  c.save(); path(0); c.clip();
  // Scraped paint and frost on the ice belt.
  for (let i = 0; i < 170; i++) { const x = -890 + random() * 1770, side = random() < .5 ? -1 : 1; c.fillStyle = i % 3 ? '#e8b39a40' : '#1a0c0a66'; c.fillRect(x, side * (borealisHalfWidth(x) - 5) - 1, 6 + random() * 22, 1 + random() * 1.6); }
  c.restore(); c.save(); path(21); c.clip();
  // Oxide-red working areas around the weapons, slate-green walkways everywhere else.
  for (const [x0, x1] of [[-690, -415], [335, 640]]) { tpPoly(c, chamfer(x0, -98, x1, 98, 24), work, tone('#d9c9a0', '#3b3630'), 2.5); }
  for (let x = -900; x < 900; x += 30) for (let y = -135; y < 135; y += 30) { const shade = random(); c.fillStyle = shade < .3 ? '#ffffff0e' : shade < .62 ? '#00000017' : '#00000000'; c.fillRect(x, y, 30, 30); }
  c.strokeStyle = '#0a141870'; c.lineWidth = 1; c.beginPath(); for (let x = -900; x < 900; x += 60) { c.moveTo(x, -140); c.lineTo(x, 140); } for (let y = -135; y <= 135; y += 30) { c.moveTo(-900, y); c.lineTo(900, y); } c.stroke();
  c.strokeStyle = '#ffffff16'; c.beginPath(); for (let x = -899; x < 900; x += 60) { c.moveTo(x, -140); c.lineTo(x, 140); } c.stroke();
  c.fillStyle = '#d7e4e640'; for (let x = -898; x < 900; x += 60) for (let y = -130; y < 135; y += 15) c.fillRect(x + 2, y, 1.4, 1.4);
  // Forecastle, one step above the main deck.
  const fore = []; for (let x = 650; x <= 885; x += 15) fore.push([x, -Math.max(0, borealisHalfWidth(x) - 21)]); fore.push(...fore.map(([x, y]) => [x, -y]).reverse());
  c.save(); c.translate(-9, 0); tpPoly(c, fore, '#050b0e90'); c.restore(); tpPoly(c, fore, tone('#527577', '#282524'), pale, 2.5);
  // Light falls off across the beam, soot trails aft of the funnels.
  const sheen = c.createLinearGradient(light[0] * 150, light[1] * 150, -light[0] * 150, -light[1] * 150); sheen.addColorStop(0, '#fff0cc30'); sheen.addColorStop(.5, '#ffffff00'); sheen.addColorStop(1, '#02080c70'); c.fillStyle = sheen; c.fillRect(-900, -150, 1800, 300);
  for (let i = 0; i < 60; i++) { c.fillStyle = i < 24 ? '#0607081c' : i % 3 ? '#8b482a24' : '#0a10141f'; c.beginPath(); c.ellipse(i < 24 ? -100 - random() * 230 : -880 + random() * 1740, (random() - .5) * (i < 24 ? 130 : 250), 9 + random() * 32, 3 + random() * 9, 0, 0, TAU); c.fill(); }
  c.strokeStyle = yellow; c.lineWidth = 2; c.setLineDash([16, 8]); for (const y of [-107, 107]) { c.beginPath(); c.moveTo(-690, y); c.lineTo(640, y); c.stroke(); } c.setLineDash([]);
  // Pipework along both sides with flanges and valves.
  for (const [y, color] of [[-117, '#8f9ca1'], [-112, '#b5402b'], [112, '#8f9ca1']]) {
    c.lineWidth = 4.6; c.strokeStyle = '#0a1216'; c.beginPath(); c.moveTo(-660, y + 1.4); c.lineTo(610, y + 1.4); c.stroke(); c.lineWidth = 3; c.strokeStyle = tone(color, '#3a3431'); c.beginPath(); c.moveTo(-660, y); c.lineTo(610, y); c.stroke(); c.lineWidth = .9; c.strokeStyle = '#ffffff66'; c.beginPath(); c.moveTo(-660, y - .8); c.lineTo(610, y - .8); c.stroke();
    for (let x = -640; x < 610; x += 74) { c.fillStyle = steelDark; c.fillRect(x, y - 3.4, 5, 7); }
  }
  c.restore();
  // Ribs and railing of the bulwark.
  for (let x = -872; x < 860; x += 24) for (const side of [-1, 1]) { const y = side * (borealisHalfWidth(x) - 19); if (Math.abs(y) < 20) continue; c.fillStyle = '#0d1518'; c.fillRect(x, y - 4, 4, 8); c.fillStyle = pale; c.fillRect(x, y - 4, 1.6, 8); }
  // Bow: V-shaped breakwater, winches, chains, anchors, jack staff.
  for (const side of [-1, 1]) shipBlock(c, [[640, side * 100], [652, side * 100], [712, 0], [698, 0]], 3, steel, light);
  for (const side of [-1, 1]) {
    const y = side * 38, end = side * (borealisHalfWidth(808) - 15); c.strokeStyle = '#0a1114'; c.lineWidth = 8; c.beginPath(); c.moveTo(752, y); c.lineTo(808, end); c.stroke(); c.strokeStyle = pale; c.lineWidth = 4.5; c.setLineDash([6, 4]); c.stroke(); c.setLineDash([]);
    const winch = tpRect(718, y - 15, 760, y + 15); tpShadow(c, winch, shadow, 12, '#050c1080'); shipBlock(c, winch, 4, steel, light);
    const drum = c.createLinearGradient(728, 0, 750, 0); drum.addColorStop(0, '#5f4720'); drum.addColorStop(.4, yellow); drum.addColorStop(1, '#3d2d14'); c.fillStyle = drum; c.fillRect(728, y - 11, 22, 22); c.strokeStyle = '#2c2010'; c.lineWidth = 1; for (let i = -9; i < 11; i += 3) { c.beginPath(); c.moveTo(728, y + i); c.lineTo(750, y + i); c.stroke(); }
    shipDisc(c, 808, end, 8, '#080c0e', pale, 2.5);
  }
  tpPoleShadow(c, 850, 0, shadow, 30, 4, '#050c1080'); shipDisc(c, 850, 0, 8, steel, line, 1.5); shipDisc(c, 850, 0, 3.4, pale);
  // Weapon foundations.
  for (const [, kind, x, y, r] of BOREALIS.parts) {
    if (kind === 'gun') { shipDisc(c, x, y, r + 13, '#071013a0'); shipDisc(c, x, y, r + 10, steelDark, line, 2); shipDisc(c, x, y, r + 6, steel, '#ffffff40', 1); shipDisc(c, x, y, r + 1, '#182227'); for (let i = 0; i < 28; i++) shipDisc(c, x + Math.cos(i / 28 * TAU) * (r + 8), y + Math.sin(i / 28 * TAU) * (r + 8), 1.5, pale); }
    else if (kind === 'hatch') {
      c.save(); c.translate(x * (1 - HATCH_SCALE), y * (1 - HATCH_SCALE)); c.scale(HATCH_SCALE, HATCH_SCALE);
      const rim = chamfer(x - 56, y - 56, x + 56, y + 56, 15); tpShadow(c, rim, shadow, 12, '#050c1080'); shipBlock(c, rim, 8, steel, light, steelDark);
      c.save(); c.beginPath(); chamfer(x - 48, y - 48, x + 48, y + 48, 12).forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.clip(); c.strokeStyle = yellow; c.lineWidth = 6; for (let i = -110; i < 120; i += 17) { c.beginPath(); c.moveTo(x + i - 50, y + 50); c.lineTo(x + i + 50, y - 50); c.stroke(); } c.restore();
      tpPoly(c, tpRect(x - 41, y - 41, x + 41, y + 41), '#0a0f12', line, 3);
      c.strokeStyle = '#33424a'; c.lineWidth = 2; for (const inset of [36, 29]) c.strokeRect(x - inset, y - inset, inset * 2, inset * 2); c.lineWidth = 1.4; for (let i = -24; i <= 24; i += 12) { c.beginPath(); c.moveTo(x + i, y - 41); c.lineTo(x + i, y - 29); c.moveTo(x + i, y + 29); c.lineTo(x + i, y + 41); c.stroke(); }
      c.restore();
    } else if (kind === 'flak' || kind === 'light') { tpShadow(c, octagon(x, y, r + 10), shadow, 14, '#050c1080'); shipBlock(c, octagon(x, y, r + 10), 6, steel, light, steelDark); }
    else if (kind === 'deck') {
      shipDisc(c, x, y, 86, tone('#273338', '#151312'), pale, 2); shipDisc(c, x, y, 72, tone('#34444a', '#1b1918'), tone('#f0f5f6', '#4b4743'), 4); shipDisc(c, x, y, 50, tone('#2c3a40', '#171515'), yellow, 3.5);
      c.strokeStyle = '#8b999e66'; c.lineWidth = 1; for (let i = -60; i <= 60; i += 12) { const h = Math.sqrt(4400 - i * i); c.beginPath(); c.moveTo(x + i, y - h); c.lineTo(x + i, y + h); c.stroke(); }
      c.fillStyle = tone('#f4f8f9', '#4b4743'); c.fillRect(x - 27, y - 30, 9, 60); c.fillRect(x + 18, y - 30, 9, 60); c.fillRect(x - 20, y - 5, 40, 10);
    } else {
      tpShadow(c, octagon(x, y, r + 17), shadow, 16, '#050c1080'); shipBlock(c, octagon(x, y, r + 17), 8, steel, light, steelDark);
      c.strokeStyle = yellow; c.lineWidth = 5; c.setLineDash([11, 9]); c.beginPath(); c.arc(x, y, r + 5, 0, TAU); c.stroke(); c.setLineDash([]); shipDisc(c, x, y, r + 1, '#090d0f', line, 2);
      // Fat exhaust ducts run from the engine to the funnels.
      for (const side of [-1, 1]) for (const [width, color] of [[17, '#0a1114'], [13, tone('#6d5148', '#2b2523')], [4, tone('#b08a78', '#3b3330')]]) { c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 52, y + side * 34); c.quadraticCurveTo(x + 74, y + side * 45, x + 92, y + side * 45); c.stroke(); } c.lineCap = 'butt';
    }
  }
  // Cargo hold and deck crane between the aft hatch and the engine.
  const hold = chamfer(-414, -86, -284, 18, 8); tpShadow(c, hold, shadow, 10, '#050c1080'); shipBlock(c, hold, 5, steel, light, tone('#4c5b61', '#252220'));
  for (let i = 0; i < 4; i++) shipBlock(c, tpRect(-406 + i * 29, -78, -380 + i * 29, 10), 3, tone('#5b7274', '#2b2726'), light);
  tpShadow(c, tpRect(-400, -70, -292, -60), shadow, 34, '#050c1060'); shipDisc(c, -392, -65, 17, steelDark, line, 2); shipBlock(c, octagon(-392, -65, 13), 4, tone('#e0ac35', '#40331b'), light);
  c.strokeStyle = '#1b1408'; c.lineWidth = 3; c.strokeRect(-384, -71, 98, 12); c.strokeStyle = yellow; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 7; i++) { c.moveTo(-384 + i * 14, i % 2 ? -71 : -59); c.lineTo(-370 + i * 14, i % 2 ? -59 : -71); } c.stroke(); c.strokeRect(-384, -71, 98, 12);
  // Containers, lifeboats in their davits, mushroom vents, hose reels.
  for (const [x, y, color] of [[-700, -98, '#a24a35'], [-656, -98, '#3d6f8a'], [-540, -112, '#3d6f8a'], [-700, 98, '#c2953a'], [500, 96, '#4f7a55'], [500, -96, '#a24a35'], [456, -96, '#c2953a']]) {
    const box = tpRect(x - 20, y - 12, x + 20, y + 12); tpShadow(c, box, shadow, 15, '#050c1080'); shipBlock(c, box, 2.5, charred ? '#2a2422' : color, light); c.fillStyle = '#00000038'; for (let i = -15; i < 17; i += 5) c.fillRect(x + i, y - 9, 1.6, 18); c.fillStyle = '#ffffff28'; for (let i = -13; i < 17; i += 5) c.fillRect(x + i, y - 9, 1, 18);
    c.fillStyle = snow; c.globalAlpha = .85; c.beginPath(); c.ellipse(x - 7, y - 5, 10, 4, .1, 0, TAU); c.fill(); c.globalAlpha = 1;
  }
  for (const x of [-262, -204, -146, -46]) {
    c.fillStyle = steelDark; c.fillRect(x - 17, -132, 4, 22); c.fillRect(x + 13, -132, 4, 22); c.save(); c.translate(x, -121); c.save(); c.translate(shadow[0], shadow[1]); c.beginPath(); c.ellipse(0, 0, 26, 9, 0, 0, TAU); c.fillStyle = '#050c1070'; c.fill(); c.restore();
    const shell = c.createLinearGradient(0, -9, 0, 9); shell.addColorStop(0, tone('#ffa05c', '#4a3328')); shell.addColorStop(.5, tone('#e0602a', '#33221b')); shell.addColorStop(1, tone('#8a3315', '#1c1310')); c.beginPath(); c.moveTo(-26, 0); c.quadraticCurveTo(-18, -10, 10, -9); c.quadraticCurveTo(24, -7, 28, 0); c.quadraticCurveTo(24, 7, 10, 9); c.quadraticCurveTo(-18, 10, -26, 0); c.fillStyle = shell; c.fill(); c.strokeStyle = line; c.lineWidth = 1.3; c.stroke();
    c.fillStyle = tone('#fff4e2', '#4a403a'); c.fillRect(-15, -1.6, 30, 3.2); c.fillStyle = '#142027'; c.fillRect(12, -4.5, 5, 9); c.restore();
  }
  for (const [x, y] of [[-560, 100], [-440, 92], [-250, 72], [-60, 100], [250, -112], [330, 112], [430, 84], [610, -80], [610, 80], [675, -60], [675, 60]]) { tpPoleShadow(c, x, y, shadow, 9, 9, '#050c1070'); shipDisc(c, x, y, 6.5, steelDark, line, 1); shipDisc(c, x + light[0], y + light[1], 4.8, pale); shipDisc(c, x, y, 2, steelDark); }
  // Twin radomes and whip antennas before the bridge.
  for (const [x, y, r] of [[288, -56, 28], [262, 6, 15]]) { tpShadow(c, octagon(x, y, r), shadow, 24, '#050c1080'); shipDisc(c, x, y, r + 4, steelDark, line, 2); const ball = c.createRadialGradient(x + light[0] * r * .45, y + light[1] * r * .45, 1, x, y, r); ball.addColorStop(0, tone('#ffffff', '#5a5350')); ball.addColorStop(.5, tone('#d5dfe3', '#3f3a38')); ball.addColorStop(1, tone('#6d7f88', '#1f1c1b')); shipDisc(c, x, y, r, ball); c.strokeStyle = '#4b5c6450'; c.lineWidth = 1; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(x, y, r, r * (.25 + i * .3), i * 1.05, 0, TAU); c.stroke(); } }
  // Superstructure: four stepped tiers with a winged bridge.
  const tiers = [
    [chamfer(-36, -102, 226, 84, 16), 30, '#8b9aa0', '#5f7074'], [chamfer(-6, -84, 214, 68, 14), 24, '#dbe2e4', '#9aa9ae'],
    [[[92, -96], [150, -96], [186, -74], [194, -7], [186, 60], [150, 80], [92, 80], [84, 60], [84, -76]], 26, '#eef3f4', '#b9c5c9'], [chamfer(98, -44, 166, 30, 11), 20, '#f3f7f8', '#cfd9dc']
  ];
  tiers.forEach(([shape, height, wall, roof], i) => {
    tpShadow(c, shape, shadow, height, '#040a0e88'); const top = shipBlock(c, shape, 7, tone(wall, '#3b3633'), light, tone(roof, '#2b2726'));
    c.save(); c.beginPath(); top.forEach(([x, y], j) => j ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.clip(); const [x0, x1] = [Math.min(...top.map(q => q[0])), Math.max(...top.map(q => q[0]))];
    if (i === 1) { c.fillStyle = red; c.fillRect(x0, -90, 13, 170); c.fillStyle = pale; c.fillRect(x0 + 13, -90, 3, 170); }
    if (i === 2) { c.fillStyle = red; c.fillRect(88, -100, 9, 190); }
    c.strokeStyle = '#1a252a38'; c.lineWidth = 1; for (let x = x0 + 18; x < x1; x += 22) { c.beginPath(); c.moveTo(x, -110); c.lineTo(x, 95); c.stroke(); }
    c.fillStyle = snow; for (let j = 0; j < 7; j++) { c.globalAlpha = .8; c.beginPath(); c.ellipse(x0 + random() * (x1 - x0), Math.min(...top.map(q => q[1])) + random() * 11, 12 + random() * 17, 3 + random() * 5, 0, 0, TAU); c.fill(); } c.restore(); c.globalAlpha = 1;
  });
  // Raked bridge windows wrap around the forward face.
  const windows = [[151, -92], [181, -73], [189, -7], [181, 58], [151, 76]]; c.strokeStyle = '#081116'; c.lineWidth = 8; c.lineJoin = 'round'; c.beginPath(); windows.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
  for (const [x, y, w, h] of [[14, -66, 30, 20], [14, 36, 34, 20], [54, -62, 22, 16], [54, 34, 20, 18], [-28, -88, 16, 34], [-28, 40, 16, 28], [202, -60, 14, 36], [202, 14, 14, 34]]) { const box = tpRect(x, y, x + w, y + h); tpShadow(c, box, shadow, 9, '#050c1070'); shipBlock(c, box, 2.5, steel, light, steelDark); c.fillStyle = steel; for (let i = 5; i < h - 4; i += 4) c.fillRect(x + 5, y + i, w - 10, 1.6); }
  // Satellite dish and the funnels with their company band.
  tpPoleShadow(c, 44, -8, shadow, 18, 12, '#050c1070'); shipDisc(c, 44, -8, 17, pale, line, 1.5); shipDisc(c, 44 + light[0] * -3, -8 - light[1] * 3, 12, tone('#8d9ca2', '#2c2826')); c.strokeStyle = line; c.lineWidth = 2; c.beginPath(); c.moveTo(34, -18); c.lineTo(46, -6); c.lineTo(54, 2); c.stroke(); shipDisc(c, 46, -6, 3.5, red);
  for (const y of [-45, 45]) {
    const stack = octagon(-90, y, 33); tpShadow(c, stack, shadow, 44, '#040a0e90'); shipBlock(c, stack, 6, red, light, pale); shipDisc(c, -90, y, 23, red, line, 1.5); shipDisc(c, -90, y, 18, '#050606', '#3b2a22', 3); c.strokeStyle = '#4a4441'; c.lineWidth = 2.5; for (let i = -9; i <= 9; i += 9) { c.beginPath(); c.moveTo(-90 + i, y - Math.sqrt(289 - i * i)); c.lineTo(-90 + i, y + Math.sqrt(289 - i * i)); c.stroke(); }
  }
  const casing = chamfer(-106, -16, -74, 16, 5); tpShadow(c, casing, shadow, 10, '#050c1070'); shipBlock(c, casing, 3, steel, light, steelDark); c.fillStyle = steel; for (let y = -9; y < 11; y += 5) c.fillRect(-100, y, 20, 2);
  // Name along the landward deck, readable from the shore.
  c.save(); c.font = 'bold 30px "Arial Narrow", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; [...'BOREALIS'].forEach((letter, i) => { c.fillStyle = '#071013b0'; c.fillText(letter, -218 + i * 38 + 1.5, 123.5); c.fillStyle = tone('#ffffff', '#4b4643'); c.fillText(letter, -218 + i * 38, 122); }); c.restore();
  for (const x of BOREALIS.broadside.ports) for (const side of [-1, 1]) { const y = side * (borealisHalfWidth(x) - 8); shipBlock(c, tpRect(x - 15, y - 9, x + 15, y + 9), 3, steel, light, '#07090a'); }
  // Drifts pile up along the bulwark and thicken into ice at the bow.
  c.save(); path(16); c.clip();
  for (const side of [-1, 1]) for (const [layer, color] of [[0, '#1c3a4680'], [1, tone('#b9d2de', '#38332f')], [2, snow]]) {
    const seedShift = side * 3.7, edge = [], inner = [];
    for (let x = -890; x <= 892; x += 6) {
      const bow = clamp((x - 470) / 330, 0, 1), named = side > 0 && x > -260 && x < 90 ? 0 : 1, wave = Math.sin(x * .021 + seedShift) * .55 + Math.sin(x * .053 + seedShift * 2) * .3 + Math.sin(x * .13 + seedShift) * .15;
      const depth = Math.max(0, (wave + .1) * 11 * named * (side < 0 ? 1.25 : 1) + bow * (22 + wave * 13)) * (layer === 2 ? .72 : 1), width = borealisHalfWidth(x);
      edge.push([x, side * width]); inner.push([x + (layer ? 0 : 2), side * Math.max(0, width - 17 - depth - (layer ? 0 : 3))]);
    }
    c.beginPath(); edge.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); inner.reverse().forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fillStyle = color; c.fill();
  }
  c.fillStyle = '#ffffff'; for (let i = 0; i < 160; i++) { const x = 480 + random() * 390, side = i % 2 ? 1 : -1; c.globalAlpha = .25 + random() * .5; c.fillRect(x, side * Math.max(0, borealisHalfWidth(x) - 20 - random() * 62), 1.5 + random() * 2, 1.5); } c.globalAlpha = 1;
  c.restore();
  if (charred) for (let i = 0; i < 60; i++) { c.fillStyle = i % 4 ? '#07060690' : '#7a341444'; c.beginPath(); c.ellipse(-840 + random() * 1600, (random() - .5) * 230, 14 + random() * 44, 8 + random() * 24, random() * 3, 0, TAU); c.fill(); }
}

const blitShip = (c, sprite) => c.drawImage(sprite, -SHIP_SPRITE.halfWidth, -SHIP_SPRITE.halfHeight, SHIP_SPRITE.halfWidth * 2, SHIP_SPRITE.halfHeight * 2);

function shipGlow(renderer, c, x, y, size, alpha) {
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= clamp(alpha, 0, 1); c.drawImage(renderer.playerGlowTexture(), x - size, y - size, size * 2, size * 2); c.restore();
}

// Beams lie on the ground below the ship; the pool turns amber while it holds the helicopter.
export function drawBorealisLights(renderer, c, e, t) {
  if (e.health <= 0) return;
  const beam = renderer.spotlightTexture();
  for (const light of e.shipParts) {
    if (light.kind !== 'light' || light.disabled) continue;
    const { x, y } = light.lock, dx = light.spotX - x, dy = light.spotY - y, length = Math.max(1, Math.hypot(dx, dy)), reach = length + 70, width = clamp(reach * .13, 45, 95);
    c.save(); c.translate(x, y); c.rotate(Math.atan2(dy, dx));
    if (renderer.settings.effects) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .1; c.drawImage(beam, 0, -width * 1.25, reach, width * 2.5); c.restore(); }
    c.globalAlpha = .34; c.drawImage(beam, 0, -width, reach, width * 2); c.restore();
    const radius = BOREALIS.light.catchRadius + 14, color = light.tracking ? '#ff9f4a' : '#fff2bd', pool = c.createRadialGradient(light.spotX, light.spotY, 0, light.spotX, light.spotY, radius);
    pool.addColorStop(0, `${color}a0`); pool.addColorStop(.7, `${color}58`); pool.addColorStop(1, `${color}00`);
    c.fillStyle = pool; c.fillRect(light.spotX - radius, light.spotY - radius, radius * 2, radius * 2);
    if (light.tracking) { c.save(); c.strokeStyle = '#ff7a3a'; c.globalAlpha = .65 + .3 * Math.sin(t * 9); c.lineWidth = 2; c.setLineDash([12, 9]); c.beginPath(); c.arc(light.spotX, light.spotY, radius - 8, 0, TAU); c.stroke(); c.restore(); }
  }
}

function drawShipWater(c, e, t, shadow) {
  c.save(); c.translate(shadow[0] * 1.6, shadow[1] * 1.6); tpPoly(c, shipOutline(0), '#04141c70'); c.restore();
  const speed = Math.abs(e.vx || 0), direction = Math.sign(e.vx) || 1, moving = clamp(speed / 50, 0, 1);
  for (let i = 0; i < 2; i++) {
    const pulse = (t * .3 + i / 2) % 1; c.globalAlpha = Math.sin(pulse * Math.PI) * (.3 + .35 * moving);
    tpPoly(c, shipOutline(-4 - pulse * (12 + 10 * moving)), null, '#dff1f5', 3);
  }
  if (moving > .05) {
    const front = direction * 890, back = -direction * 890; c.lineCap = 'round'; c.strokeStyle = '#e4f4f7';
    for (let i = 0; i < 5; i++) for (const side of [-1, 1]) {
      const pulse = (t * .55 + i / 5) % 1; c.globalAlpha = moving * (1 - pulse) * .6; c.lineWidth = 7 * (1 - pulse) + 1.5;
      c.beginPath(); c.moveTo(front + direction * (14 - pulse * 60), side * (16 + pulse * 90)); c.quadraticCurveTo(front - direction * (90 + pulse * 140), side * (110 + pulse * 75), front - direction * (230 + pulse * 220), side * (170 + pulse * 46)); c.stroke();
      c.globalAlpha = moving * (1 - pulse) * .45; c.beginPath(); c.ellipse(back - direction * (20 + pulse * 230), side * (30 + pulse * 42) + Math.sin(i * 4 + t) * 6, 34 + pulse * 30, 7 + pulse * 9, 0, 0, TAU); c.stroke();
    }
  }
  c.globalAlpha = 1;
}

// Frozen in: shelf ice grips the hull, chains and lines hold it. All of it lets go when the ship breaks loose.
function drawShipMoorings(c, e, t, reduced) {
  const loose = e.shipPhase > 1 ? 1 - clamp(e.breakTimer / BOREALIS.sail.delay, 0, 1) : 0;
  if (loose >= 1) return;
  const random = seededRandom(8811), anchored = (e.anchorX ?? e.x) - e.x;
  c.save(); c.translate(anchored, 0); c.globalAlpha = 1 - loose;
  for (let x = -880; x < 900; x += 40) for (const side of [-1, 1]) {
    const size = 15 + random() * 17, turn = random() * TAU, px = x + random() * 16, py = side * (borealisHalfWidth(clamp(px, -895, 895)) + 6 + random() * 9 + loose * 34);
    const plate = Array.from({ length: 7 }, (_, i) => { const a = turn + i / 7 * TAU, r = size * (.75 + random() * .4); return [px + Math.cos(a) * r * 1.3, py + Math.sin(a) * r * .75]; });
    tpPoly(c, plate.map(([a, b]) => [a + 2, b + 4]), '#0a273577'); tpPoly(c, plate, random() < .5 ? '#cfe0e8' : '#bfd4de', '#f3fafc', 1.2);
  }
  if (e.shipPhase === 1) {
    const sway = reduced ? 0 : Math.sin(t * .9) * 4; c.lineCap = 'round';
    for (const side of [-1, 1]) {
      const y = side * (borealisHalfWidth(806) - 6); c.strokeStyle = '#0d1518'; c.lineWidth = 7; c.beginPath(); c.moveTo(806, y); c.quadraticCurveTo(870, side * 118 + sway, 950, side * 142); c.stroke();
      c.strokeStyle = '#8d989c'; c.lineWidth = 4; c.setLineDash([7, 5]); c.stroke(); c.setLineDash([]);
    }
    for (const x of MOORINGS) for (const lean of [-38, 38]) { c.strokeStyle = '#10171a'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, 140); c.quadraticCurveTo(x + lean * .7, 184 + sway * .6, x + lean, BOREALIS.offshore + 14); c.stroke(); c.strokeStyle = '#c3b58c'; c.lineWidth = 2; c.stroke(); }
  }
  c.restore();
}

function drawCrater(renderer, c, e, part, t) {
  const { x, y, radius: r } = part, seed = seededRandom(Math.round(x + 4000)), alpha = c.globalAlpha, lean = seed() * TAU, at = (a, k) => [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k];
  const soot = c.createRadialGradient(x, y, r * .5, x, y, r * 1.9); soot.addColorStop(0, '#050404f0'); soot.addColorStop(.6, '#070505a0'); soot.addColorStop(1, '#07050500'); c.fillStyle = soot; c.fillRect(x - r * 1.9, y - r * 1.9, r * 3.8, r * 3.8);
  // Torn hole with the lower deck smouldering off-center inside it.
  const hole = Array.from({ length: 17 }, (_, i) => at(i / 17 * TAU, .72 + seed() * .42)), hx = x + Math.cos(lean) * r * .25, hy = y + Math.sin(lean) * r * .25, heat = c.createRadialGradient(hx, hy, 1, hx, hy, r * .95);
  heat.addColorStop(0, '#ff9a3c'); heat.addColorStop(.22, '#9a2f12'); heat.addColorStop(.55, '#260d08'); heat.addColorStop(1, '#080606'); tpPoly(c, hole, heat, '#8a7d74', 2);
  c.save(); c.beginPath(); hole.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.clip(); c.translate(x, y); c.rotate(lean);
  for (const [offset, tilt] of [[-.5, .12], [.1, -.2], [.62, .3]]) { c.save(); c.rotate(tilt); c.fillStyle = '#0a0707'; c.fillRect(-r * 1.2, offset * r, r * 2.4, 5); c.fillStyle = '#6e4a3a80'; c.fillRect(-r * 1.2, offset * r, r * 2.4, 1.2); c.restore(); } c.restore();
  // A few bent plates and loose wreckage, unevenly spread.
  let a = lean; for (let i = 0; i < 6; i++) { a += .5 + seed() * 1.1; const w = .13 + seed() * .24, k = .82 + seed() * .16, reach = 1.08 + seed() * .3, skew = (seed() - .5) * .3; tpPoly(c, [at(a - w, k), at(a - w * .7 + skew, reach), at(a + w * .6 + skew, reach - seed() * .16), at(a + w, k)], i % 2 ? '#3c3835' : '#5d5752', '#0b0909', 1.3); c.strokeStyle = '#ff7a34a0'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(...at(a - w, k)); c.lineTo(...at(a + w, k)); c.stroke(); }
  for (let i = 0; i < 9; i++) { const [px, py] = at(seed() * TAU, .9 + seed() * .75); c.save(); c.translate(px, py); c.rotate(seed() * TAU); c.fillStyle = i % 3 ? '#1d1a19' : '#77706a'; c.fillRect(-4, -1.5, 5 + seed() * 6, 3); c.restore(); }
  if (renderer.settings.effects) shipGlow(renderer, c, hx, hy, r * 1.5, .5 + .12 * Math.sin(t * 6 + x));
  c.globalAlpha = alpha; renderer.objectFire(c, { x: hx, y: hy, angle: 0, seed: Math.abs(x) % 7 }, { level: .9, points: [{ x: 0, y: 1, strength: 1 }, { x: -8 + seed() * 5, y: 9, strength: .5 }] }, t, r / 27); c.globalAlpha = alpha;
}

function drawShipGun(renderer, c, part, shadow, light) {
  const recoil = (part.recoil || 0) ** 2 * 17, sun = turnedLight(light, part.aim), local = turnedLight(shadow, part.aim), house = [[-46, -24], [-32, -40], [12, -41], [38, -24], [42, -8], [42, 8], [38, 24], [12, 41], [-32, 40], [-46, 24]];
  c.save(); c.translate(part.x, part.y); c.rotate(part.aim);
  tpShadow(c, house, local, 26, '#040a0ea0'); for (const y of [-16, 16]) tpLiftedShadow(c, tpRect(30, y - 6, 92, y + 6), local, 18, '#040a0e80');
  for (const y of [-16, 16]) {
    c.save(); c.translate(-recoil, y); const metal = c.createLinearGradient(0, -7, 0, 7), lit = sun[1] < 0; metal.addColorStop(lit ? 0 : 1, '#e2eaed'); metal.addColorStop(.45, '#7d8c93'); metal.addColorStop(lit ? 1 : 0, '#1b2428');
    tpPoly(c, tpRect(28, -8, 48, 8), '#2b2422', '#0b1012', 1.4); c.strokeStyle = '#51453f'; c.lineWidth = 1.4; for (let x = 32; x < 48; x += 4) { c.beginPath(); c.moveTo(x, -7); c.lineTo(x, 7); c.stroke(); }
    tpPoly(c, tpRect(44, -5, 90, 5), metal, '#0b1012', 1.2); tpPoly(c, tpRect(58, -6.6, 68, 6.6), metal, '#0b1012', 1); tpPoly(c, [[82, -6], [94, -7.8], [94, 7.8], [82, 6]], metal, '#0b1012', 1.3); c.fillStyle = '#07090a'; c.fillRect(85, -7, 2, 14); c.fillRect(89, -7, 2, 14);
    if (part.recoil > .05) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(.8, part.recoil); c.fillStyle = '#ff5a1e'; c.fillRect(74, -5, 20, 10); c.restore(); } c.restore();
  }
  const roof = shipBlock(c, house, 11, '#8798a0', sun, '#9fafb6'); c.strokeStyle = '#25323880'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-6, roof[1][1]); c.lineTo(-6, roof[8][1]); c.moveTo(-34, 0); c.lineTo(30, 0); c.stroke();
  c.fillStyle = '#c8452c'; c.fillRect(6, -29, 8, 58); c.fillStyle = '#f2f6f7'; c.fillRect(15, -28, 2.5, 56);
  for (const side of [-1, 1]) { shipBlock(c, tpRect(-24, side * 38 - 6, -8, side * 38 + 6), 2, '#5d6d74', sun); c.fillStyle = '#ff9b52'; c.fillRect(-10, side * 38 - 3, 3, 6); }
  shipBlock(c, octagon(-18, -12, 10), 3, '#6b7b82', sun); shipDisc(c, -18, -12, 3, '#cbd6da'); shipBlock(c, tpRect(-30, 7, -10, 21), 2.5, '#5d6d74', sun); c.fillStyle = '#1b262b'; for (let x = -27; x < -12; x += 4) c.fillRect(x, 10, 2, 8);
  for (const [x, y] of [[-36, -21], [-36, 21], [22, -23], [22, 23], [31, 0]]) shipDisc(c, x, y, 1.6, '#28343a');
  c.fillStyle = '#f3f9fbd8'; c.beginPath(); c.ellipse(-34, -4, 6, 14, .1, 0, TAU); c.fill(); c.beginPath(); c.ellipse(-3, -26, 9, 4, 0, 0, TAU); c.fill();
  if (part.muzzle > 0) for (const y of [-16, 16]) { c.save(); c.translate(0, y); renderer.scaledMuzzleFire(c, part.muzzle, 94, 3.3, WEAPON_MUZZLE_TIME); shipGlow(renderer, c, 116, 0, 125, part.muzzle / WEAPON_MUZZLE_TIME); c.restore(); }
  c.restore();
}

function drawShipFlak(renderer, c, part, shadow, light) {
  const sun = turnedLight(light, part.aim), local = turnedLight(shadow, part.aim), body = [[-19, -10], [-10, -19], [9, -18], [17, -8], [17, 8], [9, 18], [-10, 19], [-19, 10]];
  c.save(); c.translate(part.x, part.y); c.rotate(part.aim); tpShadow(c, body, local, 20, '#040a0ea0'); tpLiftedShadow(c, tpRect(12, -9, 40, 9), local, 15, '#040a0e80');
  for (const y of [-6, 6]) { tpPoly(c, tpRect(12, y - 3.6, 37, y + 3.6), '#3d4a50', '#0a1012', 1); c.fillStyle = '#c4d0d4'; c.fillRect(14, y - 2.4, 22, 1.2); c.fillStyle = '#0c1214'; c.fillRect(14, y + .8, 22, 1.2); for (const x of [20, 28, 35]) tpPoly(c, tpRect(x, y - 4.4, x + 3, y + 4.4), '#6d7d84', '#0a1012', .8); }
  shipBlock(c, body, 6, '#8798a0', sun, '#a9b8be'); for (const side of [-1, 1]) shipBlock(c, tpRect(-9, side * 17 - 4, 8, side * 17 + 4), 1.8, '#5d6d74', sun);
  const dome = c.createRadialGradient(-6 + sun[0] * 4, sun[1] * 4, 1, -6, 0, 10); dome.addColorStop(0, '#ffffff'); dome.addColorStop(.6, '#d3dee2'); dome.addColorStop(1, '#74868e'); shipDisc(c, -6, 0, 10, dome, '#1b262b', 1.2); c.fillStyle = '#c8452c'; c.fillRect(6, -10, 3.5, 20); shipDisc(c, 0, 0, 2.6, part.rounds > 0 ? '#ff5533' : '#ff9d5c'); shipGlow(renderer, c, 0, 0, 12, .7);
  if (part.muzzle > 0) { c.save(); c.translate(0, part.rounds % 2 ? 6 : -6); renderer.scaledMuzzleFire(c, part.muzzle, 39, 1.2, WEAPON_MUZZLE_TIME); shipGlow(renderer, c, 46, 0, 36, part.muzzle / WEAPON_MUZZLE_TIME); c.restore(); }
  c.restore();
}

// Armored pyramid lid; its four petals fold outward, then the missile trucks' three-tube rack rises and turns to the target.
function drawShipHatch(renderer, c, part, t, shadow, light) {
  const { x, y, door = 0 } = part, size = 41, lift = clamp(door * 1.6 - .6, 0, 1), corners = [[-size, -size], [size, -size], [size, size], [-size, size]], turn = door * 2.5, fold = Math.cos(turn), rise = Math.sin(turn);
  c.save(); c.translate(x, y); c.save(); c.scale(HATCH_SCALE, HATCH_SCALE);
  if (door > 0) {
    const pit = c.createRadialGradient(0, 0, 4, 0, 0, 56); pit.addColorStop(0, `rgba(255,96,36,${.75 * door})`); pit.addColorStop(1, 'rgba(90,14,6,0)'); c.fillStyle = pit; c.fillRect(-size, -size, size * 2, size * 2);
  }
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 4], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = mx / size, ny = my / size, reach = fold < 0 ? .72 : 1, tip = [mx * (1 - fold * reach), my * (1 - fold * reach)], outside = fold > 0;
    if (door > .05) { const d = rise * 1.6 + .5; tpPoly(c, [a, b, tip].map(([px, py]) => [px + shadow[0] * d, py + shadow[1] * d]), '#040a0e80'); }
    const facing = nx * light[0] + ny * light[1], face = shipTone(outside ? '#7f9098' : '#4d5a60', (outside ? facing : -facing) * .34 + rise * .1); tpPoly(c, [a, b, tip], face, '#0a1114', 2);
    const inset = k => { const cx = (a[0] + b[0] + tip[0]) / 3, cy = (a[1] + b[1] + tip[1]) / 3; return [a, b, tip].map(([px, py]) => [cx + (px - cx) * k, cy + (py - cy) * k]); };
    tpPoly(c, inset(.68), outside ? null : '#343f44', outside ? '#ffffff3c' : '#ff7a3a80', 1.4); if (outside) tpPoly(c, inset(.4), '#c8452c', '#0a111480', 1);
    // Hinges on the rim.
    for (const k of [.22, .78]) shipDisc(c, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 3.4, '#c3ced2', '#0a1114', 1.2);
  });
  if (door <= 0) { shipBlock(c, octagon(0, 0, 11), 3, '#5b6b72', light); shipDisc(c, 0, 0, 3.6, '#ff6a3a'); shipGlow(renderer, c, 0, 0, 14, .4 + .2 * Math.sin(t * 2)); }
  c.restore();
  if (lift > 0) {
    const fired = part.salvo || 0, scale = BOREALIS.hatch.rackScale * (.8 + lift * .2);
    c.save(); c.rotate(part.aim); c.scale(scale, scale); c.globalAlpha = Math.min(1, lift * 2);
    tpShadow(c, tpRect(-25, -13, 29, 13), turnedLight(shadow, part.aim), 4 + 9 * lift, '#040a0ea0');
    renderer.rocketGun(c, { angle: 0, turret: 0, health: 1, cooldown: 0, tubesFired: fired }, false, false);
    if (part.muzzle > 0) {
      const power = part.muzzle / LAUNCHER_IGNITION_TIME; c.translate(0, (fired - 2) * 6); renderer.launcherIgnition(c, part.muzzle);
      shipGlow(renderer, c, 36, 0, 34, power); shipGlow(renderer, c, -28, 0, 22, power);
    } else if (fired < BOREALIS.hatch.missiles) shipGlow(renderer, c, 31, (fired - 1) * 6, 11, .5 + .3 * Math.sin(t * 16));
    c.restore();
  }
  c.restore();
  // Warning lamps on the rim.
  const alarm = door > 0 ? .5 + .5 * Math.sin(t * 13) : .25;
  for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { shipDisc(c, x + dx * 47.5 * HATCH_SCALE, y + dy * 47.5 * HATCH_SCALE, 3.2, door > 0 ? '#ff5a35' : '#a4402c'); shipGlow(renderer, c, x + dx * 47.5 * HATCH_SCALE, y + dy * 47.5 * HATCH_SCALE, 20, alarm); }
}

function drawShipEngine(renderer, c, e, part, t, light) {
  const { x, y, radius: r } = part, at = (a, k) => [x + Math.cos(a) * k, y + Math.sin(a) * k];
  if (e.shipPhase < 3) {
    const heat = .55 + .2 * Math.sin(t * 2.2); shipDisc(c, x, y, r, '#c2451c'); shipGlow(renderer, c, x, y, r * 1.35, heat);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + .035, b = (i + 1) / 8 * TAU - .035, mid = (a + b) / 2, shade = Math.cos(mid) * light[0] + Math.sin(mid) * light[1];
      tpPoly(c, [at(a, 17), at(a, r - 1), at(mid, r + 2), at(b, r - 1), at(b, 17)], shipTone('#7d8d94', shade * .4 - .05), '#0a1114', 1.8); tpPoly(c, [at(a + .1, 25), at(a + .07, r - 9), at(b - .07, r - 9), at(b - .1, 25)], shipTone('#93a3aa', shade * .3), '#ffffff30', 1);
      c.strokeStyle = '#141d21'; c.lineWidth = 2.6; for (const k of [31, 37]) { c.beginPath(); c.arc(x, y, k, a + .17, b - .17); c.stroke(); } shipDisc(c, ...at(mid, r - 7), 2.4, '#dce5e8', '#141d21', 1);
    }
    shipBlock(c, octagon(x, y, 18), 5, '#c8452c', light); shipDisc(c, x, y, 6, '#ffcf82', '#3a130b', 1.6); shipGlow(renderer, c, x, y, 24, .7); return;
  }
  const pulse = .75 + .25 * Math.sin(t * 7), core = c.createRadialGradient(x, y, 2, x, y, r); core.addColorStop(0, '#fffdf0'); core.addColorStop(.22, '#ffd36a'); core.addColorStop(.55, '#ee5a1c'); core.addColorStop(1, '#4a1409'); shipDisc(c, x, y, r + 1, core);
  c.save(); c.translate(x, y); c.rotate(t * 1.9); for (let i = 0; i < 9; i++) { c.rotate(TAU / 9); tpPoly(c, [[12, -3], [r - 10, -9], [r - 7, 3], [12, 4]], '#1a0f0cd0', '#ff9a4a90', 1); } c.restore(); shipDisc(c, x, y, 11, '#fff7d6', '#7a2410', 3); c.strokeStyle = '#1a1312'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, r - 4, 0, TAU); c.stroke();
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .2, k = r * (1 + (i * 7 % 5) * .07), shade = Math.cos(a) * light[0] + Math.sin(a) * light[1]; tpPoly(c, [at(a - .27, k), at(a - .05, r * .76), at(a + .24, k * 1.02), at(a + .1, k * 1.24)], shipTone('#66757c', shade * .4), '#0d1214', 1.5); c.strokeStyle = '#ffa04ac0'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(...at(a - .27, k)); c.lineTo(...at(a - .05, r * .76)); c.lineTo(...at(a + .24, k * 1.02)); c.stroke(); }
  shipGlow(renderer, c, x, y, r * 2.8, .85 * pulse); shipGlow(renderer, c, x, y, r * 1.2, .75);
  renderer.objectFire(c, { x, y, angle: 0, seed: 3 }, { level: .9, points: [{ x: -28, y: -12, strength: 1 }, { x: 24, y: 16, strength: .9 }, { x: 4, y: -26, strength: .7 }] }, t, 1.8);
}

function drawShipParts(renderer, c, e, t, reduced, shadow, light) {
  for (const part of e.shipParts) {
    if (part.kind === 'engine') drawShipEngine(renderer, c, e, part, t, light);
    else if (part.disabled) drawCrater(renderer, c, e, part, t);
    else if (part.kind === 'gun') drawShipGun(renderer, c, part, shadow, light);
    else if (part.kind === 'flak') drawShipFlak(renderer, c, part, shadow, light);
    else if (part.kind === 'hatch') drawShipHatch(renderer, c, part, t, shadow, light);
    else if (part.kind === 'light') {
      const sun = turnedLight(light, part.aim), color = part.tracking ? '#ffab52' : '#fffbe4';
      c.save(); c.translate(part.x, part.y); c.rotate(part.aim); tpShadow(c, tpRect(-15, -16, 16, 16), turnedLight(shadow, part.aim), 16, '#040a0ea0');
      for (const side of [-1, 1]) shipBlock(c, tpRect(-9, side * 18 - 4, 9, side * 18 + 4), 1.6, '#5d6d74', sun);
      shipBlock(c, [[-19, -8], [-12, -14], [11, -16], [17, -16], [17, 16], [11, 16], [-12, 14], [-19, 8]], 4, '#8798a0', sun); c.fillStyle = '#1b262b'; for (let x = -11; x < 5; x += 4) c.fillRect(x, -8, 2, 16);
      c.fillStyle = '#0d1518'; c.fillRect(12, -16, 7, 32); c.fillStyle = color; c.fillRect(14, -14, 5, 28); shipGlow(renderer, c, 19, 0, 60, 1); shipGlow(renderer, c, 19, 0, 24, 1); c.restore();
    } else {
      const spin = reduced ? 0 : t * 16, warm = clamp(1 - part.cooldown / 1.6, 0, 1);
      c.save(); c.translate(part.x, part.y); tpShadow(c, octagon(0, 0, 15), shadow, 6, '#0a141a70');
      for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, px = Math.cos(a) * 24, py = Math.sin(a) * 24; c.strokeStyle = '#1c2529'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(px, py); c.stroke(); shipDisc(c, px, py, 9, '#1c252955', '#aebcc2', 1.2); if (warm) { c.strokeStyle = '#d6e5ea88'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(px - Math.cos(spin + i) * 8, py - Math.sin(spin + i) * 8); c.lineTo(px + Math.cos(spin + i) * 8, py + Math.sin(spin + i) * 8); c.stroke(); } }
      tpPoly(c, octagon(0, 0, 13), '#4c5c64', '#10181c', 1.4); shipDisc(c, 0, 0, 6, '#5cc6f2', '#d9f5ff', 1.4);
      if (warm) { c.globalAlpha = warm * .6; shipDisc(c, 0, 0, 16, '#8fd8ff55', '#bfeaff', 2); } c.restore();
    }
    if (part.flash > 0) { c.save(); c.globalAlpha = clamp(part.flash * 5, 0, .6); shipDisc(c, part.x, part.y, part.radius, '#fff6c4'); c.restore(); }
  }
}

function drawShipDeckLights(renderer, c, e, t, reduced) {
  // Lit bridge windows, row lights and beacons.
  c.strokeStyle = '#ffe2a0'; c.lineWidth = 4; c.setLineDash([9, 3]); c.beginPath(); c.moveTo(151, -92); c.lineTo(181, -73); c.lineTo(189, -7); c.lineTo(181, 58); c.lineTo(151, 76); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#ffcf78'; for (let x = -14; x < 204; x += 18) { c.fillRect(x, 78.5, 9, 3); c.fillRect(x, -99.5, 9, 3); }
  for (const y of [-68, -7, 54]) shipGlow(renderer, c, 192, y, 62, .5); shipGlow(renderer, c, 100, 86, 56, .32); shipGlow(renderer, c, 20, 86, 50, .26);
  for (const y of [-45, 45]) shipGlow(renderer, c, -90, y, 38, .7 + (reduced ? 0 : .1 * Math.sin(t * 5 + y)));
  for (let x = -820; x <= 620; x += 120) for (const side of [-1, 1]) { const y = side * (borealisHalfWidth(x) - 25); shipDisc(c, x, y, 2.4, '#fff1c4'); shipGlow(renderer, c, x, y, 17, .55); }
  const blink = reduced ? .7 : (Math.sin(t * 3.4) > .2 ? 1 : .15);
  for (const [x, y, color] of [[846, 0, '#ffffff'], [-870, 0, '#ff4a36'], [122, -88, '#ff4a36'], [122, 72, '#62f09a']]) { c.globalAlpha = blink; shipDisc(c, x, y, 3.4, color); c.globalAlpha = blink * .35; shipDisc(c, x, y, 10, color); c.globalAlpha = 1; }
  // Radar mast.
  c.save(); c.translate(132, -7); shipDisc(c, 0, 0, 15, '#2d383e', '#aab8be', 1.5); c.rotate(reduced ? .6 : t * 1.5); tpPoly(c, tpRect(-32, -4, 32, 5), '#0a141a55'); tpPoly(c, [[-31, -5], [31, -5], [27, 2], [-27, 2]], '#c5d0d4', '#232d32', 1.3); shipDisc(c, 0, 0, 5, '#5b6970', '#1a2226', 1); c.restore();
  // Broadside tell and muzzle flashes.
  const spec = BOREALIS.broadside, charge = e.broadsideState === 'warning' ? 1 - clamp(e.broadsideTimer / spec.warning, 0, 1) : 0;
  spec.ports.forEach((x, i) => {
    const fired = e.broadsideState === 'firing' && (e.broadsideReverse ? spec.ports.length - 1 - i : i) < e.broadsideShot;
    if (!charge && (e.broadsideState !== 'firing' || fired)) return;
    const y = e.broadsideSide * (borealisHalfWidth(x) - 5), glow = charge || 1;
    c.fillStyle = PORT_GLOW; c.globalAlpha = glow; c.fillRect(x - 8, y - 4, 16, 8); c.globalAlpha = 1; shipGlow(renderer, c, x, y + e.broadsideSide * 8, 20 + 26 * glow, glow * .9);
  });
  if (e.portFlash) {
    const { index, side, life } = e.portFlash, x = spec.ports[index]; c.save(); c.translate(x, side * (borealisHalfWidth(x) - 4)); c.rotate(side * Math.PI / 2); renderer.scaledMuzzleFire(c, life, 6, 1.7, WEAPON_MUZZLE_TIME); shipGlow(renderer, c, 18, 0, 56, life / WEAPON_MUZZLE_TIME); c.restore();
  }
}

export function drawBorealis(renderer, c, e, t, reduced) {
  const { shadow, light } = renderer.localSun(0);
  drawShipWater(c, e, reduced ? 0 : t, shadow); drawShipMoorings(c, e, t, reduced);
  blitShip(c, shipSprite(renderer, false));
  drawShipParts(renderer, c, e, t, reduced, shadow, light); drawShipDeckLights(renderer, c, e, t, reduced);
}

// Breaks in two behind the engine room; both halves tilt away, go under and leave oil and wreckage.
export function drawBorealisWreck(renderer, c, d) {
  const age = d.age || 0, progress = clamp(age / BOREALIS.sinkTime, 0, 1), snap = clamp((age - .8) / 2.4, 0, 1), under = clamp((progress - .45) / .55, 0, 1), effects = renderer.settings.effects;
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  c.save(); c.translate(d.x, d.y);
  const spread = clamp(age / 9, 0, 1), random = seededRandom(4242);
  for (let i = 0; i < 9; i++) { const x = -640 + i * 155 + random() * 60, y = (random() - .5) * 150; c.globalAlpha = .55 * spread; c.fillStyle = i % 2 ? '#081016' : '#141a26'; c.beginPath(); c.ellipse(x, y, (70 + random() * 90) * spread, (24 + random() * 34) * spread, random() - .5, 0, TAU); c.fill(); }
  if (progress < 1) {
    for (const part of [-1, 1]) {
      const pivot = part < 0 ? -560 : 420, from = part < 0 ? -SHIP_SPRITE.halfWidth : BREAK_X, to = part < 0 ? BREAK_X : SHIP_SPRITE.halfWidth;
      c.save(); c.translate(pivot + part * snap * 46, under * 16); c.rotate(part * snap * .075 + part * under * .05); c.scale(1 - under * .13, 1 - under * .2); c.translate(-pivot, 0);
      for (let i = 0; i < 3; i++) { const pulse = ((reduced ? 0 : age * .5) + i / 3) % 1; c.globalAlpha = Math.sin(pulse * Math.PI) * .6 * (1 - progress * .5); const rim = shipOutline(-6 - pulse * 38, part < 0 ? -899 : BREAK_X, part < 0 ? BREAK_X : 899), half = rim.length / 2, foam = part < 0 ? [...rim.slice(half), ...rim.slice(0, half)] : rim; c.strokeStyle = '#e3f4f8'; c.lineWidth = 4; c.beginPath(); foam.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); }
      const edge = Array.from({ length: 15 }, (_, i) => [BREAK_X + (i % 2 ? 14 : -14) + Math.sin(i * 9) * 8, -200 + i * 400 / 14]), end = part < 0 ? from : to;
      c.beginPath(); c.moveTo(end, -200); edge.forEach(([x, y]) => c.lineTo(x, y)); c.lineTo(end, 200); c.closePath(); c.clip();
      const fade = 1 - under ** 1.6, burnt = clamp(age / 1.6, 0, 1);
      c.globalAlpha = fade; blitShip(c, shipSprite(renderer, false)); c.globalAlpha = fade * burnt; blitShip(c, shipSprite(renderer, true));
      for (const spot of d.shipParts) if (spot.kind !== 'engine' && Math.sign(spot.x - BREAK_X) === part && fade > .2) { c.globalAlpha = fade; drawCrater(renderer, c, d, spot, age); }
      c.globalAlpha = under * .5 * fade; tpPoly(c, shipOutline(0), '#1b4f60'); c.restore();
    }
    if (effects && under < .6) { c.globalAlpha = 1; shipGlow(renderer, c, BREAK_X, 0, 230 * (1 - under), .75 * (1 - under)); }
  }
  if (progress > .5) {
    const calm = clamp((progress - .5) * 2, 0, 1);
    for (let i = 0; i < 24; i++) { const x = -760 + random() * 1500, y = (random() - .5) * 210 + (reduced ? 0 : Math.sin(age + i) * 3), w = 6 + random() * 15; c.save(); c.translate(x, y); c.rotate(random() * TAU + (reduced ? 0 : Math.sin(age * .4 + i) * .2)); c.globalAlpha = calm * .9; c.fillStyle = ['#8d3a2d', '#d9682c', '#66757c', '#2b2f31'][i % 4]; c.fillRect(-w / 2, -3, w, 6); c.fillStyle = '#e8f3f680'; c.fillRect(-w / 2, -3, w, 1.4); c.restore(); }
    const bubbles = clamp((14 - age) / 6, 0, 1); c.strokeStyle = '#e3f4f8'; c.lineWidth = 2;
    if (bubbles && !reduced) for (let i = 0; i < 9; i++) { const pulse = (age * .6 + i / 9) % 1; c.globalAlpha = calm * bubbles * (1 - pulse) * .7; c.beginPath(); c.arc(-600 + i * 150, Math.sin(i * 5) * 60, 8 + pulse * 46, 0, TAU); c.stroke(); }
  }
  c.restore();
}
