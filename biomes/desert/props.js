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

function drawDesertTruckChassis(c, ellipse) {
  ellipse(c, -2, 0, 57, 28, '#453a292b');
  for (const x of [-34, -18, 30]) for (const y of [-20, 15]) {
    c.fillStyle = '#242821'; c.fillRect(x - 5, y, 11, 7);
    c.fillStyle = '#4d4a39'; c.fillRect(x - 3, y + 1, 7, 2);
  }
  c.fillStyle = '#34362b'; c.fillRect(-44, -15, 87, 30);
  c.fillStyle = '#63533c'; c.fillRect(-40, -11, 77, 22);
  c.strokeStyle = '#373a2d'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(-38, -11); c.lineTo(34, 11); c.moveTo(-38, 11); c.lineTo(34, -11); c.stroke();
}

const DESERT_WRECK_TRUCK = {
  health: 6, radius: 54, points: 35, flammable: true, customShadow: true,
  debrisColor: '#59472e', hitColor: '#b09766',
  draw(c, p, { flash, damaged, ellipse, path, shadow }) {
    drawDesertTruckChassis(c, ellipse);
    c.fillStyle = '#17201638'; c.fillRect(-43 + shadow[0] * .7, -19 + shadow[1] * .7, 87, 38);
    path(c, [[-44, -17], [9, -17], [7, 16], [-44, 18]], flash ? '#ebd6a1' : '#655e42', '#373b2e');
    c.fillStyle = '#393c2c'; c.fillRect(-40, -13, 44, 25);
    c.fillStyle = '#8d7850';
    for (const y of [-11, -3, 5]) c.fillRect(-39, y, 41, 2);
    path(c, [[-42, -17], [-31, -23], [-12, -16], [-18, -5], [-38, -8]], '#8b7851', '#514a33');
    path(c, [[16, -18], [39, -15], [44, -5], [42, 15], [15, 17]], flash ? '#f4dda6' : '#9a774c', '#4b4934');
    c.fillStyle = '#645638'; c.fillRect(22, -13, 17, 26);
    path(c, [[28, -11], [39, -9], [40, 8], [28, 10]], '#29362e', '#696d4c');
    c.strokeStyle = '#a08c62'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(29, -9); c.lineTo(35, -2); c.lineTo(31, 4); c.lineTo(39, 7); c.stroke();
    c.fillStyle = '#b7a074'; c.fillRect(19, -14, 3, 25);
    c.fillStyle = '#3e3b2b'; c.fillRect(42, -8, 3, 16);
    c.fillStyle = '#a29063'; c.fillRect(42, -12, 3, 3);
    c.fillStyle = '#332d24'; c.fillRect(43, 10, 5, 5);
    path(c, [[-6, -6], [8, -9], [14, 9], [0, 12]], '#7f6241', '#3d3b2d');
    desertPropWear(c, p, -43, -18, 85, 35, '#b9965870');
    if (damaged) {
      ellipse(c, 21, 2, 16, 11, '#20271ee0');
      path(c, [[-24, -10], [-12, -15], [-3, -6], [-16, 4]], '#24291f');
    }
  },
  drawDestroyed(c, p, { ellipse, path }) {
    drawDesertTruckChassis(c, ellipse);
    ellipse(c, 0, 0, 53, 26, '#171b1680');
    path(c, [[-43, -15], [-18, -20], [-9, 8], [-40, 17]], '#4e4934', '#292e23');
    path(c, [[-9, -13], [11, -8], [6, 14], [-15, 8]], '#6a5638', '#303326');
    path(c, [[19, -15], [37, -10], [44, 12], [15, 16]], '#56452f', '#292e23');
    c.fillStyle = '#20271f'; c.fillRect(26, -8, 10, 15);
    c.strokeStyle = '#88764f'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-36, -12); c.lineTo(0, 12); c.moveTo(18, -12); c.lineTo(37, 12); c.stroke();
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
      draw(c, p, { flash, damaged, ellipse, path, shadow }) {
        drawDesertGarageFloor(c, p, ellipse);
        c.fillStyle = '#1720163a'; c.fillRect(-60 + shadow[0] * 1.5, -37 + shadow[1] * 1.5, 120, 80);
        c.fillStyle = '#7a684b'; c.fillRect(-60, -37, 120, 79);
        c.fillStyle = flash ? '#f6e5bb' : '#b5a078'; c.fillRect(-59, -37, 118, 6);
        c.fillStyle = '#514c36'; c.fillRect(-54, -30, 108, 65);
        for (const x of [-51, 8]) {
          c.fillStyle = '#292f25'; c.fillRect(x, -8, 43, 43);
          c.fillStyle = '#a58a58'; c.fillRect(x + 4, 25, 4, 9); c.fillRect(x + 31, 25, 4, 9);
          c.fillStyle = '#766341'; c.fillRect(x + 5, 30, 29, 3);
        }
        c.fillStyle = flash ? '#ead5a2' : '#c1ab7d';
        for (const x of [-60, -5, 54]) c.fillRect(x, -30, 6, 72);
        const roof = c.createLinearGradient(0, -37, 0, 8);
        roof.addColorStop(0, flash ? '#fff1c8' : '#bdac82'); roof.addColorStop(1, '#786d50');
        path(c, [[-59, -37], [59, -37], [59, -5], [34, 0], [20, -14], [-4, -5], [-20, 7], [-59, 2]], roof, '#61583f');
        c.strokeStyle = '#5c543d70'; c.lineWidth = 1;
        for (let x = -51; x < 58; x += 9) { c.beginPath(); c.moveTo(x, -34); c.lineTo(x, x < -22 ? 0 : -14); c.stroke(); }
        c.fillStyle = '#8e4834'; c.fillRect(-59, -39, 118, 5);
        c.fillStyle = '#d1b77d'; c.fillRect(-38, -38, 31, 2);
        c.strokeStyle = '#353c2d'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(12, -6); c.lineTo(50, -6); c.moveTo(42, -6); c.lineTo(42, 19); c.stroke();
        c.strokeStyle = '#b19b69'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(42, -5); c.lineTo(42, 14); c.quadraticCurveTo(36, 22, 33, 15); c.stroke();
        for (const [x, y] of [[-52, 48], [-40, 55]]) {
          ellipse(c, x, y, 8, 6, '#2b3026'); ellipse(c, x, y - 1, 4, 3, '#8e805c');
        }
        desertPropWear(c, p, -59, -36, 117, 72, '#5e503458');
        if (damaged) {
          path(c, [[-57, -22], [-45, -25], [-38, -12], [-48, 0], [-57, -4]], '#353b2c');
          c.strokeStyle = '#55442e'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(56, -28); c.lineTo(51, -14); c.lineTo(57, 3); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        drawDesertGarageFloor(c, p, ellipse);
        ellipse(c, 0, 4, 64, 44, '#1e241b86');
        path(c, [[-58, -35], [-14, -34], [-4, -17], [-46, -8]], '#8e805e', '#554e38');
        path(c, [[-26, 3], [18, -19], [49, 3], [30, 28], [-18, 27]], '#776b4d', '#474734');
        path(c, [[11, -33], [57, -28], [52, -7], [24, -3]], '#ab956b', '#64553b');
        c.fillStyle = '#5b5039'; c.fillRect(-60, -27, 8, 64); c.fillRect(54, 6, 6, 34);
        c.strokeStyle = '#393e2d'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(-46, 28); c.lineTo(40, -11); c.moveTo(10, -5); c.lineTo(38, 34); c.stroke();
        path(c, [[-51, 27], [13, 17], [16, 22], [-47, 33]], '#7e4130');
        desertPropWear(c, p, -62, -36, 123, 80, '#c2a57064');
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
      draw(c, p, { flash, damaged, ellipse, path, shadow }) {
        ellipse(c, 0, 3, 35, 15, '#75604424');
        c.fillStyle = '#17201635'; c.fillRect(-28 + shadow[0] * .8, -8 + shadow[1] * .8, 56, 19);
        path(c, [[-28, 8], [-28, -5], [-21, -11], [-8, -8], [-3, -14], [10, -12], [13, -4], [27, -7], [28, 8]], flash ? '#f0dcb0' : '#ad9870', '#6e6044');
        c.fillStyle = '#7a694b'; c.fillRect(-28, 5, 56, 5);
        c.strokeStyle = '#756345'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(-26, -1); c.lineTo(25, -1); c.moveTo(-14, -8); c.lineTo(-14, -1); c.moveTo(6, -10); c.lineTo(6, -1); c.moveTo(-3, -1); c.lineTo(-3, 5); c.moveTo(18, -1); c.lineTo(18, 5); c.stroke();
        for (const [x, y] of [[-25, 16], [20, -17], [9, 15]]) ellipse(c, x, y, 4, 2.5, '#a08b61');
        desertPropWear(c, p, -26, -10, 52, 18, '#dfc18a65');
        if (damaged) {
          path(c, [[-7, -10], [1, -8], [-3, 2], [4, 6], [-8, 6]], '#514c35');
        }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        ellipse(c, 0, 4, 33, 15, '#4d493147');
        path(c, [[-29, 8], [-21, -1], [-7, 1], [-10, 10]], '#8a7854');
        path(c, [[-3, 4], [7, -5], [24, -2], [29, 9], [9, 12]], '#a08a60', '#6b5d41');
        for (let i = 0; i < 7; i++) ellipse(c, -27 + i * 9, Math.sin(i * 2 + p.id) * 12, 3 + i % 3, 2, '#c1a77a');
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
      draw(c, p, { flash, damaged, ellipse, path, shadow }) {
        c.fillStyle = '#b09a6b45'; c.fillRect(-52, -43, 104, 91);
        c.strokeStyle = '#77654350'; c.lineWidth = 1;
        for (const x of [-20, 14]) { c.beginPath(); c.moveTo(x, -42); c.lineTo(x, 47); c.stroke(); }
        c.fillStyle = '#17201638'; c.fillRect(-49 + shadow[0] * 1.2, -40 + shadow[1] * 1.2, 98, 76);
        const stone = flash ? '#f0dcad' : '#b19b71';
        path(c, [[-49, 34], [-49, -38], [-9, -38], [-6, -31], [-23, -26], [-26, -5], [-39, 2], [-39, 34]], stone, '#716042');
        path(c, [[1, -38], [49, -38], [49, 34], [39, 34], [39, 7], [44, 0], [39, -16], [24, -17], [18, -29], [1, -29]], stone, '#716042');
        c.fillStyle = '#796546'; c.fillRect(-48, 33, 26, 7); c.fillRect(22, 33, 27, 7);
        path(c, [[-39, -28], [-5, -27], [0, -4], [-17, 9], [-38, 1]], '#747759', '#4f563c');
        c.strokeStyle = '#a6a077'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(-36, -25); c.lineTo(-5, -8); c.moveTo(-29, -26); c.lineTo(-19, 6); c.stroke();
        c.fillStyle = '#514d35'; c.fillRect(16, 2, 18, 10);
        c.fillStyle = '#968255'; c.fillRect(17, 1, 17, 2);
        c.strokeStyle = '#48513b'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(32, -25); c.lineTo(32, -53); c.lineTo(43, -47); c.stroke();
        for (const [x, y] of [[-16, 29], [6, 22], [28, -10], [-28, 17]]) ellipse(c, x, y, 5, 3, '#9d875d');
        desertPropWear(c, p, -49, -39, 98, 79, '#e0bf8455');
        if (damaged) {
          ellipse(c, -16, -8, 18, 11, '#343b2ba8');
          c.strokeStyle = '#5c4c32'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(46, -30); c.lineTo(40, -17); c.lineTo(47, -6); c.stroke();
        }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        c.fillStyle = '#927f5b50'; c.fillRect(-52, -43, 104, 91);
        ellipse(c, -2, 0, 54, 40, '#1c231b70');
        path(c, [[-49, 34], [-49, -36], [-24, -35], [-29, -22], [-40, -19], [-39, 34]], '#897453', '#62563c');
        path(c, [[18, -37], [48, -36], [45, 16], [33, 13], [37, -25], [22, -24]], '#a08961', '#6a5a3f');
        path(c, [[-31, -16], [-5, -25], [16, 9], [-20, 25]], '#555d42', '#363f2e');
        c.strokeStyle = '#716748'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(-24, -21); c.lineTo(20, 31); c.moveTo(-38, 22); c.lineTo(27, -6); c.stroke();
        for (let i = 0; i < 9; i++) ellipse(c, Math.sin(i * 3.7) * 46, Math.cos(i * 2.4) * 35, 4 + i % 3, 3, '#ad9467');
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
      { anchor: 'compound', type: 'desertWatchtower', count: 1 },
      { anchor: 'road', type: 'desertGarage', count: 3 },
      { anchor: 'road', type: 'desertConvoy', count: 3 },
      { anchor: 'compound', type: 'desertRuinedOutpost', count: 1 }
    ]
  }
};
