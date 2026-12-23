import { SHARED_PROP_PLACEMENT } from '../shared/props.js';

function snowRubble(c, p, ellipse) {
  ellipse(c, 0, 0, p.radius * 1.08, p.radius * .72, '#1e333b44');
  for (let i = 0; i < 9; i++) {
    const x = Math.sin(p.id * 2.7 + i * 4.1) * p.radius * .7, y = Math.cos(p.id + i * 3.9) * p.radius * .5;
    c.save(); c.translate(x, y); c.rotate(i * .65);
    c.fillStyle = i % 2 ? '#71868b' : '#dce8e7'; c.fillRect(-7, -2, 8 + i % 5, 4);
    c.restore();
  }
}

const TENT_TONES = [
  { lit: '#eef3f0', shade: '#a8b8ba', seam: '#bfcccc', edge: '#5b6f75' },
  { lit: '#97a37b', shade: '#626f50', seam: '#7b8862', edge: '#384132' },
  { lit: '#e88a52', shade: '#a9552f', seam: '#c86c3f', edge: '#5c2f1f' }
];
const GUY_LINES = [[-30, -20, -48, -38], [0, -21, 0, -42], [30, -20, 48, -38], [-30, 20, -48, 38], [0, 21, 0, 42], [30, 20, 48, 38]];

function roofHalf(c, side) {
  c.beginPath(); c.moveTo(-38, 0); c.lineTo(-35, side * 21);
  c.quadraticCurveTo(0, side * 18, 35, side * 21); c.lineTo(38, 0); c.closePath();
}

function roofOutline(c, dx, dy) {
  c.beginPath(); c.moveTo(-38 + dx, dy); c.lineTo(-35 + dx, -21 + dy); c.quadraticCurveTo(dx, -18 + dy, 35 + dx, -21 + dy);
  c.lineTo(52 + dx, dy); c.lineTo(35 + dx, 21 + dy); c.quadraticCurveTo(dx, 18 + dy, -35 + dx, 21 + dy); c.closePath();
}

function crate(c, x, y, w, h, angle) {
  c.save(); c.translate(x, y); c.rotate(angle);
  c.fillStyle = '#7a5b3b'; c.fillRect(-w / 2, -h / 2, w, h);
  c.strokeStyle = '#4a3423'; c.lineWidth = 1; c.strokeRect(-w / 2, -h / 2, w, h);
  c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, h / 2); c.stroke();
  c.fillStyle = '#f3f8f8'; c.fillRect(-w / 2, -h / 2, w * .7, h * .35);
  c.restore();
}

const SHADOW_TINT = '#1f3c4a44';

function tpRect(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }

function tpHull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const build = list => list.reduce((h, point) => {
    while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], point) <= 0) h.pop();
    h.push(point); return h;
  }, []);
  const lower = build(sorted), upper = build([...sorted].reverse());
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function tpPoly(c, points, fill) {
  c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
  c.fillStyle = fill; c.fill();
}

// Shadow cast by a vertical extrusion of `points` with the given height, along the sun's shadow vector.
function tpShadow(c, points, [sx, sy], height) {
  const k = height / 10;
  tpPoly(c, tpHull([...points, ...points.map(([x, y]) => [x + sx * k, y + sy * k])]), SHADOW_TINT);
}

function tpPoleShadow(c, x, y, [sx, sy], height, width) {
  const k = height / 10;
  c.strokeStyle = SHADOW_TINT; c.lineCap = 'round'; c.lineWidth = width;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + sx * k, y + sy * k); c.stroke(); c.lineCap = 'butt';
}

function tpSnow(c, x, y, rx, ry, seed, fill) {
  c.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2, wobble = 1 + Math.sin(seed * 3.1 + i * 2.3) * .13 + Math.sin(seed + i * 5.7) * .07;
    const px = x + Math.cos(a) * rx * wobble, py = y + Math.sin(a) * ry * wobble;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath(); c.fillStyle = fill; c.fill();
}

function tpLight([sx, sy]) { const len = Math.hypot(sx, sy) || 1; return [-sx / len, -sy / len]; }

function tpRoof(c, x0, y0, x1, y1, shadow, { flash, edge, roof, inset = 3 }) {
  const [sx, sy] = shadow;
  c.fillStyle = edge; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  c.fillStyle = flash ? '#ffffff' : roof; c.fillRect(x0 + inset, y0 + inset, x1 - x0 - inset * 2, y1 - y0 - inset * 2);
  c.fillStyle = '#5a7a8a40';
  const bx = Math.min(Math.abs(sx) * .45, 6), by = Math.min(Math.abs(sy) * .45, 6);
  c.fillRect(sx >= 0 ? x0 + inset : x1 - inset - bx, y0 + inset, bx, y1 - y0 - inset * 2);
  c.fillRect(x0 + inset, sy >= 0 ? y0 + inset : y1 - inset - by, x1 - x0 - inset * 2, by);
}

function tpTracks(c, x0, y0, x1, y1) {
  c.strokeStyle = '#8fa4ab38'; c.lineWidth = 3;
  const nx = -(y1 - y0), ny = x1 - x0, len = Math.hypot(nx, ny) || 1, ox = nx / len * 4, oy = ny / len * 4;
  c.beginPath(); c.moveTo(x0 + ox, y0 + oy); c.lineTo(x1 + ox, y1 + oy); c.moveTo(x0 - ox, y0 - oy); c.lineTo(x1 - ox, y1 - oy); c.stroke();
}

