import { seededRandom } from '../../core.js';

export function drawTundraAtmosphere(c, { game: g, environment, state, enabled }) {
  if (!enabled || !['playing', 'paused'].includes(g.state)) return;
  const seed = (g.map.seed ^ 0x6a4e17) >>> 0;
  let snow = state.tundraSnow;
  if (!snow || snow.seed !== seed) {
    const random = seededRandom(seed);
    snow = state.tundraSnow = { seed, flakes: Array.from({ length: 440 }, () => ({
      x: random(), y: random(), size: .6 + random() * 2.8, speed: .45 + random() * 1.45, phase: random() * Math.PI * 2
    })) };
  }
  const { camera, viewport, time } = g, width = viewport.width / camera.zoom, height = viewport.height / camera.zoom;
  const blizzard = environment.weather.type === 'blizzard';
  const intensity = ['overcast', 'blizzard'].includes(environment.weather.type) ? environment.weather.intensity : .2;
  c.save();
  if (blizzard) {
    c.fillStyle = `rgba(214,230,234,${.08 + intensity * .08})`;
    c.fillRect(camera.x, camera.y, width, height);
  }
  c.strokeStyle = '#edf7f8'; c.lineCap = 'round';
  for (const flake of snow.flakes) {
    const drift = 20 + Math.abs(environment.weather.wind[0]) * (blizzard ? 2.1 : .7);
    const x = camera.x + ((flake.x * width + time * drift * flake.speed) % width);
    const y = camera.y + ((flake.y * height + time * (14 + flake.speed * 11)) % height);
    c.globalAlpha = (.1 + intensity * .42) * (.45 + flake.speed * .32);
    c.lineWidth = Math.max(.6, flake.size * .55);
    if (blizzard && flake.speed > .85) {
      c.beginPath(); c.moveTo(x, y);
      c.lineTo(x - 8 - flake.speed * 7, y - 2 - flake.speed * 2); c.stroke();
    } else {
      c.fillStyle = '#edf7f8'; c.beginPath();
      c.arc(x, y + Math.sin(time * .8 + flake.phase) * 3, flake.size, 0, Math.PI * 2); c.fill();
    }
  }
  c.restore();
}
