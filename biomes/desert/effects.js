import { seededRandom, clamp } from '../../core.js';

export function drawDesertAtmosphere(c, { game: g, environment, geometry, state, enabled }) {
  if (g.state !== 'playing' && g.state !== 'paused') return;
  const time = g.time;
  let dust = state.desertDust;
  if (!dust || time < dust.lastTime) {
    const random = seededRandom((g.map.seed ^ 0x7c193ab5) >>> 0);
    dust = state.desertDust = { random, lastTime: time, mapSeed: g.map.seed, nextTime: time + 45 + random() * 45, active: null };
  }
  dust.lastTime = time;
  if (dust.mapSeed !== g.map.seed) { dust.active = null; dust.mapSeed = g.map.seed; }
  if (!enabled || environment.weather.type === 'rain') {
    dust.active = null;
    dust.nextTime = Math.max(dust.nextTime, time + 45);
    return;
  }
  const random = dust.random, camera = g.camera, width = g.viewport.width / camera.zoom, height = g.viewport.height / camera.zoom;
  if (dust.active && time - dust.active.start >= dust.active.life) dust.active = null;
  if (!dust.active && time >= dust.nextTime && g.state === 'playing') {
    dust.nextTime = time + 30 + random() * 30;
    for (let attempt = 0; attempt < 16; attempt++) {
      const x = camera.x + width * (.15 + random() * .7), y = camera.y + height * (.2 + random() * .6);
      if (Math.hypot(x - g.player.x, y - g.player.y) < 260 || geometry.blocked(x, y, { margin: 65 }) ||
        g.props.some(prop => !prop.destroyed && Math.hypot(x - prop.x, y - prop.y) < prop.radius + 65)) continue;
      const life = 16 + random() * 4;
      dust.active = {
        x, y, start: time, life, phase: random() * Math.PI * 2,
        vx: environment.weather.wind[0] * .12 + 3 + random() * 3,
        vy: environment.weather.wind[1] * .12 + (random() - .5) * 5
      };
      dust.nextTime = time + life + 90 + random() * 90;
      break;
    }
  }
  const active = dust.active;
  if (!active) return;
  const age = time - active.start, x = active.x + active.vx * age, y = active.y + active.vy * age;
  if (x + 90 < camera.x || x - 90 > camera.x + width || y + 40 < camera.y || y - 140 > camera.y + height) return;
  const fade = clamp(Math.min(age / 2.5, (active.life - age) / 3), 0, 1);
  const phase = active.phase + age * 4.5, lean = Math.sin(age * .65 + active.phase) * 13;
  c.save(); c.translate(x, y); c.globalAlpha = fade * (environment.time === 'night' ? .45 : .85);
  const ground = c.createRadialGradient(0, 0, 3, 0, 0, 62);
  ground.addColorStop(0, '#b7915640'); ground.addColorStop(.55, '#c6a16c24'); ground.addColorStop(1, '#c6a16c00');
  c.save(); c.scale(1, .4); c.fillStyle = ground; c.fillRect(-62, -62, 124, 124); c.restore();
  const funnel = c.createLinearGradient(0, -120, 0, 10);
  funnel.addColorStop(0, '#dcc39200'); funnel.addColorStop(.4, '#d2b37e22'); funnel.addColorStop(1, '#b3935f44');
  c.fillStyle = funnel; c.beginPath(); c.moveTo(-8, 0);
  c.bezierCurveTo(-12, -32, lean - 15, -73, lean - 26, -111);
  c.quadraticCurveTo(lean, -122, lean + 26, -111);
  c.bezierCurveTo(lean + 15, -72, 12, -30, 8, 0); c.closePath(); c.fill();
  c.lineCap = 'round';
  for (let band = 0; band < 18; band++) {
    const h = band / 17, radius = (8 + h * 20) * (.9 + Math.sin(phase - h * 7) * .1), cy = -h * 112;
    const angle = phase - h * 9;
    c.strokeStyle = band % 2 ? '#e1c58e75' : '#a5845357'; c.lineWidth = 1.1 + (1 - h) * .8;
    c.beginPath(); c.ellipse(lean * h * h, cy, radius, 3 + h * 5, 0, angle, angle + Math.PI * 1.3); c.stroke();
  }
  c.strokeStyle = '#d7bb8370'; c.lineWidth = 1;
  c.beginPath(); c.ellipse(0, 0, 35, 10, 0, phase, phase + Math.PI * 1.6); c.stroke();
  c.fillStyle = '#c9ad78a0';
  for (let grain = 0; grain < 12; grain++) {
    const h = (grain / 12 + age * .12) % 1, angle = phase + grain * 2.4, radius = 11 + h * 25;
    c.fillRect(lean * h * h + Math.cos(angle) * radius, -h * 115 + Math.sin(angle) * 4, 1.2, 1.2);
  }
  c.restore();
}
