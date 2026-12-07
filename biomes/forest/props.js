import { SHARED_PROP_PLACEMENT } from '../shared/props.js';

function drawForestTimber(c, ellipse, broken = false) {
  for (let row = 0; row < 3; row++) {
    const y = -12 + row * 11, left = broken && row === 1 ? -12 : -30, right = broken && row === 2 ? 18 : 30;
    c.fillStyle = '#30362a'; c.fillRect(left + 3, y + 3, right - left, 10);
    c.fillStyle = row % 2 ? '#645338' : '#776044'; c.fillRect(left, y, right - left, 10);
    c.strokeStyle = '#a08a5b66'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(left + 4, y + 2); c.lineTo(right - 3, y + 2); c.moveTo(left + 9, y + 7); c.lineTo(right - 9, y + 7); c.stroke();
    for (const x of [left, right]) {
      ellipse(c, x, y + 5, 3.5, 5, '#b39b6c');
      c.strokeStyle = '#796343'; c.beginPath(); c.ellipse(x, y + 5, 1.8, 3.3, 0, 0, Math.PI * 2); c.stroke();
      ellipse(c, x, y + 5, .7, 1, '#655236');
    }
    if (broken && row === 1) {
      c.strokeStyle = '#b7a077'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(left, y); c.lineTo(left - 8, y + 3); c.moveTo(left, y + 5); c.lineTo(left - 5, y + 8); c.stroke();
    }
  }
}

function drawForestPropRubble(c, p, ellipse, color) {
  ellipse(c, 0, 0, p.radius * 1.1, p.radius * .7, '#13201666');
  for (let i = 0; i < 10; i++) {
    const x = Math.sin(p.id * 3.1 + i * 4.7) * p.radius * .8, y = Math.cos(p.id * 2.3 + i * 5.1) * p.radius * .6;
    c.save(); c.translate(x, y); c.rotate(i * .7);
    c.fillStyle = i % 2 ? color : '#333d30'; c.fillRect(-6, -2, 9 + i % 4, 3);
    c.restore();
  }
}

