import { SHARED_PROP_PLACEMENT } from '../shared/props.js';
import { tpRect, tpPoly, tpShadow, tpLiftedShadow, tpPoleShadow, tpBlob, tpLight, tpGable, tpScorch, tpDebris } from '../shared/draw.js';

const FOREST_SHADOW = '#0d1a1255';
// [y, x0, x1, radius] for the bottom layer, then the top layer resting in the grooves.
const FOREST_LOGS = [
  [[-15, -29, 28, 5], [-5, -30, 30, 5.2], [5, -28, 29, 5], [15, -30, 27, 4.8]],
  [[-10, -24, 23, 4.8], [0, -25, 25, 5], [10, -23, 22, 4.6]]
];

// One log seen from above: a cylinder shaded across its width toward the sun, cut ends showing rings.
function drawForestLog(c, ellipse, shadow, y, x0, x1, r, flash, seed) {
  const [, ly] = tpLight(shadow);
  const g = c.createLinearGradient(0, y - r, 0, y + r);
  const lit = flash ? '#f1e4bd' : '#8a6c47', mid = flash ? '#e2d1a4' : '#6a5134', dark = '#3a2b1c';
  g.addColorStop(0, ly < 0 ? lit : dark); g.addColorStop(.45, mid); g.addColorStop(1, ly < 0 ? dark : lit);
  c.fillStyle = g; c.fillRect(x0, y - r, x1 - x0, r * 2);
  c.strokeStyle = '#2f24186a'; c.lineWidth = .8; c.beginPath();
  for (let i = 0; i < 4; i++) {
    const yy = y - r * .6 + i * r * .4, s = x0 + 4 + ((seed * 7 + i * 13) % 9);
    c.moveTo(s, yy); c.lineTo(s + 10 + (i * 5) % 8, yy);
    c.moveTo(s + 22, yy + .5); c.lineTo(Math.min(x1 - 3, s + 34), yy + .5);
  }
  c.stroke();
  for (const x of [x0, x1]) {
    ellipse(c, x, y, 2.4, r, flash ? '#fff2d0' : '#c2a874');
    c.strokeStyle = '#8c7149'; c.lineWidth = .7; c.beginPath(); c.ellipse(x, y, 1.3, r * .6, 0, 0, Math.PI * 2); c.stroke();
    ellipse(c, x, y, .5, .9, '#6e5534');
  }
}

function drawForestRubble(c, p, ellipse, colors) {
  ellipse(c, 0, 0, p.radius * 1.05, p.radius * .72, '#13201655');
  tpDebris(c, p, 12, p.radius * .8, p.radius * .6, colors);
}

const TENT_STAKES = [[-50, -38], [-50, 38], [50, -38], [50, 38], [0, -46], [0, 46]];

