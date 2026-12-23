import { tpRect, tpShadow, tpPoleShadow, tpLight } from './draw.js';

function sandbag(c, x, y, w, h, angle, fill, edge) {
  c.save(); c.translate(x, y); c.rotate(angle);
  c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, h * .45); c.fillStyle = fill; c.fill();
  c.strokeStyle = edge; c.lineWidth = .8; c.stroke();
  c.beginPath(); c.moveTo(w / 2 - 2.5, -h / 2 + 1); c.lineTo(w / 2 - 2.5, h / 2 - 1); c.stroke();
  c.restore();
}

export const SHARED_PROP_TYPES = {
  crate: {
    health: 2, radius: 11, points: 25, debrisColor: '#4a3a26', statistic: 'cratesDestroyed', destructionEffect: 'wood', customShadow: true,
    cluster: [{ offset: [17, 3], chance: .5 }],
    // Top-down: plank lid with a rim frame and stencil.
    draw(c, p, { flash, damaged, shadow = [6, 8] }) {
      const r = p.radius;
      tpShadow(c, tpRect(-r, -r, r, r), shadow, 9, '#14100a48');
      c.fillStyle = '#4b3a27'; c.fillRect(-r, -r, r * 2, r * 2);
      c.fillStyle = flash ? '#fff1c8' : '#8f744b'; c.fillRect(-r + 1, -r + 1, r * 2 - 2, r * 2 - 2);
      c.fillStyle = flash ? '#fff1c8' : '#a3865a';
      for (let i = 0; i < 4; i++) c.fillRect(-r + 3, -r + 3 + i * (r * 2 - 6) / 4, r * 2 - 6, (r * 2 - 6) / 4 - 1);
      c.strokeStyle = '#5a4630'; c.lineWidth = 2; c.strokeRect(-r + 1.5, -r + 1.5, r * 2 - 3, r * 2 - 3);
      const [lx, ly] = tpLight(shadow);
      c.fillStyle = '#e8d3a055';
      c.fillRect(lx < 0 ? -r : r - 1.5, -r, 1.5, r * 2); c.fillRect(-r, ly < 0 ? -r : r - 1.5, r * 2, 1.5);
      c.fillStyle = '#3a2c1c'; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.fillRect(x * (r - 2.5) - 1.5, y * (r - 2.5) - 1.5, 3, 3);
      c.fillStyle = '#2e2418aa'; c.fillRect(-r * .45, -1.2, r * .9, 2.4);
      if (damaged) { c.strokeStyle = '#1a140c'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-r * .6, -r); c.lineTo(-r * .2, 0); c.lineTo(-r * .7, r * .5); c.stroke(); }
    }
  },
  barrel: {
    health: 1, radius: 8, explosive: true, explosionRadius: 85, explosionDamage: 40, chainDamage: 2,
    points: 40, debrisColor: '#3a3d36', customShadow: true, statistic: 'barrelsDestroyed',
    cluster: [{ offset: [15, 6] }, { offset: [5, 17], chance: .4 }],
    // Top-down: drum lid with rolled rim, bung caps and a lit sheen.
    draw(c, p, { flash, ellipse, shadow = [6, 8] }) {
      const r = p.radius; c.rotate(-p.rot);
      const cos = Math.cos(p.rot), sin = Math.sin(p.rot), world = [shadow[0] * cos - shadow[1] * sin, shadow[0] * sin + shadow[1] * cos];
      const [lx, ly] = tpLight(world);
      tpPoleShadow(c, 0, 0, world, 11, r * 2, '#14100a44');
      ellipse(c, 0, 0, r, r, '#5c2118');
      const sheen = c.createRadialGradient(lx * r * .45, ly * r * .45, .5, 0, 0, r);
      sheen.addColorStop(0, flash ? '#ffe2c8' : '#d8735a'); sheen.addColorStop(.75, flash ? '#ffc0a0' : '#ad4632'); sheen.addColorStop(1, '#7a2a1f');
      ellipse(c, 0, 0, r - 1, r - 1, sheen);
      c.strokeStyle = '#5c2118'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, r * .62, 0, Math.PI * 2); c.stroke();
      ellipse(c, r * .3, -r * .28, 1.8, 1.8, '#3b3a35'); ellipse(c, r * .3, -r * .28, .9, .9, '#a6a294');
      ellipse(c, -r * .38, r * .3, 1.2, 1.2, '#3b3a35');
      c.fillStyle = '#e6c04a'; c.fillRect(-r * .35, -1, r * .7, 2);
    }
  },
  sandbags: {
    health: 4, radius: 14, points: 15, debrisColor: '#6e654a', hitColor: '#b9a779', destructionEffect: 'sand', cover: true, customShadow: true,
    // Top-down: a short staggered two-row bag wall, top row lit.
    draw(c, p, { flash, shadow = [6, 8] }) {
      const r = p.radius;
      tpShadow(c, [[-r - 2, -6], [r + 2, -6], [r + 2, 6], [-r - 2, 6]], shadow, 6, '#14100a3a');
      for (let i = 0; i < 3; i++) sandbag(c, -r * .66 + i * r * .66, 3, r * .72, 6, (i - 1) * .05, flash ? '#e8dcb4' : '#9c8c60', '#6c6044');
      for (let i = 0; i < 2; i++) sandbag(c, -r * .33 + i * r * .66, -3, r * .72, 6, (i ? .06 : -.04), flash ? '#f4ecc8' : '#bfae80', '#7a6c4c');
    }
  }
};

export const SHARED_PROP_PLACEMENT = {
  compoundCount: { min: 3, extra: 3 },
  roadCount: 7,
  compoundPool: [{ type: 'crate', weight: 4 }, { type: 'barrel', weight: 3 }, { type: 'sandbags', weight: 3 }],
  roadPool: [{ type: 'barrel', weight: 5 }, { type: 'crate', weight: 3 }, { type: 'sandbags', weight: 2 }]
};
