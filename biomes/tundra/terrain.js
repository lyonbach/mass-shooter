import { seededRandom, TAU } from '../../core.js';
import { fillRiverStrip } from '../../terrain.js';

function polygon(c, points) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (const point of points.slice(1)) c.lineTo(...point);
  c.closePath();
}

// Rounds a collision outline into a natural silhouette that stays inside its hull.
function smoothOutline(c, points) {
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.beginPath(); c.moveTo(...mid(points.at(-1), points[0]));
  for (let i = 0; i < points.length; i++) c.quadraticCurveTo(...points[i], ...mid(points[i], points[(i + 1) % points.length]));
  c.closePath();
}

function unit([x, y]) {
  const length = Math.hypot(x, y) || 1;
  return [x / length, y / length];
}

export function tundraGroundRocks(width, height, seed, blocked) {
  const random = seededRandom(seed ^ 0x71ce45), rocks = [];
  for (let y = 300; y < height; y += 410) {
    for (let x = 300; x < width; x += 410) {
      if (random() < .12) continue;
      const cx = x + (random() - .5) * 250, cy = y + (random() - .5) * 250;
      const ridge = random() < .32, radius = ridge ? 150 + random() * 145 : 38 + random() * 72;
      const stretch = ridge ? .2 + random() * .14 : .58 + random() * .32;
      const angle = ridge ? -.45 + random() * .9 : 0;
      const outline = Array.from({ length: 9 }, (_, i) => {
        const theta = i / 9 * Math.PI * 2, reach = radius * (.72 + random() * .3);
        const dx = Math.cos(theta) * reach, dy = Math.sin(theta) * reach * stretch;
        return [cx + dx * Math.cos(angle) - dy * Math.sin(angle), cy + dx * Math.sin(angle) + dy * Math.cos(angle)];
      });
      if (blocked(cx, cy, { margin: radius + 28 })) continue;
      rocks.push({ x: cx, y: cy, faces: [outline], clearance: radius + 28, ridge, radius, stretch, angle, seed: random() });
    }
  }
  return rocks;
}

function drawIceChannel(c, channel, random) {
  for (const [scale, color] of [[1.5, '#3d5d6a22'], [1.3, '#f4f9f866'], [1.16, '#b7cdd255'], [1.04, '#5d8492aa'], [.94, '#8fb8c4e0'], [.62, '#b4d6dee0'], [.3, '#dff0f2c0']])
    fillRiverStrip(c, channel, color, scale);
  const sections = channel.sections;
  c.lineCap = 'round';
  // Snow drifted across the ice and pressure cracks give the frozen surface texture.
  for (let i = 2; i < sections.length - 2; i += 2) {
    const { x, y, nx, ny, half } = sections[i];
    if (random() < .45) {
      const across = (random() - .5) * half * 1.2, reach = half * (.3 + random() * .5);
      c.strokeStyle = '#f6fbfb9c'; c.lineWidth = 4 + random() * 7;
      c.beginPath(); c.moveTo(x + nx * across - ny * reach, y + ny * across + nx * reach);
      c.lineTo(x + nx * (across + reach * .4) + ny * reach, y + ny * (across + reach * .4) - nx * reach); c.stroke();
    }
    if (random() < .5) {
      let px = x + nx * (random() - .5) * half, py = y + ny * (random() - .5) * half;
      c.strokeStyle = '#eefaff88'; c.lineWidth = .9; c.beginPath(); c.moveTo(px, py);
      for (let j = 0; j < 4; j++) { px += (random() - .5) * 26; py += (random() - .5) * 26; c.lineTo(px, py); }
      c.stroke();
    }
  }
}

function crestPoints(rock, random) {
  return Array.from({ length: 11 }, (_, i) => {
    const u = (i / 10 - .5) * 1.7 * rock.radius;
    return [u, Math.sin(i * 1.3 + rock.seed * 9) * rock.radius * rock.stretch * .14 * (1 - Math.abs(u) / rock.radius) + (random() - .5) * 3];
  });
}

