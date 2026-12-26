import { clamp } from '../../core.js';
import { drawTundraAtmosphere } from '../tundra/effects.js';

const STRIKE_INTERVAL = 9;
const strikeRoll = (slot, salt) => { const value = Math.sin(slot * 127.1 + salt * 311.7) * 43758.5453; return value - Math.floor(value); };

// Snow on calm days; at sea the storm adds darkness, driving sleet and sheet lightning above the clouds.
export function drawOceanAtmosphere(c, scene) {
  drawTundraAtmosphere(c, scene);
  const { game: g, geometry, enabled } = scene, storm = geometry?.sea?.storm ?? 0;
  if (!enabled || storm < .55 || !['playing', 'paused'].includes(g.state)) return;
  const { camera, viewport, time } = g, width = viewport.width / camera.zoom, height = viewport.height / camera.zoom, force = (storm - .55) / .45;
  c.save();
  c.fillStyle = `rgba(6,16,26,${.1 + force * .14})`; c.fillRect(camera.x, camera.y, width, height);
  const sleet = new Path2D(), count = Math.round(70 + force * 150);
  for (let i = 0; i < count; i++) {
    const speed = 900 + strikeRoll(i, 1) * 700, length = 26 + strikeRoll(i, 2) * 40;
    const x = camera.x + (strikeRoll(i, 3) * width + time * speed) % (width + 80) - 40, y = camera.y + (strikeRoll(i, 4) * height + time * speed * .42) % (height + 60) - 30;
    sleet.moveTo(x, y); sleet.lineTo(x - length, y - length * .42);
  }
  c.strokeStyle = '#d9ecf2'; c.globalAlpha = .16 + force * .14; c.lineWidth = 1.2; c.stroke(sleet); c.globalAlpha = 1;
  const slot = Math.floor(time / STRIKE_INTERVAL), age = time - (slot + strikeRoll(slot, 5) * .85) * STRIKE_INTERVAL;
  if (age > 0 && age < .55 && strikeRoll(slot, 6) < .45 + force * .5) {
    const light = Math.max(Math.exp(-age * 16), age > .14 ? Math.exp(-(age - .14) * 9) * .8 : 0) * (.5 + force * .5);
    const x = camera.x + strikeRoll(slot, 7) * width, y = camera.y + strikeRoll(slot, 8) * height, reach = Math.max(width, height) * .75;
    const flash = c.createRadialGradient(x, y, 0, x, y, reach);
    flash.addColorStop(0, `rgba(226,240,255,${clamp(light * .5, 0, .5)})`); flash.addColorStop(.35, `rgba(168,200,240,${clamp(light * .24, 0, .24)})`); flash.addColorStop(1, `rgba(140,175,225,${clamp(light * .08, 0, .08)})`);
    c.globalCompositeOperation = 'lighter'; c.fillStyle = flash; c.fillRect(camera.x, camera.y, width, height);
  }
  c.restore();
}
