import { SHARED_PROP_PLACEMENT } from '../shared/props.js';

function desertPropWear(c, p, x, y, width, height, color) {
  c.fillStyle = color;
  for (let i = 0; i < 9; i++) {
    const u = (Math.sin((p.id + 1) * 7.13 + i * 4.7) + 1) / 2, v = (Math.sin((p.id + 1) * 3.71 + i * 9.3) + 1) / 2;
    c.fillRect(x + u * (width - 4), y + v * (height - 2), 1 + i % 4, 1 + i % 2);
  }
}

function drawDesertPumpIsland(c, ellipse) {
  ellipse(c, 0, 0, 18, 19, '#403b3030');
  c.fillStyle = '#655f4c'; c.fillRect(-15, -18, 30, 38);
  c.fillStyle = '#b7ac8e'; c.fillRect(-15, -20, 30, 37);
  c.fillStyle = '#d7cba8'; c.fillRect(-14, -20, 28, 2);
  c.strokeStyle = '#8d805e'; c.lineWidth = 1; c.strokeRect(-15, -20, 30, 37);
  for (const x of [-13, 11]) {
    c.fillStyle = '#494636'; c.fillRect(x, 10, 3, 9);
    c.fillStyle = '#d1ae50'; c.fillRect(x, 11, 3, 3); c.fillRect(x, 16, 3, 2);
  }
}

function drawDesertForecourt(c, p, ellipse) {
  c.fillStyle = '#a69d858f'; c.fillRect(-66, -106, 132, 142);
  c.fillStyle = '#d4c29a33'; c.fillRect(-66, -106, 132, 3);
  c.strokeStyle = '#635e4b45'; c.lineWidth = 1;
  for (const x of [-22, 22]) { c.beginPath(); c.moveTo(x, -105); c.lineTo(x, 35); c.stroke(); }
  c.beginPath(); c.moveTo(-66, -44); c.lineTo(66, -44); c.stroke();
  for (const x of [-44, 0, 44]) {
    ellipse(c, x + 3, -73, 12, 6, '#39392b27');
    c.strokeStyle = '#d9c88788'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x - 17, -100); c.lineTo(x - 17, -53); c.lineTo(x - 7, -53); c.stroke();
    c.strokeStyle = '#4d493729'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x + 13, -61); c.quadraticCurveTo(x + 18, -35, x + 8, -23); c.stroke();
  }
  desertPropWear(c, p, -64, -102, 128, 132, '#bfae803f');
}