// Ridges are seen from directly above: a snow crest with a sunlit flank, a blue lee flank and gullies.
function drawTundraRidge(c, rock, light, shade) {
  const random = seededRandom(Math.floor(rock.seed * 1e6) + 7), outline = rock.faces[0];
  const cos = Math.cos(rock.angle), sin = Math.sin(rock.angle), width = rock.radius * rock.stretch;
  const litSide = Math.sign(-sin * light[0] + cos * light[1]) || 1;
  const crest = crestPoints(rock, random);
  for (const [scale, alpha] of [[1.5, '2c'], [.9, '30'], [.45, '2c']]) {
    c.save(); c.translate(shade[0] * width * scale, shade[1] * width * scale);
    smoothOutline(c, outline); c.fillStyle = `#2c4a5a${alpha}`; c.fill(); c.restore();
  }
  c.save(); smoothOutline(c, outline); c.clip();
  c.translate(rock.x, rock.y); c.rotate(rock.angle);
  const flank = side => {
    c.beginPath(); c.moveTo(...crest[0]);
    for (const point of crest) c.lineTo(...point);
    c.lineTo(rock.radius * 1.2, side * width * 1.6); c.lineTo(-rock.radius * 1.2, side * width * 1.6); c.closePath();
  };
  let gradient = c.createLinearGradient(0, 0, 0, -litSide * width * 1.1);
  gradient.addColorStop(0, '#6a8794'); gradient.addColorStop(.5, '#93aeb8'); gradient.addColorStop(1, '#c9d8dd');
  flank(-litSide); c.fillStyle = gradient; c.fill();
  gradient = c.createLinearGradient(0, 0, 0, litSide * width * 1.1);
  gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(.6, '#eef5f5'); gradient.addColorStop(1, '#d9e5e7');
  flank(litSide); c.fillStyle = gradient; c.fill();
  c.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const side = i % 2 ? litSide : -litSide, u = (random() - .5) * 1.6 * rock.radius;
    const reach = width * (.45 + random() * .6) * (1 - Math.abs(u) / rock.radius * .6), bend = (random() - .5) * width * .5;
    c.strokeStyle = side === litSide ? '#b9ccd29a' : '#4a6a7890'; c.lineWidth = 1.5 + random() * 3;
    c.beginPath(); c.moveTo(u, 0); c.quadraticCurveTo(u + bend, side * reach * .5, u + bend * 1.6, side * reach); c.stroke();
  }
  // Wind-scoured rock breaks through the crest in broken strips.
  for (let i = 1; i < crest.length - 2; i++) {
    if (random() < .4) continue;
    const [ax, ay] = crest[i], [bx, by] = crest[i + 1], thick = 3 + random() * 5;
    c.beginPath(); c.moveTo(ax, ay - litSide * 1); c.lineTo(bx, by - litSide * 1);
    c.lineTo(bx - 4, by - litSide * thick); c.lineTo((ax + bx) / 2, (ay + by) / 2 - litSide * (thick + 3)); c.lineTo(ax + 3, ay - litSide * thick); c.closePath();
    c.fillStyle = '#4b5b60'; c.fill();
  }
  c.beginPath(); c.moveTo(...crest[0]); for (const point of crest) c.lineTo(...point);
  c.strokeStyle = '#ffffffee'; c.lineWidth = 2.6; c.stroke();
  c.translate(0, -litSide * 2.2); c.strokeStyle = '#41606d70'; c.lineWidth = 1.3; c.stroke();
  c.restore();
  smoothOutline(c, outline); c.strokeStyle = '#f7fcfc4d'; c.lineWidth = 3; c.stroke();
}