export const FOREST_PROPS = {
  types: {
    forestLogPile: {
      health: 5, radius: 32, placementRadius: 42, points: 25, flammable: true,
      debrisColor: '#776044', hitColor: '#c5ad7f',
      draw(c, p, { flash, damaged, ellipse }) {
        drawForestTimber(c, ellipse, damaged);
        c.strokeStyle = flash ? '#efe2b8' : '#384735'; c.lineWidth = 3;
        for (const x of [-18, 18]) { c.beginPath(); c.moveTo(x, -13); c.lineTo(x, 20); c.stroke(); }
        c.strokeStyle = '#9b9e7b'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(-19, -13); c.lineTo(-19, 20); c.moveTo(17, -13); c.lineTo(17, 20); c.stroke();
        c.fillStyle = '#5c71423f'; c.fillRect(-26, -11, 43, 3);
      },
      drawDestroyed(c, p, { ellipse }) {
        drawForestPropRubble(c, p, ellipse, '#8e7650');
        c.save(); c.rotate(.18); drawForestTimber(c, ellipse, true); c.restore();
        ellipse(c, -3, 3, 19, 10, '#1b231c88');
      }
    },
    forestFieldTent: {
      health: 9, radius: 42, placementRadius: 70, points: 50, flammable: true, customShadow: true,
      clearsCanopy: true,
      debrisColor: '#62734e', hitColor: '#b7c391', rotateCluster: true,
      cluster: [{ type: 'crate', offset: [-57, 27] }, { type: 'sandbags', offset: [55, 24] }],
      draw(c, p, { flash, damaged, ellipse, path, shadow }) {
        c.fillStyle = '#636d4b44'; c.fillRect(-46, -35, 92, 75);
        c.fillStyle = '#13201640'; c.fillRect(-39 + shadow[0] * 1.6, -29 + shadow[1] * 1.6, 82, 61);
        c.strokeStyle = '#b2ac7a'; c.lineWidth = 1;
        for (const x of [-1, 1]) for (const y of [-1, 1]) {
          c.beginPath(); c.moveTo(x * 36, y * 24); c.lineTo(x * 48, y * 36); c.stroke();
          c.fillStyle = '#594f37'; c.fillRect(x * 48 - 1, y * 36 - 1, 3, 3);
        }
        path(c, [[-39, -28], [0, -39], [40, -28], [40, 28], [0, 17], [-39, 28]], '#354732', '#263a2c');
        path(c, [[-39, -28], [0, -39], [0, 17], [-39, 28]], flash ? '#c8d3a5' : '#82906a', '#46583d');
        path(c, [[0, -39], [40, -28], [40, 28], [0, 17]], flash ? '#a4b489' : '#5a704e', '#354c36');
        path(c, [[-26, -29], [-9, -34], [-4, -23], [-12, -9], [-7, 5], [-28, 16], [-35, 7], [-22, -9]], '#536b4b66');
        path(c, [[9, -31], [29, -26], [24, -9], [34, 3], [26, 19], [13, 14], [18, -1], [6, -12]], '#334c3c66');
        c.strokeStyle = '#bbc19988'; c.lineWidth = 1;
        for (const y of [-25, -9, 7]) { c.beginPath(); c.moveTo(-38, y); c.lineTo(0, y - 10); c.lineTo(39, y); c.stroke(); }
        c.strokeStyle = '#c4c59b'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -39); c.lineTo(0, 17); c.stroke();
        path(c, [[-39, 28], [0, 17], [40, 28], [36, 36], [-34, 36]], '#485c3e');
        path(c, [[-12, 31], [0, 21], [13, 31], [13, 36], [-12, 36]], '#172e23');
        c.fillStyle = '#9ba77a'; c.fillRect(-29, -5, 12, 9); c.fillRect(19, -5, 12, 9);
        c.fillStyle = '#2c4435'; c.fillRect(-28, -4, 10, 7); c.fillRect(20, -4, 10, 7);
        if (damaged) {
          path(c, [[-28, -20], [-13, -16], [-22, -7], [-11, -1], [-26, 5]], '#233627');
          ellipse(c, 22, 12, 10, 7, '#24352777');
        }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        drawForestPropRubble(c, p, ellipse, '#74815a');
        path(c, [[-41, -21], [-13, -30], [5, -12], [-9, 6], [-35, 24]], '#58694a', '#354531');
        path(c, [[6, -27], [35, -18], [42, 17], [19, 27], [13, 7], [-2, 0]], '#3d533c', '#293d2d');
        c.strokeStyle = '#a49f72'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-39, -28); c.lineTo(30, 26); c.moveTo(0, -35); c.lineTo(13, 30); c.stroke();
        ellipse(c, 3, 0, 23, 16, '#17251d88');
      }
    },
    forestRelayHut: {
      health: 12, radius: 46, placementRadius: 82, points: 65, flammable: true, customShadow: true,
      clearsCanopy: true,
      debrisColor: '#616c50', hitColor: '#c0c6a2', rotateCluster: true,
      cluster: [{ type: 'barrel', offset: [-61, 19] }, { type: 'crate', offset: [63, 26] }],
      draw(c, p, { flash, damaged, ellipse, path, shadow }) {
        c.fillStyle = '#6e77584d'; c.fillRect(-49, -38, 98, 79);
        c.fillStyle = '#111e1744'; c.fillRect(-40 + shadow[0] * 2, -30 + shadow[1] * 2, 84, 66);
        c.fillStyle = '#494e3b'; c.fillRect(-40, -24, 80, 57);
        c.fillStyle = '#7e8160'; c.fillRect(-40, 22, 80, 11);
        c.fillStyle = '#b0aa7c'; c.fillRect(-39, 22, 78, 2);
        path(c, [[-44, -30], [0, -38], [44, -30], [44, 21], [0, 13], [-44, 21]], '#374a39', '#273c2c');
        path(c, [[-44, -30], [0, -38], [0, 13], [-44, 21]], flash ? '#c6cfaa' : '#879575');
        path(c, [[0, -38], [44, -30], [44, 21], [0, 13]], flash ? '#9eb38f' : '#576e56');
        c.strokeStyle = '#243a303e'; c.lineWidth = 1;
        for (let y = -28; y < 16; y += 5) { c.beginPath(); c.moveTo(-43, y); c.lineTo(0, y - 8); c.lineTo(43, y); c.stroke(); }
        c.fillStyle = '#3e5b3e66';
        for (let i = 0; i < 7; i++) c.fillRect(-40 + i * 11, i % 2 ? 10 : -25, 8, 4);
        c.strokeStyle = '#bbc49c'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -38); c.lineTo(0, 13); c.stroke();
        c.fillStyle = '#23372c'; c.fillRect(-26, 24, 15, 7); c.fillRect(13, 24, 15, 7);
        c.fillStyle = '#8ea99a'; c.fillRect(-25, 24, 13, 2); c.fillRect(14, 24, 13, 2);
        c.fillStyle = '#394937'; c.fillRect(-8, 23, 13, 11);
        c.fillStyle = '#c7bf8e'; c.fillRect(2, 28, 1.5, 2);
        c.strokeStyle = '#314335'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(28, -5); c.lineTo(31, -48); c.stroke();
        c.strokeStyle = '#b4bda0'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(22, -42); c.lineTo(41, -42); c.moveTo(23, -35); c.lineTo(39, -35); c.stroke();
        ellipse(c, 29, -5, 7, 4, '#a7b49b'); ellipse(c, 29, -6, 4, 2.5, '#526b58');
        c.fillStyle = '#294032'; c.fillRect(-27, -18, 17, 10);
        c.strokeStyle = '#9ca987'; c.lineWidth = 1;
        for (let x = -24; x < -11; x += 3) { c.beginPath(); c.moveTo(x, -17); c.lineTo(x, -9); c.stroke(); }
        if (damaged) {
          path(c, [[8, -20], [26, -24], [35, -11], [18, -5]], '#263c2d');
          c.strokeStyle = '#b5ab81'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(13, -17); c.lineTo(29, -9); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        drawForestPropRubble(c, p, ellipse, '#7f8968');
        c.fillStyle = '#575a42'; c.fillRect(-39, 21, 78, 10);
        path(c, [[-42, -24], [-8, -29], [3, -9], [-13, 3], [-38, 18]], '#64775b', '#354d39');
        path(c, [[7, -28], [39, -20], [44, 18], [21, 24], [12, 6]], '#3f5844', '#283e2e');
        c.strokeStyle = '#a6ac8a'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(21, 3); c.lineTo(43, -30); c.moveTo(28, -15); c.lineTo(44, -8); c.stroke();
        ellipse(c, -2, 0, 28, 18, '#18261d99');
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
