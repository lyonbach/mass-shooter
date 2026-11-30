import { SHARED_PROP_PLACEMENT } from '../shared/props.js';

export const DESERT_PROPS = {
  types: {
    desertFuelPump: {
      health: 2, radius: 19, points: 45, explosive: true,
      explosionRadius: 95, explosionDamage: 40, chainDamage: 2,
      debrisColor: '#713d2d', hitColor: '#d8b381',
      draw(c, p, { flash, damaged, ellipse }) {
        ellipse(c, 0, 3, 17, 12, '#584c3c66');
        c.fillStyle = '#514b3f'; c.fillRect(-12, -12, 24, 27);
        c.fillStyle = flash ? '#ffe4b4' : '#a14b37'; c.fillRect(-10, -14, 20, 26);
        c.fillStyle = '#d1b987'; c.fillRect(-10, -14, 20, 5);
        c.fillStyle = '#25332f'; c.fillRect(-7, -6, 14, 8);
        c.fillStyle = '#b2c29b'; c.fillRect(-5, -4, 3, 2); c.fillRect(1, -4, 4, 2);
        c.fillStyle = '#6e3228'; c.fillRect(-8, 6, 16, 5);
        c.strokeStyle = '#252b26'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(10, -6); c.bezierCurveTo(22, -9, 20, 15, 13, 11); c.stroke();
        c.strokeStyle = '#aba88b'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(13, 11); c.lineTo(13, 4); c.stroke();
        if (damaged) { c.strokeStyle = '#35271e'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-8, -8); c.lineTo(3, 4); c.lineTo(-2, 10); c.stroke(); }
      }
    },
    desertFuelCanopy: {
      health: 12, radius: 58, placementRadius: 132, points: 60,
      debrisColor: '#756450', hitColor: '#c4b38b', rotateCluster: true,
      cluster: [
        { type: 'desertFuelPump', offset: [-44, -84] },
        { type: 'desertFuelPump', offset: [0, -84] },
        { type: 'desertFuelPump', offset: [44, -84] },
        { type: 'barrel', offset: [85, 0] },
        { type: 'barrel', offset: [85, 26] }
      ],
      draw(c, p, { flash, damaged }) {
        c.fillStyle = '#aaa18355'; c.fillRect(-66, -106, 132, 142);
        c.strokeStyle = '#d0bf8c55'; c.lineWidth = 2;
        for (const x of [-44, 0, 44]) { c.beginPath(); c.moveTo(x - 15, -100); c.lineTo(x - 15, -52); c.stroke(); }
        c.fillStyle = '#25292144'; c.fillRect(-45, -16, 106, 50);
        c.fillStyle = '#5c5644';
        for (const x of [-43, 39]) c.fillRect(x, -17, 5, 37);
        c.fillStyle = '#595447'; c.fillRect(-54, -25, 108, 50);
        c.fillStyle = flash ? '#f5deb1' : '#ae9b70'; c.fillRect(-51, -22, 102, 44);
        c.fillStyle = '#8b4937'; c.fillRect(-51, -22, 102, 8); c.fillRect(-51, 15, 102, 7);
        c.strokeStyle = '#6f674f'; c.lineWidth = 1;
        for (let x = -37; x < 50; x += 16) { c.beginPath(); c.moveTo(x, -12); c.lineTo(x, 13); c.stroke(); }
        c.fillStyle = '#d7c29255'; c.fillRect(-49, -12, 98, 3);
        if (damaged) { c.fillStyle = '#514737'; c.fillRect(-27, -7, 17, 9); c.fillRect(22, 4, 12, 7); }
      }
    },
    desertWatchtower: {
      health: 14, radius: 48, placementRadius: 105, points: 75,
      debrisColor: '#66553a', hitColor: '#c6b383', rotateCluster: true,
      cluster: [
        { type: 'sandbags', offset: [-74, 14] },
        { type: 'sandbags', offset: [74, 14] }
      ],
      draw(c, p, { flash, damaged }) {
        c.fillStyle = '#34362933';
        c.beginPath(); c.moveTo(-24, -23); c.lineTo(25, -23); c.lineTo(66, 59); c.lineTo(19, 62); c.closePath(); c.fill();
        c.strokeStyle = '#514b35'; c.lineWidth = 4;
        for (const x of [-26, 26]) {
          c.beginPath(); c.moveTo(x, -23); c.lineTo(x + 5, 34); c.moveTo(x, 28); c.lineTo(-x, -18); c.stroke();
        }
        c.strokeStyle = '#a08c60'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(-9, 16); c.lineTo(-9, 43); c.moveTo(7, 16); c.lineTo(7, 43); c.stroke();
        for (let y = 22; y < 44; y += 6) { c.beginPath(); c.moveTo(-9, y); c.lineTo(7, y); c.stroke(); }
        c.fillStyle = '#534c36'; c.fillRect(-32, -31, 64, 54);
        c.fillStyle = flash ? '#eee0ae' : '#a28c5f'; c.fillRect(-29, -28, 58, 48);
        c.fillStyle = '#3a4536'; c.fillRect(-24, -21, 48, 34);
        c.fillStyle = flash ? '#fff0bd' : '#b4a074'; c.fillRect(-20, -17, 40, 26);
        c.fillStyle = '#6e6548'; c.fillRect(-20, -5, 40, 4);
        c.strokeStyle = '#716446'; c.lineWidth = 1;
        c.strokeRect(-29, -28, 58, 48);
        if (damaged) { c.strokeStyle = '#322c20'; c.lineWidth = 2; c.beginPath(); c.moveTo(-18, -15); c.lineTo(-4, 0); c.lineTo(-12, 12); c.stroke(); }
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