// Outcrops are snow-buried boulder heaps: a shaded mound with angular stone breaking out on the lee side.
function drawTundraOutcrop(c, rock, light, shade) {
  const random = seededRandom(Math.floor(rock.seed * 1e6) + 11), outline = rock.faces[0], r = rock.radius;
  c.save(); c.translate(shade[0] * r * .3, shade[1] * r * .3);
  smoothOutline(c, outline); c.fillStyle = '#2b475630'; c.fill(); c.restore();
  const mound = c.createRadialGradient(rock.x + light[0] * r * .35, rock.y + light[1] * r * .35, r * .05, rock.x, rock.y, r * 1.05);
  mound.addColorStop(0, '#ffffff'); mound.addColorStop(.5, '#e3ecee'); mound.addColorStop(1, '#93aab2');
  smoothOutline(c, outline); c.fillStyle = mound; c.fill();
  for (let i = 0, n = 4 + Math.floor(random() * 4); i < n; i++) {
    const a = Math.atan2(shade[1], shade[0]) + (random() - .5) * 2.6, d = r * (.25 + random() * .45);
    const bx = rock.x + Math.cos(a) * d, by = rock.y + Math.sin(a) * d * .8, size = r * (.12 + random() * .16), turn = random() * TAU;
    const stone = Array.from({ length: 6 }, (_, j) => {
      const t = turn + j / 6 * TAU, reach = size * (.6 + random() * .5);
      return [bx + Math.cos(t) * reach, by + Math.sin(t) * reach * .8];
    });
    c.save(); c.translate(shade[0] * size * .35, shade[1] * size * .35); polygon(c, stone); c.fillStyle = '#2a434f40'; c.fill(); c.restore();
    polygon(c, stone); c.fillStyle = '#46555a'; c.fill(); c.strokeStyle = '#2b383d'; c.lineWidth = 1; c.stroke();
    polygon(c, [[bx, by], ...stone.filter(([px, py]) => (px - bx) * light[0] + (py - by) * light[1] > 0)]);
    c.fillStyle = '#7c8c90'; c.fill();
    c.fillStyle = '#f3f8f8'; c.beginPath();
    c.ellipse(bx + light[0] * size * .25, by + light[1] * size * .25, size * .45, size * .22, turn, 0, TAU); c.fill();
  }
  c.strokeStyle = '#6f8b9655'; c.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) {
    const a = random() * TAU, d = r * (.2 + random() * .35);
    c.beginPath(); c.moveTo(rock.x + Math.cos(a) * d, rock.y + Math.sin(a) * d * .8);
    c.quadraticCurveTo(rock.x + Math.cos(a + .2) * d * 1.4, rock.y + Math.sin(a + .2) * d * 1.1, rock.x + Math.cos(a) * d * 1.9, rock.y + Math.sin(a) * d * 1.5); c.stroke();
  }
  smoothOutline(c, outline); c.strokeStyle = '#ffffff40'; c.lineWidth = 2; c.stroke();
}

function drawRelief(c, W, H, random, light, windAngle) {
  // Rolling swells: each catches light on one flank and holds blue shade on the other.
  for (let i = 0; i < 150; i++) {
    const x = random() * W, y = random() * H, rx = 150 + random() * 380, squash = .42 + random() * .4;
    const rot = windAngle + (random() - .5) * .9, cos = Math.cos(-rot), sin = Math.sin(-rot);
    let lx = light[0] * cos - light[1] * sin, ly = (light[0] * sin + light[1] * cos) / squash;
    [lx, ly] = unit([lx, ly]);
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(1, squash);
    for (const [side, color] of [[-1, '55768a3a'], [1, 'ffffff40']]) {
      const gx = lx * rx * .38 * side, gy = ly * rx * .38 * side, g = c.createRadialGradient(gx, gy, 0, gx, gy, rx * .9);
      g.addColorStop(0, `#${color}`); g.addColorStop(1, `#${color.slice(0, 6)}00`);
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill();
    }
    c.restore();
  }
}

