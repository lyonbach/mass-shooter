// Top-down prop drawing helpers shared by every biome. `shadow` is the sun's shadow vector in the prop's local frame.
export const SHADOW_TINT = '#1f3c4a44';

export function tpRect(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }

export function tpHull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const build = list => list.reduce((h, point) => {
    while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], point) <= 0) h.pop();
    h.push(point); return h;
  }, []);
  const lower = build(sorted), upper = build([...sorted].reverse());
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

export function tpPoly(c, points, fill, stroke, width = 1) {
  c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}

// Shadow cast by a vertical extrusion of `points` with the given height.
export function tpShadow(c, points, [sx, sy], height, tint = SHADOW_TINT) {
  const k = height / 10;
  tpPoly(c, tpHull([...points, ...points.map(([x, y]) => [x + sx * k, y + sy * k])]), tint);
}

// Shadow of a raised flat shape (canopy, platform) without the support below it.
export function tpLiftedShadow(c, points, [sx, sy], height, tint = SHADOW_TINT) {
  const k = height / 10;
  tpPoly(c, points.map(([x, y]) => [x + sx * k, y + sy * k]), tint);
}

export function tpPoleShadow(c, x, y, [sx, sy], height, width, tint = SHADOW_TINT) {
  const k = height / 10;
  c.strokeStyle = tint; c.lineCap = 'round'; c.lineWidth = width;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + sx * k, y + sy * k); c.stroke(); c.lineCap = 'butt';
}

export function tpBlob(c, x, y, rx, ry, seed, fill) {
  c.beginPath();
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2, wobble = 1 + Math.sin(seed * 3.1 + i * 2.3) * .13 + Math.sin(seed + i * 5.7) * .07;
    const px = x + Math.cos(a) * rx * wobble, py = y + Math.sin(a) * ry * wobble;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath(); c.fillStyle = fill; c.fill();
}

export function tpLight([sx, sy]) { const len = Math.hypot(sx, sy) || 1; return [-sx / len, -sy / len]; }

// Flat roof with a parapet whose sunward edge throws a thin shadow onto the roof.
export function tpRoof(c, x0, y0, x1, y1, shadow, { flash, edge, roof, inset = 3, tint = '#5a7a8a40' }) {
  const [sx, sy] = shadow;
  c.fillStyle = edge; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  c.fillStyle = flash ? '#ffffff' : roof; c.fillRect(x0 + inset, y0 + inset, x1 - x0 - inset * 2, y1 - y0 - inset * 2);
  c.fillStyle = tint;
  const bx = Math.min(Math.abs(sx) * .45, 6), by = Math.min(Math.abs(sy) * .45, 6);
  c.fillRect(sx >= 0 ? x0 + inset : x1 - inset - bx, y0 + inset, bx, y1 - y0 - inset * 2);
  c.fillRect(x0 + inset, sy >= 0 ? y0 + inset : y1 - inset - by, x1 - x0 - inset * 2, by);
}

// Gable roof with the ridge along x; the half facing the sun is lit.
export function tpGable(c, x0, y0, x1, y1, shadow, { flash, lit, shade, edge, ribs, ribStep = 5 }) {
  const mid = (y0 + y1) / 2, litTop = shadow[1] >= 0;
  c.fillStyle = flash ? '#ffffff' : litTop ? lit : shade; c.fillRect(x0, y0, x1 - x0, mid - y0);
  c.fillStyle = flash ? '#ffffff' : litTop ? shade : lit; c.fillRect(x0, mid, x1 - x0, y1 - mid);
  if (ribs) {
    c.strokeStyle = ribs; c.lineWidth = 1; c.beginPath();
    for (let x = x0 + ribStep; x < x1; x += ribStep) { c.moveTo(x, y0); c.lineTo(x, y1); }
    c.stroke();
  }
  c.strokeStyle = edge; c.lineWidth = 1.4; c.strokeRect(x0, y0, x1 - x0, y1 - y0);
  c.beginPath(); c.moveTo(x0, mid); c.lineTo(x1, mid); c.stroke();
}

export function tpTracks(c, x0, y0, x1, y1, color = '#8fa4ab38') {
  c.strokeStyle = color; c.lineWidth = 3;
  const nx = -(y1 - y0), ny = x1 - x0, len = Math.hypot(nx, ny) || 1, ox = nx / len * 4, oy = ny / len * 4;
  c.beginPath(); c.moveTo(x0 + ox, y0 + oy); c.lineTo(x1 + ox, y1 + oy); c.moveTo(x0 - ox, y0 - oy); c.lineTo(x1 - ox, y1 - oy); c.stroke();
}

export function tpScorch(c, ellipse, rx, ry) {
  ellipse(c, 0, 0, rx, ry, '#2a2a2666'); ellipse(c, rx * .1, -ry * .05, rx * .7, ry * .65, '#17151488');
}

// Deterministic scatter of small fragments, used for rubble and debris fields.
export function tpDebris(c, p, count, spreadX, spreadY, colors, size = 1) {
  for (let i = 0; i < count; i++) {
    const x = Math.sin(p.id * 2.7 + i * 4.1) * spreadX, y = Math.cos(p.id * 1.3 + i * 3.9) * spreadY;
    c.save(); c.translate(x, y); c.rotate(i * .65 + p.id);
    c.fillStyle = colors[i % colors.length]; c.fillRect(-4 * size, -1.5 * size, (6 + i % 5) * size, 3 * size);
    c.restore();
  }
}
