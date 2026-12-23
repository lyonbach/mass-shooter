import { seededRandom } from '../../core.js';
import { fillRiverStrip } from '../../terrain.js';

function polygon(c, points) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (const point of points.slice(1)) c.lineTo(...point);
  c.closePath();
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
      const shadow = outline.map(([px, py]) => [px + 14, py + 17]);
      const faces = [outline, outline.map(([px, py]) => [cx + (px - cx) * .75 + 1, cy + (py - cy) * .68 - 9]),
        outline.map(([px, py]) => [cx + (px - cx) * .5 - 3, cy + (py - cy) * .42 - 17])];
      rocks.push({ x: cx, y: cy, shadow, faces, clearance: radius + 28, ridge });
    }
  }
  return rocks;
}

function drawIceChannel(c, channel) {
  for (const [scale, color] of [[1.42, '#243f4b35'], [1.24, '#76939d55'], [1.08, '#edf5f47a'], [1, '#8bb7c4d8'], [.72, '#b9d9dfc9'], [.42, '#e1f2f3b0']])
    fillRiverStrip(c, channel, color, scale);
  c.lineWidth = 1.2; c.strokeStyle = '#f3fcff70';
  for (let i = 1; i < channel.points.length; i++) {
    const [ax, ay] = channel.points[i - 1], [bx, by] = channel.points[i];
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
  }
}

function drawTundraRock(c, rock) {
  polygon(c, rock.shadow);
  c.fillStyle = '#526a704d'; c.fill();
  const colors = ['#566b70', '#6f8589', '#aebfc0'];
  for (let i = 0; i < rock.faces.length; i++) {
    polygon(c, rock.faces[i]);
    c.fillStyle = colors[i]; c.fill();
    c.strokeStyle = i ? '#e8f3f088' : '#314d55'; c.lineWidth = i ? 1.5 : 2; c.stroke();
    if (rock.ridge && i < rock.faces.length - 1) {
      const outer = rock.faces[i], inner = rock.faces[i + 1];
      for (let edge = 0; edge < outer.length; edge++) {
        const next = (edge + 1) % outer.length;
        polygon(c, [outer[edge], outer[next], inner[next], inner[edge]]);
        c.fillStyle = edge % 3 === 0 ? '#f7ffff55' : edge % 3 === 1 ? '#203f4a2f' : '#9bb5bd2b';
        c.fill();
      }
    }
  }
  polygon(c, rock.faces.at(-1));
  c.fillStyle = '#edf5f2'; c.fill();
  c.strokeStyle = '#c5dce088'; c.stroke();
  if (rock.ridge) {
    const [left, right] = [rock.faces[0][2], rock.faces[0][6]];
    c.strokeStyle = '#f8ffffcc'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(...left); c.quadraticCurveTo(rock.x, rock.y - rock.clearance * .2, ...right); c.stroke();
    c.strokeStyle = '#4c69736b'; c.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const point = rock.faces[0][1 + i];
      c.beginPath(); c.moveTo(...point); c.lineTo(rock.x + (point[0] - rock.x) * .48, rock.y - rock.clearance * .1); c.stroke();
    }
  }
}

export function drawTundraGround(c, { width: W, height: H, seed, geometry }) {
  const random = seededRandom(seed ^ 0x2fc4d1);
  c.save();
  c.fillStyle = '#e8f1ef33'; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 1800; i++) {
    const x = random() * W, y = random() * H, rx = 35 + random() * 150, ry = 8 + random() * 30;
    c.fillStyle = i % 3 ? '#f5fbf826' : '#6f8e9a1c';
    c.beginPath(); c.ellipse(x, y, rx, ry, -.18 + random() * .36, 0, Math.PI * 2); c.fill();
  }
  c.lineCap = 'round';
  for (let i = 0; i < 620; i++) {
    const x = random() * W, y = random() * H, length = 16 + random() * 48;
    c.strokeStyle = i % 4 ? '#f8fcf94a' : '#54748224'; c.lineWidth = .7 + random() * 1.2;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - length * .5, y - 2 - random() * 6, x - length, y - 1); c.stroke();
  }
  for (const pond of geometry.dryPonds) {
    c.save(); c.translate(pond.x, pond.y); c.rotate(pond.rotation);
    c.fillStyle = '#d9eef04f'; c.beginPath(); c.ellipse(0, 0, pond.rx * 1.18, pond.ry * 1.25, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#82afbdcc'; c.beginPath(); c.ellipse(0, 0, pond.rx, pond.ry, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#e8fbff99'; c.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) {
      const x = (random() - .5) * pond.rx * 1.4, y = (random() - .5) * pond.ry;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 18 + random() * 34, y - 8 - random() * 18); c.stroke();
    }
    c.restore();
  }
  for (const bed of geometry.dryBeds) drawIceChannel(c, bed);
  for (const rock of geometry.groundRocks) drawTundraRock(c, rock);
  c.restore();
}