function drawSnowRipples(c, W, H, random, shade, windAngle, geometry) {
  const along = [Math.cos(windAngle), Math.sin(windAngle)], across = [-along[1], along[0]];
  c.lineCap = 'round';
  for (let patch = 0; patch < 90; patch++) {
    const x = random() * W, y = random() * H, radius = 90 + random() * 190;
    if (geometry.sea?.isSea(x, y) || geometry.blocked(x, y, { margin: radius * .4, allowMapEdge: true })) continue;
    const spacing = 9 + random() * 7, lines = Math.floor(radius * 1.6 / spacing);
    for (let i = 0; i < lines; i++) {
      const offset = (i / lines - .5) * radius * 1.6, half = Math.sqrt(Math.max(0, 1 - (offset / (radius * .8)) ** 2)) * radius * (.4 + random() * .45);
      if (half < 10) continue;
      const shift = (random() - .5) * half * .6, px = x + along[0] * offset + across[0] * shift, py = y + along[1] * offset + across[1] * shift, wave = (random() - .5) * 18;
      const ax = px - across[0] * half, ay = py - across[1] * half, bx = px + across[0] * half, by = py + across[1] * half;
      c.strokeStyle = '#4f6f7d1e'; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(ax + shade[0] * 1.6, ay + shade[1] * 1.6); c.quadraticCurveTo(px + along[0] * wave + shade[0] * 1.6, py + along[1] * wave + shade[1] * 1.6, bx + shade[0] * 1.6, by + shade[1] * 1.6); c.stroke();
      c.strokeStyle = '#ffffff40'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(px + along[0] * wave, py + along[1] * wave, bx, by); c.stroke();
    }
  }
}

// Windswept patches expose dark tundra moss, stones and dwarf shrubs through the snow.
function drawExposedGround(c, W, H, random, geometry) {
  for (let i = 0; i < 70; i++) {
    const x = random() * W, y = random() * H, size = 22 + random() * 60;
    if (geometry.sea?.isSea(x, y) || geometry.blocked(x, y, { margin: size })) continue;
    const blob = Array.from({ length: 8 }, (_, j) => {
      const a = j / 8 * TAU, d = size * (.55 + random() * .5);
      return [x + Math.cos(a) * d, y + Math.sin(a) * d * .7];
    });
    smoothOutline(c, blob); c.fillStyle = '#6f705f5c'; c.fill();
    for (let j = 0; j < 14; j++) {
      const px = x + (random() - .5) * size * 1.4, py = y + (random() - .5) * size;
      c.fillStyle = j % 3 ? '#555749aa' : '#8b8160aa';
      c.beginPath(); c.ellipse(px, py, 1.5 + random() * 4, 1 + random() * 2.5, random() * 3, 0, TAU); c.fill();
    }
    for (let j = 0; j < 22; j++) {
      const px = x + (random() - .5) * size * 1.6, py = y + (random() - .5) * size * 1.1;
      c.fillStyle = '#f5fafae0'; c.beginPath(); c.ellipse(px, py, 2 + random() * 7, 1.2 + random() * 3, .2, 0, TAU); c.fill();
    }
  }
}