export const FOREST_PROPS = {
  types: {
    forestLogPile: {
      health: 5, radius: 32, placementRadius: 42, points: 25, flammable: true, customShadow: true,
      debrisColor: '#776044', hitColor: '#c5ad7f',
      // Top-down: two layers of felled trunks held by stakes, moss creeping over the top.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8] }) {
        tpShadow(c, tpRect(-31, -20, 31, 20), shadow, 7, FOREST_SHADOW);
        tpShadow(c, tpRect(-26, -15, 26, 15), shadow, 13, FOREST_SHADOW);
        tpBlob(c, 0, 0, 36, 24, p.id, '#5b4a3240');
        for (const [i, [y, x0, x1, r]] of FOREST_LOGS[0].entries()) drawForestLog(c, ellipse, shadow, y, x0, x1, r, flash, p.id + i);
        const top = damaged ? FOREST_LOGS[1].slice(0, 2) : FOREST_LOGS[1];
        for (const [i, [y, x0, x1, r]] of top.entries()) drawForestLog(c, ellipse, shadow, y, x0, x1, r, flash, p.id + i + 5);
        for (const x of [-34, 34]) for (const y of [-14, 14]) {
          tpPoleShadow(c, x, y, shadow, 16, 2.6, FOREST_SHADOW);
          ellipse(c, x, y, 2, 2, '#4b3b27'); ellipse(c, x - .4, y - .4, 1, 1, '#a08560');
        }
        tpBlob(c, -12, -9, 7, 3, p.id + 1, '#5f7a3ccc'); tpBlob(c, 14, 6, 6, 2.5, p.id + 2, '#4f6c35bb');
        c.fillStyle = '#8fa35a88'; c.fillRect(-15, -10, 3, 1.4); c.fillRect(12, 5, 4, 1.2);
        if (damaged) {
          c.strokeStyle = '#c9b38a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-6, 7); c.lineTo(-14, 13); c.moveTo(-4, 9); c.lineTo(-9, 16); c.stroke();
          tpDebris(c, p, 5, 20, 12, ['#c2a874', '#6a5134'], .6);
        }
      },
      drawDestroyed(c, p, { ellipse }) {
        drawForestRubble(c, p, ellipse, ['#8e7650', '#4a3a26', '#333d30']);
        c.save(); c.rotate(.35); drawForestLog(c, ellipse, [6, 8], -10, -30, 18, 4.8, false, p.id); c.restore();
        c.save(); c.rotate(-.5); drawForestLog(c, ellipse, [6, 8], 9, -14, 26, 4.6, false, p.id + 3); c.restore();
        drawForestLog(c, ellipse, [6, 8], 16, -28, -4, 4.4, false, p.id + 6);
        ellipse(c, -3, 3, 15, 8, '#1b231c66');
      }
    },
    forestFieldTent: {
      health: 9, radius: 42, placementRadius: 70, points: 50, flammable: true, customShadow: true,
      clearsCanopy: true,
      debrisColor: '#62734e', hitColor: '#b7c391', rotateCluster: true,
      cluster: [{ type: 'crate', offset: [-57, 27] }, { type: 'sandbags', offset: [55, 24] }],
      // Top-down: big ridge tent (ridge along y, door at +y) under a camo net, guyed out to stakes.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8] }) {
        const [lx] = tpLight(shadow);
        tpBlob(c, 0, 2, 50, 42, p.id, '#55603f40');
        c.strokeStyle = '#3c3f2b88'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-4, 36); c.lineTo(-6, 50); c.moveTo(4, 36); c.lineTo(6, 50); c.stroke();
        const body = [[-38, -32], [0, -40], [38, -32], [38, 32], [0, 36], [-38, 32]];
        tpShadow(c, [[0, -40], [0, 36]], shadow, 26, FOREST_SHADOW);
        tpShadow(c, body, shadow, 4, FOREST_SHADOW);
        c.strokeStyle = '#c9c39a'; c.lineWidth = .8; c.beginPath();
        for (const [x, y] of TENT_STAKES) { const ax = x ? Math.sign(x) * 36 : 0, ay = x ? Math.sign(y) * 26 : Math.sign(y) * 37; c.moveTo(ax, ay); c.lineTo(x, y); }
        c.stroke();
        for (const [x, y] of TENT_STAKES) { c.fillStyle = '#4e4430'; c.fillRect(x - 1.2, y - 1.2, 2.4, 2.4); }
        const litLeft = lx < 0;
        const leftCol = flash ? '#e1e8c4' : litLeft ? '#7f8f63' : '#4b5c3d', rightCol = flash ? '#cbd6ac' : litLeft ? '#4b5c3d' : '#7f8f63';
        tpPoly(c, [[-38, -32], [0, -40], [0, 36], [-38, 32]], leftCol, '#2e3d29');
        tpPoly(c, [[0, -40], [38, -32], [38, 32], [0, 36]], rightCol, '#2e3d29');
        c.strokeStyle = '#2b3a2733'; c.lineWidth = 1; c.beginPath();
        for (let y = -26; y < 32; y += 12) { c.moveTo(-37, y + 2); c.lineTo(0, y - 2); c.lineTo(37, y + 2); } c.stroke();
        for (const [x, y, rx, ry, col] of [[-22, -16, 11, 8, '#33452d99'], [18, -22, 12, 7, '#6d7a4f99'], [-14, 14, 13, 9, '#6d7a4f88'], [20, 12, 10, 10, '#33452d99'], [-28, 2, 6, 10, '#2a3a2688']])
          tpBlob(c, x, y, rx, ry, p.id + x, col);
        c.save(); c.beginPath(); body.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.clip();
        c.strokeStyle = '#2a2f1e55'; c.lineWidth = .6; c.beginPath();
        for (let d = -70; d < 70; d += 6) { c.moveTo(-38, d - 38 * .6); c.lineTo(38, d + 38 * .6); } c.stroke();
        c.restore();
        c.strokeStyle = flash ? '#ffffff' : '#c4c59b'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, -40); c.lineTo(0, 36); c.stroke();
        tpPoly(c, [[-9, 33], [0, 36], [9, 33], [7, 41], [-7, 41]], '#1a2a1f', '#2e3d29');
        c.fillStyle = '#a7ae85'; c.fillRect(-25, -6, 8, 3); c.fillRect(17, -6, 8, 3);
        tpPoleShadow(c, 0, -40, shadow, 8, 1.6, FOREST_SHADOW);
        if (damaged) {
          tpPoly(c, [[-28, -20], [-13, -16], [-22, -7], [-11, -1], [-26, 5]], '#1a281e');
          tpPoly(c, [[14, 8], [28, 10], [24, 20], [16, 18]], '#1a281e');
          c.strokeStyle = '#a8a77c'; c.lineWidth = 1; c.beginPath(); c.moveTo(-26, -18); c.lineTo(-30, -24); c.moveTo(-12, -2); c.lineTo(-8, 3); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse }) {
        drawForestRubble(c, p, ellipse, ['#74815a', '#333d30', '#4e4430']);
        tpScorch(c, ellipse, 34, 28);
        tpPoly(c, [[-41, -21], [-13, -30], [5, -12], [-9, 6], [-35, 24]], '#58694a', '#354531');
        tpPoly(c, [[6, -27], [35, -18], [42, 17], [19, 27], [13, 7], [-2, 0]], '#3d533c', '#293d2d');
        c.strokeStyle = '#a49f72'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-6, -38); c.lineTo(10, 34); c.stroke();
        for (const [x, y] of TENT_STAKES) { c.fillStyle = '#4e4430'; c.fillRect(x - 1.2, y - 1.2, 2.4, 2.4); }
      }
    },
    forestRelayHut: {
      health: 12, radius: 46, placementRadius: 82, points: 65, flammable: true, customShadow: true,
      clearsCanopy: true,
      debrisColor: '#616c50', hitColor: '#c0c6a2', rotateCluster: true,
      cluster: [{ type: 'barrel', offset: [-61, 19] }, { type: 'crate', offset: [63, 26] }],
      // Top-down: mossy corrugated hut with a dish on the roof, a guyed lattice mast and a generator by the door.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8], time = 0 }) {
        const [lx, ly] = tpLight(shadow);
        tpBlob(c, 0, 2, 50, 40, p.id, '#5d65484d');
        c.strokeStyle = '#7d73574d'; c.lineWidth = 6; c.beginPath(); c.moveTo(-2, 34); c.lineTo(-6, 52); c.stroke();
        const mx = 36, my = -38;
        tpPoleShadow(c, mx, my, shadow, 70, 4, FOREST_SHADOW);
        tpShadow(c, tpRect(-42, -28, 42, 22), shadow, 18, FOREST_SHADOW);
        tpGable(c, -42, -28, 42, 22, shadow, { flash, lit: '#6f8661', shade: '#3e5340', edge: '#233428', ribs: '#1b2a2033', ribStep: 4 });
        for (const [x, y, rx, ry] of [[-30, -20, 9, 4], [10, 14, 12, 4], [-6, -10, 6, 3], [30, -6, 7, 3]]) tpBlob(c, x, y, rx, ry, p.id + x, '#5c7d3dbb');
        c.fillStyle = '#9a7c4a66'; for (let i = 0; i < 9; i++) c.fillRect(-36 + i * 9, (i * 17) % 40 - 22, 3, 1);
        tpShadow(c, tpRect(-30, -20, -14, -10), shadow, 4, FOREST_SHADOW);
        c.fillStyle = '#556052'; c.fillRect(-30, -20, 16, 10);
        c.strokeStyle = '#9ca98777'; c.lineWidth = .8; c.beginPath(); for (let x = -28; x < -14; x += 3) { c.moveTo(x, -19); c.lineTo(x, -11); } c.stroke();
        ellipse(c, -21, -15, 3, 3, '#2f3a30');
        const dx = 14, dy = 6;
        tpPoleShadow(c, dx, dy, shadow, 8, 9, FOREST_SHADOW);
        ellipse(c, dx, dy, 8, 8, '#59624f');
        const g = c.createRadialGradient(dx - lx * 3, dy - ly * 3, 1, dx, dy, 8);
        g.addColorStop(0, '#5c6658'); g.addColorStop(1, flash ? '#ffffff' : '#c9cfbd');
        ellipse(c, dx, dy, 7, 7, g);
        c.strokeStyle = '#3d463a'; c.lineWidth = 1; c.beginPath(); c.moveTo(dx, dy); c.lineTo(dx - 5, dy - 5); c.stroke();
        ellipse(c, dx - 5, dy - 5, 1.3, 1.3, '#3d463a');
        c.strokeStyle = '#c8c9a888'; c.lineWidth = .7; c.beginPath();
        for (const [ax, ay] of [[mx - 14, my - 6], [mx + 8, my - 8], [mx + 4, my + 12]]) { c.moveTo(mx, my); c.lineTo(ax, ay); }
        c.stroke();
        for (const [ax, ay] of [[mx - 14, my - 6], [mx + 8, my - 8], [mx + 4, my + 12]]) { c.fillStyle = '#3e3a2a'; c.fillRect(ax - 1, ay - 1, 2, 2); }
        c.strokeStyle = '#2f3b30'; c.lineWidth = 1.2; c.strokeRect(mx - 3.5, my - 3.5, 7, 7);
        c.beginPath(); c.moveTo(mx - 3.5, my - 3.5); c.lineTo(mx + 3.5, my + 3.5); c.moveTo(mx + 3.5, my - 3.5); c.lineTo(mx - 3.5, my + 3.5); c.stroke();
        ellipse(c, mx, my, 1.4, 1.4, Math.sin(time * 3 + p.id) > .6 ? '#ff5a3c' : '#5b2a22');
        tpShadow(c, tpRect(-12, 24, 6, 34), shadow, 8, FOREST_SHADOW);
        c.fillStyle = '#394937'; c.fillRect(-12, 24, 18, 10);
        c.fillStyle = flash ? '#ffffff' : '#5c6e52'; c.fillRect(-11, 25, 16, 8);
        c.fillStyle = '#2a3329'; for (let x = -9; x < 4; x += 3) c.fillRect(x, 26, 1.4, 6);
        c.fillStyle = '#c7bf8e'; c.fillRect(2, 28, 1.5, 2);
        c.strokeStyle = '#1d211a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(6, 29); c.bezierCurveTo(16, 30, 18, 26, 22, 22); c.stroke();
        if (damaged) {
          tpPoly(c, [[-18, 4], [0, 0], [6, 14], [-12, 18]], '#141d17');
          c.strokeStyle = '#8d9670'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-16, 6); c.lineTo(2, 14); c.moveTo(-8, 2); c.lineTo(-10, 17); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse }) {
        drawForestRubble(c, p, ellipse, ['#7f8968', '#333d30', '#56604a']);
        tpScorch(c, ellipse, 40, 30);
        tpPoly(c, [[-42, -24], [-8, -29], [3, -9], [-13, 3], [-38, 18]], '#5b7051', '#2f4433', 1.2);
        tpPoly(c, [[7, -28], [39, -20], [44, 18], [21, 24], [12, 6]], '#3f5844', '#283e2e', 1.2);
        c.strokeStyle = '#2f3b30'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(36, -38); c.lineTo(-10, 10); c.stroke();
        c.lineWidth = .8; c.beginPath(); for (let t = 0; t < 1; t += .1) { const x = 36 - 46 * t, y = -38 + 48 * t; c.moveTo(x - 3, y - 3); c.lineTo(x + 3, y + 3); } c.stroke();
        ellipse(c, 22, 14, 7, 5, '#8d9383');
        c.fillStyle = '#394937'; c.fillRect(-12, 24, 18, 10);
      }
    }
  },
  placement: {
    ...SHARED_PROP_PLACEMENT,
    compoundPool: [...SHARED_PROP_PLACEMENT.compoundPool, { type: 'forestLogPile', weight: 2 }],
    roadPool: [...SHARED_PROP_PLACEMENT.roadPool, { type: 'forestLogPile', weight: 4 }],
    landmarks: [
      { anchor: 'road', type: 'forestLogPile', count: 4 },
      { anchor: 'compound', type: 'forestFieldTent', count: 1 },
      { anchor: 'road', type: 'forestRelayHut', count: 2 }
    ]
  }
};
