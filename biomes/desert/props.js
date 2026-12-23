import { SHARED_PROP_PLACEMENT } from '../shared/props.js';
import { tpRect, tpPoly, tpShadow, tpLiftedShadow, tpPoleShadow, tpBlob, tpLight, tpRoof, tpGable, tpTracks, tpScorch, tpDebris } from '../shared/draw.js';

const SAND_SHADOW = '#2a1d0e48';

function desertPropWear(c, p, x, y, width, height, color) {
  c.fillStyle = color;
  for (let i = 0; i < 9; i++) {
    const u = (Math.sin((p.id + 1) * 7.13 + i * 4.7) + 1) / 2, v = (Math.sin((p.id + 1) * 3.71 + i * 9.3) + 1) / 2;
    c.fillRect(x + u * (width - 4), y + v * (height - 2), 1 + i % 4, 1 + i % 2);
  }
}

function drawDesertForecourt(c, p, ellipse) {
  c.fillStyle = '#aaa088'; c.fillRect(-66, -106, 132, 142);
  c.fillStyle = '#d4c29a44'; c.fillRect(-66, -106, 132, 3);
  c.strokeStyle = '#635e4b50'; c.lineWidth = 1;
  for (const x of [-44, -22, 0, 22, 44]) { c.beginPath(); c.moveTo(x, -105); c.lineTo(x, 35); c.stroke(); }
  for (const y of [-80, -44, -10]) { c.beginPath(); c.moveTo(-66, y); c.lineTo(66, y); c.stroke(); }
  c.fillStyle = '#efe4c0aa';
  for (const x of [-44, 0, 44]) {
    c.beginPath(); c.moveTo(x - 3, -54); c.lineTo(x + 3, -54); c.lineTo(x + 3, -48); c.lineTo(x + 6, -48); c.lineTo(x, -42); c.lineTo(x - 6, -48); c.lineTo(x - 3, -48); c.closePath(); c.fill();
  }
  for (const [x, y, r] of [[-38, -64, 9], [8, -60, 7], [40, -66, 8], [-12, -28, 6]]) { ellipse(c, x, y, r, r * .7, '#3a372b30'); ellipse(c, x + 1, y, r * .5, r * .35, '#29261d30'); }
  desertPropWear(c, p, -64, -102, 128, 132, '#bfae803f');
}

function drawDesertGarageFloor(c, p, ellipse) {
  c.fillStyle = '#9b927979'; c.fillRect(-66, -43, 132, 108);
  c.strokeStyle = '#635b454a'; c.lineWidth = 1;
  for (const x of [-23, 23]) { c.beginPath(); c.moveTo(x, -42); c.lineTo(x, 64); c.stroke(); }
  c.beginPath(); c.moveTo(-65, 17); c.lineTo(65, 17); c.stroke();
  for (const x of [-32, 29]) {
    ellipse(c, x, 36, 16, 8, '#393b2c38');
    c.strokeStyle = '#37382b35'; c.lineWidth = 3;
    for (const side of [-1, 1]) { c.beginPath(); c.moveTo(x + side * 11, 23); c.lineTo(x + side * 11, 59); c.stroke(); }
  }
  desertPropWear(c, p, -64, -41, 128, 103, '#d7bd8440');
}

const DESERT_WALL_SECTIONS = [[-28, -21, 8], [-21, -12, 12], [-12, -5, 4], [-5, 6, 13], [6, 15, 6], [15, 28, 10]];
const DESERT_OUTPOST_WALLS = [
  [-49, -38, -9, -32, 14], [1, -38, 49, -32, 16], [-49, -38, -43, 34, 12], [43, -38, 49, 34, 14],
  [-49, 28, -22, 34, 9], [22, 28, 49, 34, 11], [-2, -38, 4, -6, 16], [4, -9, 26, -3, 13]
];

