export const SHARED_PROP_TYPES = {
  crate: {
    health: 2, radius: 11, points: 25, debrisColor: '#4a3a26', statistic: 'cratesDestroyed', destructionEffect: 'wood',
    cluster: [{ offset: [17, 3], chance: .5 }],
    draw(c, p, { flash, damaged }) {
      const r = p.radius; c.fillStyle = flash ? '#e8d9aa' : '#7a6240'; c.fillRect(-r, -r, r * 2, r * 2); c.fillStyle = flash ? '#fff1c8' : '#95794e'; c.fillRect(-r + 2, -r + 2, r * 2 - 4, r * 2 - 4);
      c.strokeStyle = '#5a4630'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-r + 2, -r + 2); c.lineTo(r - 2, r - 2); c.moveTo(r - 2, -r + 2); c.lineTo(-r + 2, r - 2); c.stroke();
      c.strokeStyle = '#4b3a27'; c.lineWidth = 1; c.strokeRect(-r, -r, r * 2, r * 2);
      if (damaged) { c.strokeStyle = '#1a140c'; c.beginPath(); c.moveTo(-r * .6, -r); c.lineTo(-r * .2, 0); c.lineTo(-r * .7, r * .5); c.stroke(); }
    }
  },
  barrel: {
    health: 1, radius: 8, explosive: true, explosionRadius: 85, explosionDamage: 40, chainDamage: 2,
    points: 40, debrisColor: '#3a3d36', roundShadow: true, statistic: 'barrelsDestroyed',
    cluster: [{ offset: [15, 6] }, { offset: [5, 17], chance: .4 }],
    draw(c, p, { flash, ellipse }) {
      const r = p.radius; c.rotate(-p.rot);
      ellipse(c, 0, 0, r, r, flash ? '#ff9d80' : '#9c3d2e'); ellipse(c, 0, 0, r * .78, r * .78, flash ? '#ffd0b0' : '#c25a44');
      c.strokeStyle = '#5c2118'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, r * .5, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#e6c04a'; c.fillRect(-r * .35, -1, r * .7, 2);
    }
  },
  sandbags: {
    health: 4, radius: 14, points: 15, debrisColor: '#6e654a', hitColor: '#b9a779', destructionEffect: 'sand', cover: true,
    draw(c, p, { flash, ellipse }) {
      const r = p.radius;
      for (let i = 0; i < 3; i++) { const x = -r + i * r * .67; ellipse(c, x + r * .34, -2, r * .42, r * .34, flash ? '#e8dcb4' : '#a89868'); ellipse(c, x + r * .34, 3, r * .42, r * .3, flash ? '#f4ecc8' : '#b8a878'); }
      c.strokeStyle = '#6c6044'; c.lineWidth = 1; c.beginPath(); c.moveTo(-r, 0.5); c.lineTo(r, 0.5); c.stroke();
    }
  }
};

export const SHARED_PROP_PLACEMENT = {
  compoundCount: { min: 3, extra: 3 },
  roadCount: 7,
  compoundPool: [{ type: 'crate', weight: 4 }, { type: 'barrel', weight: 3 }, { type: 'sandbags', weight: 3 }],
  roadPool: [{ type: 'barrel', weight: 5 }, { type: 'crate', weight: 3 }, { type: 'sandbags', weight: 2 }]
};