export const DESERT_PROPS = {
  types: {
    desertFuelPump: {
      health: 2, radius: 19, points: 45, explosive: true,
      explosionRadius: 95, explosionDamage: 40, chainDamage: 2,
      destructionEffect: 'fuel',
      debrisColor: '#713d2d', hitColor: '#d8b381', customShadow: true,
      draw(c, p, { flash, damaged, ellipse, path, shadow }) {
        drawDesertPumpIsland(c, ellipse);
        c.fillStyle = '#1720163d'; c.fillRect(-10 + shadow[0] * .85, -16 + shadow[1] * .85, 23, 29);
        path(c, [[-10, -13], [10, -13], [13, -9], [13, 13], [-10, 13]], '#543e31');
        const paint = c.createLinearGradient(-10, 0, 10, 0);
        paint.addColorStop(0, flash ? '#fff1cb' : '#c77250'); paint.addColorStop(.4, flash ? '#ffe3b5' : '#a94e37'); paint.addColorStop(1, '#79392d');
        c.fillStyle = paint; c.fillRect(-10, -13, 20, 24);
        c.fillStyle = '#534c3e'; c.fillRect(-11, 9, 22, 4);
        c.fillStyle = flash ? '#fff1cf' : '#d7c7a2'; c.fillRect(-10, -15, 20, 14);
        path(c, [[-10, -15], [-7, -18], [8, -18], [10, -15]], flash ? '#fff6db' : '#eee0bd');
        c.fillStyle = '#8d8065'; c.fillRect(8, -14, 2, 12);
        c.fillStyle = '#494a3b'; c.fillRect(-8, -12, 15, 9);
        c.fillStyle = '#182a25'; c.fillRect(-7, -11, 13, 7);
        c.fillStyle = '#b6cba3';
        for (const x of [-5, -1, 3]) { c.fillRect(x, -10, 2, 1); c.fillRect(x + 1, -9, 1, 3); c.fillRect(x, -7, 2, 1); }
        c.fillStyle = '#e5c783'; c.fillRect(-7, -2, 13, 1);
        path(c, [[-3, 1], [-7, 6], [-6, 9], [-2, 9], [0, 6]], '#e4c77c');
        c.strokeStyle = '#1c251f'; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(10, -11); c.bezierCurveTo(19, -10, 20, 12, 14, 12); c.quadraticCurveTo(10, 11, 13, 4); c.stroke();
        c.strokeStyle = '#9b947855'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(11, -11); c.bezierCurveTo(18, -9, 19, 7, 16, 10); c.stroke();
        path(c, [[11, 1], [16, 1], [17, 4], [14, 8], [11, 7]], '#494f43', '#191f1b');
        c.strokeStyle = '#c1baa0'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(12, 1); c.lineTo(10, -3); c.stroke();
        desertPropWear(c, p, -9, 0, 17, 10, '#e0b07b80');
        if (damaged) {
          path(c, [[-8, -13], [1, -9], [-2, -3], [-8, -5]], '#30372b');
          c.strokeStyle = '#482d22'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(3, 0); c.lineTo(-2, 5); c.lineTo(4, 10); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        drawDesertPumpIsland(c, ellipse);
        ellipse(c, 0, 0, 25, 21, '#171b1680'); ellipse(c, 0, 1, 14, 12, '#0f1714bb');
        path(c, [[-10, -7], [6, -9], [10, 10], [-9, 11]], '#453f32', '#252b23');
        c.fillStyle = '#79432f'; c.fillRect(-8, 0, 15, 9);
        c.fillStyle = '#252e26'; c.fillRect(-7, -7, 3, 10); c.fillRect(3, -9, 3, 12);
        path(c, [[-15, -13], [-3, -16], [1, -9], [-12, -7]], '#9b8c68');
        c.strokeStyle = '#242c23'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(8, 1); c.bezierCurveTo(23, 12, 9, 22, 5, 13); c.stroke();
        desertPropWear(c, p, -18, -13, 35, 29, '#827351');
      }
    },
    desertFuelCanopy: {
      health: 12, radius: 58, placementRadius: 132, points: 60, flammable: true,
      destructionEffect: 'fuel',
      debrisColor: '#756450', hitColor: '#c4b38b', rotateCluster: true, customShadow: true,
      cluster: [
        { type: 'desertFuelPump', offset: [-44, -84] },
        { type: 'desertFuelPump', offset: [0, -84] },
        { type: 'desertFuelPump', offset: [44, -84] },
        { type: 'barrel', offset: [85, 0] },
        { type: 'barrel', offset: [85, 26] }
      ],
      draw(c, p, { flash, damaged, ellipse, path, shadow }) {
        drawDesertForecourt(c, p, ellipse);
        c.fillStyle = '#17201636'; c.fillRect(-54 + shadow[0] * 2, -25 + shadow[1] * 2, 108, 51);
        for (const x of [-44, 40]) {
          c.fillStyle = '#625f4a'; c.fillRect(x, -12, 6, 44);
          c.fillStyle = '#c0b392'; c.fillRect(x, -12, 2, 41);
          c.fillStyle = '#514b3a'; c.fillRect(x - 2, 27, 10, 5);
        }
        path(c, [[-54, -22], [54, -22], [54, 25], [-54, 25]], '#544b3b');
        const roof = c.createLinearGradient(0, -25, 0, 20);
        roof.addColorStop(0, flash ? '#fff0c8' : '#d2c49b'); roof.addColorStop(.45, flash ? '#f3ddb0' : '#b1a17a'); roof.addColorStop(1, '#877a59');
        c.fillStyle = roof; c.fillRect(-53, -25, 106, 43);
        c.fillStyle = '#ded0a477'; c.fillRect(-52, -25, 104, 2);
        c.strokeStyle = '#61594366'; c.lineWidth = 1;
        for (let x = -44; x < 53; x += 12) { c.beginPath(); c.moveTo(x, -22); c.lineTo(x, 15); c.stroke(); }
        c.fillStyle = '#9b4936'; c.fillRect(-54, 15, 108, 9);
        c.fillStyle = flash ? '#fff0c1' : '#e5d3a6'; c.fillRect(-54, 15, 108, 2);
        c.fillStyle = '#582f25'; c.fillRect(-54, 23, 108, 3);
        c.fillStyle = '#756349'; c.fillRect(-54, -25, 3, 48); c.fillRect(51, -25, 3, 48);
        for (const x of [-45, 45]) { c.fillStyle = '#d3c8a9'; c.fillRect(x, 18, 3, 3); }
        desertPropWear(c, p, -50, -22, 98, 35, '#76563a65');
        desertPropWear(c, p, -52, 18, 103, 5, '#d6bc8b99');
        if (damaged) {
          path(c, [[-30, -15], [-14, -12], [-9, -2], [-24, 4], [-33, -4]], '#3d3f30');
          path(c, [[20, 2], [35, -1], [39, 11], [25, 14]], '#58503b');
          c.strokeStyle = '#bba377'; c.beginPath(); c.moveTo(-30, -15); c.lineTo(-23, 2); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        drawDesertForecourt(c, p, ellipse);
        ellipse(c, 1, 5, 55, 33, '#272b215c');
        path(c, [[-51, -16], [0, -24], [12, 10], [-40, 21]], '#84775a', '#514a37');
        path(c, [[8, -16], [48, -10], [50, 19], [19, 25]], '#aa966b', '#64553c');
        c.strokeStyle = '#504a39'; c.lineWidth = 2;
        for (let x = -40; x < 0; x += 11) { c.beginPath(); c.moveTo(x, -15); c.lineTo(x + 8, 14); c.stroke(); }
        path(c, [[-41, 15], [12, 8], [15, 14], [-37, 22]], '#8b4432');
        c.fillStyle = '#595541'; c.fillRect(-44, 19, 6, 13); c.fillRect(40, -8, 6, 22);
        desertPropWear(c, p, -53, -23, 106, 53, '#463f2b88');
      }
    },
    desertWatchtower: {
      health: 14, radius: 48, placementRadius: 105, points: 75, flammable: true,
      debrisColor: '#66553a', hitColor: '#c6b383', rotateCluster: true, customShadow: true,
      cluster: [
        { type: 'sandbags', offset: [-74, 14] },
        { type: 'sandbags', offset: [74, 14] }
      ],
      draw(c, p, { flash, damaged, ellipse, path, shadow }) {
        c.fillStyle = '#17201638'; c.fillRect(-30 + shadow[0] * 3.2, -31 + shadow[1] * 3.2, 60, 45);
        for (const x of [-29, 24]) for (const y of [-20, 28]) {
          c.fillStyle = '#b4a687'; c.fillRect(x - 3, y - 2, 10, 7);
          c.fillStyle = '#776d50'; c.fillRect(x - 3, y + 3, 10, 2);
        }
        c.strokeStyle = '#514833'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(-25, -22); c.lineTo(-29, 31); c.moveTo(24, -22); c.lineTo(29, 31); c.stroke();
        c.strokeStyle = '#8a7551'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(-26, -8); c.lineTo(28, 27); c.moveTo(26, -8); c.lineTo(-28, 27); c.stroke();
        c.fillStyle = '#524831'; c.fillRect(-32, -24, 64, 51);
        c.fillStyle = '#a38d61'; c.fillRect(-30, -24, 60, 47);
        c.strokeStyle = '#6a573c'; c.lineWidth = 1;
        for (let y = -19; y < 24; y += 6) { c.beginPath(); c.moveTo(-29, y); c.lineTo(29, y); c.stroke(); }
        c.fillStyle = '#354032'; c.fillRect(-25, -25, 50, 39);
        const light = flash ? '#efe2b3' : '#8c986e', dark = flash ? '#cbbb8b' : '#5d694c';
        path(c, [[-29, -31], [0, -23], [0, 5], [-30, 13]], light, '#4d5740');
        path(c, [[0, -23], [28, -31], [30, 13], [0, 5]], dark, '#414d39');
        path(c, [[-29, -31], [28, -31], [0, -23]], flash ? '#f7e9be' : '#a2a57a');
        path(c, [[-30, 13], [0, 5], [30, 13]], '#4e5941');
        c.strokeStyle = '#b3b18a88'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(0, -23); c.lineTo(0, 5); c.moveTo(-28, -30); c.lineTo(-29, 11); c.stroke();
        c.strokeStyle = '#544a34'; c.lineWidth = 2.5;
        for (const x of [-29, -16, 16, 29]) { c.beginPath(); c.moveTo(x, 14); c.lineTo(x, 26); c.stroke(); }
        c.beginPath(); c.moveTo(-30, 17); c.lineTo(-10, 17); c.moveTo(10, 17); c.lineTo(30, 17); c.stroke();
        c.strokeStyle = '#bdab7a'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-8, 21); c.lineTo(-9, 44); c.moveTo(8, 21); c.lineTo(9, 44); c.stroke();
        for (let y = 25; y < 44; y += 5) { c.beginPath(); c.moveTo(-8, y); c.lineTo(8, y); c.stroke(); }
        c.strokeStyle = '#454d3b'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(22, -24); c.lineTo(22, -43); c.lineTo(27, -40); c.stroke();
        ellipse(c, 22, -24, 3, 2, '#c1b58b');
        desertPropWear(c, p, -25, -28, 49, 36, '#c2b38555');
        if (damaged) {
          path(c, [[-24, -15], [-9, -19], [-4, -2], [-20, 4]], '#2c3628');
          c.strokeStyle = '#bcaa7c'; c.lineWidth = 2; c.beginPath(); c.moveTo(-22, -12); c.lineTo(-6, -3); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        ellipse(c, 0, 8, 44, 34, '#35382a55');
        path(c, [[-29, -24], [-1, -16], [6, 19], [-31, 15]], '#6e7854', '#434c35');
        path(c, [[4, -21], [27, -24], [34, 13], [8, 22]], '#536046', '#3c4531');
        c.strokeStyle = '#796342'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(-35, 23); c.lineTo(25, -10); c.moveTo(-26, -31); c.lineTo(30, 30); c.stroke();
        c.strokeStyle = '#aa9262'; c.lineWidth = 2;
        for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-26 + i * 12, 23); c.lineTo(-12 + i * 11, 30); c.stroke(); }
        c.strokeStyle = '#504a34'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-9, 20); c.lineTo(-5, 43); c.moveTo(6, 19); c.lineTo(10, 41); c.stroke();
        desertPropWear(c, p, -39, -28, 74, 65, '#beaa7666');
      }
    }
  },
  placement: {
    ...SHARED_PROP_PLACEMENT,
    landmarks: [
      { anchor: 'road', type: 'desertFuelCanopy', count: 5 },
      { anchor: 'compound', type: 'desertWatchtower', count: 1 }
    ]
  }
};
