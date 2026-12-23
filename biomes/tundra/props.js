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

function snowCap(c, x, y, width, height, ellipse) {
  ellipse(c, x, y, width, height, '#e9f2f0');
  ellipse(c, x - width * .2, y - height * .18, width * .72, height * .38, '#fbffff');
}

export const TUNDRA_PROPS = {
  types: {
    tundraRadioStation: {
      health: 11, radius: 42, placementRadius: 76, points: 70, customShadow: true, clearsCanopy: true,
      debrisColor: '#6d8387', hitColor: '#dceaea', destructionEffect: 'concrete',
      cluster: [{ type: 'crate', offset: [-58, 28] }, { type: 'barrel', offset: [54, 24] }],
      draw(c, p, { flash, damaged, path }) {
        path(c, [[-40, -22], [0, -38], [40, -22], [40, 31], [-40, 31]], flash ? '#e8f3f2' : '#778c8f', '#344d56');
        path(c, [[-34, -20], [0, -31], [0, 30], [-34, 30]], '#b8c8c7');
        path(c, [[0, -31], [35, -18], [35, 30], [0, 30]], '#8ea4a7');
        path(c, [[-39, -24], [0, -39], [41, -23], [29, -17], [0, -30], [-29, -17]], '#eff6f4');
        c.fillStyle = '#243e48'; c.fillRect(-22, 1, 15, 13); c.fillRect(12, 1, 15, 13);
        c.strokeStyle = '#d7eeee'; c.lineWidth = 1; c.beginPath(); c.moveTo(25, -8); c.lineTo(31, -67); c.moveTo(20, -58); c.lineTo(42, -58); c.moveTo(23, -43); c.lineTo(39, -43); c.stroke();
        c.fillStyle = '#f4b34d'; c.fillRect(29, -69, 4, 4);
        if (damaged) { c.strokeStyle = '#263a3d'; c.lineWidth = 2; c.beginPath(); c.moveTo(6, -29); c.lineTo(-2, -12); c.lineTo(9, 5); c.stroke(); }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        snowRubble(c, p, ellipse);
        path(c, [[-39, 13], [-10, -20], [7, -3], [35, 17], [31, 30], [-32, 31]], '#72888d', '#344f58');
        c.strokeStyle = '#dce9e8'; c.beginPath(); c.moveTo(25, 12); c.lineTo(42, -36); c.stroke();
      }
    },
    tundraFuelDepot: {
      health: 8, radius: 48, placementRadius: 82, points: 80, explosive: true, explosionRadius: 128, explosionDamage: 58, chainDamage: 4,
      customShadow: true, clearsCanopy: true, debrisColor: '#7c5c4f', hitColor: '#ffd2a1', destructionEffect: 'fuel',
      cluster: [{ type: 'barrel', offset: [62, 4] }, { type: 'barrel', offset: [-62, 7] }],
      draw(c, p, { flash, ellipse }) {
        ellipse(c, 8, 7, 53, 29, '#1a303944');
        for (const x of [-25, 25]) {
          c.fillStyle = flash ? '#ffe4bd' : '#657d82'; c.fillRect(x - 14, -23, 28, 43);
          ellipse(c, x, -23, 14, 8, '#d8e5e3'); ellipse(c, x, 20, 14, 7, '#344d57');
          ellipse(c, x, -26, 11, 4, '#f4f9f7');
        }
        c.fillStyle = '#d9ad53'; c.fillRect(-39, -3, 78, 7);
        c.fillStyle = '#5d4537'; c.fillRect(-44, 21, 88, 5);
      },
      drawDestroyed(c, p, { ellipse }) {
        snowRubble(c, p, ellipse); ellipse(c, -7, 0, 44, 27, '#231d1b99');
        c.fillStyle = '#5a6f72'; c.fillRect(-36, 11, 56, 6);
      }
    },
    tundraFrozenWreck: {
      health: 7, radius: 34, placementRadius: 48, points: 35, debrisColor: '#70858a', destructionEffect: 'concrete',
      draw(c, p, { flash, damaged, path, ellipse }) {
        path(c, [[-36, -18], [-4, -26], [35, -10], [39, 12], [11, 22], [-33, 14]], flash ? '#e0ebeb' : '#405960', '#203942');
        path(c, [[-24, -14], [-1, -18], [18, -8], [8, 2], [-24, -2]], '#8aa2a5');
        snowCap(c, 0, -10, 25, 7, ellipse);
        c.fillStyle = '#1f3037'; c.fillRect(-27, 13, 15, 5); c.fillRect(18, 9, 15, 5);
        if (damaged) { c.strokeStyle = '#c5d4d4'; c.beginPath(); c.moveTo(-2, -20); c.lineTo(8, -8); c.lineTo(-4, 4); c.stroke(); }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        snowRubble(c, p, ellipse);
        path(c, [[-34, 3], [-8, -20], [9, -2], [31, 11], [17, 19], [-24, 15]], '#334950', '#1e333b');
        snowCap(c, -4, -5, 15, 4, ellipse);
      }
    },
    tundraIceHangar: {
      health: 14, radius: 62, placementRadius: 94, points: 105, customShadow: true, clearsCanopy: true,
      debrisColor: '#81969a', hitColor: '#eef9f6', destructionEffect: 'concrete',
      cluster: [{ type: 'crate', offset: [-76, 32] }, { type: 'barrel', offset: [72, 36] }],
      draw(c, p, { flash, damaged, path }) {
        path(c, [[-59, -31], [0, -55], [59, -31], [59, 36], [-59, 36]], flash ? '#e7f1f0' : '#738a8f', '#314c56');
        path(c, [[-57, -31], [0, -51], [0, 36], [-57, 36]], '#c0cecd');
        path(c, [[0, -51], [57, -31], [57, 36], [0, 36]], '#8ca2a5');
        path(c, [[-59, -31], [0, -56], [59, -31], [46, -25], [0, -45], [-45, -24]], '#f3f8f5');
        c.fillStyle = '#29414b'; c.fillRect(-32, -15, 64, 52);
        c.strokeStyle = '#b6c9c8'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -14); c.lineTo(0, 37); c.stroke();
        if (damaged) { c.strokeStyle = '#243a42'; c.beginPath(); c.moveTo(15, -43); c.lineTo(4, -24); c.lineTo(19, -5); c.stroke(); }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        snowRubble(c, p, ellipse);
        path(c, [[-57, 19], [-12, -31], [7, -5], [51, 22], [31, 38], [-41, 39]], '#627b81', '#324d56');
        path(c, [[-44, -7], [-2, -36], [19, -8], [9, 16], [-32, 23]], '#e6efed');
      }
    },
    tundraSupplyTent: {
      health: 6, radius: 34, placementRadius: 58, points: 40, flammable: true, customShadow: true, clearsCanopy: true,
      debrisColor: '#d8e1dc', hitColor: '#ffffff',
      draw(c, p, { flash, damaged, path }) {
        path(c, [[-39, 24], [-30, -28], [0, -39], [32, -28], [40, 24], [0, 13]], flash ? '#ffffff' : '#b9c9c7', '#4f686e');
        path(c, [[-30, -28], [0, -39], [0, 13], [-39, 24]], '#e5edeb');
        path(c, [[0, -39], [32, -28], [40, 24], [0, 13]], '#9eb2b4');
        path(c, [[-10, 24], [0, 2], [11, 24]], '#283f48');
        path(c, [[-27, -25], [0, -36], [30, -25], [24, -21], [0, -31], [-24, -20]], '#f5faf7');
        c.strokeStyle = '#cddbd8'; c.lineWidth = 1.2;
        for (const y of [-16, -5, 7]) {
          c.beginPath(); c.moveTo(-31 + y * .12, y); c.lineTo(-2, y - 8); c.moveTo(2, y - 8); c.lineTo(32 - y * .1, y); c.stroke();
        }
        c.strokeStyle = '#dfeae8'; c.lineWidth = 1.6; c.beginPath();
        c.moveTo(-22, -21); c.lineTo(-49, 34); c.moveTo(23, -21); c.lineTo(50, 34);
        c.moveTo(0, -37); c.lineTo(0, 2); c.stroke();
        c.fillStyle = '#394f55'; for (const [x, y] of [[-49, 34], [50, 34]]) c.fillRect(x - 2, y - 4, 4, 8);
        c.fillStyle = '#d8ad57'; c.fillRect(-33, 10, 18, 9); c.fillStyle = '#6e4e35'; c.fillRect(-31, 12, 14, 5);
        c.fillStyle = '#425a60'; c.fillRect(20, 8, 11, 9);
        if (damaged) { c.strokeStyle = '#425a60'; c.beginPath(); c.moveTo(7, -34); c.lineTo(-2, -15); c.lineTo(7, -3); c.stroke(); }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        snowRubble(c, p, ellipse);
        path(c, [[-42, 19], [-9, -18], [8, 5], [36, 22], [20, 32], [-31, 28]], '#b9cac8', '#526a70');
      }
    },
    tundraRadarDish: {
      health: 9, radius: 31, placementRadius: 68, points: 75, customShadow: true, clearsCanopy: true,
      debrisColor: '#748b8e', hitColor: '#f3fbf8',
      draw(c, p, { flash, ellipse }) {
        c.strokeStyle = '#38515a'; c.lineWidth = 4; c.beginPath(); c.moveTo(-18, 23); c.lineTo(0, -8); c.lineTo(19, 23); c.stroke();
        c.save(); c.rotate(-p.rot * .35);
        ellipse(c, 0, -10, 29, 18, flash ? '#f7ffff' : '#9fb5b7');
        ellipse(c, -3, -13, 23, 13, '#e7f0ed');
        c.fillStyle = '#dce9e7'; c.fillRect(-2, -39, 4, 25);
        ellipse(c, 0, -41, 4, 4, '#6b858a'); c.restore();
        ellipse(c, 0, 25, 25, 8, '#30464d');
      },
      drawDestroyed(c, p, { ellipse }) {
        snowRubble(c, p, ellipse);
        ellipse(c, 0, 0, 27, 15, '#71878a'); ellipse(c, 2, -4, 19, 9, '#dce8e6');
        c.strokeStyle = '#354e57'; c.lineWidth = 3; c.beginPath(); c.moveTo(-21, 18); c.lineTo(19, -19); c.stroke();
      }
    },
    tundraDrillingCamp: {
      health: 18, radius: 68, placementRadius: 96, points: 170, explosive: true, explosionRadius: 145, explosionDamage: 62, chainDamage: 5,
      customShadow: true, clearsCanopy: true, debrisColor: '#6c7471', hitColor: '#ffcf8a', destructionEffect: 'concrete',
      cluster: [{ type: 'barrel', offset: [-89, 27] }, { type: 'crate', offset: [88, 36] }, { type: 'tundraSupplyTent', offset: [16, 75] }],
      draw(c, p, { flash, damaged, path, ellipse }) {
        ellipse(c, 7, 15, 78, 35, '#1d303744');
        path(c, [[-52, 27], [-44, -29], [0, -70], [43, -29], [51, 27]], flash ? '#ffe2af' : '#b36d45', '#3e4a4b');
        path(c, [[-36, 18], [-28, -25], [0, -54], [28, -25], [36, 18]], '#d1d9d6');
        c.fillStyle = '#364b52'; c.fillRect(-29, -2, 58, 30);
        c.strokeStyle = '#e2ebe8'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-42, 24); c.lineTo(0, -55); c.lineTo(42, 24); c.moveTo(-26, -22); c.lineTo(31, 1); c.moveTo(28, -22); c.lineTo(-31, 1); c.stroke();
        c.fillStyle = '#d6a94a'; c.fillRect(-4, -80, 8, 20);
        c.fillStyle = '#f1bf5c'; c.fillRect(-5, -82, 10, 4);
        if (damaged) { ellipse(c, 21, 3, 9, 7, '#2c3535'); }
      },
      drawDestroyed(c, p, { ellipse, path }) {
        snowRubble(c, p, ellipse); ellipse(c, 0, 3, 63, 28, '#262d2b99');
        path(c, [[-51, 19], [-23, -37], [4, -5], [44, 25], [27, 35], [-39, 33]], '#81624c', '#3a4748');
        c.strokeStyle = '#d3dfdc'; c.lineWidth = 3; c.beginPath(); c.moveTo(-26, 24); c.lineTo(30, -39); c.moveTo(-37, 1); c.lineTo(38, 17); c.stroke();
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
