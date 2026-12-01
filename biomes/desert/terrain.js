import { seededRandom, clamp } from '../../core.js';

export function drawDesertDunes(c, { width: W, height: H, seed, geometry, environment }) {
  const { density = 1, direction = -.28 } = environment.dunes ?? {};
  if (!Number.isFinite(density) || density < 0 || !Number.isFinite(direction))
    throw new Error('Invalid desert dune settings');
  if (density === 0) return;
  const random = seededRandom((seed ^ 0x4d39a71b) >>> 0), fields = [];
  const scale = Math.min(1, Math.min(W, H) / 2200), target = clamp(Math.round(W * H / 850000 * density), 1, 32);
  for (let attempt = 0; attempt < target * 12 && fields.length < target; attempt++) {
    const length = (220 + random() * 170) * scale, spacing = (30 + random() * 12) * scale;
    const ridges = 4 + Math.floor(random() * 3), spread = spacing * ridges / 2;
    const radius = Math.hypot(length, spread + 55 * scale);
    if (W < 2 * radius + 160 || H < 2 * radius + 170) continue;
    const x = radius + 80 + random() * (W - radius * 2 - 160), y = radius + 120 + random() * (H - radius * 2 - 170);
    if (geometry.blocked(x, y, { margin: radius + 20 }) ||
      fields.some(field => Math.hypot(x - field.x, y - field.y) < (radius + field.radius) * .75)) continue;
    fields.push({ x, y, radius });
    c.save(); c.translate(x, y); c.rotate(direction + (random() - .5) * .3);
    for (let ridge = 0; ridge < ridges; ridge++) {
      const cy = (ridge - (ridges - 1) / 2) * spacing;
      const half = length * (.65 + random() * .35), bend = (18 + random() * 24) * scale, depth = (24 + random() * 15) * scale;
      const shade = c.createLinearGradient(0, cy - bend, 0, cy + bend + depth);
      shade.addColorStop(0, '#f0d7a500'); shade.addColorStop(.28, '#f0d7a533');
      shade.addColorStop(.48, '#80603e28'); shade.addColorStop(1, '#b5916100');
      c.fillStyle = shade; c.beginPath(); c.moveTo(-half, cy);
      c.bezierCurveTo(-half * .4, cy - bend, half * .3, cy + bend, half, cy);
      c.bezierCurveTo(half * .3, cy + bend + depth, -half * .4, cy - bend + depth, -half, cy);
      c.closePath(); c.fill();
      c.strokeStyle = '#f1d5a32b'; c.lineWidth = 1.4 * scale;
      c.beginPath(); c.moveTo(-half, cy);
      c.bezierCurveTo(-half * .4, cy - bend, half * .3, cy + bend, half, cy); c.stroke();
    }
    c.lineWidth = .8 * scale;
    for (let ripple = 0; ripple < 38; ripple++) {
      const rx = (random() - .5) * length * 1.6, ry = (random() - .5) * spread * 1.7, width = (12 + random() * 22) * scale;
      c.strokeStyle = ripple % 2 ? '#f0d7a323' : '#775e3f17';
      c.beginPath(); c.moveTo(rx - width, ry);
      c.quadraticCurveTo(rx, ry - 4 * scale, rx + width, ry + 2 * scale); c.stroke();
    }
    c.restore();
  }
}