function tpScorch(c, ellipse, rx, ry) {
  ellipse(c, 0, 0, rx, ry, '#2a2a2666'); ellipse(c, rx * .1, -ry * .05, rx * .7, ry * .65, '#17151488');
}

export const TUNDRA_PROPS = {
  types: {
    tundraRadioStation: {
      health: 11, radius: 42, placementRadius: 76, points: 70, customShadow: true, clearsCanopy: true,
      debrisColor: '#6d8387', hitColor: '#dceaea', destructionEffect: 'concrete',
      cluster: [{ type: 'crate', offset: [-58, 28] }, { type: 'barrel', offset: [54, 24] }],
      // Top-down: flat-roofed hut, generator shed and a guyed lattice mast with a blinking beacon.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8], time = 0 }) {
        const mx = 27, my = -20, anchors = [[8, -42], [50, -34], [44, 2]];
        tpTracks(c, -10, 24, -16, 46);
        tpShadow(c, tpRect(-38, -24, 16, 24), shadow, 11);
        tpShadow(c, tpRect(20, -6, 36, 12), shadow, 7);
        tpPoleShadow(c, mx, my, shadow, 64, 3);
        c.strokeStyle = '#33454caa'; c.lineWidth = .8; c.beginPath();
        for (const [ax, ay] of anchors) { c.moveTo(mx, my); c.lineTo(ax, ay); }
        c.stroke();
        for (const [ax, ay] of anchors) ellipse(c, ax, ay, 2, 2, '#2a363b');
        tpRoof(c, -38, -24, 16, 24, shadow, { flash, edge: '#4f646b', roof: '#e7efee' });
        tpSnow(c, -6, 4, 14, 9, p.id, '#f8fcfc');
        tpShadow(c, tpRect(-30, -16, -16, -6), shadow, 4);
        c.fillStyle = flash ? '#ffffff' : '#8e9fa3'; c.fillRect(-30, -16, 14, 10);
        ellipse(c, -23, -11, 4, 4, '#33444a');
        c.strokeStyle = '#8e9fa3'; c.lineWidth = 1; c.beginPath(); c.moveTo(-26, -11); c.lineTo(-20, -11); c.moveTo(-23, -14); c.lineTo(-23, -8); c.stroke();
        c.fillStyle = '#5c6f75'; c.fillRect(-28, 10, 8, 8); c.strokeStyle = '#3c4d53'; c.strokeRect(-28, 10, 8, 8);
        for (const [vx, vy] of [[-8, -16], [2, -16]]) { ellipse(c, vx + 1, vy + 1, 2.4, 2.4, SHADOW_TINT); ellipse(c, vx, vy, 2, 2, '#4a5a60'); }
        const [lx, ly] = tpLight(shadow);
        ellipse(c, 6 + shadow[0] * .3, -8 + shadow[1] * .3, 6.5, 6.5, SHADOW_TINT);
        ellipse(c, 6, -8, 6.5, 6.5, '#b8c6c8'); ellipse(c, 6 + lx * 1.6, -8 + ly * 1.6, 4.6, 4.6, '#e9f0f0'); ellipse(c, 6, -8, 1.3, 1.3, '#3c4d53');
        tpRoof(c, 20, -6, 36, 12, shadow, { flash, edge: '#46523f', roof: '#7d8a68', inset: 2 });
        tpSnow(c, 28, 3, 6, 6, p.id + 3, '#eef4f2');
        ellipse(c, 38, -2, 4, 2.4, '#2a2d2a55');
        c.strokeStyle = '#26343a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(16, -12); c.quadraticCurveTo(22, -14, mx, my); c.stroke();
        c.strokeStyle = flash ? '#ffffff' : '#cfd9d9'; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(mx - 6, my + 4); c.lineTo(mx + 6, my + 4); c.lineTo(mx, my - 6); c.closePath();
        c.moveTo(mx - 6, my + 4); c.lineTo(mx, my); c.moveTo(mx + 6, my + 4); c.lineTo(mx, my); c.moveTo(mx, my - 6); c.lineTo(mx, my);
        c.moveTo(mx - 10, my - 1); c.lineTo(mx + 10, my - 1); c.stroke();
        const beacon = Math.sin(time * 3.2 + p.id) > .55;
        if (beacon) ellipse(c, mx, my, 7, 7, '#ff3b2f40');
        ellipse(c, mx, my, 2.2, 2.2, beacon ? '#ff5a46' : '#7a2a24');
        if (damaged) {
          ellipse(c, -2, 2, 7, 5, '#1c2529');
          c.strokeStyle = '#263a3d'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-14, -2); c.lineTo(-2, 2); c.lineTo(8, -6); c.moveTo(-2, 2); c.lineTo(2, 16); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        snowRubble(c, p, ellipse); tpScorch(c, ellipse, 40, 30);
        path(c, [[-38, -18], [-12, -24], [4, -10], [14, 18], [-20, 24], [-36, 10]], '#56696f', '#2e4148');
        tpSnow(c, -14, -2, 12, 8, p.id, '#dce7e6');
        c.strokeStyle = '#2b3a40'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-30, -8); c.lineTo(0, 6); c.moveTo(-22, 14); c.lineTo(-4, -16); c.stroke();
        c.strokeStyle = '#aebcbc'; c.lineWidth = 1.2; c.beginPath();
        for (let i = 0; i < 6; i++) { const x = 18 + i * 5; c.moveTo(x, -20 + i * 6); c.lineTo(x + 6, -16 + i * 6); c.moveTo(x, -20 + i * 6); c.lineTo(x + 3, -14 + i * 6); }
        c.moveTo(18, -20); c.lineTo(48, 14); c.stroke();
      }
    },
    tundraFuelDepot: {
      health: 8, radius: 48, placementRadius: 82, points: 80, explosive: true, explosionRadius: 128, explosionDamage: 58, chainDamage: 4,
      customShadow: true, clearsCanopy: true, debrisColor: '#7c5c4f', hitColor: '#ffd2a1', destructionEffect: 'fuel',
      cluster: [{ type: 'barrel', offset: [62, 4] }, { type: 'barrel', offset: [-62, 7] }],
      // Top-down: two vertical tanks inside a snow containment berm, joined by a catwalk.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8] }) {
        const [lx, ly] = tpLight(shadow), tanks = [[-21, -2], [21, -2]];
        c.beginPath(); c.roundRect(-48, -32, 96, 64, 11); c.fillStyle = '#e4ecec'; c.fill();
        c.strokeStyle = '#a9bcc0'; c.lineWidth = 1; c.stroke();
        c.beginPath(); c.roundRect(-42, -26, 84, 52, 7); c.fillStyle = '#b4c4c8'; c.fill();
        c.fillStyle = '#7f949a40';
        c.fillRect(shadow[0] >= 0 ? -42 : 38, -26, 4, 52); c.fillRect(-42, shadow[1] >= 0 ? -26 : 22, 84, 4);
        for (const [x, y] of tanks) tpPoleShadow(c, x, y, shadow, 26, 36);
        c.fillStyle = '#d9ad53'; c.fillRect(-46, 20, 92, 3.5);
        c.fillStyle = '#8c6c2e'; for (const x of [-36, -12, 12, 36]) c.fillRect(x, 19, 2, 5.5);
        for (const [x] of tanks) { c.fillStyle = '#b88f3f'; c.fillRect(x - 1.5, 14, 3, 7); }
        c.fillStyle = '#4e5c61'; c.fillRect(-6, -5, 12, 6);
        c.strokeStyle = '#2d3a3f'; c.lineWidth = .8; c.beginPath();
        for (let x = -5; x < 6; x += 2.5) { c.moveTo(x, -5); c.lineTo(x, 1); } c.stroke();
        for (const [i, [x, y]] of tanks.entries()) {
          const gradient = c.createRadialGradient(x + lx * 8, y + ly * 8, 2, x, y, 19);
          gradient.addColorStop(0, flash ? '#ffffff' : '#e9f0ef'); gradient.addColorStop(.7, flash ? '#ffffff' : '#a4b6b9'); gradient.addColorStop(1, '#6d8288');
          ellipse(c, x, y, 18, 18, gradient);
          c.strokeStyle = '#3e555c'; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, 18, 0, Math.PI * 2); c.stroke();
          c.strokeStyle = '#d4662f'; c.lineWidth = 3; c.beginPath();
          const a = Math.atan2(ly, lx); c.arc(x, y, 16, a - .5, a + .5); c.stroke();
          c.strokeStyle = '#8197a055'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 11, 0, Math.PI * 2); c.stroke();
          tpSnow(c, x - lx * 2, y - ly * 2, 10, 9, p.id + i * 7, '#f7fbfbdd');
          c.fillStyle = '#4b5c62'; c.fillRect(x - 2.5, y - 2.5, 5, 5);
          ellipse(c, x + (i ? -9 : 9), y - 9, 1.8, 1.8, '#36464c');
          const rx = x + (i ? 17 : -17);
          c.fillStyle = '#56666b'; c.fillRect(rx - 2, y - 6, 4, 12);
          c.strokeStyle = '#b8c6c8'; c.lineWidth = .7; c.beginPath(); for (let k = -5; k < 6; k += 2.5) { c.moveTo(rx - 2, y + k); c.lineTo(rx + 2, y + k); } c.stroke();
        }
        if (damaged) {
          tpSnow(c, 6, 14, 16, 6, p.id, '#1714128a');
          c.strokeStyle = '#2b3438'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-28, -10); c.lineTo(-20, -4); c.lineTo(-25, 4); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse }) {
        snowRubble(c, p, ellipse); tpScorch(c, ellipse, 50, 34);
        for (const [i, x] of [-21, 21].entries()) {
          c.strokeStyle = '#4f5f63'; c.lineWidth = 3; c.beginPath(); c.arc(x, -2, 15, i * 1.2 + .4, i * 1.2 + 4.6); c.stroke();
          c.strokeStyle = '#a24a24'; c.lineWidth = 2; c.beginPath(); c.arc(x, -2, 15, i * 1.2 + 4.8, i * 1.2 + 5.6); c.stroke();
          ellipse(c, x, -2, 10, 10, '#110f0eaa');
        }
        c.fillStyle = '#6a5a3c'; c.fillRect(-34, 18, 40, 3);
      }
    },
    tundraFrozenWreck: {
      health: 7, radius: 34, placementRadius: 48, points: 35, debrisColor: '#70858a', destructionEffect: 'concrete',
      customShadow: true,
      // Top-down: abandoned canvas-backed truck, half buried by a drift on one flank.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8] }) {
        tpShadow(c, [[-36, -15], [33, -15], [38, -10], [38, 10], [33, 15], [-36, 15]], shadow, 10);
        c.fillStyle = '#1c2427';
        for (const x of [-26, -14, 24]) for (const y of [-19, 15]) c.fillRect(x - 5, y, 10, 4);
        c.fillStyle = '#2b3634'; c.fillRect(-36, -15, 52, 30);
        c.fillStyle = flash ? '#ffffff' : '#56634c'; c.fillRect(-35, -14, 50, 28);
        c.strokeStyle = '#6d7a5f'; c.lineWidth = 1.4; c.beginPath();
        for (let x = -30; x < 14; x += 9) { c.moveTo(x, -14); c.lineTo(x, 14); } c.stroke();
        c.beginPath(); c.moveTo(-22, -6); c.lineTo(-9, -9); c.lineTo(-6, 4); c.lineTo(-19, 7); c.closePath();
        c.fillStyle = '#151b1c'; c.fill();
        c.strokeStyle = '#3f4a40'; c.lineWidth = 1; c.beginPath(); c.moveTo(-14, -8); c.lineTo(-12, 6); c.stroke();
        tpSnow(c, 0, 2, 12, 9, p.id, '#eef4f3');
        tpSnow(c, -28, -4, 6, 7, p.id + 2, '#e3ecec');
        c.beginPath(); c.moveTo(17, -13); c.lineTo(33, -13); c.lineTo(38, -9); c.lineTo(38, 9); c.lineTo(33, 13); c.lineTo(17, 13); c.closePath();
        c.fillStyle = flash ? '#ffffff' : '#4b5946'; c.fill(); c.strokeStyle = '#26302a'; c.stroke();
        c.fillStyle = '#5d6b55'; c.fillRect(19, -10, 12, 20);
        c.fillStyle = '#7b98a2'; c.fillRect(31, -10, 4, 20);
        c.strokeStyle = '#dfeaec88'; c.lineWidth = .8; c.beginPath(); c.moveTo(32, -8); c.lineTo(34, -2); c.moveTo(32, 3); c.lineTo(34, 8); c.stroke();
        tpSnow(c, 25, 0, 5, 7, p.id + 5, '#f4f8f8');
        c.fillStyle = '#1e272a'; c.fillRect(30, -15, 3, 2); c.fillRect(30, 13, 3, 2);
        ellipse(c, 16, -11, 1.8, 1.8, '#202829');
        c.beginPath(); c.moveTo(-40, -15); c.quadraticCurveTo(-30, -28, -6, -26); c.quadraticCurveTo(18, -27, 34, -17);
        c.quadraticCurveTo(14, -15, -10, -14); c.quadraticCurveTo(-30, -13, -40, -15); c.fillStyle = '#e9f1f1'; c.fill();
        c.strokeStyle = '#b4c6cb'; c.lineWidth = 1; c.beginPath(); c.moveTo(-30, -21); c.quadraticCurveTo(-6, -24, 20, -20); c.stroke();
        if (damaged) { c.strokeStyle = '#c5d4d4'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(4, -12); c.lineTo(9, -2); c.lineTo(2, 9); c.stroke(); }
      },
      drawDestroyed(c, p, { ellipse }) {
        snowRubble(c, p, ellipse); tpScorch(c, ellipse, 36, 22);
        c.save(); c.rotate(.12);
        c.fillStyle = '#272d2b'; c.fillRect(-34, -12, 48, 24);
        c.strokeStyle = '#4b5246'; c.lineWidth = 1.6; c.beginPath(); for (let x = -30; x < 12; x += 9) { c.moveTo(x, -12); c.lineTo(x + 2, 12); } c.stroke();
        c.fillStyle = '#343c36'; c.fillRect(17, -11, 18, 22);
        c.restore();
        tpSnow(c, -6, -14, 18, 5, p.id, '#dce7e6');
      }
    },
    tundraIceHangar: {
      health: 14, radius: 62, placementRadius: 94, points: 105, customShadow: true, clearsCanopy: true,
      debrisColor: '#81969a', hitColor: '#eef9f6', destructionEffect: 'concrete',
      cluster: [{ type: 'crate', offset: [-76, 32] }, { type: 'barrel', offset: [72, 36] }],
      // Top-down: Quonset hangar with a curved corrugated roof, doors at the +x end and a plowed apron.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8] }) {
        const litTop = shadow[1] >= 0;
        c.fillStyle = '#c3d0d4'; c.fillRect(58, -22, 18, 44);
        tpTracks(c, 60, -10, 78, -12); tpTracks(c, 60, 10, 78, 13);
        tpShadow(c, tpRect(-58, -34, 58, 34), shadow, 18);
        const roof = c.createLinearGradient(0, -34, 0, 34), stops = ['#f1f6f5', '#dde7e8', '#a9bbc0', '#7b9098'];
        (litTop ? stops : [...stops].reverse()).forEach((color, i) => roof.addColorStop([0, .4, .75, 1][i], flash ? '#ffffff' : color));
        c.fillStyle = roof; c.fillRect(-58, -34, 116, 68);
        c.strokeStyle = '#3b4d5418'; c.lineWidth = 1; c.beginPath();
        for (let x = -55; x < 58; x += 5) { c.moveTo(x, -34); c.lineTo(x, 34); } c.stroke();
        c.strokeStyle = '#3b4d543a'; c.lineWidth = 1.6; c.beginPath();
        for (let x = -40; x < 58; x += 24) { c.moveTo(x, -34); c.lineTo(x, 34); } c.stroke();
        c.beginPath(); c.moveTo(-58, -8);
        for (let x = -58; x <= 58; x += 8) c.lineTo(x, -8 + Math.sin(x * .13 + p.id) * 2.5 + (litTop ? -6 : 0));
        for (let x = 58; x >= -58; x -= 8) c.lineTo(x, 9 + Math.sin(x * .17 + p.id * 2) * 3 + (litTop ? 0 : 6));
        c.closePath(); c.fillStyle = '#f9fcfccc'; c.fill();
        c.fillStyle = '#5e7076';
        for (const x of [-30, 0, 30]) { ellipse(c, x, 0, 4, 4, '#4a5b61'); ellipse(c, x - 1, -1, 2.4, 2.4, '#8da0a5'); }
        c.strokeStyle = '#3b4d54'; c.lineWidth = 2; c.strokeRect(-58, -34, 116, 68);
        c.fillStyle = '#6f8288'; c.fillRect(-60, -30, 3, 60);
        c.fillStyle = '#2a3a40'; c.fillRect(56, -20, 5, 40);
        c.strokeStyle = '#8fa3a8'; c.lineWidth = 1; c.beginPath(); c.moveTo(58.5, -20); c.lineTo(58.5, 20); c.stroke();
        c.fillStyle = '#e0a13c'; for (const y of [-22, 19]) c.fillRect(56, y, 5, 3);
        c.fillStyle = '#34444a'; c.fillRect(-28, litTop ? 34 : -37, 8, 3);
        ellipse(c, -16, litTop ? 36 : -36, 1.6, 1.6, '#ffd37a');
        tpSnow(c, -44, litTop ? 37 : -37, 14, 4, p.id, '#eef4f4');
        tpSnow(c, 20, litTop ? 37 : -37, 18, 4, p.id + 4, '#eef4f4');
        if (damaged) {
          ellipse(c, 14, -8, 10, 7, '#1a2327');
          c.strokeStyle = '#506369'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(6, -13); c.lineTo(6, -2); c.moveTo(14, -14); c.lineTo(14, -1); c.moveTo(22, -12); c.lineTo(22, -3); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse }) {
        snowRubble(c, p, ellipse); tpScorch(c, ellipse, 60, 38);
        c.strokeStyle = '#56696f'; c.lineWidth = 2.6; c.beginPath();
        for (let x = -50; x < 54; x += 12) { c.moveTo(x, -30 + Math.sin(x) * 4); c.quadraticCurveTo(x + 6, 0, x + Math.cos(x) * 5, 30); } c.stroke();
        c.beginPath(); c.moveTo(-54, -18); c.lineTo(-10, -30); c.lineTo(18, -6); c.lineTo(-6, 16); c.lineTo(-46, 12); c.closePath();
        c.fillStyle = '#7d9096'; c.fill();
        tpSnow(c, -26, -6, 18, 10, p.id, '#e6efed');
        c.fillStyle = '#2a3a40'; c.fillRect(50, -18, 6, 14); c.fillRect(52, 4, 4, 14);
      }
    },
    tundraSupplyTent: {
      health: 6, radius: 34, placementRadius: 58, points: 40, flammable: true, customShadow: true, clearsCanopy: true,
      debrisColor: '#d8e1dc', hitColor: '#ffffff',
      // Drawn from directly above: a ridge tent whose two roof slopes are lit by the scene's sun.
      draw(c, p, { flash, damaged, ellipse, shadow }) {
        const tone = TENT_TONES[p.id % TENT_TONES.length], litNorth = (shadow?.[1] ?? 8) >= 0;
        const [sx, sy] = shadow ?? [6, 8];
        ellipse(c, 6, 2, 64, 44, '#d0dee150');
        c.fillStyle = '#90a8b066';
        for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(58 + i * 7, (i % 2 ? 4 : -3) + i * 1.5, 2.4, 1.6, 0, 0, Math.PI * 2); c.fill(); }
        c.strokeStyle = '#3e4f55aa'; c.lineWidth = .9; c.beginPath();
        for (const [ax, ay, bx, by] of GUY_LINES) { c.moveTo(ax, ay); c.lineTo(bx, by); }
        c.stroke();
        for (const [, , bx, by] of GUY_LINES) ellipse(c, bx, by, 1.8, 1.8, '#2a363b');
        roofOutline(c, sx * 1.4, sy * 1.4); c.fillStyle = '#1f3c4a44'; c.fill();
        for (const side of [-1, 1]) {
          const lit = (side < 0) === litNorth;
          roofHalf(c, side); c.fillStyle = flash ? '#ffffff' : lit ? tone.lit : tone.shade; c.fill();
          c.strokeStyle = tone.edge; c.lineWidth = 1.2; c.stroke();
          c.strokeStyle = tone.seam; c.lineWidth = 1;
          c.beginPath(); for (const x of [-22, -8, 8, 22]) { c.moveTo(x, 0); c.lineTo(x + side * .5, side * 20); } c.stroke();
          c.fillStyle = lit ? '#fbfefe' : '#d1dee2';
          c.beginPath(); c.moveTo(-36, 0); c.lineTo(-33, side * 6); c.quadraticCurveTo(-12, side * 3, 4, side * 5);
          c.quadraticCurveTo(20, side * 7, 34, side * 3); c.lineTo(37, 0); c.closePath(); c.fill();
          c.beginPath(); c.moveTo(-35, side * 21); c.quadraticCurveTo(0, side * 16, 35, side * 21); c.quadraticCurveTo(0, side * 19, -35, side * 21); c.fill();
        }
        c.strokeStyle = '#f7fbfb'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-37, 0); c.lineTo(37, 0); c.stroke();
        c.strokeStyle = '#2f42496b'; c.lineWidth = 1; c.beginPath(); c.moveTo(-37, litNorth ? 2 : -2); c.lineTo(37, litNorth ? 2 : -2); c.stroke();
        c.beginPath(); c.moveTo(37, -15); c.lineTo(52, 0); c.lineTo(37, 15); c.closePath();
        c.fillStyle = flash ? '#ffffff' : tone.shade; c.fill(); c.strokeStyle = tone.edge; c.stroke();
        c.beginPath(); c.moveTo(39, litNorth ? -13 : 13); c.lineTo(51, 0); c.lineTo(39, 0); c.closePath(); c.fillStyle = tone.lit; c.fill();
        c.beginPath(); c.moveTo(41, 0); c.lineTo(50, 2); c.lineTo(41, 6); c.closePath(); c.fillStyle = '#1d2b30'; c.fill();
        ellipse(c, -42, 0, 6, 17, '#eef5f5'); ellipse(c, -41, -2, 3.5, 10, '#ffffff');
        ellipse(c, -14, litNorth ? 9 : -9, 3.6, 3.6, '#2b3438'); ellipse(c, -14, litNorth ? 9 : -9, 1.8, 1.8, '#0e1214');
        crate(c, -30, 35, 15, 11, .1); crate(c, -12, 37, 11, 9, -.15);
        c.fillStyle = '#5b6b4a'; c.fillRect(22, 30, 7, 10); c.fillRect(31, 31, 7, 10);
        c.fillStyle = '#c94c32'; c.fillRect(33, 26, 18, 4);
        if (damaged) {
          c.strokeStyle = '#1f2c31'; c.lineWidth = 2; c.beginPath(); c.moveTo(6, -18); c.lineTo(0, -9); c.lineTo(9, -3); c.lineTo(3, 6); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse }) {
        const tone = TENT_TONES[p.id % TENT_TONES.length];
        snowRubble(c, p, ellipse);
        ellipse(c, 0, 0, 44, 30, '#2a28248a');
        c.beginPath(); c.moveTo(-38, -10); c.quadraticCurveTo(-14, -26, 6, -12); c.quadraticCurveTo(26, -20, 34, 4);
        c.quadraticCurveTo(20, 22, -2, 14); c.quadraticCurveTo(-24, 24, -38, 8); c.closePath();
        c.fillStyle = tone.shade; c.fill(); c.strokeStyle = tone.edge; c.lineWidth = 1.2; c.stroke();
        c.strokeStyle = '#1c2427aa'; c.lineWidth = 1.4; c.beginPath();
        c.moveTo(-28, -4); c.quadraticCurveTo(-10, 2, 4, -6); c.moveTo(-14, 12); c.quadraticCurveTo(4, 4, 24, 8); c.stroke();
        c.strokeStyle = '#3a4a50'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-36, 3); c.lineTo(-6, -3); c.moveTo(4, 2); c.lineTo(31, -7); c.stroke();
        crate(c, -30, 33, 13, 10, .5);
      }
    },
    tundraRadarDish: {
      health: 9, radius: 31, placementRadius: 68, points: 75, customShadow: true, clearsCanopy: true,
      debrisColor: '#748b8e', hitColor: '#f3fbf8',
      // Top-down: railed platform with a slowly rotating surveillance dish.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8], time = 0 }) {
        const [lx, ly] = tpLight(shadow), spin = time * 1.1 + p.id * 1.7;
        tpShadow(c, tpRect(-22, -22, 22, 22), shadow, 14);
        tpRoof(c, -22, -22, 22, 22, shadow, { flash, edge: '#46565c', roof: '#7d8f95', inset: 2.5 });
        tpSnow(c, -10, -12, 8, 5, p.id, '#e8f0f0'); tpSnow(c, 12, 12, 7, 5, p.id + 3, '#e8f0f0');
        c.strokeStyle = '#3c4f55'; c.lineWidth = .9; c.strokeRect(-19, -19, 38, 38);
        for (const x of [-19, 0, 19]) for (const y of [-19, 19]) { ellipse(c, x, y, 1.3, 1.3, '#2c3a3f'); ellipse(c, y, x, 1.3, 1.3, '#2c3a3f'); }
        c.fillStyle = '#7c8e93'; c.fillRect(-17, 9, 10, 8); c.fillStyle = '#3b4a50'; c.fillRect(-15, 11, 3, 4);
        ellipse(c, 0, 0, 7, 7, '#33454b'); ellipse(c, lx * 1.5, ly * 1.5, 4.5, 4.5, '#6f858b');
        const dish = (fill, rim) => {
          c.beginPath(); c.moveTo(-19, -3); c.quadraticCurveTo(0, -13, 19, -3); c.quadraticCurveTo(0, 6, -19, -3);
          c.fillStyle = fill; c.fill(); if (rim) { c.strokeStyle = rim; c.lineWidth = 1.2; c.stroke(); }
        };
        c.save(); c.translate(shadow[0] * 2, shadow[1] * 2); c.rotate(spin); c.scale(1.35, 1.35); dish(SHADOW_TINT); c.restore();
        c.save(); c.rotate(spin); c.scale(1.35, 1.35);
        c.strokeStyle = '#3c4f55'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-10, 0); c.lineTo(0, 4); c.lineTo(10, 0); c.stroke();
        dish(flash ? '#ffffff' : '#d6e0e1', '#33454b');
        c.beginPath(); c.moveTo(-15, -4); c.quadraticCurveTo(0, -11, 15, -4); c.quadraticCurveTo(0, 1, -15, -4); c.fillStyle = '#eef4f3'; c.fill();
        c.strokeStyle = '#4c5f65'; c.lineWidth = 1; c.beginPath(); c.moveTo(-8, -6); c.lineTo(0, -16); c.lineTo(8, -6); c.stroke();
        c.fillStyle = '#2f3e43'; c.fillRect(-2, -19, 4, 4);
        c.restore();
        if (damaged) { c.strokeStyle = '#26363b'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-18, -12); c.lineTo(-8, -4); c.lineTo(-12, 6); c.stroke(); }
      },
      drawDestroyed(c, p, { ellipse }) {
        snowRubble(c, p, ellipse); tpScorch(c, ellipse, 28, 24);
        c.fillStyle = '#4c5d62'; c.fillRect(-20, -20, 40, 40); c.fillStyle = '#26302f'; c.fillRect(-12, -10, 22, 20);
        c.save(); c.translate(14, 12); c.rotate(.9);
        c.beginPath(); c.moveTo(-17, -3); c.quadraticCurveTo(0, -12, 17, -3); c.quadraticCurveTo(0, 5, -17, -3);
        c.fillStyle = '#8b9b9d'; c.fill(); c.strokeStyle = '#3c4f55'; c.stroke();
        c.restore();
        tpSnow(c, -10, -10, 9, 6, p.id, '#dce8e6');
      }
    },
    tundraDrillingCamp: {
      health: 18, radius: 68, placementRadius: 96, points: 170, explosive: true, explosionRadius: 145, explosionDamage: 62, chainDamage: 5,
      customShadow: true, clearsCanopy: true, debrisColor: '#6c7471', hitColor: '#ffcf8a', destructionEffect: 'concrete',
      cluster: [{ type: 'barrel', offset: [-89, 27] }, { type: 'crate', offset: [88, 36] }, { type: 'tundraSupplyTent', offset: [16, 75] }],
      // Top-down: lattice derrick (base square tapering to the crown) on a plowed pad, with tanks, pipe rack and a flare.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8], time = 0 }) {
        const [sx, sy] = shadow, dx = -8, dy = -6, base = 15, crown = 4, rise = 8;
        c.beginPath(); c.roundRect(-66, -46, 132, 92, 12); c.fillStyle = '#c5d2d5'; c.fill();
        c.strokeStyle = '#e8f0f0'; c.lineWidth = 4; c.stroke();
        tpTracks(c, -60, 40, 60, 38); tpTracks(c, 40, 44, 50, -40);
        const baseSquare = tpRect(dx - base, dy - base, dx + base, dy + base);
        const crownSquare = tpRect(dx - crown, dy - crown, dx + crown, dy + crown).map(([x, y]) => [x + sx * rise, y + sy * rise]);
        tpPoly(c, tpHull([...baseSquare, ...crownSquare]), '#1f3c4a33');
        tpShadow(c, tpRect(-62, 10, -30, 38), shadow, 8);
        tpShadow(c, tpRect(22, 12, 60, 30), shadow, 9);
        tpPoleShadow(c, -54, -36, shadow, 40, 3);
        c.fillStyle = '#5b6a70'; c.fillRect(-62, 10, 32, 28);
        for (const y of [12, 25]) { c.fillStyle = flash ? '#ffffff' : '#7a8d93'; c.fillRect(-60, y, 28, 11); ellipse(c, -38, y + 5.5, 2.4, 2.4, '#3a4a50'); }
        tpSnow(c, -50, 18, 8, 4, p.id, '#eef4f4');
        tpRoof(c, 22, 12, 60, 30, shadow, { flash, edge: '#6b3c25', roof: '#b8643a', inset: 1.5 });
        c.strokeStyle = '#8a4a2b'; c.lineWidth = 1; c.beginPath(); for (let x = 26; x < 58; x += 3.5) { c.moveTo(x, 14); c.lineTo(x, 28); } c.stroke();
        tpSnow(c, 44, 20, 12, 5, p.id + 2, '#f2f7f7');
        ellipse(c, 64, 16, 5, 3, '#2a2d2a55');
        c.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          const y = -40 + i * 4;
          c.strokeStyle = '#1f3c4a33'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(22 + sx * .3, y + sy * .3); c.lineTo(60 + sx * .3, y + sy * .3); c.stroke();
          c.strokeStyle = i % 2 ? '#7d6a55' : '#8f7a62'; c.lineWidth = 3; c.beginPath(); c.moveTo(22, y); c.lineTo(60, y); c.stroke();
        }
        c.lineCap = 'butt';
        tpSnow(c, 40, -32, 14, 5, p.id + 4, '#f3f8f8dd');
        c.fillStyle = '#4a4540'; c.fillRect(24, -42, 3, 24); c.fillRect(56, -42, 3, 24);
        c.strokeStyle = '#2f3a3e'; c.lineWidth = 2; c.beginPath(); c.moveTo(-30, 22); c.lineTo(dx - 6, dy + base); c.moveTo(22, 20); c.lineTo(dx + base, dy + 6); c.stroke();
        c.fillStyle = '#3b4448'; c.fillRect(dx - base - 3, dy - base - 3, base * 2 + 6, base * 2 + 6);
        c.fillStyle = '#5e6a6e'; c.fillRect(dx - base, dy - base, base * 2, base * 2);
        c.fillStyle = '#2a3337'; c.fillRect(dx - 5, dy - 5, 10, 10);
        c.strokeStyle = flash ? '#ffffff' : '#c0582f'; c.lineWidth = 2;
        const cx = dx + sx * .25, cy = dy + sy * .25;
        c.strokeRect(dx - base, dy - base, base * 2, base * 2);
        c.strokeRect(cx - crown, cy - crown, crown * 2, crown * 2);
        c.lineWidth = 1.2; c.beginPath();
        for (const [ax, ay] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(dx + ax * base, dy + ay * base); c.lineTo(cx + ax * crown, cy + ay * crown); }
        for (const k of [.35, .65]) {
          const half = base + (crown - base) * k, ox = dx + (cx - dx) * k, oy = dy + (cy - dy) * k;
          c.rect(ox - half, oy - half, half * 2, half * 2);
        }
        c.stroke();
        ellipse(c, cx, cy, 2, 2, '#f1bf5c');
        c.fillStyle = '#3a4448'; c.fillRect(dx + base + 2, dy - 10, 12, 14);
        tpSnow(c, dx + base + 8, dy - 3, 5, 5, p.id + 6, '#eef4f4');
        ellipse(c, -54, -36, 3.2, 3.2, '#2e3539');
        const flicker = 1 + Math.sin(time * 13 + p.id) * .18 + Math.sin(time * 21) * .1;
        ellipse(c, -54, -36, 8 * flicker, 8 * flicker, '#ff8a2e33');
        ellipse(c, -54 + sx * .3, -36 + sy * .3, 4.5 * flicker, 3.6 * flicker, '#ffb347');
        ellipse(c, -54, -36, 2 * flicker, 2 * flicker, '#fff2c4');
        if (damaged) { ellipse(c, 21, 3, 9, 7, '#2c3535'); ellipse(c, -40, 0, 6, 4, '#1d2224'); }
      },
      drawDestroyed(c, p, { ellipse }) {
        snowRubble(c, p, ellipse); tpScorch(c, ellipse, 64, 40);
        c.save(); c.rotate(-.35);
        c.strokeStyle = '#7a3e24'; c.lineWidth = 2; c.strokeRect(-56, -9, 92, 18);
        c.lineWidth = 1.2; c.beginPath();
        for (let x = -56; x < 36; x += 9) { c.moveTo(x, -9); c.lineTo(x + 9, 9); c.moveTo(x, 9); c.lineTo(x + 9, -9); }
        c.stroke(); c.restore();
        c.fillStyle = '#3e4a4e'; c.fillRect(-62, 12, 30, 24);
        c.fillStyle = '#5a3524'; c.fillRect(24, 14, 34, 16);
        c.strokeStyle = '#4d4134'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
        for (let i = 0; i < 5; i++) { c.moveTo(18 + i * 3, -42 + i * 5); c.lineTo(58 - i * 4, -28 + i * 6); }
        c.stroke(); c.lineCap = 'butt';
        tpSnow(c, -20, 26, 16, 6, p.id, '#dce7e6');
      }
    }
  },
  placement: {
    ...SHARED_PROP_PLACEMENT,
    compoundCount: { min: 2, extra: 3 }, roadCount: 6,
    compoundPool: [...SHARED_PROP_PLACEMENT.compoundPool, { type: 'tundraFuelDepot', weight: 2 }, { type: 'tundraFrozenWreck', weight: 2 }],
    roadPool: [...SHARED_PROP_PLACEMENT.roadPool, { type: 'tundraFrozenWreck', weight: 3 }, { type: 'tundraSupplyTent', weight: 2 }],
    landmarks: [
      { anchor: 'road', type: 'tundraRadioStation', count: 2 },
      { anchor: 'compound', type: 'tundraFuelDepot', count: 2 },
      { anchor: 'road', type: 'tundraFrozenWreck', count: 3 },
      { anchor: 'compound', type: 'tundraIceHangar', count: 2 },
      { anchor: 'compound', type: 'tundraSupplyTent', count: 3 },
      { anchor: 'road', type: 'tundraRadarDish', count: 1 },
      { anchor: 'road', type: 'tundraDrillingCamp', count: 1 }
    ]
  }
};
