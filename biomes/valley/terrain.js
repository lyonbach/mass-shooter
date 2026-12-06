import { seededRandom } from '../../core.js';
import { fillRiverStrip } from '../../terrain.js';

export function drawValleyGround(c, { width: W, height: H, seed, geometry, bounds = { left: 0, top: 0, right: W, bottom: H }, overview = false }) {
  const visible = (x, y, radius) => x + radius >= bounds.left && x - radius <= bounds.right && y + radius >= bounds.top && y - radius <= bounds.bottom;
  c.save();
  const bankOffset = (x, y) => Math.sin(x * .017 + y * .011 + seed) * 7;
  for (const river of geometry.rivers) {
    for (const [extra, color] of [[100, '#49633b24'], [58, '#78816538'], [25, '#494c3970']]) {
      fillRiverStrip(c, river, color, 1, extra / 2, bankOffset);
    }
    if (overview) continue;
    for (let segment = 1; segment < river.points.length; segment++) {
      const [ax, ay] = river.points[segment - 1], [bx, by] = river.points[segment];
      const dx = bx - ax, dy = by - ay, length = Math.hypot(dx, dy);
      if (!length || !visible((ax + bx) / 2, (ay + by) / 2, length / 2 + river.maxHalf + 40)) continue;
      const from = river.sections[segment - 1].half, to = river.sections[segment].half;
      const segmentSeed = seed ^ Math.imul(segment, 0x45d9f3b) ^ Math.floor(ax * 13 + ay * 7);
      for (let step = 0, count = Math.ceil(length / 24); step < count; step++) {
        for (const side of [-1, 1]) {
          const random = seededRandom((segmentSeed ^ Math.imul(step + 1, 0x9e3779b9) ^ (side < 0 ? 0x183a62 : 0)) >>> 0);
          const fraction = (step + .15 + random() * .7) / count;
          if (random() < .25) continue;
          const offset = side * (from + (to - from) * fraction + 11 + random() * 18);
          const x = ax + dx * fraction - dy / length * offset, y = ay + dy * fraction + dx / length * offset;
          if (!visible(x, y, 18) || geometry.blocked(x, y, { margin: 4 }) || geometry.inWater(x, y, 3)) continue;
          c.fillStyle = '#303d2d28'; c.beginPath(); c.ellipse(x + 2, y + 3, 10, 4, 0, 0, Math.PI * 2); c.fill();
          for (let reed = 0; reed < 4; reed++) {
            const height = 6 + random() * 9, lean = (random() - .5) * 7;
            c.strokeStyle = reed % 2 ? '#82916a' : '#4d6245'; c.lineWidth = 1;
            c.beginPath(); c.moveTo(x + reed * 2, y); c.quadraticCurveTo(x + reed * 2 + lean, y - height * .6, x + reed * 2 + lean, y - height); c.stroke();
            if (reed % 2) { c.strokeStyle = '#685a3b'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + reed * 2 + lean, y - height); c.lineTo(x + reed * 2 + lean, y - height + 3); c.stroke(); }
          }
        }
      }
    }
  }
  for (const lake of geometry.lakes) {
    if (!visible(lake.x, lake.y, Math.max(lake.rx, lake.ry) + 60)) continue;
    c.save(); c.translate(lake.x, lake.y); c.rotate(lake.rotation);
    for (const [extra, color] of [[50, '#49633b24'], [25, '#78816538'], [10, '#494c3970']]) {
      c.fillStyle = color; c.beginPath(); c.ellipse(0, 0, lake.rx + extra, lake.ry + extra * .7, 0, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
  for (const tree of geometry.trees) {
    if (overview) continue;
    if (!visible(tree.x, tree.y, tree.size * 2)) continue;
    const random = seededRandom(Math.floor(tree.seed * 1000000) ^ 0x183a62);
    const radius = tree.size * 1.8;
    const moss = c.createRadialGradient(tree.x, tree.y, tree.size * .3, tree.x, tree.y, radius);
    moss.addColorStop(0, '#243c2b65'); moss.addColorStop(.55, '#3c533b38'); moss.addColorStop(1, '#3c533b00');
    c.fillStyle = moss; c.fillRect(tree.x - radius, tree.y - radius, radius * 2, radius * 2);
    for (let i = 0; i < 16; i++) {
      const angle = random() * Math.PI * 2, distance = tree.size * (.6 + random());
      const x = tree.x + Math.cos(angle) * distance, y = tree.y + Math.sin(angle) * distance;
      if (geometry.blocked(x, y, { margin: 5 })) continue;
      c.save(); c.translate(x, y); c.rotate(angle);
      c.fillStyle = i % 3 ? '#9a906044' : '#384a2e66'; c.fillRect(-2, -1, 3 + random() * 3, 1.5);
      if (i % 4 === 0) {
        c.strokeStyle = '#71845b66'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(0, 3); c.lineTo(0, -6);
        for (let leaf = 0; leaf < 3; leaf++) { c.moveTo(-4 + leaf, leaf * 2 - 5); c.lineTo(0, leaf * 2 - 2); c.lineTo(4 - leaf, leaf * 2 - 5); }
        c.stroke();
      }
      c.restore();
    }
  }
  if (!overview) {
    const cell = 180, columns = Math.ceil(W / cell);
    for (let row = Math.max(0, Math.floor((bounds.top - 40) / cell)); row < Math.min(Math.ceil(H / cell), Math.ceil((bounds.bottom + 40) / cell)); row++) {
      for (let column = Math.max(0, Math.floor((bounds.left - 40) / cell)); column < Math.min(columns, Math.ceil((bounds.right + 40) / cell)); column++) {
        const random = seededRandom((seed ^ Math.imul(row * columns + column + 1, 0x27d4eb2d)) >>> 0);
        const x = (column + random()) * cell, y = (row + random()) * cell;
        if (geometry.blocked(x, y, { margin: 35 })) continue;
        const crown = geometry.crownsNear(x, y, 42);
        const fringe = crown.length > 0 && !geometry.crownsNear(x, y).length;
        c.save(); c.translate(x, y); c.rotate(random() * Math.PI);
        c.fillStyle = '#53643e26'; c.beginPath(); c.ellipse(0, 0, 25 + random() * 12, 12, 0, 0, Math.PI * 2); c.fill();
        c.lineWidth = 1;
        for (let blade = 0; blade < 7; blade++) {
          const bx = (random() - .5) * 40, by = (random() - .5) * 16;
          c.strokeStyle = blade % 2 ? '#9ba77a40' : '#30473355';
          c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + 2, by - 4, bx - 1, by - 7 - random() * 4); c.stroke();
        }
        if (fringe) {
          for (let i = 0; i < 6; i++) {
            const bx = (random() - .5) * 40, by = (random() - .5) * 22, size = 4 + random() * 7;
            c.fillStyle = i % 2 ? '#556d42aa' : '#354f34bb'; c.beginPath();
            c.ellipse(bx, by, size, size * .55, random(), 0, Math.PI * 2); c.fill();
          }
          if (random() < .4) {
            c.lineCap = 'round'; c.strokeStyle = '#3e3329'; c.lineWidth = 4; c.beginPath();
            c.moveTo(-15, 5); c.lineTo(13, 9); c.moveTo(2, 8); c.lineTo(7, 2); c.stroke();
            c.strokeStyle = '#a08a60'; c.lineWidth = 1; c.beginPath(); c.moveTo(-14, 4); c.lineTo(12, 8); c.stroke();
          }
        }
        c.restore();
      }
    }
  }
  c.restore();
}
