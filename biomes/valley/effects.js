import { seededRandom } from '../../core.js';

export function drawValleyAtmosphere(c, { game: g, environment, geometry, state, enabled }) {
  if (!enabled || !['playing', 'paused'].includes(g.state)) return;
  const { type, intensity, wind } = environment.weather;
  if (type !== 'fog' || !intensity) return;
  let mist = state.valleyMist;
  if (!mist || mist.seed !== g.map.seed || mist.geometry !== geometry) {
    const random = seededRandom((g.map.seed ^ 0x731ab295) >>> 0), banks = [];
    for (const river of geometry.rivers) for (let i = 1; i < river.points.length; i += river.backwater ? 10 : 3) {
      const [x, y] = river.points[i];
      const scale = river.backwater ? .55 : 1;
      banks.push({ x, y, width: (110 + random() * 90) * scale, height: (20 + random() * 18) * scale, phase: random() * Math.PI * 2 });
    }
    for (const lake of geometry.lakes) for (let i = 0; i < 6; i++)
      banks.push({
        x: lake.x + (random() - .5) * lake.rx * 1.35,
        y: lake.y + (random() - .5) * lake.ry * .9,
        width: lake.rx * (.22 + random() * .18),
        height: lake.ry * (.12 + random() * .08),
        phase: random() * Math.PI * 2
      });
    const canvas = (c.canvas.ownerDocument || document).createElement('canvas');
    canvas.width = 256; canvas.height = 64;
    const pc = canvas.getContext('2d');
    pc.scale(4, 1);
    const gradient = pc.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, '#c7dad066'); gradient.addColorStop(.4, '#b6cec333'); gradient.addColorStop(1, '#b6cec300');
    pc.fillStyle = gradient; pc.fillRect(0, 0, 64, 64);
    mist = state.valleyMist = { seed: g.map.seed, geometry, banks, canvas };
  }
  const { camera, viewport } = g, width = viewport.width / camera.zoom, height = viewport.height / camera.zoom;
  const time = g.time;
  c.save();
  c.globalAlpha *= intensity * (environment.time === 'night' ? .34 : .62);
  for (const bank of mist.banks) {
    const x = bank.x + Math.sin(time * .055 + bank.phase) * (18 + Math.abs(wind[0]) * .3);
    const y = bank.y + Math.cos(time * .04 + bank.phase) * 9;
    if (x + bank.width < camera.x || x - bank.width > camera.x + width || y + bank.height < camera.y || y - bank.height > camera.y + height) continue;
    c.drawImage(mist.canvas, x - bank.width, y - bank.height, bank.width * 2, bank.height * 2);
  }
  c.restore();
}