function drawDesertTruckBody(c, p, { flash, ellipse }, burnt) {
  c.fillStyle = '#1e1f19';
  for (const x of [-34, -21, 31]) for (const y of [-20, 15]) c.fillRect(x - 6, y, 12, 5);
  c.fillStyle = '#34362b'; c.fillRect(-44, -16, 58, 32);
  c.fillStyle = burnt ? '#2c2a22' : flash ? '#f4e3b8' : '#7d6a47'; c.fillRect(-43, -15, 56, 30);
  c.fillStyle = burnt ? '#3a3328' : '#8f7a52';
  for (const y of [-15, 13]) c.fillRect(-43, y, 56, 2);
  c.strokeStyle = burnt ? '#55473399' : '#6b5a3c'; c.lineWidth = 1.4; c.beginPath();
  for (let x = -38; x < 12; x += 8) { c.moveTo(x, -14); c.lineTo(x, 14); } c.stroke();
  c.beginPath(); c.moveTo(16, -14); c.lineTo(36, -14); c.lineTo(45, -9); c.lineTo(45, 9); c.lineTo(36, 14); c.lineTo(16, 14); c.closePath();
  c.fillStyle = burnt ? '#2f2b23' : flash ? '#fbe8bf' : '#9a774c'; c.fill(); c.strokeStyle = '#3d3a2b'; c.lineWidth = 1; c.stroke();
  c.fillStyle = burnt ? '#3a352a' : '#a88758'; c.fillRect(18, -11, 13, 22);
  c.fillStyle = burnt ? '#14130f' : '#2b3a34'; c.fillRect(31, -11, 4, 22);
  c.fillStyle = '#c9b07a55'; c.fillRect(31.5, -10, 1.2, 20);
  c.fillStyle = '#4c4636'; c.fillRect(37, -8, 7, 16);
  c.fillStyle = '#26271f'; c.fillRect(32, -16, 3, 2); c.fillRect(32, 14, 3, 2);
  ellipse(c, 15, -12, 2, 2, '#2a2b22');
}