export function drawTundraGround(c, { width: W, height: H, seed, geometry, environment, shadow = [6, 8] }) {
  const random = seededRandom(seed ^ 0x2fc4d1), shade = unit(shadow), light = [-shade[0], -shade[1]];
  const wind = environment?.weather?.wind ?? [82, 18], windAngle = Math.atan2(wind[1], wind[0]);
  c.save();
  // Lift each level palette into a snowfield without losing its tint.
  const blanket = c.createLinearGradient(0, 0, W, H);
  blanket.addColorStop(0, '#f1f6f5b0'); blanket.addColorStop(.5, '#e2ebecaa'); blanket.addColorStop(1, '#cfdce0a4');
  c.fillStyle = blanket; c.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 900; i++) {
    c.fillStyle = random() > .5 ? '#ffffff1c' : '#6c8a961a';
    c.fillRect(random() * W, random() * H, 1 + random() * 3, 1 + random() * 2);
  }
  drawRelief(c, W, H, random, light, windAngle);
  drawExposedGround(c, W, H, random, geometry);
  drawSnowRipples(c, W, H, random, shade, windAngle, geometry);
  c.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const x = random() * W, y = random() * H, length = 20 + random() * 60, bend = (random() - .5) * 8;
    const dx = Math.cos(windAngle) * length, dy = Math.sin(windAngle) * length;
    c.strokeStyle = i % 4 ? '#ffffff52' : '#58788524'; c.lineWidth = .7 + random() * 1.4;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + dx * .5 - Math.sin(windAngle) * bend, y + dy * .5 + Math.cos(windAngle) * bend, x + dx, y + dy); c.stroke();
  }
  for (const pond of geometry.dryPonds) {
    c.save(); c.translate(pond.x, pond.y); c.rotate(pond.rotation);
    c.fillStyle = '#f4f9f977'; c.beginPath(); c.ellipse(0, 0, pond.rx * 1.2, pond.ry * 1.28, 0, 0, TAU); c.fill();
    c.fillStyle = '#4f7888b0'; c.beginPath(); c.ellipse(0, 0, pond.rx * 1.03, pond.ry * 1.04, 0, 0, TAU); c.fill();
    const ice = c.createRadialGradient(-pond.rx * .3, -pond.ry * .3, 0, 0, 0, pond.rx);
    ice.addColorStop(0, '#d9eff2'); ice.addColorStop(.7, '#93bfcb'); ice.addColorStop(1, '#78a5b3');
    c.fillStyle = ice; c.beginPath(); c.ellipse(0, 0, pond.rx, pond.ry, 0, 0, TAU); c.fill();
    // Detail grows with area so a boss-sized lake is not a bare gradient; regular ponds keep their old draw.
    const detail = Math.max(1, pond.rx * pond.ry / 110000), reach = Math.sqrt(detail);
    if (detail > 1.5) {
      c.strokeStyle = '#4f788855'; c.lineWidth = 2;
      for (let i = 0; i < Math.round(detail * 3); i++) {
        let a = random() * TAU, r = .1 + random() * .5, x = Math.cos(a) * pond.rx * r, y = Math.sin(a) * pond.ry * r;
        c.beginPath(); c.moveTo(x, y);
        for (let j = 0; j < 7; j++) { a += (random() - .5) * .9; x += Math.cos(a) * 60; y += Math.sin(a) * 60; c.lineTo(x, y); }
        c.stroke();
      }
      c.strokeStyle = '#e9f6fa66'; c.lineWidth = 1;
      for (let ring = .35; ring < 1; ring += .22) { c.beginPath(); c.ellipse(0, 0, pond.rx * ring, pond.ry * ring, 0, 0, TAU); c.stroke(); }
    }
    c.strokeStyle = '#f4fdffaa'; c.lineWidth = 1.2;
    for (let i = 0; i < Math.round(10 * detail); i++) {
      let x = (random() - .5) * pond.rx * 1.4, y = (random() - .5) * pond.ry;
      c.beginPath(); c.moveTo(x, y);
      for (let j = 0; j < 3; j++) { x += (random() - .3) * 30 * reach; y += (random() - .6) * 20 * reach; c.lineTo(x, y); }
      c.stroke();
    }
    c.fillStyle = '#ffffffb0';
    for (let i = 0; i < Math.round(6 * detail); i++) { c.beginPath(); c.ellipse((random() - .5) * pond.rx * 1.2, (random() - .5) * pond.ry, 12 + random() * 26, 3 + random() * 6, .1, 0, TAU); c.fill(); }
    c.restore();
  }
  for (const bed of geometry.dryBeds) drawIceChannel(c, bed, random);
  for (const rock of geometry.groundRocks) (rock.ridge ? drawTundraRidge : drawTundraOutcrop)(c, rock, light, shade);
  c.restore();
}