const DESERT_WRECK_TRUCK = {
  health: 6, radius: 54, points: 35, flammable: true, customShadow: true,
  debrisColor: '#59472e', hitColor: '#b09766',
  // Top-down: stranded cargo truck with a torn tarp over the bed, half buried in drifted sand.
  draw(c, p, { flash, damaged, ellipse, shadow = [6, 8] }) {
    tpShadow(c, [[-44, -16], [36, -16], [45, -9], [45, 9], [36, 16], [-44, 16]], shadow, 12, SAND_SHADOW);
    drawDesertTruckBody(c, p, { flash, ellipse }, false);
    c.beginPath(); c.moveTo(-43, -15); c.lineTo(-6, -15); c.lineTo(-12, -2); c.lineTo(4, 6); c.lineTo(-2, 15); c.lineTo(-43, 15); c.closePath();
    c.fillStyle = flash ? '#fff0c8' : '#a69468'; c.fill();
    c.strokeStyle = '#776843'; c.lineWidth = 1; c.beginPath();
    for (const x of [-36, -26, -16]) { c.moveTo(x, -15); c.lineTo(x, 15); } c.stroke();
    c.strokeStyle = '#3d3829'; c.lineWidth = 2; c.beginPath(); c.moveTo(2, -14); c.lineTo(2, 14); c.moveTo(10, -14); c.lineTo(10, 14); c.stroke();
    ellipse(c, -30, 21, 6, 6, '#23241d'); ellipse(c, -30, 21, 2.5, 2.5, '#6b6450');
    c.beginPath(); c.moveTo(-50, 14); c.quadraticCurveTo(-40, 26, -12, 24); c.quadraticCurveTo(6, 23, 20, 18);
    c.quadraticCurveTo(0, 16, -20, 15); c.quadraticCurveTo(-40, 14, -50, 14); c.fillStyle = '#d4bd8c'; c.fill();
    tpBlob(c, 26, 3, 6, 5, p.id, '#c9b083cc');
    desertPropWear(c, p, -43, -14, 56, 28, '#c8a86a55');
    if (damaged) {
      ellipse(c, 24, 2, 11, 8, '#20271ee0');
      tpPoly(c, [[-24, -10], [-12, -14], [-4, -4], [-16, 5]], '#24291f');
    }
  },
  drawDestroyed(c, p, { ellipse }) {
    tpScorch(c, ellipse, 54, 28);
    drawDesertTruckBody(c, p, { ellipse }, true);
    c.strokeStyle = '#6e5a3c'; c.lineWidth = 1.5; c.beginPath();
    for (let x = -38; x < 12; x += 8) { c.moveTo(x, -15); c.quadraticCurveTo(x + 3, 0, x, 15); } c.stroke();
    ellipse(c, 24, 0, 8, 6, '#0d0d0bcc');
    tpDebris(c, p, 12, 50, 26, ['#4a3e2c', '#2a2620', '#8e7650']);
    desertPropWear(c, p, -45, -19, 89, 39, '#98805166');
  }
};
export const DESERT_PROPS = {
  types: {
    desertFuelPump: {
      health: 2, radius: 19, points: 45, explosive: true,
      explosionRadius: 95, explosionDamage: 40, chainDamage: 2,
      destructionEffect: 'fuel',
      debrisColor: '#713d2d', hitColor: '#d8b381', customShadow: true,
      // Top-down: raised pump island with bollards, a dispenser cabinet and a coiled hose.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8] }) {
        const [lx, ly] = tpLight(shadow);
        tpShadow(c, tpRect(-15, -20, 15, 17), shadow, 2, SAND_SHADOW);
        tpRoof(c, -15, -20, 15, 17, shadow, { flash: false, edge: '#7d755e', roof: '#c3b898', inset: 1.5, tint: '#5a4a2a30' });
        c.fillStyle = '#d9b443'; c.fillRect(-15, -20, 30, 3); c.fillRect(-15, 14, 30, 3);
        c.fillStyle = '#2d2a22'; for (let x = -13; x < 15; x += 6) { c.fillRect(x, -20, 3, 3); c.fillRect(x, 14, 3, 3); }
        tpShadow(c, tpRect(-9, -11, 9, 8), shadow, 16, SAND_SHADOW);
        c.fillStyle = '#5a3328'; c.fillRect(-9, -11, 18, 19);
        c.fillStyle = flash ? '#fff1cb' : '#b45a3f'; c.fillRect(-8, -10, 16, 17);
        c.fillStyle = flash ? '#fff6db' : '#e6d6b0'; c.fillRect(-8, -10, 16, 6);
        c.fillStyle = '#f7ecd0aa'; c.fillRect(lx < 0 ? -8 : 6.5, -10, 1.5, 17);
        c.fillStyle = '#2b3a33'; c.fillRect(-5, -8, 10, 2);
        c.strokeStyle = '#1c251f'; c.lineWidth = 2.4; c.lineCap = 'round';
        c.beginPath(); c.moveTo(9, -4); c.bezierCurveTo(15, -2, 14, 6, 9, 10); c.bezierCurveTo(5, 13, 1, 12, 2, 9); c.stroke();
        c.lineCap = 'butt';
        tpPoly(c, [[1, 7], [5, 7], [6, 10], [3, 12], [0, 10]], '#494f43', '#191f1b');
        for (const [x, y] of [[-13, -15], [13, -15], [-13, 12], [13, 12]]) {
          tpPoleShadow(c, x, y, shadow, 6, 3.4, SAND_SHADOW);
          ellipse(c, x, y, 1.9, 1.9, '#d1ae50'); ellipse(c, x + lx * .5, y + ly * .5, 1, 1, '#f2d88a');
        }
        desertPropWear(c, p, -14, -18, 28, 32, '#e0b07b50');
        if (damaged) {
          tpPoly(c, [[-7, -9], [1, -6], [-2, 0], [-7, -2]], '#30372b');
          c.strokeStyle = '#482d22'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(3, -3); c.lineTo(-2, 2); c.lineTo(4, 6); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse }) {
        tpScorch(c, ellipse, 24, 20);
        c.fillStyle = '#5e574477'; c.fillRect(-15, -20, 30, 37);
        tpPoly(c, [[-9, -8], [7, -11], [10, 8], [-8, 10]], '#2d2a22', '#191a15');
        c.fillStyle = '#79432f'; c.fillRect(-7, -2, 12, 7);
        tpDebris(c, p, 8, 18, 16, ['#3b352a', '#79432f', '#9b8c68'], .7);
        c.strokeStyle = '#242c23'; c.lineWidth = 2; c.beginPath(); c.moveTo(8, 1); c.bezierCurveTo(23, 12, 9, 22, 5, 13); c.stroke();
      }
    },
    desertFuelCanopy: {
      health: 12, radius: 58, placementRadius: 132, points: 60, flammable: true,
      clearsCanopy: true,
      destructionEffect: 'fuel',
      debrisColor: '#756450', hitColor: '#c4b38b', rotateCluster: true, customShadow: true,
      cluster: [
        { type: 'desertFuelPump', offset: [-44, -84] },
        { type: 'desertFuelPump', offset: [0, -84] },
        { type: 'desertFuelPump', offset: [44, -84] },
        { type: 'barrel', offset: [85, 0] },
        { type: 'barrel', offset: [85, 26] }
      ],
      // Top-down: flat canopy on two pillars over the forecourt, branded fascia band around the edge.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8] }) {
        drawDesertForecourt(c, p, ellipse);
        const roof = tpRect(-56, -26, 56, 26);
        for (const x of [-40, 40]) tpPoleShadow(c, x, 0, shadow, 34, 5, SAND_SHADOW);
        tpLiftedShadow(c, roof, shadow, 34, SAND_SHADOW);
        c.fillStyle = '#7c2f22'; c.fillRect(-56, -26, 112, 52);
        c.fillStyle = flash ? '#fff0c8' : '#a94e37'; c.fillRect(-55, -25, 110, 50);
        c.fillStyle = '#efe0b8'; c.fillRect(-55, -25, 110, 2); c.fillRect(-55, 23, 110, 2);
        tpRoof(c, -50, -20, 50, 20, shadow, { flash, edge: '#8d815f', roof: '#d6caa5', inset: 1.5, tint: '#5a4a2a33' });
        c.strokeStyle = '#a89b7666'; c.lineWidth = 1; c.beginPath();
        for (let x = -38; x < 50; x += 12.5) { c.moveTo(x, -18); c.lineTo(x, 18); } c.stroke();
        for (const [x, y] of [[-46, -16], [46, 16]]) ellipse(c, x, y, 1.6, 1.6, '#4e4634');
        tpShadow(c, tpRect(-30, -10, -12, 2), shadow, 6, SAND_SHADOW);
        c.fillStyle = flash ? '#ffffff' : '#9da195'; c.fillRect(-30, -10, 18, 12);
        ellipse(c, -21, -4, 4, 4, '#3f433b'); c.strokeStyle = '#9da195'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(-24, -4); c.lineTo(-18, -4); c.moveTo(-21, -7); c.lineTo(-21, -1); c.stroke();
        tpShadow(c, tpRect(10, 6, 34, 12), shadow, 8, SAND_SHADOW);
        c.fillStyle = '#e6d6aa'; c.fillRect(10, 6, 24, 6); c.fillStyle = '#9b4936'; c.fillRect(12, 7.5, 20, 3);
        tpBlob(c, 38, -12, 10, 5, p.id, '#cdb68acc');
        desertPropWear(c, p, -50, -20, 100, 40, '#76563a45');
        if (damaged) {
          tpPoly(c, [[-30, 2], [-14, 6], [-10, 16], [-26, 18]], '#2c2a22');
          c.strokeStyle = '#7a6a4c'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-28, 4); c.lineTo(-12, 16); c.moveTo(-22, 3); c.lineTo(-24, 18); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse }) {
        drawDesertForecourt(c, p, ellipse);
        tpScorch(c, ellipse, 58, 34);
        tpPoly(c, [[-54, -18], [-4, -26], [6, 10], [-44, 22]], '#8a7d5c', '#4f4733', 1.5);
        tpPoly(c, [[6, -22], [52, -14], [50, 22], [14, 24]], '#a2482f', '#5a2a1e', 1.5);
        c.strokeStyle = '#4c4636'; c.lineWidth = 1.6; c.beginPath();
        for (let x = -44; x < 0; x += 10) { c.moveTo(x, -18); c.lineTo(x + 6, 18); } c.stroke();
        for (const x of [-40, 40]) { ellipse(c, x, 0, 4, 4, '#3c3a2f'); }
        tpDebris(c, p, 14, 54, 30, ['#3b352a', '#a94e37', '#d6caa5']);
      }
    },
    desertGarage: {
      health: 18, radius: 72, placementRadius: 155, points: 85, flammable: true,
      clearsCanopy: true,
      customShadow: true, rotateCluster: true, debrisColor: '#79684c', hitColor: '#d3bd8b',
      cluster: [
        { type: 'barrel', offset: [-103, 9] },
        { type: 'barrel', offset: [-104, 34] },
        { type: 'barrel', offset: [-83, 59] },
        { type: 'crate', offset: [96, 38] },
        { type: 'crate', offset: [121, 51] },
        { type: 'crate', offset: [94, -21], chance: .7 }
      ],
      // Top-down: corrugated gable-roof workshop with skylights, rust and a roof water tank; bays open onto the apron.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8] }) {
        drawDesertGarageFloor(c, p, ellipse);
        tpShadow(c, tpRect(-60, -37, 60, 42), shadow, 20, SAND_SHADOW);
        c.fillStyle = '#1b1a14'; for (const x of [-51, 8]) c.fillRect(x, 40, 43, 3);
        tpGable(c, -60, -37, 60, 42, shadow, { flash, lit: '#c9b78c', shade: '#8a7854', edge: '#5c543d', ribs: '#5c543d30', ribStep: 4 });
        for (const [x, y, r] of [[-34, -22, 9], [22, 24, 11], [44, -12, 7]]) tpBlob(c, x, y, r, r * .6, p.id + x, '#8e4834aa');
        c.fillStyle = '#e8eee2bb';
        for (const x of [-42, -10, 22]) { c.fillRect(x, -30, 10, 22); c.fillRect(x + 6, 10, 10, 22); }
        c.strokeStyle = '#8d9a8f'; c.lineWidth = .8; c.beginPath();
        for (const x of [-42, -10, 22]) { c.moveTo(x, -19); c.lineTo(x + 10, -19); c.moveTo(x + 6, 21); c.lineTo(x + 16, 21); } c.stroke();
        c.strokeStyle = '#efe3c0'; c.lineWidth = 2; c.beginPath(); c.moveTo(-60, 2.5); c.lineTo(60, 2.5); c.stroke();
        const [lx, ly] = tpLight(shadow);
        tpPoleShadow(c, 46, -24, shadow, 12, 15, SAND_SHADOW);
        ellipse(c, 46, -24, 7.5, 7.5, '#5f5843');
        const tank = c.createRadialGradient(46 + lx * 3, -24 + ly * 3, 1, 46, -24, 7.5);
        tank.addColorStop(0, flash ? '#ffffff' : '#d8d2bc'); tank.addColorStop(1, '#7d775f');
        ellipse(c, 46, -24, 6.5, 6.5, tank); ellipse(c, 46, -24, 2, 2, '#4b4636');
        tpPoleShadow(c, -50, 30, shadow, 10, 3, SAND_SHADOW); ellipse(c, -50, 30, 2.2, 2.2, '#3a372b');
        c.beginPath(); c.moveTo(-60, -37); c.quadraticCurveTo(-30, -46, 0, -40); c.quadraticCurveTo(30, -44, 60, -37); c.closePath();
        c.fillStyle = '#d8c194'; c.fill();
        desertPropWear(c, p, -59, -36, 117, 76, '#5e503440');
        if (damaged) {
          ellipse(c, -38, 16, 10, 7, '#1d1c16');
          c.strokeStyle = '#6e5f42'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-46, 16); c.lineTo(-30, 16); c.moveTo(-42, 11); c.lineTo(-42, 21); c.moveTo(-34, 11); c.lineTo(-34, 21); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse }) {
        drawDesertGarageFloor(c, p, ellipse);
        tpScorch(c, ellipse, 66, 46);
        tpPoly(c, [[-58, -35], [-8, -33], [-14, 0], [-56, 4]], '#8a7854', '#4f4733', 1.4);
        tpPoly(c, [[4, -30], [58, -36], [56, -4], [10, 2]], '#a48f63', '#5c543d', 1.4);
        tpPoly(c, [[-40, 8], [20, 4], [34, 38], [-30, 40]], '#6c5e42', '#3e3a2c', 1.4);
        c.strokeStyle = '#38362b'; c.lineWidth = 2.2; c.beginPath();
        for (let x = -50; x < 56; x += 14) { c.moveTo(x, -36); c.lineTo(x + 4, 40); } c.stroke();
        c.fillStyle = '#5b5039'; c.fillRect(-60, -37, 6, 79); c.fillRect(54, -10, 6, 52);
        ellipse(c, 46, -20, 7, 5, '#4b4636');
        tpDebris(c, p, 16, 62, 40, ['#3b352a', '#8e4834', '#c9b78c']);
      }
    },
    desertWreckTruck: DESERT_WRECK_TRUCK,
    desertConvoy: {
      ...DESERT_WRECK_TRUCK,
      placementRadius: 205, rotateCluster: true,
      cluster: [
        { type: 'desertWreckTruck', offset: [-118, 31] },
        { type: 'crate', offset: [-37, 89] },
        { type: 'crate', offset: [-10, 110] },
        { type: 'crate', offset: [-68, 109], chance: .7 },
        { type: 'crate', offset: [68, -48] },
        { type: 'crate', offset: [98, -38] },
        { type: 'barrel', offset: [83, 30] },
        { type: 'barrel', offset: [105, 45] }
      ]
    },
    desertRuinedWall: {
      health: 5, radius: 31, points: 15, customShadow: true,
      debrisColor: '#857452', hitColor: '#c4ae7f', destructionEffect: 'concrete', cover: true,
      // Top-down: broken mud-brick wall; each section has its own height and casts its own shadow.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8] }) {
        const sections = damaged ? DESERT_WALL_SECTIONS.map(([a, b, h], i) => [a, b, i === 2 ? 2 : h]) : DESERT_WALL_SECTIONS;
        tpDebris(c, p, 9, 26, 12, ['#a08b61', '#c1a77a'], .7);
        for (const [x0, x1, h] of sections) tpShadow(c, tpRect(x0, -4, x1, 4), shadow, h, SAND_SHADOW);
        for (const [i, [x0, x1, h]] of sections.entries()) {
          const top = flash ? '#f0dcb0' : h > 9 ? '#bca57a' : '#ad9870';
          tpPoly(c, [[x0, -4 + (i % 2) * .6], [x1, -4], [x1, 4 - (i % 3) * .5], [x0, 4]], top, '#6e6044', .8);
          c.strokeStyle = '#7a694b88'; c.lineWidth = .7; c.beginPath();
          c.moveTo(x0 + 1, 0); c.lineTo(x1 - 1, 0);
          for (let x = x0 + 3 + (i % 2) * 2; x < x1 - 1; x += 5) { c.moveTo(x, -4); c.lineTo(x, 0); c.moveTo(x + 2.5, 0); c.lineTo(x + 2.5, 4); }
          c.stroke();
        }
        desertPropWear(c, p, -26, -4, 52, 8, '#dfc18a65');
      },
      drawDestroyed(c, p, { ellipse }) {
        ellipse(c, 0, 2, 33, 13, '#4d493147');
        for (const [x0, x1] of [[-28, -20], [10, 18]]) tpPoly(c, tpRect(x0, -4, x1, 4), '#a08a60', '#6b5d41', .8);
        tpDebris(c, p, 16, 28, 10, ['#c1a77a', '#a08b61', '#7a694b']);
      }
    },
    desertRuinedOutpost: {
      health: 13, radius: 64, placementRadius: 300, points: 65, flammable: true,
      clearsCanopy: true,
      customShadow: true, rotateCluster: true, debrisColor: '#847354', hitColor: '#cbb587',
      cluster: [
        { type: 'desertWatchtower', offset: [177, -60] },
        { type: 'desertRuinedWall', offset: [-100, -65] },
        { type: 'desertRuinedWall', offset: [-15, -108] },
        { type: 'desertRuinedWall', offset: [78, -98] },
        { type: 'desertRuinedWall', offset: [-100, 72] },
        { type: 'desertRuinedWall', offset: [0, 108] },
        { type: 'desertRuinedWall', offset: [105, 80] },
        { type: 'sandbags', offset: [160, 10] },
        { type: 'sandbags', offset: [230, 0] },
        { type: 'crate', offset: [-100, 15] },
        { type: 'crate', offset: [-127, 0] },
        { type: 'barrel', offset: [87, 4] },
        { type: 'barrel', offset: [97, 28] }
      ],
      // Top-down: roofless mud-brick compound; one room keeps its flat roof, the other has caved in.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8] }) {
        c.fillStyle = '#b8a174'; c.fillRect(-52, -43, 104, 91);
        c.fillStyle = '#a28c62'; c.fillRect(-46, -35, 92, 66);
        tpDebris(c, p, 12, 40, 28, ['#c1a77a', '#8d7a55'], .8);
        for (const [x0, y0, x1, y1, h] of DESERT_OUTPOST_WALLS) tpShadow(c, tpRect(x0, y0, x1, y1), shadow, h, SAND_SHADOW);
        tpShadow(c, tpRect(4, -38, 49, -6), shadow, 14, SAND_SHADOW);
        tpPoly(c, [[-40, -30], [-12, -32], [-6, -6], [-24, 4], [-40, -2]], '#6f5c3f', '#4a3d29', 1.2);
        c.strokeStyle = '#4a3d29'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-38, -24); c.lineTo(-8, -10); c.moveTo(-32, -30); c.lineTo(-22, 2); c.stroke();
        for (const [x0, y0, x1, y1] of DESERT_OUTPOST_WALLS) tpPoly(c, tpRect(x0, y0, x1, y1), flash ? '#f0dcad' : '#bea77b', '#716042', .8);
        tpRoof(c, 4, -38, 49, -6, shadow, { flash, edge: '#8b7650', roof: '#b9a274', inset: 2.5, tint: '#5a4a2a40' });
        c.fillStyle = '#1f1d17'; c.beginPath(); c.moveTo(14, -24); c.lineTo(24, -28); c.lineTo(28, -18); c.lineTo(18, -14); c.closePath(); c.fill();
        c.strokeStyle = '#6b5636'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(12, -26); c.lineTo(30, -26); c.moveTo(12, -19); c.lineTo(30, -19); c.stroke();
        tpPoleShadow(c, 40, -14, shadow, 40, 2, SAND_SHADOW);
        ellipse(c, 40, -14, 1.8, 1.8, '#3c3a2c');
        c.strokeStyle = '#3c3a2c'; c.lineWidth = .8; c.beginPath(); c.moveTo(34, -14); c.lineTo(46, -14); c.stroke();
        tpBlob(c, -30, 24, 12, 6, p.id, '#c9b083'); tpBlob(c, 30, 26, 9, 5, p.id + 3, '#c9b083');
        desertPropWear(c, p, -49, -39, 98, 79, '#e0bf8440');
        if (damaged) {
          ellipse(c, -6, 12, 14, 9, '#343b2ba8');
          c.strokeStyle = '#5c4c32'; c.lineWidth = 2; c.beginPath(); c.moveTo(44, -34); c.lineTo(38, -22); c.lineTo(45, -12); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse }) {
        c.fillStyle = '#927f5b70'; c.fillRect(-52, -43, 104, 91);
        tpScorch(c, ellipse, 54, 40);
        for (const [i, [x0, y0, x1, y1]] of DESERT_OUTPOST_WALLS.entries()) if (i % 2 === 0) tpPoly(c, tpRect(x0, y0, x1, y1), '#9c875f', '#62563c', .8);
        tpPoly(c, [[4, -36], [46, -32], [40, -8], [10, -12]], '#6f5c3f', '#4a3d29', 1.2);
        tpDebris(c, p, 22, 46, 34, ['#ad9467', '#7a694b', '#4a3d29']);
      }
    },
    desertWatchtower: {
      health: 14, radius: 48, placementRadius: 105, points: 75, flammable: true,
      clearsCanopy: true,
      debrisColor: '#66553a', hitColor: '#c6b383', rotateCluster: true, customShadow: true,
      cluster: [
        { type: 'sandbags', offset: [-74, 14] },
        { type: 'sandbags', offset: [74, 14] }
      ],
      // Top-down: tall timber tower; splayed legs reach past the tin roof, and the raised cabin throws a long shadow.
      draw(c, p, { flash, damaged, ellipse, shadow = [6, 8], time = 0 }) {
        const feet = [[-34, -32], [34, -32], [34, 30], [-34, 30]], corners = [[-24, -22], [24, -22], [24, 20], [-24, 20]];
        for (const [x, y] of feet) tpPoleShadow(c, x, y, shadow, 44, 3, SAND_SHADOW);
        tpLiftedShadow(c, tpRect(-30, -28, 30, 26), shadow, 44, SAND_SHADOW);
        c.strokeStyle = '#8a7551'; c.lineWidth = 1.6; c.beginPath();
        c.moveTo(-34, -32); c.lineTo(34, -32); c.moveTo(34, 30); c.lineTo(-34, 30); c.moveTo(-34, -32); c.lineTo(-34, 30); c.moveTo(34, -32); c.lineTo(34, 30); c.stroke();
        for (const [i, [x, y]] of feet.entries()) {
          c.fillStyle = '#b4a687'; c.fillRect(x - 4, y - 4, 8, 8);
          c.strokeStyle = '#514833'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(x, y); c.lineTo(...corners[i]); c.stroke();
        }
        c.strokeStyle = '#bdab7a'; c.lineWidth = 2; c.beginPath(); c.moveTo(-7, 24); c.lineTo(-8, 44); c.moveTo(7, 24); c.lineTo(8, 44); c.stroke();
        c.lineWidth = 1.2; c.beginPath(); for (let y = 28; y < 44; y += 4) { c.moveTo(-7.5, y); c.lineTo(7.5, y); } c.stroke();
        tpGable(c, -30, -28, 30, 26, shadow, { flash, lit: '#a7aa80', shade: '#5d694c', edge: '#3f4834', ribs: '#2e382a33', ribStep: 4 });
        tpBlob(c, -12, -16, 9, 5, p.id, '#c9b083aa'); tpBlob(c, 16, 18, 8, 4, p.id + 2, '#c9b083aa');
        c.fillStyle = '#7a3f2c99'; c.fillRect(8, -24, 10, 7);
        tpPoleShadow(c, 26, -24, shadow, 22, 1.5, SAND_SHADOW);
        ellipse(c, 26, -24, 1.6, 1.6, '#3c3a2c');
        const wave = Math.sin(time * 4 + p.id) * 2;
        tpPoly(c, [[26, -24], [36, -26 + wave], [35, -20 + wave], [26, -21]], '#b9472f');
        desertPropWear(c, p, -28, -26, 56, 50, '#c2b38535');
        if (damaged) {
          tpPoly(c, [[-22, -18], [-8, -22], [-4, -6], [-18, -2]], '#2c3628');
          c.strokeStyle = '#bcaa7c'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-20, -16); c.lineTo(-6, -8); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse }) {
        tpScorch(c, ellipse, 44, 34);
        tpPoly(c, [[-30, -22], [0, -14], [6, 20], [-32, 14]], '#6e7854', '#434c35', 1.2);
        tpPoly(c, [[4, -20], [28, -24], [34, 12], [8, 22]], '#536046', '#3c4531', 1.2);
        c.strokeStyle = '#796342'; c.lineWidth = 4; c.beginPath(); c.moveTo(-36, 24); c.lineTo(26, -10); c.moveTo(-28, -32); c.lineTo(30, 30); c.stroke();
        for (const [x, y] of [[-34, -32], [34, -32], [34, 30], [-34, 30]]) { c.fillStyle = '#9e9277'; c.fillRect(x - 4, y - 4, 8, 8); }
        tpDebris(c, p, 12, 38, 30, ['#aa9262', '#514833']);
      }
    }
  },
  placement: {
    ...SHARED_PROP_PLACEMENT,
    landmarks: [
      { anchor: 'road', type: 'desertFuelCanopy', count: 5 },
      { anchor: 'compound', type: 'desertWatchtower', count: 1 },
      { anchor: 'road', type: 'desertGarage', count: 3 },
      { anchor: 'road', type: 'desertConvoy', count: 3 },
      { anchor: 'compound', type: 'desertRuinedOutpost', count: 1 }
    ]
  }
};
