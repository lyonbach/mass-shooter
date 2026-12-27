import { TAU, TUNDRA_UNITS, seededRandom, clamp, selectRocketTarget, selectTurbine, jetPassStage, ENEMIES, COMMANDER, ARTILLERY, WEAPONS, JETS, OTRERA, PENTHESILEA, QUARRY_CRAWLER, QUARRY_DOZER, KARI, kariStage, bastionShield, bastionSkidDistance, isBossEnemy, BOREALIS, borealisContains, lobbedShellAt } from './core.js';
import { environmentFor, environmentGeometry, TIME_OF_DAY, WEATHER_VISUALS, PROP_TYPES } from './environment.js';
import { drawMissionTerrain, drawMissionRoads, drawMissionBridgeGround, drawMissionBridgeDetails, drawRoadWear, fillRiverStrip } from './terrain.js';
import { WRECK_TRANSITION_TIME, WRECK_COAST_TIME, WRECK_FIRE_TIME, ROCKET_NOZZLE_OFFSET, AA_MUZZLE_TIME, AA_FLASH_TIME, LAUNCHER_IGNITION_TIME, WEAPON_MUZZLE_TIME, FLARE_COOLDOWN, MISSILE_INTERCEPTOR, HULL_WARNING_LEVELS, HULL_ENGINE_LEVEL, hullWarningLit } from './game/constants.js';
import { createVehicle } from './game/vehicles.js';
import { createGun } from './game/guns.js';
import { POWERUPS, PICKUP_HOOK_TIME, basicRocketTubeOffset } from './game/powerups.js';
import { t } from './i18n.js';
import { tpShadow, tpLiftedShadow } from './biomes/shared/draw.js';
import { drawSea, drawSeaSurface } from './biomes/ocean/sea.js';
import { drawBorealis, drawBorealisLights, drawBorealisWreck } from './biomes/ocean/ship.js';

const path = (c, points, fill, stroke) => {
  c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.stroke(); }
};
function ellipse(c, x, y, rx, ry, color) { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); }
function drawPickupIcon(c, type, color) {
  c.fillStyle = color; c.strokeStyle = color; c.lineWidth = 1.5;
  if (type === 'repair') { c.fillRect(-3, -8, 6, 16); c.fillRect(-8, -3, 16, 6); }
  if (type === 'rockets') {
    path(c, [[0, -9], [4, -3], [4, 5], [7, 9], [0, 6], [-7, 9], [-4, 5], [-4, -3]], color);
    c.fillStyle = '#30362a'; c.fillRect(-2, -2, 4, 3);
  }
  if (type === 'shield') {
    path(c, [[0, -9], [8, -5], [6, 4], [0, 10], [-6, 4], [-8, -5]], `${color}33`, color);
    c.beginPath(); c.moveTo(-4, 0); c.lineTo(-1, 3); c.lineTo(4, -3); c.stroke();
  }
  if (type === 'rapidFire') for (const x of [-6, 0, 6]) path(c, [[x, -8], [x + 2, -4], [x + 2, 7], [x - 2, 7], [x - 2, -4]], color);
  if (type === 'doubleCannon') for (const x of [-5, 5]) {
    c.fillRect(x - 3, -3, 6, 11); c.fillRect(x - 1, -10, 2, 10);
  }
  if (type === 'basicRockets') for (const x of [-5, 5]) {
    path(c, [[x, -10], [x + 3, -5], [x + 3, 6], [x + 5, 9], [x, 7], [x - 5, 9], [x - 3, 6], [x - 3, -5]], color);
  }
  if (type === 'incendiary') {
    path(c, [[0, -11], [3, -3], [7, -6], [9, 2], [6, 8], [0, 10], [-6, 8], [-9, 2], [-5, -5], [-4, 1]], color);
    path(c, [[0, -2], [4, 5], [0, 8], [-3, 5]], '#ffe4a0');
  }
  if (type === 'minigun') {
    c.fillRect(-8, 2, 16, 7);
    for (const x of [-5, 0, 5]) c.fillRect(x - 1, -10, 2, 14);
    c.fillRect(-8, -5, 16, 3);
  }
}
// Cockpit warning lights on a badly damaged helicopter: oil, turbine gas temperature, power turbine and gas generator speed.
const HULL_WARNINGS = { OIL: '#ff4a30', 'CK TGT': '#ffb02e', 'LOW NP': '#ffb02e', 'LOW NG': '#ffb02e' };
const ENGINE_WARNING = { labels: ['ENG1', 'ENG2'], color: '#ff4a30' };
const INCENDIARY_FIRE_POINTS = [{ x: -7, y: -4, strength: .5 }, { x: 6, y: 4, strength: .45 }];
const SCREEN_SMOKE_RENDER = { radius: 1.15, behind: .65, front: .45, stops: [[0, '#f8f9f4f2'], [.45, '#e8ebe6d0'], [1, '#d7dedb00']] };
const SMOKE_STOPS = {
  screen: SCREEN_SMOKE_RENDER.stops,
  wreck: [[0, '#202820cc'], [.45, '#171e18aa'], [1, '#11181200']],
  explosion: [[0, '#606858cc'], [.45, '#394539aa'], [1, '#28342a00']],
  crateDust: [[0, '#ccb17eaa'], [.45, '#b6986c66'], [1, '#9d825700']],
  sandDust: [[0, '#e1cda0bb'], [.45, '#c6b18477'], [1, '#aa966b00']],
  concreteDust: [[0, '#c8bfb0bb'], [.45, '#ad9f8c77'], [1, '#8e827200']],
  flak: [[0, '#30342fd9'], [.45, '#42463eb0'], [1, '#30383000']],
  exhaust: [[0, '#e4d9bccc'], [.45, '#b5aa91aa'], [1, '#938c7900']],
  enemyExhaust: [[0, '#fff0d9e0'], [.45, '#d3b498b8'], [1, '#a9958500']],
  shell: [[0, '#f6f9f95c'], [.45, '#e8eeee38'], [1, '#dfe6e600']],
  fume: [[0, '#c4c8c4d0'], [.5, '#b4b9b4ac'], [1, '#a8aea800']],
  tankFume: [[0, '#101310e8'], [.5, '#181c18c0'], [1, '#20242000']],
  gunFume: [[0, '#3a3e3ad8'], [.5, '#4a4f4aa8'], [1, '#575c5700']],
  jetExhaust: [[0, '#9ba2a428'], [.45, '#7b85851a'], [1, '#6d777700']],
  jetVapor: [[0, '#f2f8f6a0'], [.45, '#e1eeec66'], [1, '#d3e2e000']],
  jetGray: [[0, '#8e9294cc'], [.45, '#686e70aa'], [1, '#5a606200']],
  jetBlack: [[0, '#111315e8'], [.45, '#181b1dd0'], [1, '#20232600']],
  otreraLight: [[0, '#e3e3ddd9'], [.45, '#adb2b2aa'], [1, '#a0a5a800']],
  otreraDark: [[0, '#43464be8'], [.45, '#35393ecd'], [1, '#30333800']]
};
const SMOKE_SHAPES = [[1, 1], [1, .78], [.78, 1]], SMOKE_PUFF_SIZE = 64;
const WRECK_FIRE_PEAK_TRANSITION = 4;
const TERRAIN_CHUNK_SIZE = 1024, TERRAIN_CHUNK_LIMIT = 16, TERRAIN_CHUNK_HALO = 16;
const TERRAIN_OVERVIEW_SIZE = 1536, TERRAIN_DETAIL_SCALE = .35;
const WATER_SHALLOWS = '#54766a';
const WATER_DEPTH_LAYERS = [[.93, '#365b6260'], [.83, '#28546045'], [.7, '#28546040'], [.54, '#264f5c35'], [.34, '#214a5830']];
const terrainIntersects = (a, b) => a.left <= b.right && a.right >= b.left && a.top <= b.bottom && a.bottom >= b.top;

function terrainFeatureBounds(feature, type) {
  if (feature.points) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const [x, y] of feature.points) { left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y); }
    const margin = type === 'rivers' ? feature.maxHalf + 140 : Math.max(feature.width, feature.shoulder || 0) / 2 + 30;
    return { left: left - margin, top: top - margin, right: right + margin, bottom: bottom + margin };
  }
  const radius = type === 'compounds' ? 240 * feature.scale + 40
    : type === 'bridges' ? Math.hypot(feature.length / 2 + 260, feature.width / 2 + 70)
    : type === 'lakes' ? Math.max(feature.rx, feature.ry) + 24 : feature.size * 2 + 24;
  return { left: feature.x - radius, top: feature.y - radius, right: feature.x + radius, bottom: feature.y + radius };
}

// Keep source ordering when querying: overlapping translucent layers must agree at seams.
function terrainSpatialIndex(items, type, W, H) {
  const buckets = new Map(), columns = Math.ceil(W / TERRAIN_CHUNK_SIZE), rows = Math.ceil(H / TERRAIN_CHUNK_SIZE);
  items.forEach((item, order) => {
    const bounds = terrainFeatureBounds(item, type), entry = { item, order, bounds };
    for (let y = Math.max(0, Math.floor(bounds.top / TERRAIN_CHUNK_SIZE)); y <= Math.min(rows - 1, Math.floor(bounds.bottom / TERRAIN_CHUNK_SIZE)); y++) {
      for (let x = Math.max(0, Math.floor(bounds.left / TERRAIN_CHUNK_SIZE)); x <= Math.min(columns - 1, Math.floor(bounds.right / TERRAIN_CHUNK_SIZE)); x++) {
        const key = y * columns + x;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(entry);
      }
    }
  });
  return bounds => {
    const found = new Set();
    for (let y = Math.max(0, Math.floor(bounds.top / TERRAIN_CHUNK_SIZE)); y <= Math.min(rows - 1, Math.floor(bounds.bottom / TERRAIN_CHUNK_SIZE)); y++) {
      for (let x = Math.max(0, Math.floor(bounds.left / TERRAIN_CHUNK_SIZE)); x <= Math.min(columns - 1, Math.floor(bounds.right / TERRAIN_CHUNK_SIZE)); x++) {
        for (const entry of buckets.get(y * columns + x) || []) if (terrainIntersects(entry.bounds, bounds)) found.add(entry);
      }
    }
    return [...found].sort((a, b) => a.order - b.order).map(entry => entry.item);
  };
}
const WRECK_FIRE_POINTS = {
  warpig: [[-42, -13], [-42, 13], [-15, 0], [4, -23], [9, 24]],
  frmFighter: [[-40, 0], [-17, -3], [8, 2], [-19, -22], [-12, 24]],
  otrera: [[-42, 0], [-13, -7], [15, 5], [-8, -24], [5, 23]],
  penthesilea: [[-23, 0], [0, -64], [0, 64], [21, 5], [-45, 47]],
  rocketSemi: [[-20, 0], [12, -3], [-8, -5], [2, 5], [20, 3]],
  rocketCarrier: [[-10, 0], [2, -4], [14, 4]],
  rocketCarrierHeavy: [[-8, -15], [12, -15], [-8, 15], [12, 15]],
  boss: [[-23, 0], [-5, -4], [17, 3], [-15, 8], [9, -8]],
  quarryCrawler: QUARRY_CRAWLER.burnPoints,
  kari: [[-58, -25], [-58, 25], [0, 0], [20, -20], [24, 22]],
  commander: [[0, 0], [-54, -38], [54, 38], [-54, 38], [54, -38], [-26, 0], [26, 0], [0, -31], [0, 31], [-26, -31], [26, 31], [-26, 31], [26, -31], [-52, 0], [52, 0]],
  default: [[-14, 0], [0, -3], [12, 3], [-7, 7], [8, -7]]
};
const TARGET_VEHICLE_NAMES = {
  rocketSemi: 'MISSILE LAUNCHER', rocketCarrier: 'ARM1', rocketCarrierHeavy: 'ARM2', boss: 'GOLIATH', otrera: OTRERA.name.toUpperCase(),
  quarryCrawler: 'MUSKIE', quarryDozer: 'BASTION', penthesilea: 'PENTHESILEA', skiTank: 'LYNX SKT-2', empDrone: 'STATIC', hovercraft: 'BANSHEE HVR', kari: 'KÁRI', borealis: 'BOREALIS'
};

export function wreckFireState(d) {
  if (!(d.burnTime > 0)) return { level: 0, points: [] };
  const age = Math.max(0, d.age || 0), transition = d.transition ? Math.max(0, d.transitionAge || 0) : age;
  const muskie = d.type === 'quarryCrawler';
  const growth = muskie ? .48 + .52 * clamp(age / QUARRY_CRAWLER.meltdown.coreDelay, 0, 1)
    : .2 + .3 * clamp(age / WRECK_COAST_TIME, 0, 1) + .5 * clamp(transition / WRECK_FIRE_PEAK_TRANSITION, 0, 1);
  const sincePeak = Math.max(0, transition - WRECK_FIRE_PEAK_TRANSITION);
  const peakAge = age - sincePeak;
  const decline = clamp(1 - sincePeak / Math.max(.001, WRECK_FIRE_TIME - peakAge), 0, 1);
  const level = growth * decline, locations = d.specialBoss ? WRECK_FIRE_POINTS.commander : WRECK_FIRE_POINTS[d.type] || WRECK_FIRE_POINTS.default;
  if (muskie) return { level, points: locations.map(([x, y], i) => ({
    x, y, strength: level * clamp((level - i * .075) / .24, 0, 1)
  })) };
  const random = d.specialBoss ? seededRandom(Math.floor((d.seed || 0) * 1000000)) : null;
  const points = locations.map(([x, y], i) => ({ x: x + (random ? (random() - .5) * 8 : 0), y: y + (random ? (random() - .5) * 7 : 0), strength: i === 0 ? level : clamp((level - (d.specialBoss ? i * .025 : [0, .28, .46, .62, .75][i])) / .2, 0, 1) * level }));
  return { level, points };
}

const TREE_SPRITE = { size: 64, pad: 1.12, resolution: 2, variants: 16, cell: 384 };

const CROSSHAIR = {
  // Player's choice (settings.crosshair). Green matches the interface.
  green: { glow: '#b4e03c', edge: '#1a240e90', core: '#dbea9b' },
  neon: { glow: '#1eff5a', edge: '#00380f70', core: '#6bff8e' },
  white: { glow: '#ffffff', edge: '#10181090', core: '#f4f8f0' },
  cyan: { glow: '#00c8ff', edge: '#00303c70', core: '#2ce4ff' },
  red: { glow: '#ff1e14', edge: '#5c040060', core: '#ff3020' },
  critical: { glow: '#ff1e14', edge: '#5c040033', core: '#ff3020' },
  heat: { glow: '#ff8a00', edge: '#4a220055', core: '#ff9d1e' },
  enemy: '#ff4a30', dash: '#4aa8ff', flare: '#ff7ade'
};
export class Renderer {
  constructor(canvas, settings) { this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false }); this.settings = settings; this.smokePuffs = new Map(); this.tankShades = new WeakMap(); this.abilityHudStates = new WeakMap(); this.hullWarningOrders = new WeakMap(); this.jetApproachStates = new WeakMap(); }
  vehicleColor(tone, fallback, char = false) {
    const paint = this.activeVehiclePaint ?? this.env?.vehiclePaint;
    return !char && paint ? paint[tone] : fallback;
  }
  vehicleSurface(c, points, fill, stroke, char = false, tone = 'armor') {
    const paint = !char && (this.activeVehiclePaint ?? this.env?.vehiclePaint);
    if (paint && paint.camouflage !== false) {
      this.vehiclePatterns ??= new WeakMap();
      let patterns = this.vehiclePatterns.get(c);
      if (!patterns) { patterns = new WeakMap(); this.vehiclePatterns.set(c, patterns); }
      let pattern = patterns.get(paint);
      if (!pattern) {
        const canvas = (this.canvas.ownerDocument || document).createElement('canvas');
        canvas.width = canvas.height = 128;
        const pc = canvas.getContext('2d');
        pc.fillStyle = paint.armor; pc.fillRect(0, 0, 128, 128);
        for (const patch of paint.patches) for (const x of [-128, 0, 128]) for (const y of [-128, 0, 128]) {
          pc.save(); pc.translate(x, y); path(pc, patch.points, patch.color ?? paint[patch.tone]); pc.restore();
        }
        pattern = c.createPattern(canvas, 'repeat');
        if (!pattern) throw new Error('Unable to create vehicle camouflage pattern');
        patterns.set(paint, pattern);
      }
      fill = pattern;
    } else if (paint) fill = paint[tone];
    path(c, points, fill, stroke);
  }
  // Sun shadow (in local units) and unit light direction for a vehicle drawn rotated by `angle` at `scale`.
  localSun(angle, scale = 1) {
    const [wx, wy] = TIME_OF_DAY[this.env?.time]?.shadow ?? [6, 8], cos = Math.cos(angle), sin = Math.sin(angle);
    const sx = (wx * cos + wy * sin) / scale, sy = (wy * cos - wx * sin) / scale, len = Math.hypot(sx, sy) || 1;
    return { shadow: [sx, sy], light: [-sx / len, -sy / len] };
  }
  // Armor sheen that brightens the sunward side of a hull instead of a fixed top edge.
  sunShade(c, [lx, ly], reach) {
    const shade = c.createLinearGradient(lx * reach, ly * reach, -lx * reach, -ly * reach);
    shade.addColorStop(0, '#fff4d42c'); shade.addColorStop(.45, '#ffffff00'); shade.addColorStop(1, '#10101860');
    return shade;
  }
  // Soot, scorched ground and cooling embers under a destroyed boss hull.
  bossScorch(c, rx, ry, age, seed) {
    const random = seededRandom(1 + Math.floor((seed ?? 0) * 100000));
    ellipse(c, 0, 0, rx * .9, ry * .85, '#120e0e40');
    for (let i = 0; i < 16; i++) {
      const a = random() * TAU, d = .55 + random() * .6, size = .18 + random() * .22;
      ellipse(c, Math.cos(a) * rx * d, Math.sin(a) * ry * d, rx * size, ry * size * (.6 + random() * .5), '#100c0c38');
    }
    const glow = clamp(1 - (age ?? 99) / 14, 0, 1);
    if (glow > 0) for (let i = 0; i < 6; i++) {
      const a = random() * TAU, d = 1 + random() * .12;
      ellipse(c, Math.cos(a) * rx * d, Math.sin(a) * ry * d, 1.6, 1.1, `rgba(255,${120 + i * 15},60,${glow * .85})`);
    }
  }
  // Scorched shell hole with thrown-out dirt; embers cool first, then the whole mark fades.
  shellMark(c, { x, y, size, angle, seed, life, maxLife }) {
    const random = seededRandom(1 + Math.floor(seed * 100000)), glow = clamp(1 - (maxLife - life) / 1.6, 0, 1);
    c.save(); c.translate(x, y); c.rotate(angle); c.globalAlpha = clamp(life / 5, 0, 1);
    ellipse(c, 0, 0, size * 1.15, size, '#120f0c48');
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + random() * .5, reach = size * (.95 + random() * .75), r = size * (.1 + random() * .16);
      ellipse(c, Math.cos(a) * reach, Math.sin(a) * reach, r * 1.4, r, i % 3 ? '#15110d66' : '#4d43358c');
    }
    ellipse(c, 0, 0, size * .72, size * .6, '#3a3228b0'); ellipse(c, 0, 0, size * .55, size * .44, '#0d0b09d0');
    if (glow > 0) { c.globalAlpha *= glow; ellipse(c, 0, 0, size * .42, size * .32, '#ff8a3ab0'); ellipse(c, 0, 0, size * .2, size * .15, '#ffe0a0'); }
    c.restore();
  }
  tankShade(c) {
    let shade = this.tankShades.get(c);
    if (!shade) { shade = c.createLinearGradient(0, -16, 0, 16); shade.addColorStop(0, '#ffffff25'); shade.addColorStop(.5, '#ffffff00'); shade.addColorStop(1, '#10181055'); this.tankShades.set(c, shade); }
    return shade;
  }
  smoke(c, p, alpha = 1) {
    const progress = clamp(1 - p.life / p.maxLife, 0, 1), radius = p.size * (.8 + progress * 1.5) * (p.screenSmoke ? SCREEN_SMOKE_RENDER.radius : 1);
    if (!(radius > 0)) return;
    const kind = p.jetSmoke || p.propDust || (p.screenSmoke ? 'screen' : p.shellSmoke ? 'shell' : p.tankFume ? 'tankFume' : p.fume ? 'fume' : p.gunFume ? 'gunFume' : p.enemyExhaust ? 'enemyExhaust' : p.exhaust ? 'exhaust' : p.persistent ? 'wreck' : p.flakSmoke ? 'flak' : 'explosion');
    if (p.smokeVariant === undefined) p.smokeVariant = Math.abs(Math.floor(p.x * 13 + p.y * 7)) % SMOKE_SHAPES.length;
    const variant = ((p.smokeVariant % SMOKE_SHAPES.length) + SMOKE_SHAPES.length) % SMOKE_SHAPES.length, key = `${kind}:${variant}`;
    let puff = this.smokePuffs.get(key);
    if (!puff) {
      puff = (this.canvas.ownerDocument || document).createElement('canvas'); puff.width = puff.height = SMOKE_PUFF_SIZE;
      const pc = puff.getContext('2d'), [sx, sy] = SMOKE_SHAPES[variant], half = SMOKE_PUFF_SIZE / 2;
      pc.translate(half, half); pc.scale(sx, sy);
      const gradient = pc.createRadialGradient(0, 0, 0, 0, 0, half);
      for (const [stop, color] of SMOKE_STOPS[kind]) gradient.addColorStop(stop, color);
      pc.fillStyle = gradient; pc.fillRect(-half, -half, SMOKE_PUFF_SIZE, SMOKE_PUFF_SIZE);
      this.smokePuffs.set(key, puff);
    }
    c.save(); c.globalAlpha *= alpha * (p.jetSmoke ? Math.min(1, .65 + progress * 4) * (1 - progress) : p.persistent ? Math.min(1, .2 + progress * 4) * Math.min(1, (1 - progress) * 2) : Math.sin(Math.PI * progress));
    c.drawImage(puff, p.x - radius, p.y - radius, radius * 2, radius * 2); c.restore();
  }
  wreckFlameTexture() {
    if (!this.wreckFlame) {
      const canvas = (this.canvas.ownerDocument || document).createElement('canvas'); canvas.width = canvas.height = 64;
      const pc = canvas.getContext('2d'), gradient = pc.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, '#fff6c9ed'); gradient.addColorStop(.24, '#ffd77acb');
      gradient.addColorStop(.52, '#f77c38aa'); gradient.addColorStop(.78, '#b7352066'); gradient.addColorStop(1, '#922b1a00');
      pc.fillStyle = gradient; pc.fillRect(0, 0, 64, 64); this.wreckFlame = canvas;
    }
    return this.wreckFlame;
  }
  fuelBlastTexture() {
    if (!this.fuelBlast) {
      const canvas = (this.canvas.ownerDocument || document).createElement('canvas'); canvas.width = canvas.height = 96;
      const pc = canvas.getContext('2d'), gradient = pc.createRadialGradient(48, 48, 0, 48, 48, 48);
      gradient.addColorStop(0, '#fff3bdee'); gradient.addColorStop(.22, '#ffd077ee');
      gradient.addColorStop(.48, '#ef7c32df'); gradient.addColorStop(.72, '#9d3b20bb');
      gradient.addColorStop(.88, '#392c2588'); gradient.addColorStop(1, '#28262000');
      pc.fillStyle = gradient; pc.fillRect(0, 0, 96, 96); this.fuelBlast = canvas;
    }
    return this.fuelBlast;
  }
  fuelExplosion(c, e) {
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const progress = clamp(1 - e.life / e.maxLife, 0, 1), growth = 1 - (1 - Math.min(1, progress / .45)) ** 3;
    const fade = Math.min(1, (1 - progress) / .55), texture = this.fuelBlastTexture();
    c.save(); c.translate(e.x, e.y);
    if (!reduced) {
      c.globalAlpha = (1 - progress) ** 2 * .5; c.strokeStyle = '#e9c18c'; c.lineWidth = 2 + 4 * (1 - progress);
      c.beginPath(); c.ellipse(0, 0, e.size * (.15 + Math.sqrt(progress)), e.size * (.1 + Math.sqrt(progress) * .7), 0, 0, TAU); c.stroke();
    }
    const count = this.settings.effects && !reduced ? 7 : 3;
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4 + e.x * .01, spread = e.size * (.08 + growth * .36);
      const radius = e.size * (.17 + growth * .16) * (1 - progress * .25) * (1 + Math.sin(i * 3.7) * .15);
      const x = Math.cos(angle) * spread, y = Math.sin(angle) * spread * .65 - (reduced ? 0 : progress * e.size * .3);
      c.globalAlpha = fade * (reduced ? .45 : .85);
      c.drawImage(texture, x - radius, y - radius * 1.2, radius * 2, radius * 2.4);
    }
    const core = e.size * (.25 + growth * .24);
    c.globalAlpha = fade * (reduced ? .4 : .9) * (1 - progress * .7);
    c.drawImage(texture, -core, -core * 1.15, core * 2, core * 2);
    c.restore();
  }
  weaponFlameTexture() {
    if (!this.launchFlame) {
      const canvas = (this.canvas.ownerDocument || document).createElement('canvas'); canvas.width = canvas.height = 64;
      const pc = canvas.getContext('2d'), gradient = pc.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, '#fff6c9ee'); gradient.addColorStop(.24, '#ffd77acc');
      gradient.addColorStop(.53, '#f77c38a0'); gradient.addColorStop(.78, '#b7352060'); gradient.addColorStop(1, '#a32a1a00');
      pc.fillStyle = gradient; pc.fillRect(0, 0, 64, 64); this.launchFlame = canvas;
    }
    return this.launchFlame;
  }
  tracerGlowTexture() {
    if (!this.tracerGlow) {
      const canvas = (this.canvas.ownerDocument || document).createElement('canvas');
      canvas.width = 78; canvas.height = 18;
      const pc = canvas.getContext('2d');
      pc.strokeStyle = '#ffae5960'; pc.lineWidth = 6; pc.lineCap = 'round';
      pc.shadowColor = '#ffae59'; pc.shadowBlur = 6;
      pc.beginPath(); pc.moveTo(9, 9); pc.lineTo(69, 9); pc.stroke();
      this.tracerGlow = canvas;
    }
    return this.tracerGlow;
  }
  // Enemy minigun round: the helicopter's glowing cannon round at half size.
  minigunRound(c, b) {
    c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx)); c.scale(.5, .5);
    if (this.settings.effects) c.drawImage(this.tracerGlowTexture(), -30, -9, 40, 18);
    c.strokeStyle = '#f4f1ab'; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-20, 0); c.lineTo(0, 0); c.stroke(); c.restore();
  }
  // The helicopter's glowing muzzle fire, scaled to a smaller weapon.
  borealis(c, e, t, reduced) { drawBorealis(this, c, e, t, reduced); }
  // A heavy naval shell on its way to the warning circle: rises towards the camera, then drops.
  incomingShell(c, warning) {
    const { x, y, height, progress } = lobbedShellAt(warning), next = lobbedShellAt(warning, progress + .02);
    ellipse(c, x + 14 * height, y + 60 * height, 9, 4, '#10181f55');
    c.save(); c.globalAlpha = .1 + .2 * progress; ellipse(c, warning.x, warning.y, warning.radius * progress, warning.radius * progress, '#ff8a3a'); c.restore();
    this.tankShell(c, x, y, Math.atan2(next.y - y, next.x - x), 1.8 + height * .7, warning.shell.shellTravel);
  }
  // Tank fire: a white-hot tip with a short glowing trail. The white smoke behind it is made of particles.
  tankShell(c, x, y, angle, scale, travel = 100) {
    const reach = Math.min(1, travel / (7.5 * scale));
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(scale, scale);
    c.save(); if (this.settings.effects) c.globalCompositeOperation = 'lighter';
    for (const [length, width, color] of [[7.5, 2.9, '#ff5a1c38'], [5.75, 2.3, '#ff7a2670'], [3.75, 1.7, '#ffae4ec0']]) path(c, [[-length * reach, 0], [-2, -width], [2, -width * .7], [2, width * .7], [-2, width]], color);
    if (this.settings.effects) { c.drawImage(this.playerGlowTexture(), -6.5, -6.5, 13, 13); c.globalAlpha *= .8; c.drawImage(this.playerGlowTexture(), -3.5, -3.5, 7, 7); }
    c.restore();
    path(c, [[-3 * reach, 0], [-1, -1.6], [2.4, -1.2], [4.6, 0], [2.4, 1.2], [-1, 1.6]], '#ffd98a'); ellipse(c, 1.2, 0, 2.3, 1.3, '#fffdf0');
    c.restore();
  }
  scaledMuzzleFire(c, life, tip, scale, flashTime) {
    c.save(); c.translate(tip, 0); c.scale(scale, scale); this.muzzleEffect(c, life, 0, 16, flashTime, true); c.restore();
  }
  gunProjectile(c, b) {
    c.save();
    if (this.settings.effects) {
      c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx));
      c.drawImage(this.tracerGlowTexture(), -23, -3, 26, 6); c.restore();
    }
    this.bullet(c, b, '#ff7043');
    c.restore();
  }
  bullet(c, b, color) {
    if (!b.friendly && (b.kind === 'shell' || b.kind === 'heavyShell')) { this.tankShell(c, b.x, b.y, Math.atan2(b.vy, b.vx), b.kind === 'heavyShell' ? 1.6 : b.shellScale ?? 1, b.shellTravel); return; }
    if (!b.cannonRoundScale && (b.kind === 'enemyGun' || b.kind === 'enemyRifle')) {
      const length = b.kind === 'enemyRifle' ? 6 : 10, speed = Math.hypot(b.vx, b.vy) || 1;
      c.strokeStyle = '#f4f1ab'; c.lineWidth = 2; c.lineCap = 'round';
      c.beginPath(); c.moveTo(b.x - b.vx / speed * length, b.y - b.vy / speed * length); c.lineTo(b.x, b.y); c.stroke();
      return;
    }
    const cannon = b.friendly || b.cannonRoundScale > 0;
    c.strokeStyle = b.incendiary ? POWERUPS.incendiary.color : color || (cannon ? '#f4f1ab' : '#ffac77'); c.lineWidth = cannon ? 2 : 3; c.lineCap = 'round'; c.beginPath(); const len = (cannon ? 20 : 13) * (b.cannonRoundScale ?? 1), sp = Math.hypot(b.vx, b.vy) || 1; c.moveTo(b.x - b.vx / sp * len, b.y - b.vy / sp * len); c.lineTo(b.x, b.y); c.stroke(); if (!cannon) ellipse(c, b.x, b.y, 3, 3, '#ffd2a5');
  }
  flareTexture() {
    if (!this.flareGlow) {
      const canvas = (this.canvas.ownerDocument || document).createElement('canvas'); canvas.width = canvas.height = 64;
      const pc = canvas.getContext('2d'), gradient = pc.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, '#fffbe0'); gradient.addColorStop(.42, '#fff0b7');
      gradient.addColorStop(.62, '#ffc079cc'); gradient.addColorStop(.86, '#ff9b5970'); gradient.addColorStop(1, '#ff9b5900');
      pc.fillStyle = gradient; pc.fillRect(0, 0, 64, 64); this.flareGlow = canvas;
    }
    return this.flareGlow;
  }
  flare(c, p) {
    if (!(p.life > 0 && p.maxLife > 0)) return;
    const radius = p.size * 3.4;
    c.save(); c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    c.strokeStyle = p.color; c.lineWidth = p.size; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .025, p.y - p.vy * .025); c.stroke();
    c.drawImage(this.flareTexture(), p.x - radius, p.y - radius, radius * 2, radius * 2);
    c.restore();
  }
  muzzleEffect(c, life, tip, size, flashTime, glow = false) {
    if (!(life > 0)) return;
    const progress = clamp(1 - life / WEAPON_MUZZLE_TIME, 0, 1);
    if (this.settings.effects) this.smoke(c, { x: tip + size * .35, y: 0, size: size * .35, life, maxLife: WEAPON_MUZZLE_TIME, exhaust: true, smokeVariant: 0 }, .55);
    if (progress * WEAPON_MUZZLE_TIME < flashTime) {
      if (this.settings.arcadeBloom && !glow)
        this.arcadeGlow(c, tip, 0, size * 2.8, 1 - progress * WEAPON_MUZZLE_TIME / flashTime);
      if (glow) {
        const flash = { muzzle: flashTime - progress * WEAPON_MUZZLE_TIME, muzzleSmoke: 0 };
        c.save(); c.translate(tip - 42 * .8, 0); c.scale(.8, .8);
        this.playerMuzzle(c, flash); c.restore();
        for (const side of [-1, 1]) {
          c.save(); c.translate(tip - 4, side * 3); c.rotate(side * Math.PI / 2); c.scale(.28, .28); c.translate(-42, 0); c.globalAlpha *= .6;
          this.playerMuzzle(c, flash); c.restore();
        }
        return;
      }
      c.save(); c.globalAlpha *= clamp((flashTime - progress * WEAPON_MUZZLE_TIME) / flashTime, 0, 1);
      c.drawImage(this.weaponFlameTexture(), tip - size * .2, -size * .55, size * 1.6, size * 1.1); c.restore();
    }
  }
  playerMuzzleTexture() {
    if (!this.playerFlash) {
      const canvas = (this.canvas.ownerDocument || document).createElement('canvas');
      canvas.width = 100; canvas.height = 48;
      const pc = canvas.getContext('2d');
      pc.scale(2, 2); pc.translate(-40, 12);
      const gradient = pc.createRadialGradient(57, 0, 1, 57, 0, 34);
      gradient.addColorStop(0, '#fffbe0ff'); gradient.addColorStop(.24, '#ffe9a6ed');
      gradient.addColorStop(.58, '#ff9b4ac0'); gradient.addColorStop(1, '#b7392300');
      const shape = [[42, -10], [88, 0], [42, 10], [56, 0]];
      for (const [x, y] of [[-.6, 0], [.6, 0], [0, -.6], [0, .6]]) {
        pc.save(); pc.translate(x, y); pc.globalAlpha = .16; path(pc, shape, gradient); pc.restore();
      }
      path(pc, shape, gradient);
      this.playerFlash = canvas;
    }
    return this.playerFlash;
  }
  playerGlowTexture() {
    if (!this.playerFlashGlow) {
      const canvas = (this.canvas.ownerDocument || document).createElement('canvas'); canvas.width = canvas.height = 64;
      const pc = canvas.getContext('2d'), gradient = pc.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, '#fff3c8d0'); gradient.addColorStop(.3, '#ffb25ca0');
      gradient.addColorStop(.65, '#ff7a2a40'); gradient.addColorStop(1, '#ff6a1a00');
      pc.fillStyle = gradient; pc.fillRect(0, 0, 64, 64); this.playerFlashGlow = canvas;
    }
    return this.playerFlashGlow;
  }
  playerMuzzle(c, p) {
    const life = p.muzzleSmoke || 0;
    if (this.settings.effects && life > 0) this.smoke(c, { x: 48, y: 0, size: 5, life, maxLife: WEAPON_MUZZLE_TIME, exhaust: true, smokeVariant: 0 }, .4);
    if (!(p.muzzle > 0)) return;
    if (this.settings.arcadeBloom) this.arcadeGlow(c, 42, 0, 60, clamp(p.muzzle / .045, 0, 1));
    // Additive halo around the barrel tip, strongest at the moment of firing.
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= .35 + .65 * clamp(p.muzzle / .045, 0, 1);
    c.drawImage(this.playerGlowTexture(), 42 - 48, -48, 96, 96); c.restore();
    c.drawImage(this.playerMuzzleTexture(), 40, -12, 50, 24);
  }
  // Tank gun firing: a small shockwave ring, flame tongues out of the barrel and two side jets.
  tankBlast(c, e) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const progress = clamp(1 - e.life / e.maxLife, 0, 1), growth = reduced ? .5 : 1 - (1 - progress) ** 3, s = e.size;
    c.save(); c.translate(e.x, e.y); c.rotate(e.angle);
    c.globalAlpha = (1 - progress) * .7; c.strokeStyle = '#ffe6bf'; c.lineWidth = .6 + 1.8 * (1 - progress);
    c.beginPath(); c.arc(0, 0, s * (.25 + growth * .75), 0, TAU); c.stroke();
    const flame = Math.max(0, 1 - progress / .75), texture = this.weaponFlameTexture();
    if (flame > 0) {
      if (this.settings.effects) c.globalCompositeOperation = 'lighter';
      c.globalAlpha = flame;
      for (const [angle, length, width] of [[0, 1.25, .5], [-.38, .85, .32], [.38, .85, .32], [-1.45, .6, .26], [1.45, .6, .26]]) {
        const reach = s * length * (.55 + growth * .45), thick = s * width * (.6 + flame * .4);
        c.save(); c.rotate(angle); c.drawImage(texture, -reach * .15, -thick / 2, reach, thick); c.restore();
      }
    }
    c.restore();
  }
  launcherIgnition(c, life, reduced = false) {
    const texture = this.weaponFlameTexture();
    const progress = clamp(1 - life / LAUNCHER_IGNITION_TIME, 0, 1), alpha = Math.min(1, life / .08);
    c.save(); c.globalAlpha *= alpha;
    if (reduced) { ellipse(c, 30, 0, 9, 4, '#ffd39b'); c.restore(); return; }
    if (this.settings.effects) c.drawImage(this.playerGlowTexture(), 0, -30, 60, 60);
    c.drawImage(texture, 24, -7, 22 + progress * 5, 14);
    c.drawImage(texture, 27, -4, 12, 8);
    if (this.settings.effects) this.smoke(c, { x: 30 + progress * 7, y: 0, size: 5, life, maxLife: LAUNCHER_IGNITION_TIME, exhaust: true, smokeVariant: 0 }, .55);
    c.restore();
  }
  missile(c, b) {
    if (b.emp) { this.empMissile(c, b); return; }
    const powered = b.kind === 'enemyRocket' || !(b.launchDelay > 0);
    c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx));
    c.scale(1, .75);
    if (!b.friendly) {
      c.scale(1.3, .8);
      if (this.settings.effects) { c.save(); c.globalAlpha *= .65; c.drawImage(this.playerGlowTexture(), -36, -22, 44, 44); c.restore(); }
      path(c, [[-10, -3], [3, -3], [9, 0], [3, 3], [-10, 3]], '#192624', '#ffcf9f');
    }
    if (powered) ellipse(c, -14, 0, 9, 5, '#ff9b4838');
    path(c, [[-8, -2], [-12, -6], [-4, -3], [3, -3], [6, 0], [3, 3], [-4, 3], [-12, 6], [-8, 2]], b.friendly ? '#9caa85' : '#a35c4c');
    path(c, [[-9, -2], [2, -2], [7, 0], [2, 2], [-9, 2]], b.friendly ? '#e4dfb2' : '#ee9875');
    c.fillStyle = b.friendly ? '#fff5cd' : '#ffc0a0'; c.fillRect(-6, -2, 8, 1);
    c.fillStyle = b.friendly ? '#849078' : '#843f35'; c.fillRect(-7, -2, 2, 4);
    if (powered) { path(c, [[-ROCKET_NOZZLE_OFFSET, -2], [-19, 0], [-ROCKET_NOZZLE_OFFSET, 2]], '#ff9b48'); path(c, [[-ROCKET_NOZZLE_OFFSET, -1], [-15, 0], [-ROCKET_NOZZLE_OFFSET, 1]], '#fff1aa'); }
    c.restore();
  }
  missileImpact(c, p) {
    const progress = clamp(1 - p.life / p.maxLife, 0, 1), radius = p.size * (p.reduced ? 1 : .65 + progress * .65);
    c.save(); c.globalAlpha *= 1 - progress;
    c.drawImage(this.playerGlowTexture(), p.x - radius, p.y - radius, radius * 2, radius * 2);
    ellipse(c, p.x, p.y, radius * .4, radius * .32, '#ffb36b');
    ellipse(c, p.x, p.y, radius * .19, radius * .16, '#fff2c9');
    if (!p.reduced) {
      c.strokeStyle = '#ffd6a4'; c.lineWidth = 2 * (1 - progress);
      c.beginPath(); c.arc(p.x, p.y, p.size * (.35 + progress), 0, TAU); c.stroke();
    }
    c.restore();
  }
  resize(world, rect, map, viewport = world) {
    this.world = world;
    const dpr = Math.min(window.devicePixelRatio || 1, this.settings.effects ? 2 : 1.3);
    this.canvas.width = Math.round(rect.width * dpr); this.canvas.height = Math.round(rect.height * dpr);
    this.scale = this.canvas.width / viewport.width;
    this.setMap(map);
  }
  setMap(map) {
    this.map = map;
    if (this.terrain) this.terrain.width = this.terrain.height = 1;
    if (this.terrainOverview) this.terrainOverview.width = this.terrainOverview.height = 1;
    for (const chunk of this.terrainChunks?.values() || []) chunk.width = chunk.height = 1;
    this.terrain = null; this.terrainOverview = null; this.terrainChunks = new Map(); this.terrainIndex = null; this.terrainPending = false;
    this.makeTerrain();
  }
  makeTerrain() {
    const W = this.world.width, H = this.world.height, r = seededRandom(this.map.seed);
    this.swayingTrees = null;
    const env = this.env = environmentFor(this.map), geo = this.geometry = environmentGeometry(env, W, H, this.map.seed), density = env.density;
    if (this.map.tiles) {
      this.initializeMissionTerrain();
      return;
    }
    this.terrain = (this.canvas.ownerDocument || document).createElement('canvas');
    this.terrain.width = Math.ceil(W); this.terrain.height = Math.ceil(H);
    // Prefer software rasterization for dense canopy and snowfield bakes, not the live gameplay canvas.
    const c = this.terrain.getContext('2d', (env.forest || env.tundra) ? { willReadFrequently: true } : undefined);
    {
      const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, this.map.colors[0]); g.addColorStop(.5, this.map.colors[1]); g.addColorStop(1, this.map.colors[2]); c.fillStyle = g; c.fillRect(0, 0, W, H);
      // Grain is baked into the terrain once rather than regenerated each frame.
      for (let i = 0; i < W * H / 80; i++) { c.fillStyle = r() > .5 ? '#c6bd8a0b' : '#17291c0b'; c.fillRect(r() * W, r() * H, r() * 4 + 1, r() * 2 + 1); }
      for (let i = 0; i < 38; i++) {
        let x = r() * W, y = r() * H; c.strokeStyle = i % 2 ? '#a4a57b0e' : '#263b2915'; c.lineWidth = 10 + r() * 45;
        c.beginPath(); c.moveTo(x - 130, y + 80); c.bezierCurveTo(x - 90, y - 40, x + 50, y + 80, x + 190, y - 70); c.stroke();
      }
      // Broad colored landforms distinguish each sector without obscuring combat.
      for (let i = 0; i < 16; i++) {
        const x = r() * W, y = r() * H, rx = 35 + r() * 140, ry = 15 + r() * 65;
        c.globalAlpha = .12; ellipse(c, x, y, rx, ry, this.map.accent); c.globalAlpha = 1;
      }
    }
    env.drawGround?.(c, { width: W, height: H, seed: this.map.seed, geometry: geo, environment: env, shadow: TIME_OF_DAY[env.time].shadow });
    this.drawWater(c, geo); this.drawRoads(c, geo); this.drawBridges(c, geo);
    // Craters and scorched ground, kept clear of roads, water and bases.
    for (let i = 0, n = Math.round(14 * density.craters); i < n; i++) {
      const x = r() * W, y = r() * H, size = 9 + r() * 20; if (geo.blocked(x, y, { margin: size })) continue;
      ellipse(c, x + 2, y + 3, size * 1.25, size * .8, '#0c140e30'); ellipse(c, x, y, size * 1.12, size * .72, '#2a2c20aa'); ellipse(c, x, y, size * .85, size * .54, '#15190f'); ellipse(c, x - size * .2, y - size * .12, size * .5, size * .3, '#06080466');
      c.strokeStyle = '#b8b08a30'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y, size * 1.12, size * .72, 0, Math.PI * .9, Math.PI * 1.9); c.stroke();
    }
    // Rock clusters and ground cover, kept low contrast so projectiles read clearly.
    for (let i = 0, n = Math.round(150 * density.rocks); i < n; i++) {
      const x = r() * W, y = r() * H, size = 2 + r() * 11;
      if (geo.blocked(x, y, { margin: size, roads: false })) continue;
      const tone = env.tundra
        ? { shadow: '#2b475433', base: '#5e6e73', light: '#eef5f5', detail: '#67777c', cover: '#f6fbfb70' }
        : { shadow: '#24322630', base: '#46523a', light: '#7e8461', detail: '#4c583f', cover: '#35463250' };
      if (r() > .44) {
        ellipse(c, x + 3, y + 4, size * 1.2, size * .65, tone.shadow); ellipse(c, x, y, size, size * .63, tone.base); ellipse(c, x - 2, y - 2, size * .62, size * .4, tone.light);
        if (r() > .6) for (let j = 0; j < 2; j++) { const s = size * (.4 + r() * .3), ox = (r() - .5) * size * 2.4, oy = (r() - .5) * size; ellipse(c, x + ox + 2, y + oy + 2, s * 1.1, s * .6, tone.shadow); ellipse(c, x + ox, y + oy, s, s * .63, tone.detail); }
      }
      else { for (let j = 0; j < 3; j++)ellipse(c, x + r() * 9, y + r() * 9, size * .5, size * .35, tone.cover); }
    }
    this.drawVegetation(c, geo, env, r);
    this.drawDryBridges(c, geo.dryBridges);
    // Concrete landing area.
    if (!geo.sea?.open) this.drawLanding(c, geo.landing);
    for (const k of geo.compounds) this.compound(c, k.x, k.y, k.scale);
    this.drawLighting(c, env, W, H);
  }
  initializeMissionTerrain() {
    const { width: W, height: H } = this.world, geo = this.geometry;
    this.terrainIndex = {};
    for (const type of ['roads', 'rivers', 'lakes', 'bridges', 'compounds', 'trees']) {
      this.terrainIndex[type] = terrainSpatialIndex(geo[type], type, W, H);
    }
    const decorations = [], density = this.env.density, random = seededRandom(this.map.seed);
    for (let i = 0; i < Math.round(14 * density.craters); i++) {
      const x = random() * W, y = random() * H, size = 9 + random() * 20;
      if (!geo.blocked(x, y, { margin: size })) decorations.push({ x, y, size, kind: 'crater' });
    }
    for (let i = 0; i < Math.round(150 * density.rocks); i++) {
      const x = random() * W, y = random() * H, size = 2 + random() * 11;
      if (geo.blocked(x, y, { margin: size, roads: false })) continue;
      const detail = [];
      if (random() > .44) {
        if (random() > .6) for (let j = 0; j < 2; j++) detail.push({ size: size * (.4 + random() * .3), x: (random() - .5) * size * 2.4, y: (random() - .5) * size });
        decorations.push({ x, y, size, kind: 'rock', detail });
      } else {
        for (let j = 0; j < 3; j++) detail.push({ x: random() * 9, y: random() * 9 });
        decorations.push({ x, y, size, kind: 'cover', detail });
      }
    }
    for (let i = 0; i < Math.round(60 * density.vegetation); i++) {
      const x = random() * W, y = random() * H, size = 5 + random() * 9;
      if (!geo.blocked(x, y, { margin: size })) decorations.push({ x, y, size, kind: 'scrub' });
    }
    this.terrainIndex.decorations = terrainSpatialIndex(decorations, 'decorations', W, H);
    const overview = this.terrainOverview = (this.canvas.ownerDocument || document).createElement('canvas');
    const scale = Math.min(1, TERRAIN_OVERVIEW_SIZE / Math.max(W, H));
    overview.width = Math.max(1, Math.ceil(W * scale)); overview.height = Math.max(1, Math.ceil(H * scale));
    const c = overview.getContext('2d', { alpha: false });
    c.scale(overview.width / W, overview.height / H);
    this.paintMissionRegion(c, { left: 0, top: 0, right: W, bottom: H }, true);
  }
  missionRegionGeometry(bounds) {
    const geo = this.geometry, region = { ...geo, primaryRoad: geo.roads[0] };
    for (const type of ['roads', 'rivers', 'lakes', 'bridges', 'compounds', 'trees']) region[type] = this.terrainIndex[type](bounds);
    return region;
  }
  paintMissionRegion(c, bounds, overview = false) {
    const { width: W, height: H } = this.world, geo = this.missionRegionGeometry(bounds);
    c.save(); c.beginPath(); c.rect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top); c.clip();
    drawMissionTerrain(c, this.map, W, H, geo, bounds, overview);
    this.env.drawMissionGround?.(c, { width: W, height: H, seed: this.map.seed, geometry: geo, environment: this.env, bounds, overview });
    drawMissionBridgeGround(c, geo, this.map.seed, overview);
    this.drawWater(c, geo, overview ? null : bounds);
    drawMissionRoads(c, geo, this.map, W, H, bounds, overview);
    this.drawBridges(c, geo, overview);
    if (!overview) {
      drawMissionBridgeDetails(c, geo);
      this.drawMissionDecorations(c, this.terrainIndex.decorations(bounds));
      const shadow = TIME_OF_DAY[this.env.time].shadow;
      for (const tree of geo.trees) this.treeShadow(c, tree, shadow);
      for (const tree of geo.trees) this.treeCanopy(c, tree);
    } else {
      for (const tree of geo.trees) ellipse(c, tree.x, tree.y, tree.size, tree.size * .9, '#294a32');
    }
    if (terrainIntersects(bounds, { left: geo.landing.x - 160, top: geo.landing.y - 160, right: geo.landing.x + 160, bottom: geo.landing.y + 160 })) this.drawLanding(c, geo.landing);
    for (const k of geo.compounds) {
      if (!overview) { this.compound(c, k.x, k.y, k.scale); continue; }
      c.save(); c.translate(k.x, k.y); c.scale(k.scale, k.scale); c.rotate(.08);
      c.fillStyle = '#85867255'; c.fillRect(-112, -97, 244, 204);
      c.fillStyle = '#777c67';
      for (const [x, y, w, h] of [[-100, -82, 108, 62], [25, -80, 84, 116], [-100, 0, 62, 82], [-19, 62, 94, 48]]) c.fillRect(x, y, w, h);
      c.restore();
    }
    this.drawLighting(c, this.env, W, H, geo);
    c.restore();
  }
  drawMissionDecorations(c, decorations) {
    for (const { x, y, size, kind, detail } of decorations) {
      if (kind === 'crater') {
        ellipse(c, x + 2, y + 3, size * 1.25, size * .8, '#0c140e30'); ellipse(c, x, y, size * 1.12, size * .72, '#2a2c20aa');
        ellipse(c, x, y, size * .85, size * .54, '#15190f'); ellipse(c, x - size * .2, y - size * .12, size * .5, size * .3, '#06080466');
        c.strokeStyle = '#b8b08a30'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y, size * 1.12, size * .72, 0, Math.PI * .9, Math.PI * 1.9); c.stroke();
      } else if (kind === 'rock') {
        ellipse(c, x + 3, y + 4, size * 1.2, size * .65, '#24322630'); ellipse(c, x, y, size, size * .63, '#46523a'); ellipse(c, x - 2, y - 2, size * .62, size * .4, '#7e8461');
        for (const d of detail) {
          ellipse(c, x + d.x + 2, y + d.y + 2, d.size * 1.1, d.size * .6, '#24322630'); ellipse(c, x + d.x, y + d.y, d.size, d.size * .63, '#4c583f');
        }
      } else if (kind === 'cover') {
        for (const d of detail) ellipse(c, x + d.x, y + d.y, size * .5, size * .35, '#35463250');
      } else {
        for (let j = 0; j < 5; j++) {
          c.strokeStyle = j % 2 ? '#5d6b3f' : '#6e7a4b'; c.lineWidth = 1.2;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x + (j - 2) * size * .35, y - size * .8 + Math.abs(j - 2) * 2); c.stroke();
        }
      }
    }
  }
  drawLanding(c, landing) {
    c.save(); c.translate(landing.x, landing.y); c.rotate(-.13); c.fillStyle = '#1b281c22'; c.fillRect(-92, -83, 200, 186); c.fillStyle = '#85867244'; c.fillRect(-99, -94, 188, 176);
    c.strokeStyle = '#d2d1a44d'; c.lineWidth = 2; c.strokeRect(-87, -82, 164, 152); c.beginPath(); c.arc(-5, -6, 57, 0, TAU); c.stroke();
    c.fillStyle = '#d1d0a45c'; c.font = 'bold 63px Arial'; c.textAlign = 'center'; c.fillText('H', -5, 16); c.restore();
  }
  // The caller supplies the world transform; return true to request another detail pass.
  drawTerrain(c, bounds, scale = 1) {
    this.terrainPending = false;
    if (!this.world) return false;
    const { width: W, height: H } = this.world;
    if (!this.map.tiles) { if (this.terrain) c.drawImage(this.terrain, 0, 0, W, H); return false; }
    bounds = bounds || { left: 0, top: 0, right: W, bottom: H };
    const left = Math.max(0, bounds.left), top = Math.max(0, bounds.top), right = Math.min(W, bounds.right), bottom = Math.min(H, bounds.bottom);
    if (!(right > left && bottom > top)) return false;
    c.save(); c.beginPath(); c.rect(left, top, right - left, bottom - top); c.clip();
    c.drawImage(this.terrainOverview, 0, 0, W, H);
    const x0 = Math.floor(left / TERRAIN_CHUNK_SIZE), y0 = Math.floor(top / TERRAIN_CHUNK_SIZE);
    const x1 = Math.ceil(right / TERRAIN_CHUNK_SIZE), y1 = Math.ceil(bottom / TERRAIN_CHUNK_SIZE);
    if (scale < TERRAIN_DETAIL_SCALE || (x1 - x0) * (y1 - y0) > TERRAIN_CHUNK_LIMIT) { c.restore(); return false; }
    const visible = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) visible.push({ x, y, key: `${x}:${y}` });
    visible.sort((a, b) => Math.hypot((a.x + .5) * TERRAIN_CHUNK_SIZE - (left + right) / 2, (a.y + .5) * TERRAIN_CHUNK_SIZE - (top + bottom) / 2) - Math.hypot((b.x + .5) * TERRAIN_CHUNK_SIZE - (left + right) / 2, (b.y + .5) * TERRAIN_CHUNK_SIZE - (top + bottom) / 2));
    for (const { key } of visible) {
      const chunk = this.terrainChunks.get(key);
      if (chunk) { this.terrainChunks.delete(key); this.terrainChunks.set(key, chunk); }
    }
    let rebuilt = 0;
    const started = performance.now();
    for (const { x, y, key } of visible) {
      let chunk = this.terrainChunks.get(key);
      if (!chunk && rebuilt < 2 && (rebuilt === 0 || performance.now() - started < 10)) {
        if (this.terrainChunks.size >= TERRAIN_CHUNK_LIMIT) {
          const oldest = this.terrainChunks.keys().next().value;
          chunk = this.terrainChunks.get(oldest); this.terrainChunks.delete(oldest);
        } else chunk = (this.canvas.ownerDocument || document).createElement('canvas');
        chunk.width = chunk.height = TERRAIN_CHUNK_SIZE + TERRAIN_CHUNK_HALO * 2;
        const pc = chunk.getContext('2d', { alpha: false });
        const cx = x * TERRAIN_CHUNK_SIZE, cy = y * TERRAIN_CHUNK_SIZE;
        pc.translate(TERRAIN_CHUNK_HALO - cx, TERRAIN_CHUNK_HALO - cy);
        this.paintMissionRegion(pc, { left: cx - TERRAIN_CHUNK_HALO, top: cy - TERRAIN_CHUNK_HALO, right: cx + TERRAIN_CHUNK_SIZE + TERRAIN_CHUNK_HALO, bottom: cy + TERRAIN_CHUNK_SIZE + TERRAIN_CHUNK_HALO });
        this.terrainChunks.set(key, chunk); rebuilt++;
      }
      if (chunk) c.drawImage(chunk, TERRAIN_CHUNK_HALO, TERRAIN_CHUNK_HALO, TERRAIN_CHUNK_SIZE, TERRAIN_CHUNK_SIZE, x * TERRAIN_CHUNK_SIZE, y * TERRAIN_CHUNK_SIZE, TERRAIN_CHUNK_SIZE, TERRAIN_CHUNK_SIZE);
      else this.terrainPending = true;
    }
    c.restore();
    return this.terrainPending;
  }
  traceLine(c, points) { c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); }
  drawWater(c, geo, detailBounds = { left: 0, top: 0, right: this.world.width, bottom: this.world.height }) {
    if (geo.sea) drawSea(c, geo.sea, this.world.width, TIME_OF_DAY[this.env?.time]?.shadow ?? [6, 8]);
    for (const river of geo.rivers) fillRiverStrip(c, river, '#59684655', 1, 9);
    for (const river of geo.rivers) fillRiverStrip(c, river, WATER_SHALLOWS);
    for (const river of geo.rivers) {
      c.save();
      for (const [width, color] of WATER_DEPTH_LAYERS) {
        fillRiverStrip(c, river, color, width);
      }
      if (detailBounds) this.drawRiverbanks(c, river, detailBounds);
      c.restore();
    }
    for (const lake of geo.lakes) {
      c.save(); c.translate(lake.x, lake.y); c.rotate(lake.rotation);
      ellipse(c, 0, 0, lake.rx + 11, lake.ry + 9, '#59684655');
      ellipse(c, 0, 0, lake.rx, lake.ry, WATER_SHALLOWS);
      for (const [scale, color] of WATER_DEPTH_LAYERS)
        ellipse(c, -lake.rx * (1 - scale) * .28, -lake.ry * (1 - scale) * .2, lake.rx * scale, lake.ry * scale, color);
      if (detailBounds) {
        const random = seededRandom(this.map.seed ^ Math.floor(lake.x * 13 + lake.y * 7));
        const count = Math.ceil(TAU * Math.max(lake.rx, lake.ry) / 42);
        for (let i = 0; i < count; i++) {
          if (random() < .28) continue;
          const angle = (i + random()) / count * TAU, cos = Math.cos(angle), sin = Math.sin(angle);
          const normal = Math.hypot(cos / lake.rx, sin / lake.ry);
          this.drawWaterSediment(c, lake.rx * cos, lake.ry * sin, cos / lake.rx / normal, sin / lake.ry / normal, random);
        }
      }
      c.restore();
    }
  }
  drawRiverbanks(c, river, bounds) {
    const margin = river.maxHalf + 32;
    for (let i = 1; i < river.points.length; i++) {
      const [ax, ay] = river.points[i - 1], [bx, by] = river.points[i];
      if (Math.max(ax, bx) + margin < bounds.left || Math.min(ax, bx) - margin > bounds.right ||
          Math.max(ay, by) + margin < bounds.top || Math.min(ay, by) - margin > bounds.bottom) continue;
      const dx = bx - ax, dy = by - ay, length = Math.hypot(dx, dy);
      if (!length) continue;
      const nx = -dy / length, ny = dx / length;
      const from = river.sections[i - 1].half, to = river.sections[i].half;
      const random = seededRandom(this.map.seed ^ Math.imul(i, 0x45d9f3b) ^ Math.floor(ax * 13 + ay * 7));
      const count = Math.ceil(length / 36);
      if (river.backwater && i <= 8) continue;
      for (const side of [-1, 1]) for (let j = 0; j < count; j++) {
        if (random() < .32) continue;
        const along = (j + .15 + random() * .7) / count;
        const half = from + (to - from) * along;
        const x = ax + dx * along, y = ay + dy * along;
        if (half >= 5) this.drawWaterSediment(c, x + nx * side * half, y + ny * side * half, nx * side, ny * side, random, Math.min(1, half / 28));
      }
    }
  }
  drawWaterSediment(c, x, y, nx, ny, random, scale = 1) {
    const tx = -ny, ty = nx, inset = (2 + random() * 5) * scale;
    const px = x - nx * inset, py = y - ny * inset;
    const reach = (13 + random() * 16) * scale, depth = (4 + random() * 7) * scale;
    c.fillStyle = '#9b906038'; c.beginPath();
    c.ellipse(px, py, reach, depth, Math.atan2(ty, tx) + (random() - .5) * .35, 0, TAU); c.fill();
    c.strokeStyle = '#afad7b40'; c.lineWidth = 1; c.beginPath();
    c.moveTo(px - tx * reach * .65, py - ty * reach * .65);
    c.quadraticCurveTo(px - nx * depth * .65, py - ny * depth * .65, px + tx * reach * .6, py + ty * reach * .6); c.stroke();
    for (let pebble = 0, stones = 2 + Math.floor(random() * 5); pebble < stones; pebble++) {
      const drift = (random() - .5) * reach * 1.6, setback = (7 + random() * 12) * scale;
      const size = (.8 + random() * 2.5) * scale;
      ellipse(c, x + tx * drift - nx * setback, y + ty * drift - ny * setback, size, size * .65, pebble % 2 ? '#263f3660' : '#aaa07765');
    }
  }
  drawRoads(c, geo) {
    if (this.map.tiles) { drawMissionRoads(c, geo, this.map, this.world.width, this.world.height); return; }
    const rain = this.env.weather.type === 'rain' ? this.env.weather.intensity : 0;
    c.save();
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const road of geo.roads) {
      this.traceLine(c, road.points);
      if (road.edge) {
        c.strokeStyle = road.edge; c.globalAlpha = .35; c.lineWidth = road.shoulder + 10; c.stroke();
        c.globalAlpha = 1; c.lineWidth = road.shoulder; c.stroke();
      }
      c.strokeStyle = road.surface; c.lineWidth = road.width; c.stroke();
      if (rain > 0) { c.globalAlpha = rain; c.strokeStyle = '#0a121a55'; c.lineWidth = road.width; c.stroke(); c.globalAlpha = 1; }
    }
    drawRoadWear(c, geo.roads, this.map.seed, { left: 0, top: 0, right: this.world.width, bottom: this.world.height }, rain);
    c.strokeStyle = '#b4ac7733'; c.lineWidth = 2; c.setLineDash([18, 24]);
    for (const road of geo.roads) if (road.centre) { this.traceLine(c, road.points); c.stroke(); }
    c.restore();
  }
  drawBridges(c, geo, overview = false) {
    for (const b of geo.bridges) {
      c.save(); c.translate(b.x, b.y); c.rotate(b.angle);
      const L = b.length / 2, Wd = b.width / 2;
      c.fillStyle = '#10201a40'; c.fillRect(-L + 6, -Wd + 5, b.length, b.width);
      c.fillStyle = '#6b6a55'; c.fillRect(-L, -Wd - 5, b.length, b.width + 10);
      c.fillStyle = '#4a4d40'; c.fillRect(-L, -Wd, b.length, b.width);
      c.strokeStyle = '#9a96757a'; c.lineWidth = 3; c.beginPath(); c.moveTo(-L, -Wd - 5); c.lineTo(L, -Wd - 5); c.moveTo(-L, Wd + 5); c.lineTo(L, Wd + 5); c.stroke();
      c.strokeStyle = '#2b2e2640'; c.lineWidth = 1; if (!overview) for (let i = -L + 8; i < L; i += 12) { c.beginPath(); c.moveTo(i, -Wd); c.lineTo(i, Wd); c.stroke(); }
      c.restore();
    }
  }
  drawDryBridges(c, spans) {
    c.save();
    c.lineJoin = 'round';
    for (const { points, width, centre } of spans) {
      this.traceLine(c, points.map(([x, y]) => [x + 6, y + 8]));
      c.strokeStyle = '#412b35a0'; c.lineWidth = width + 16; c.stroke();
      this.traceLine(c, points);
      c.strokeStyle = '#a89777'; c.lineWidth = width + 12; c.stroke();
      c.strokeStyle = '#575449'; c.lineWidth = width; c.stroke();
      for (const [i, [x, y]] of points.entries()) {
        if (i % 5 && i !== points.length - 1) continue;
        const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
        const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
        const nx = -Math.sin(angle), ny = Math.cos(angle);
        const half = width / 2;
        c.beginPath(); c.moveTo(x - nx * half, y - ny * half); c.lineTo(x + nx * half, y + ny * half);
        c.strokeStyle = '#322d2b92'; c.lineWidth = i === 0 || i === points.length - 1 ? 4 : 1.5; c.stroke();
      }
      if (centre) {
        this.traceLine(c, points);
        c.setLineDash([18, 24]); c.strokeStyle = '#d6ba8077'; c.lineWidth = 2; c.stroke(); c.setLineDash([]);
      }
    }
    c.restore();
  }
  drawVegetation(c, geo, env, r) {
    const W = this.world.width, H = this.world.height, types = env.vegetation, sh = TIME_OF_DAY[env.time].shadow, n = Math.round(60 * env.density.vegetation);
    const woods = types.filter(k => k === 'tree' || k === 'pine');
    // Ground cover and lone plants scatter freely; trees gather into groves with a few loners.
    for (let i = 0; i < n; i++) {
      const x = r() * W, y = r() * H, kind = types[i % types.length], s = 5 + r() * 9;
      if (woods.includes(kind) || geo.blocked(x, y, { margin: s })) continue;
      if (kind === 'deadtree') { c.strokeStyle = '#3a3126'; c.lineWidth = 1.6; c.beginPath(); for (let j = 0; j < 4; j++) { const a = j * 1.6 + r(), l = s * 1.2; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * .7); } c.stroke(); ellipse(c, x, y, 1.8, 1.4, '#2a231b'); }
      else if (kind === 'cactus') { c.strokeStyle = '#4f6d3a'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y + s * .4); c.lineTo(x, y - s * .5); c.moveTo(x - s * .5, y); c.lineTo(x - s * .5, y - s * .35); c.moveTo(x - s * .5, y); c.lineTo(x, y); c.stroke(); c.lineCap = 'butt'; }
      else if (env.tundra) {
        // Dwarf willow poking through the snow, viewed from above.
        c.strokeStyle = '#4d4438'; c.lineWidth = 1.1; c.beginPath();
        for (let j = 0; j < 6; j++) { const a = j * 1.05 + r() * .6, l = s * (.5 + r() * .6); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); }
        c.stroke(); ellipse(c, x - 1, y - 1, s * .32, s * .24, '#f4f9f9');
      }
      else { for (let j = 0; j < 5; j++) { c.strokeStyle = j % 2 ? '#5d6b3f' : '#6e7a4b'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (j - 2) * s * .35, y - s * .8 + Math.abs(j - 2) * 2); c.stroke(); } }
    }
    for (const t of geo.trees) this.treeShadow(c, t, sh);
    // Tundra spruces sway in the wind, so only their shadows are baked; crowns are drawn live from sprites.
    if (env.tundra) this.buildSwayingTrees(geo.trees);
    else for (const t of geo.trees) this.treeCanopy(c, t);
  }
  buildSwayingTrees(trees) {
    const doc = this.canvas.ownerDocument || document, half = TREE_SPRITE.size * TREE_SPRITE.pad, pixels = Math.ceil(half * 2 * TREE_SPRITE.resolution);
    const sprites = Array.from({ length: TREE_SPRITE.variants }, (_, i) => {
      const sprite = doc.createElement('canvas'); sprite.width = sprite.height = pixels;
      const sc = sprite.getContext('2d'); sc.scale(TREE_SPRITE.resolution, TREE_SPRITE.resolution);
      this.tundraSpruce(sc, { x: half, y: half, size: TREE_SPRITE.size, seed: (i + .37) / TREE_SPRITE.variants }, seededRandom(9127 + i * 7919));
      return sprite;
    });
    const { width: W, height: H } = this.world, cell = TREE_SPRITE.cell, columns = Math.ceil(W / cell), cells = Array.from({ length: columns * Math.ceil(H / cell) }, () => []);
    for (const tree of trees) {
      const column = clamp(Math.floor(tree.x / cell), 0, columns - 1), row = clamp(Math.floor(tree.y / cell), 0, Math.ceil(H / cell) - 1);
      cells[row * columns + column].push({ x: tree.x, y: tree.y, size: tree.size, sprite: sprites[Math.floor(tree.seed * sprites.length) % sprites.length], phase: tree.seed * TAU * 7 });
    }
    this.swayingTrees = { cells, columns, rows: Math.ceil(H / cell), half };
  }
  // Gust fronts roll across the forest along the wind, with a per-tree flutter on top.
  drawSwayingTrees(c, g, t) {
    const live = this.swayingTrees; if (!live) return;
    const { camera, viewport } = g, zoom = camera.zoom || 1, margin = 90, cell = TREE_SPRITE.cell;
    const left = camera.x - margin, top = camera.y - margin, right = camera.x + viewport.width / zoom + margin, bottom = camera.y + viewport.height / zoom + margin;
    const still = !this.settings.effects || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const weather = this.env.weather, wind = weather.wind || [0, 0], speed = Math.hypot(wind[0], wind[1]);
    const strength = still || !speed ? 0 : Math.min(1.4, speed / 70) * (.55 + .45 * (weather.intensity ?? .5));
    const wx = speed ? wind[0] / speed : 0, wy = speed ? wind[1] / speed : 0;
    const c0 = Math.max(0, Math.floor(left / cell)), c1 = Math.min(live.columns - 1, Math.floor(right / cell));
    const r0 = Math.max(0, Math.floor(top / cell)), r1 = Math.min(live.rows - 1, Math.floor(bottom / cell));
    for (let row = r0; row <= r1; row++) for (let column = c0; column <= c1; column++) {
      for (const tree of live.cells[row * live.columns + column]) {
        const reach = tree.size * TREE_SPRITE.pad;
        if (tree.x + reach < left || tree.x - reach > right || tree.y + reach < top || tree.y - reach > bottom) continue;
        const k = tree.size / TREE_SPRITE.size, extent = live.half * 2 * k;
        if (!strength) { c.drawImage(tree.sprite, tree.x - live.half * k, tree.y - live.half * k, extent, extent); continue; }
        const gust = .5 + .5 * Math.sin(t * .85 - (tree.x * wx + tree.y * wy) / 380);
        const flutter = Math.sin(t * 2.7 + tree.phase) * .4 + Math.sin(t * 4.3 + tree.phase * 1.7) * .15;
        // Axis-aligned offsets and scale keep drawImage on its fast path; rotation is several times slower.
        const push = strength * tree.size * (.03 + .06 * gust) * (1 + flutter * gust), across = strength * tree.size * .018 * flutter;
        const grow = 1 + strength * .018 * gust * flutter, size = extent * grow;
        c.drawImage(tree.sprite, tree.x + wx * push - wy * across - size / 2, tree.y + wy * push + wx * across - size / 2, size, size);
      }
    }
  }
  treeShadow(c, t, sh) {
    if (this.env?.tundra) {
      const angle = Math.atan2(sh[1], sh[0]), reach = Math.hypot(sh[0], sh[1]) * t.size * .045;
      c.fillStyle = '#21405026'; c.beginPath(); c.ellipse(t.x + Math.cos(angle) * reach, t.y + Math.sin(angle) * reach, t.size * .9 + reach * .5, t.size * .7, angle, 0, TAU); c.fill();
      return;
    }
    const len = Math.hypot(sh[0], sh[1]) / 10, ox = sh[0] * t.size * .06, oy = sh[1] * t.size * .06;
    c.fillStyle = '#0a140c40'; c.beginPath(); c.ellipse(t.x + ox, t.y + oy, t.size * (.95 + len * .1), t.size * .85, Math.atan2(sh[1], sh[0]), 0, TAU); c.fill();
  }
  // Canopies are built from overlapping leaf clumps, dark underneath and lit from the upper left.
  treeCanopy(c, t) {
    const { x, y, size: s, seed } = t, rnd = seededRandom(Math.floor(seed * 1e6) + 1);
    if (t.kind === 'pine') {
      if (this.env?.tundra) return this.tundraSpruce(c, t, rnd);
      const shades = ['#1f3a28', '#27492f', '#305a38', '#3c6c42'], tones = ['#16281c', '#1f3a28', '#27492f', '#305a38'];
      for (let layer = 0; layer < 4; layer++) {
        const radius = s * (1 - layer * .2), points = 12; c.beginPath();
        for (let i = 0; i < points * 2; i++) { const a = i * Math.PI / points + seed * 3, rr = i % 2 ? radius * .55 : radius; c.lineTo(x + Math.cos(a) * rr - layer * .6, y + Math.sin(a) * rr - layer * .6); }
        c.closePath(); c.fillStyle = shades[layer]; c.fill(); c.strokeStyle = tones[layer]; c.lineWidth = .8; c.stroke();
      }
      ellipse(c, x - s * .12, y - s * .12, s * .12, s * .12, '#8fb06a');
      return;
    }
    const dark = ['#1e3a24', '#22422a'], mid = ['#2f5a30', '#386636'], light = ['#4b7d3f', '#5a9046'];
    const lobes = 7 + Math.floor(rnd() * 3);
    for (let i = 0; i < lobes; i++) { const a = i / lobes * TAU + rnd() * .5, d = s * .55; ellipse(c, x + Math.cos(a) * d, y + Math.sin(a) * d, s * .5, s * .46, dark[i % 2]); }
    ellipse(c, x, y, s * .78, s * .74, dark[1]);
    for (let i = 0; i < lobes; i++) { const a = i / lobes * TAU + rnd() * .6, d = s * .38; ellipse(c, x - s * .08 + Math.cos(a) * d, y - s * .1 + Math.sin(a) * d, s * .4, s * .37, mid[i % 2]); }
    for (let i = 0; i < 5; i++) { const a = rnd() * TAU, d = rnd() * s * .35; ellipse(c, x - s * .22 + Math.cos(a) * d, y - s * .25 + Math.sin(a) * d, s * .2, s * .17, light[i % 2]); }
    for (let i = 0; i < 4; i++)ellipse(c, x - s * .3 + rnd() * s * .5, y - s * .35 + rnd() * s * .5, s * .07, s * .06, '#8fb468');
    for (let i = 0; i < 3; i++)ellipse(c, x + (rnd() - .3) * s * .9, y + (rnd() - .1) * s * .9, s * .1, s * .08, '#17301c');
  }
  // Seen from above a spruce is stacked whorls of needled branches; inner, higher whorls overlap the outer ones.
  tundraSpruce(c, { x, y, size: s, seed }, rnd) {
    const sh = TIME_OF_DAY[this.env.time].shadow, sl = Math.hypot(sh[0], sh[1]) || 1, lx = -sh[0] / sl, ly = -sh[1] / sl;
    const whorls = [
      [1, 15, ['#132a2c', '#193536', '#22463f']],
      [.76, 13, ['#173435', '#20423f', '#2d5650']],
      [.54, 11, ['#1c3d3c', '#294f4a', '#3b6860']],
      [.32, 8, ['#24484a', '#335d56', '#4c7b70']]
    ];
    c.lineJoin = 'round';
    for (const [w, [scale, count, palette]] of whorls.entries()) {
      const radius = s * scale * (.94 + rnd() * .12), spin = seed * TAU + w * .37;
      ellipse(c, x, y, radius * .62, radius * .62, palette[0]);
      for (let i = 0; i < count; i++) {
        const a = spin + i / count * TAU + (rnd() - .5) * .3, reach = radius * (.78 + rnd() * .3), half = radius * (.11 + rnd() * .04);
        const ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux, lit = ux * lx + uy * ly;
        const at = (along, side) => [x + ux * reach * along + px * half * side, y + uy * reach * along + py * half * side];
        // A branch is a narrow spray whose sides break into needle tips.
        c.beginPath(); c.moveTo(...at(.18, -.9));
        c.lineTo(...at(.45, -1)); c.lineTo(...at(.56, -1.7)); c.lineTo(...at(.6, -.85)); c.lineTo(...at(.76, -1.25)); c.lineTo(...at(.8, -.55));
        c.lineTo(...at(1, 0));
        c.lineTo(...at(.8, .55)); c.lineTo(...at(.76, 1.25)); c.lineTo(...at(.6, .85)); c.lineTo(...at(.56, 1.7)); c.lineTo(...at(.45, 1)); c.lineTo(...at(.18, .9));
        c.closePath(); c.fillStyle = palette[lit > .35 ? 2 : lit > -.35 ? 1 : 0]; c.fill();
        c.strokeStyle = '#0d2123aa'; c.lineWidth = .7; c.stroke();
      }
      // Snow settles in clumps on the upper face of each whorl, heavier on the sunlit side.
      const clumps = Math.round(count * 1.1);
      for (let i = 0; i < clumps; i++) {
        const a = spin + rnd() * TAU, ux = Math.cos(a), uy = Math.sin(a), lit = ux * lx + uy * ly;
        if (lit < -.5 && rnd() < .6) continue;
        const d = radius * (.32 + rnd() * .38), len = radius * (.07 + rnd() * .09), wide = len * (.55 + rnd() * .3);
        c.fillStyle = lit > -.1 ? '#f4f9f9' : '#c6d6dc';
        c.beginPath(); c.ellipse(x + ux * d, y + uy * d, len, wide, a, 0, TAU); c.fill();
        if (lit > .2) { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(x + ux * d + lx * wide * .3, y + uy * d + ly * wide * .3, len * .55, wide * .5, a, 0, TAU); c.fill(); }
      }
    }
    ellipse(c, x, y, s * .08, s * .08, '#1f3f3d');
    ellipse(c, x + lx * s * .02, y + ly * s * .02, s * .05, s * .05, '#f3f8f8');
  }
  drawLighting(c, env, W, H, geo = this.geometry) {
    const tod = TIME_OF_DAY[env.time];
    if (tod.tintAlpha) { c.globalAlpha = tod.tintAlpha; c.fillStyle = tod.tint; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
    if (env.time === 'night' || env.time === 'dusk') {
      const lamp = (x, y, r) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, env.time === 'night' ? '#ffd98a88' : '#ffd98a44'); g.addColorStop(1, '#ffd98a00'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
      for (const k of geo.compounds) for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lamp(k.x + sx * 100 * k.scale, k.y + sy * 80 * k.scale, 70 * k.scale + 20);
      const l = geo.landing; if (!geo.sea?.open) for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lamp(l.x + sx * 80, l.y + sy * 75, 60);
    }
    const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .55);
    v.addColorStop(0, '#00000000'); v.addColorStop(1, `rgba(4,8,6,${tod.vignette})`); c.fillStyle = v; c.fillRect(0, 0, W, H);
  }
  powerup(c, item, t, player) {
    const definition = POWERUPS[item.type], hooked = player.pickupTargets.includes(item), progress = hooked ? item.pickupProgress : 0;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const anchorX = player.x, anchorY = player.y + 6;
    const x = item.x, y = item.y;
    c.save();
    if (hooked) {
      const extension = reduced ? 1 : Math.min(1, item.pickupHookTime / PICKUP_HOOK_TIME);
      const hookX = anchorX + (x - anchorX) * extension, hookY = anchorY + (y - 14 - anchorY) * extension;
      c.strokeStyle = '#101b14cc'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(anchorX, anchorY); c.lineTo(hookX, hookY); c.stroke();
      c.strokeStyle = definition.color; c.lineWidth = 1.4; c.stroke();
      c.save(); c.translate(hookX, hookY); c.rotate(Math.atan2(y - 14 - anchorY, x - anchorX));
      path(c, [[7, 0], [-4, -5], [-1, 0], [-4, 5]], definition.color); c.restore();
      c.strokeStyle = '#101b14aa'; c.lineWidth = 4;
      c.beginPath(); c.arc(item.x, item.y, 25, 0, TAU); c.stroke();
      c.strokeStyle = definition.color; c.lineWidth = 2;
      c.beginPath(); c.arc(item.x, item.y, 25, -Math.PI / 2, -Math.PI / 2 + TAU * progress); c.stroke();
    }
    const bob = reduced || hooked ? 0 : Math.sin(t * 3 + item.x) * 2;
    ellipse(c, item.x, item.y + 8, 17, 7, '#13201344');
    c.translate(x, y + bob);
    if (hooked && !reduced) c.rotate(clamp((x - anchorX) / 60, -.45, .45));
    if (!hooked && item.life < 5) c.globalAlpha *= reduced ? .7 : .55 + .45 * Math.abs(Math.sin(t * 6));
    path(c, [[-10, -15], [10, -15], [15, -10], [15, 10], [10, 15], [-10, 15], [-15, 10], [-15, -10]], '#18271fee', definition.color);
    c.strokeStyle = `${definition.color}55`; c.lineWidth = 1; c.strokeRect(-11, -11, 22, 22);
    drawPickupIcon(c, item.type, definition.color);
    c.restore();
  }
  activePowerups(c, player, camera, viewport, unlimited = null) {
    const active = [
      ['shield', player.shieldTime], ['rapidFire', player.rapidFireTime],
      ['doubleCannon', player.doubleCannonTime], ['basicRockets', player.basicRockets], ['incendiary', player.incendiaryTime], ['minigun', player.minigunTime]
    ].filter(([, value]) => value > 0);
    if (!active.length) return;
    const right = camera.x + viewport.width / camera.zoom;
    const x = clamp(player.x + (player.x + 114 > right ? -92 : 92), camera.x + 22, right - 22);
    const top = camera.y + 22, bottom = camera.y + viewport.height / camera.zoom - 34;
    const spacing = Math.min(48, (bottom - top) / Math.max(1, active.length - 1));
    const y = clamp(player.y - (active.length - 1) * spacing / 2, top, bottom - (active.length - 1) * spacing);
    for (const [index, [type, value]] of active.entries()) {
      const definition = POWERUPS[type];
      const ammo = type === 'basicRockets';
      c.save(); c.translate(x, y + index * spacing);
      c.fillStyle = '#172013e8'; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.fill();
      c.strokeStyle = `${definition.color}55`; c.lineWidth = 3; c.stroke();
      c.strokeStyle = definition.color; c.beginPath(); c.arc(0, 0, 18, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(value / (ammo ? definition.ammo : definition.duration), 0, 1)); c.stroke();
      drawPickupIcon(c, type, definition.color);
      c.fillStyle = '#f1f6c3'; c.font = 'bold 10px monospace'; c.textAlign = 'center'; c.fillText(unlimited === type ? '∞' : ammo ? `${value}/${definition.ammo}` : `${value.toFixed(1)}s`, 0, 30);
      c.restore();
    }
  }
  jetApproaches(c, g) {
    const { camera, viewport } = g, zoom = camera.zoom;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const left = 24, right = viewport.width - 24, top = 108, bottom = viewport.height - 76;
    if (right <= left || bottom <= top) return;
    for (const e of g.enemies) {
      if (!e.movingVehicle?.jet || e.health <= 0 || e.escaped || e.jetPhase !== 'attack' || e.wingmanGoal) continue;
      const x = (e.x - camera.x) * zoom, y = (e.y - camera.y) * zoom;
      const dx = Math.cos(e.angle), dy = Math.sin(e.angle), speed = e.speed * zoom;
      if (!(speed > 0)) continue;
      // Intersect the forward flight ray with the viewport, not a line behind the jet.
      let entry = -Infinity, exit = Infinity;
      for (const [position, direction, size] of [[x, dx, viewport.width], [y, dy, viewport.height]]) {
        if (Math.abs(direction) < .000001) {
          if (position < 0 || position > size) { exit = -Infinity; break; }
        } else {
          const a = -position / direction, b = (size - position) / direction;
          entry = Math.max(entry, Math.min(a, b)); exit = Math.min(exit, Math.max(a, b));
        }
      }
      if (exit <= Math.max(0, entry) || entry / speed > 2) continue;
      let state = this.jetApproachStates.get(e);
      if (!state || state.pass !== e.jetPass) {
        state = { pass: e.jetPass, warned: false, enteredAt: null };
        this.jetApproachStates.set(e, state);
      }
      if (entry > 0) { state.warned = true; state.enteredAt = null; }
      else if (state.warned && state.enteredAt === null) state.enteredAt = g.time;
      if (!state.warned) continue;
      const fade = state.enteredAt === null ? 1 : clamp(1 - (g.time - state.enteredAt) / .45, 0, 1);
      if (!fade) continue;
      const armed = ['cannon', 'missiles'].includes(jetPassStage(e));
      const color = armed ? '#ffc17a' : '#9ebac8', width = Math.max(18, e.radius * zoom);
      const start = Math.max(0, entry), sx = x + dx * start, sy = y + dy * start;
      const ex = x + dx * exit, ey = y + dy * exit;
      const flash = reduced ? 0 : Math.max(0, 1 - Math.abs(Math.max(0, entry / speed) - .3) / .16);
      c.save(); c.beginPath(); c.rect(left, top, right - left, bottom - top); c.clip();
      c.strokeStyle = color; c.lineWidth = 1; c.globalAlpha = (.32 + flash * .24) * fade;
      c.setLineDash([9, 12]);
      for (const side of [-1, 1]) {
        const ox = -dy * width * side, oy = dx * width * side;
        c.beginPath(); c.moveTo(sx + ox, sy + oy); c.lineTo(ex + ox, ey + oy); c.stroke();
      }
      c.setLineDash([]); c.restore();
      if (entry <= 0) continue;
      const mx = clamp(sx, left + 16, right - 16), my = clamp(sy, top + 16, bottom - 16);
      c.save(); c.translate(mx, my); c.rotate(e.angle);
      c.globalAlpha = (.8 + flash * .2) * fade; c.strokeStyle = color; c.lineWidth = 1.5;
      c.shadowColor = '#101810'; c.shadowBlur = 4;
      path(c, [[11, 0], [1, -3], [-5, -12], [-7, -12], [-5, -3], [-11, -2], [-14, -6], [-16, -6], [-14, 0], [-16, 6], [-14, 6], [-11, 2], [-5, 3], [-7, 12], [-5, 12], [1, 3]], '#10181099', color);
      c.beginPath(); c.moveTo(16, -5); c.lineTo(22, 0); c.lineTo(16, 5); c.stroke();
      c.restore();
    }
  }
  missileLocks(c, g) {
    const p = g.player, { camera, viewport } = g, targets = new Set();
    for (const b of g.bullets) {
      if (b.friendly && b.kind === 'rocket' && !b.unguided && !b.decoyed && b.life > 0 && b.target?.health > 0 && !b.target.escaped)
        targets.add(b.turbine && !b.turbine.disabled ? b.turbine.lock : b.target);
    }
    const preview = p.basicRockets > 0 || p.rockets <= 0 ? null : selectRocketTarget(g.enemies, g.touch ? p : g.pointer);
    const active = new Set(targets);
    if (preview) targets.add(selectTurbine(preview, g.touch ? p : g.pointer, g.touch)?.lock ?? preview);
    if (!preview && !g.touch) {
      const hovered = selectRocketTarget(g.enemies.filter(e => e.shipParts ? borealisContains(e, g.pointer.x, g.pointer.y, 30) : selectTurbine(e, g.pointer) || Math.hypot(e.x - g.pointer.x, e.y - g.pointer.y) <=
        (e.movingVehicle?.jet ? Math.max(e.radius, 58 * e.movingVehicle.scale) : e.radius)), g.pointer);
      if (hovered) targets.add(selectTurbine(hovered, g.pointer)?.lock ?? hovered);
    }
    for (const target of targets) {
      const locked = active.has(target), color = locked ? '#dbea9b' : '#ffc17a';
      const x = (target.x - camera.x) * camera.zoom, y = (target.y - camera.y) * camera.zoom;
      const offscreen = x < 20 || x > viewport.width - 20 || y < 100 || y > viewport.height - 65;
      const radius = Math.max(18, (target.movingVehicle?.jet ? Math.max(target.radius, 58 * target.movingVehicle.scale) : target.radius) * camera.zoom + 9);
      c.save(); c.strokeStyle = color; c.fillStyle = color; c.lineWidth = locked ? 1.8 : 1.2;
      c.shadowColor = '#101810'; c.shadowBlur = 3; c.font = 'bold 10px monospace'; c.textAlign = 'center';
      let lx = x, ly = y - radius - 7;
      if (offscreen) {
        lx = clamp(x, 42, viewport.width - 42);
        const my = clamp(y, 112, viewport.height - 80);
        c.save(); c.translate(lx, my);
        c.rotate(Math.atan2(target.y - p.y, target.x - p.x));
        path(c, [[11, 0], [-8, -8], [-3, 0], [-8, 8]], null, color); c.restore();
        ly = my + 34;
      } else {
        if (!locked) c.setLineDash([4, 3]);
        const corner = Math.min(12, radius * .4);
        c.beginPath();
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
          c.moveTo(x + sx * (radius - corner), y + sy * radius);
          c.lineTo(x + sx * radius, y + sy * radius);
          c.lineTo(x + sx * radius, y + sy * (radius - corner));
        }
        c.stroke(); c.setLineDash([]);
      }
      const label = t(locked ? 'missile.locked' : 'missile.target');
      const name = target.specialBoss ? 'GOLIATH COMMANDER'
        : (TARGET_VEHICLE_NAMES[target.type] ?? JETS[target.type]?.name ?? target.type ?? '').toUpperCase();
      const padding = Math.min(Math.max(c.measureText(label).width, c.measureText(name).width) / 2 + 8, viewport.width / 2);
      const labelX = clamp(lx, padding, viewport.width - padding), nameY = clamp(ly, 122, viewport.height - 60);
      c.fillText(label, labelX, nameY - 12, viewport.width - 16);
      if (name) c.fillText(name, labelX, nameY, viewport.width - 16);
      c.restore();
    }
  }
  missileWarnings(c, g) {
    const p = g.player, { camera, viewport } = g, threats = [], range = 900;
    for (const b of g.bullets) {
      if (b.friendly || b.life <= 0 || b.decoyed || (b.kind !== 'enemyRocket' && b.kind !== 'enemyUnguidedRocket')) continue;
      const dx = p.x - b.x, dy = p.y - b.y, distance = Math.hypot(dx, dy);
      const vx = b.vx - p.vx, vy = b.vy - p.vy, closing = vx * dx + vy * dy;
      if (distance > range || closing <= 0) continue;
      if (b.kind === 'enemyUnguidedRocket' && distance * distance - closing * closing / (vx * vx + vy * vy) > 120 * 120) continue;
      threats.push({ b, distance });
    }
    if (!threats.length) return;
    threats.sort((a, b) => a.distance - b.distance);
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const x = (p.x - camera.x) * camera.zoom, y = (p.y - camera.y) * camera.zoom;
    c.save(); c.lineWidth = 2; c.shadowColor = '#101810'; c.shadowBlur = 4;
    c.globalAlpha = reduced ? 1 : .8 + .2 * Math.cos(g.visualTime * TAU * 1.5);
    for (const { b, distance } of threats.slice(0, 3)) {
      const bx = (b.x - camera.x) * camera.zoom, by = (b.y - camera.y) * camera.zoom;
      const angle = Math.atan2(by - y, bx - x), color = distance < 300 ? '#ff8975' : '#ffd18b';
      c.strokeStyle = color;
      c.beginPath(); c.arc(x, y, 76, angle - .16, angle + .16); c.stroke();
      const mx = clamp(bx, 24, viewport.width - 24), my = clamp(by, 110, viewport.height - 75);
      if (mx !== bx || my !== by) {
        c.save(); c.translate(mx, my); c.rotate(angle);
        path(c, [[10, 0], [-7, -7], [-3, 0], [-7, 7]], color, '#182720'); c.restore();
      } else {
        c.strokeRect(mx - 11, my - 11, 22, 22);
      }
    }
    c.font = `bold ${17.1 * camera.zoom}px monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const label = t('missile.warning'), padding = Math.min(c.measureText(label).width / 2 + 8, viewport.width / 2);
    const lx = clamp(x, padding, viewport.width - padding), ly = clamp(y - 94, 112, viewport.height - 90);
    c.fillStyle = threats[0].distance < 300 ? '#ff8975' : '#ffd18b';
    c.fillText(label, lx, ly, viewport.width - 16);
    c.restore();
  }
  // Curved segmented gauge beside the crosshair, filled from the bottom.
  crosshairGauge(c, level, right, { glow, core, edge }, alpha) {
    const segments = 10, reach = .85, radius = 34, lit = Math.ceil(level * segments), step = reach * 2 / segments;
    const arcs = (from, to) => {
      c.beginPath();
      for (let i = from; i < to; i++) {
        const low = reach - i * step - .025, high = low - step + .05;
        const start = right ? high : Math.PI - low, end = right ? low : Math.PI - high;
        c.moveTo(Math.cos(start) * radius, Math.sin(start) * radius); c.arc(0, 0, radius, start, end);
      }
    };
    c.lineCap = 'butt';
    arcs(lit, segments); c.lineWidth = 2.5; c.strokeStyle = `${core}38`; c.stroke();
    arcs(0, lit);
    for (const [width, style] of [[6, `${glow}20`], [4, edge], [2.5, `${core}${alpha}`]]) { c.lineWidth = width; c.strokeStyle = style; c.stroke(); }
  }
  // Swaps sides with the heat gauge near the left screen edge so the number stays readable.
  crosshairHull(c, g, colour, mirrored, pulse) {
    const level = clamp(g.player.health / g.player.maxHealth, 0, 1), critical = level <= .25;
    const paint = critical ? CROSSHAIR.critical : colour;
    c.save();
    if (critical) c.globalAlpha = pulse;
    this.crosshairGauge(c, level, mirrored, paint, critical ? 'ee' : 'a8');
    c.font = `bold ${critical ? 15 : 12}px monospace`; c.textAlign = mirrored ? 'left' : 'right'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const label = `${Math.ceil(level * 100)}%`, x = mirrored ? 42 : -42;
    c.lineWidth = 4; c.strokeStyle = `${paint.glow}28`; c.strokeText(label, x, 0);
    c.lineWidth = 2.5; c.strokeStyle = paint.edge; c.strokeText(label, x, 0);
    c.fillStyle = `${paint.core}${critical ? 'ff' : 'c8'}`; c.fillText(label, x, 0);
    c.restore();
  }
  crosshairWeapons(c, g, upgrades, colour, mirrored, above, pulse) {
    const p = g.player, hot = p.overheated || p.heat > .9;
    c.save();
    if (hot) c.globalAlpha = pulse;
    this.crosshairGauge(c, clamp(p.heat, 0, 1), !mirrored, CROSSHAIR.heat, hot ? 'ff' : 'c0');
    c.restore();
    const basic = p.basicRockets > 0, count = basic ? p.basicRockets : p.rockets, total = basic ? POWERUPS.basicRockets.ammo : p.maxRockets;
    const recharge = WEAPONS.rocket.rechargeTime * Math.pow(WEAPONS.rocket.rechargeUpgradeFactor, upgrades.rockets || 0);
    const width = 3, gap = basic ? 6 : 7, height = 9, top = above ? -51 : 40, ready = p.rocketCooldown > 0 ? .45 : .8;
    const paint = basic ? POWERUPS.basicRockets.color : colour.core;
    c.save();
    for (let i = 0; i < total; i++) {
      const x = (i - (total - 1) / 2) * gap - width / 2;
      const fill = i < count ? 1 : !basic && i === count ? clamp(p.rocketTimer / recharge, 0, 1) : 0;
      c.globalAlpha = 1; c.fillStyle = colour.edge; c.fillRect(x - .8, top - .8, width + 1.6, height + 1.6);
      c.fillStyle = paint; c.globalAlpha = .22; c.fillRect(x, top, width, height);
      c.globalAlpha = fill === 1 ? ready : .45; c.fillRect(x, top + height * (1 - fill), width, height * fill);
    }
    c.restore();
    // Dash left of the pips, flares right: a ring that closes while recharging, then a solid dot.
    const beside = total * gap / 2 + 10, dash = 3.5 * Math.pow(.87, upgrades.engine || 0), y = top + height / 2;
    // Only Ace has manual flares; elsewhere they fire on their own.
    for (const [x, waiting, color] of [[-beside, p.dashCooldown / dash, CROSSHAIR.dash], ...(this.settings.difficulty === 'hard' ? [[beside, p.flareCooldown / FLARE_COOLDOWN, CROSSHAIR.flare]] : [])]) {
      c.save(); c.lineWidth = 1.5; c.strokeStyle = color;
      if (waiting > 0) {
        c.globalAlpha = .3; c.beginPath(); c.arc(x, y, 4, 0, TAU); c.stroke();
        c.globalAlpha = .9; c.beginPath(); c.arc(x, y, 4, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(1 - waiting, 0, 1)); c.stroke();
      } else { c.globalAlpha = .85; ellipse(c, x, y, 3.2, 3.2, color); }
      c.restore();
    }
  }
  // Basic rockets are left out: the pips already count them. Exact times stay in the top bar.
  crosshairPowerups(c, g, y) {
    const p = g.player, active = [['shield', p.shieldTime], ['rapidFire', p.rapidFireTime], ['doubleCannon', p.doubleCannonTime],
      ['incendiary', p.incendiaryTime], ['minigun', p.minigunTime]].filter(([, time]) => time > 0);
    for (const [index, [type, time]] of active.entries()) {
      const definition = POWERUPS[type];
      c.save(); c.translate((index - (active.length - 1) / 2) * 25, y); c.scale(.55, .55); c.globalAlpha = .9;
      ellipse(c, 0, 0, 18, 18, '#172013b0');
      c.lineWidth = 3.5; c.strokeStyle = `${definition.color}55`; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.stroke();
      c.strokeStyle = definition.color; c.beginPath(); c.arc(0, 0, 18, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(time / definition.duration, 0, 1)); c.stroke();
      drawPickupIcon(c, type, definition.color); c.restore();
    }
  }
  // A random set of faults each time the hull drops below 30%; more light up as it gets worse, both engines last.
  hullWarnings(c, g, x, y, reduced) {
    const p = g.player, level = p.health / p.maxHealth;
    if (level >= HULL_WARNING_LEVELS[0] || level <= 0) { this.hullWarningOrders.delete(p); return; }
    let order = this.hullWarningOrders.get(p);
    if (!order) {
      order = Object.keys(HULL_WARNINGS);
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      this.hullWarningOrders.set(p, order);
    }
    const rows = [order.slice(0, HULL_WARNING_LEVELS.filter(limit => level < limit).length).map(label => [label, HULL_WARNINGS[label]])];
    if (level < HULL_ENGINE_LEVEL) rows.push(ENGINE_WARNING.labels.map(label => [label, ENGINE_WARNING.color]));
    c.save(); c.font = 'bold 10px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [row, lights] of rows.entries()) {
      const widths = lights.map(([label]) => c.measureText(label).width + 8), gap = 4, top = y + row * (y < 0 ? -18 : 18);
      let left = x - (widths.reduce((sum, width) => sum + width, 0) + gap * (lights.length - 1)) / 2;
      for (const [i, [label, color]] of lights.entries()) {
        const width = widths[i], lit = reduced || hullWarningLit(g.time);
        c.globalAlpha = lit ? .95 : .3;
        c.beginPath(); c.roundRect(left, top - 7, width, 14, 2.5); c.fillStyle = '#1c0d08c8'; c.fill();
        c.lineWidth = 1; c.strokeStyle = `${color}90`; c.stroke();
        c.fillStyle = color; c.fillText(label, left + width / 2, top + .5);
        left += width + gap;
      }
    }
    c.restore();
  }
  radarRange(g) { return Math.max(1200, Math.hypot(g.viewport.width, g.viewport.height) / (2 * g.camera.zoom) + 250); }
  // One tick per enemy on the radar, pointing from the cursor toward it; nearer enemies are brighter. EMP blinds both.
  crosshairEnemies(c, g) {
    if (g.player.empTime > 0) return;
    const range = this.radarRange(g);
    c.save(); c.lineCap = 'butt';
    for (const e of g.enemies) {
      if (e.health <= 0 || e.escaped || Math.hypot(e.x - g.player.x, e.y - g.player.y) > range) continue;
      const dx = e.x - g.pointer.x, dy = e.y - g.pointer.y, distance = Math.hypot(dx, dy), boss = isBossEnemy(e);
      if (distance < Math.max(30, e.radius)) continue;
      const ux = dx / distance, uy = dy / distance, outer = boss ? 30 : 28;
      c.globalAlpha = clamp(1.1 - distance / 1400, .35, 1);
      c.beginPath(); c.moveTo(ux * 24, uy * 24); c.lineTo(ux * outer, uy * outer);
      c.lineWidth = boss ? 4.4 : 3.4; c.strokeStyle = '#10181066'; c.stroke();
      c.lineWidth = boss ? 2.6 : 1.6; c.strokeStyle = CROSSHAIR.enemy; c.stroke();
    }
    c.restore();
  }
  crosshairHit(c, g) {
    const mark = g.hitMark;
    if (!mark) return;
    const life = mark.destroyed ? .4 : .14, age = g.time - mark.time;
    if (age < 0 || age >= life) return;
    const from = mark.destroyed ? 14 + age * 10 : 14, to = from + (mark.destroyed ? 12 : 7), d = Math.SQRT1_2;
    c.save(); c.lineCap = 'round'; c.globalAlpha = 1 - (age / life) ** 2; c.beginPath();
    for (const sx of [-d, d]) for (const sy of [-d, d]) { c.moveTo(sx * from, sy * from); c.lineTo(sx * to, sy * to); }
    c.lineWidth = mark.destroyed ? 4.5 : 3.5; c.strokeStyle = '#10181099'; c.stroke();
    c.lineWidth = mark.destroyed ? 2.2 : 1.5; c.strokeStyle = mark.destroyed ? '#ffd84a' : '#ffffff'; c.stroke();
    c.restore();
  }
  // Touch screens have no crosshair, so they keep these around the helicopter.
  contextualAbilities(c, g, upgrades) {
    const p = g.player, { camera } = g;
    const basic = p.basicRockets > 0, rockets = basic ? p.basicRockets : p.rockets, maxRockets = basic ? POWERUPS.basicRockets.ammo : p.maxRockets;
    let state = this.abilityHudStates.get(p);
    if (!state) {
      state = { heatVisible: false, heatNoticeUntil: 0, previousHeat: p.heat, cooling: false, rockets, basicRockets: basic, rocketNoticeUntil: 0 };
      this.abilityHudStates.set(p, state);
    }
    if (p.heat > .75 && !state.heatVisible) {
      state.heatVisible = true; state.heatNoticeUntil = g.time + 1;
    }
    if (p.heat < state.previousHeat) state.cooling = true;
    else if (p.heat > state.previousHeat) state.cooling = false;
    state.previousHeat = p.heat;
    if (p.heat <= 0) { state.heatVisible = false; state.cooling = false; }
    if (state.rockets !== rockets || state.basicRockets !== basic) state.rocketNoticeUntil = g.time + 1;
    state.rockets = rockets; state.basicRockets = basic;
    const heatWarning = p.heat > .9;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dashDuration = 3.5 * Math.pow(.87, upgrades.engine || 0);
    const rocketDuration = WEAPONS.rocket.rechargeTime * Math.pow(WEAPONS.rocket.rechargeUpgradeFactor, upgrades.rockets || 0);
    const x = (p.x - camera.x) * camera.zoom, y = (p.y - camera.y) * camera.zoom;
    const indicators = [
      { angle: Math.PI / 2, visible: state.heatVisible, progress: p.heat, color: '#ff7969', flash: heatWarning },
      { angle: 0, visible: basic ? p.rocketCooldown > 0 : p.rockets < p.maxRockets, progress: basic ? 1 - p.rocketCooldown / WEAPONS.rocket.launchCooldown : p.rocketTimer / rocketDuration, color: basic ? POWERUPS.basicRockets.color : '#ffc17a' },
      { angle: Math.PI, visible: p.dashCooldown > 0, progress: 1 - p.dashCooldown / dashDuration, color: '#83d7ed' },
      { angle: -Math.PI / 2, visible: p.flareCooldown > 0, progress: 1 - p.flareCooldown / FLARE_COOLDOWN, color: '#ecb0ed' }
    ];
    for (const indicator of indicators) {
      if (!indicator.visible) continue;
      const start = indicator.angle - Math.PI / 4 + .045, span = Math.PI / 2 - .09;
      c.save(); c.translate(x, y); c.lineWidth = 4 * camera.zoom; c.strokeStyle = indicator.color;
      c.globalAlpha = .18; c.beginPath(); c.arc(0, 0, 54 * camera.zoom, start, start + span); c.stroke();
      c.globalAlpha = indicator.flash && !reduced ? .65 + .3 * Math.cos(g.time * TAU * 2) : .65;
      c.beginPath(); c.arc(0, 0, 54 * camera.zoom, start, start + span * clamp(indicator.progress, 0, 1)); c.stroke();
      c.restore();
    }
    if (g.time < state.rocketNoticeUntil) {
      c.save(); c.fillStyle = '#ffc17a'; c.font = `bold ${12 * camera.zoom}px monospace`; c.textAlign = 'center';
      c.globalAlpha = reduced ? 1 : clamp((state.rocketNoticeUntil - g.time) / .25, 0, 1);
      c.shadowColor = '#101810'; c.shadowBlur = 3;
      const label = `${rockets} / ${maxRockets}`, padding = Math.min(c.measureText(label).width / 2 + 8, g.viewport.width / 2);
      c.fillText(label, clamp(x + 64 * camera.zoom, padding, g.viewport.width - padding), Math.min(y + 47 * camera.zoom, g.viewport.height - 12));
      c.restore();
    }
    if (state.heatVisible && (state.cooling || p.overheated || g.time < state.heatNoticeUntil)) {
      c.save(); c.fillStyle = '#ff998b'; c.font = `bold ${17.1 * camera.zoom}px monospace`; c.textAlign = 'center';
      c.shadowColor = '#101810'; c.shadowBlur = 3;
      const label = t('heat.warning'), padding = Math.min(c.measureText(label).width / 2 + 8, g.viewport.width / 2);
      c.fillText(label, clamp(x, padding, g.viewport.width - padding), Math.min(y + 76 * camera.zoom, g.viewport.height - 12), g.viewport.width - 16);
      c.restore();
    }
  }
  prop(c, p, t) {
    if (p.destroyed && p.type === 'crate') return;
    const definition = PROP_TYPES[p.type];
    c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
    const shadow = this.env ? TIME_OF_DAY[this.env.time].shadow : [6, 8], flash = p.hitFlash > 0;
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - 1 / 60);
    if (p.destroyed) {
      if (definition.drawDestroyed) {
        definition.drawDestroyed(c, p, { ellipse, path, time: t });
      } else {
        c.rotate(-p.rot);
        if (p.scorch) { ellipse(c, 0, 0, p.radius * 2.1, p.radius * 1.6, '#0a0c0877'); ellipse(c, 0, 0, p.radius * 1.3, p.radius, '#050604aa'); }
        else ellipse(c, 0, 0, p.radius * 1.3, p.radius * .9, '#1a1c1488');
        for (let i = 0; i < 5; i++) { const a = i * 1.3 + p.id; ellipse(c, Math.cos(a) * p.radius * .8, Math.sin(a) * p.radius * .6, 2.5, 1.6, definition.debrisColor ?? '#3a3d36'); }
      }
      c.restore();
      if (p.burnTime > 0) this.objectFire(c, { x: p.x, y: p.y, angle: p.rot, seed: p.id }, wreckFireState(p), p.age, Math.max(.5, p.radius / 25));
      return;
    }
    if (!definition.customShadow) {
      c.save(); c.rotate(-p.rot); c.translate(shadow[0] * .55, shadow[1] * .55); c.globalAlpha = .4;
      if (definition.roundShadow) ellipse(c, 0, 0, p.radius, p.radius, '#0a120c'); else c.fillRect(-p.radius, -p.radius * .7, p.radius * 2, p.radius * 1.4);
      c.restore();
    }
    const cos = Math.cos(p.rot), sin = Math.sin(p.rot), localShadow = [shadow[0] * cos + shadow[1] * sin, shadow[1] * cos - shadow[0] * sin];
    const damaged = p.health < p.maxHealth;
    definition.draw(c, p, { flash, damaged, ellipse, path, shadow: localShadow, time: t });
    c.restore();
  }
  waterGlints(c, t) {
    const geo = this.geometry; if (!this.settings.effects || !geo?.lakes.length) return;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, time = reduced ? 0 : t;
    const rain = this.env.weather.type === 'rain' ? this.env.weather.intensity : 0;
    for (const [li, lake] of geo.lakes.entries()) {
      c.save(); c.translate(lake.x, lake.y); c.rotate(lake.rotation); c.lineWidth = 1.2; c.lineCap = 'round';
      const count = clamp(Math.round(lake.rx * lake.ry / 2400), 12, 72);
      for (let i = 0; i < count; i++) {
        const angle = i * 2.4 + li, radius = Math.sqrt((i + .5) / count) * .86;
        const phase = (time / (3.4 + i % 5 * .5) + i * .618) % 1;
        const fade = Math.sin(Math.PI * clamp((phase - .2) / .64, 0, 1)) ** 2;
        const x = Math.cos(angle) * lake.rx * radius, y = Math.sin(angle) * lake.ry * radius + (phase - .5) * 5;
        const span = (3 + i % 5) * (.7 + phase * .3);
        if (fade > .02) {
          c.strokeStyle = i % 3 === 0 ? '#173a43' : '#c6e4d7'; c.globalAlpha = fade * .33;
          c.beginPath(); c.moveTo(x - span, y); c.quadraticCurveTo(x, y - 2, x + span, y); c.stroke();
        }
        if (rain) {
          const k = (time * 1.4 + i * .37) % 1;
          c.strokeStyle = '#c6e4d7'; c.globalAlpha = (1 - k) * rain * .35;
          c.beginPath(); c.ellipse(x, y, 2 + k * 7, 1 + k * 3, 0, 0, TAU); c.stroke();
        }
      }
      c.restore();
    }
  }
  riverCurrent(c, g, time) {
    if (!this.settings.effects || !this.geometry?.rivers.length) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) time = 0;
    const camera = g.camera, zoom = camera.zoom || 1;
    const bounds = { left: camera.x - 100, top: camera.y - 100, right: camera.x + g.viewport.width / zoom + 100, bottom: camera.y + g.viewport.height / zoom + 100 };
    const { width, height } = g.world;
    this.riverPaths ??= new WeakMap();
    c.save(); c.lineCap = 'round';
    c.beginPath(); c.rect(0, 0, width, height); c.clip();
    for (const bridge of this.geometry.bridges) {
      // Cut out the whole deck and its rails, not just individual ripple endpoints.
      c.beginPath(); c.rect(-16, -16, width + 32, height + 32);
      c.save(); c.translate(bridge.x, bridge.y); c.rotate(bridge.angle);
      c.rect(-bridge.length / 2 - 2, -bridge.width / 2 - 7, bridge.length + 4, bridge.width + 14);
      c.restore(); c.clip('evenodd');
    }
    for (const river of this.geometry.rivers) {
      let flow = this.riverPaths.get(river);
      if (!flow) {
        const segments = [], total = river.sections.slice(1).reduce((offset, to, i) => {
          const from = river.sections[i], dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy);
          if (length) segments.push({ dx, dy, offset, length, from, to });
          return offset + length;
        }, 0);
        const random = seededRandom(g.map.seed ^ Math.floor(river.points[0]?.[0] ?? 0));
        const ripples = Array.from({ length: Math.ceil(total / 14) }, (_, i) => {
          const lane = (random() * 2 - 1) * .86;
          return {
            distance: (i + random()) * 14, lane,
            speed: (14 + 26 * (1 - lane ** 2)) * (.85 + random() * .3) * (river.backwater ? .35 : 1),
            length: 5 + random() * 7, bend: (random() - .5) * 5, phase: random(),
            period: 1.4 + random() * 2.6, alpha: .2 + random() * .32, dark: random() < .35
          };
        });
        flow = { segments, total, ripples }; this.riverPaths.set(river, flow);
      }
      for (const ripple of flow.ripples) {
        const phase = (time / ripple.period + ripple.phase) % 1;
        const fade = Math.sin(Math.PI * clamp((phase - .22) / .6, 0, 1));
        if (fade < .04) continue;
        const distance = (ripple.distance + time * ripple.speed) % flow.total;
        const segment = flow.segments.find(s => distance < s.offset + s.length) ?? flow.segments.at(-1);
        const along = (distance - segment.offset) / segment.length;
        const { from, to } = segment;
        const nx = from.nx + (to.nx - from.nx) * along, ny = from.ny + (to.ny - from.ny) * along;
        const half = from.half + (to.half - from.half) * along;
        const scale = river.backwater ? Math.min(1, half / 12) : 1;
        const lane = ripple.lane * half + Math.sin(phase * TAU) * 1.5 * scale;
        const x = from.x + segment.dx * along + nx * lane, y = from.y + segment.dy * along + ny * lane;
        if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) continue;
        const length = ripple.length * (.65 + fade * .35) * scale / 2, bend = ripple.bend * scale;
        c.globalAlpha = ripple.alpha * fade * scale * Math.min(1, distance / 16, (flow.total - distance) / 16);
        c.strokeStyle = ripple.dark ? '#173a43' : '#c6e4d7';
        c.lineWidth = ripple.dark ? 2 : 1.3;
        c.beginPath(); c.moveTo(x - ny * length, y + nx * length);
        c.quadraticCurveTo(x + nx * bend, y + ny * bend, x + ny * length, y - nx * length); c.stroke();
      }
    }
    c.restore();
  }
  rotorWash(c, g, time) {
    const p = g.player, geo = this.geometry;
    if (!this.settings.effects || !geo || !(p.health > 0) || (g.state !== 'playing' && g.state !== 'paused') ||
      (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      this.rotorWake = null;
      return;
    }
    let wake = this.rotorWake;
    if (!wake || wake.map !== g.map || time < wake.lastTime) {
      wake = this.rotorWake = { map: g.map, next: time, bursts: [] };
    }
    wake.lastTime = time;
    if (time >= wake.next && g.state === 'playing') {
      wake.next = time + .23;
      if (this.env.weather.type !== 'rain' && !geo.blocked(p.x, p.y, { allowMapEdge: true }))
        wake.bursts.push({ x: p.x, y: p.y, time });
    }
    while (wake.bursts.length && time - wake.bursts[0].time >= .9) wake.bursts.shift();
    if (!wake.bursts.length) return;
    const desert = (g.map.tiles?.biome ?? g.map.layout) === 'desert';
    for (const burst of wake.bursts) {
      const age = (time - burst.time) / .9, radius = 24 + age * 46;
      for (let i = 0; i < 5; i++) {
        const angle = burst.time * 2.4 + i * TAU / 5;
        const x = burst.x + Math.cos(angle) * radius, y = burst.y + Math.sin(angle) * radius * .7;
        if (geo.inWater(x, y) || geo.onBridge(x, y)) continue;
        this.smoke(c, { x, y, size: 10 + i % 3 * 2, life: 1 - age, maxLife: 1, propDust: 'sandDust', smokeVariant: i }, desert ? .44 : .22);
      }
    }
  }
  fogBanks(c, g, time, sprite, colour, intensity, wind) {
    const tileSize = 2048, textureSize = 1024, scale = tileSize / textureSize, fog = WEATHER_VISUALS.fog;
    let field = this.fogField;
    if (!field || field.seed !== g.map.seed || field.colour !== colour || field.intensity !== intensity || field.context !== c) {
      const canvas = (this.canvas.ownerDocument || document).createElement('canvas');
      canvas.width = canvas.height = textureSize;
      const pc = canvas.getContext('2d'), random = seededRandom(g.map.seed);
      pc.scale(1 / scale, 1 / scale); pc.globalAlpha = fog.opacity * intensity;
      const count = Math.round((fog.density * intensity + 3) * tileSize * tileSize / (1600 * 900));
      for (let i = 0; i < count; i++) {
        const x = random() * tileSize, y = random() * tileSize, size = 240 + random() * 160;
        // Wrap edge banks into adjacent copies so the repeating field has no seams.
        for (const ox of [-tileSize, 0, tileSize]) for (const oy of [-tileSize, 0, tileSize])
          pc.drawImage(sprite, x + ox - size, y + oy - size * .6, size * 2, size * 1.2);
      }
      const pattern = c.createPattern(canvas, 'repeat');
      if (!pattern) throw new Error('Unable to create world fog pattern');
      field = this.fogField = { seed: g.map.seed, colour, intensity, context: c, pattern };
    }
    const dx = time * wind[0] * .6, dy = time * wind[1] * .6, zoom = g.camera.zoom || 1;
    c.save(); c.translate(dx, dy); c.scale(scale, scale);
    c.globalAlpha = 1; c.fillStyle = field.pattern;
    c.fillRect((g.camera.x - dx) / scale, (g.camera.y - dy) / scale, g.viewport.width / zoom / scale, g.viewport.height / zoom / scale);
    c.restore();
  }
  // Weather overlays are skipped when effects are off; fog banks use a cached world-anchored field.
  weather(c, g, t) {
    const env = this.env;
    if (!this.settings.effects || !env || !env.weather.intensity || (env.weather.type !== 'fog' && env.weather.type !== 'dust')) return;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, time = reduced ? 0 : t;
    const { type, intensity, wind } = env.weather, cam = g.camera, W = g.viewport.width, H = g.viewport.height, zoom = cam.zoom || 1;
    const left = cam.x, top = cam.y, vw = W / zoom, vh = H / zoom;
    c.save();
    const fog = WEATHER_VISUALS.fog;
    const colour = type === 'fog' ? (env.time === 'night' ? '87,108,124' : '220,232,226') : '196,160,106';
    const count = Math.round(9 * intensity + 3);
    if (type === 'fog') {
      c.fillStyle = `rgba(${colour},${fog.veilAlpha * intensity})`;
      c.fillRect(left, top, vw, vh);
    }
    this.hazeSprite ??= {};
    const key = colour; if (!this.hazeSprite[key]) { const h = document.createElement('canvas'); h.width = h.height = 128; const hc = h.getContext('2d'), gr = hc.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, `rgba(${colour},.5)`); gr.addColorStop(1, `rgba(${colour},0)`); hc.fillStyle = gr; hc.fillRect(0, 0, 128, 128); this.hazeSprite[key] = h; }
    if (type === 'fog') this.fogBanks(c, g, time, this.hazeSprite[key], colour, intensity, wind);
    else for (let i = 0; i < count; i++) {
      const size = 240 + (i * 97 % 160), speed = (wind[0] || 8) * .6;
      const x = ((i * 317 + time * speed + i * i * 13) % (vw + size * 2)) - size + left, y = top + ((i * 211 % 1000) / 1000) * vh + Math.sin(time * .15 + i) * 20;
      c.globalAlpha = .22 * intensity; c.drawImage(this.hazeSprite[key], x - size, y - size * .6, size * 2, size * 1.2);
    }
    if (type === 'dust') {
      c.strokeStyle = '#d8bd8a'; c.lineWidth = 1; c.globalAlpha = .26 * intensity; c.beginPath();
      for (let i = 0; i < Math.round(60 * intensity); i++) {
        const x = left + ((i * 173 + time * (wind[0] || 30) * (1 + i % 3 * .4)) % (vw + 60)), y = top + (i * 89 % 100) / 100 * vh, len = 14 + i % 5 * 7;
        c.moveTo(x, y); c.lineTo(x - len, y - len * (wind[1] || 0) / (wind[0] || 1));
      }
      c.stroke();
    }
    c.restore();
  }
  foregroundRain(c, { width, height }, time) {
    const weather = this.env.weather;
    if (!this.settings.effects || weather.type !== 'rain' || !weather.intensity || width <= 0 || height <= 0) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) time = 0;
    const rain = WEATHER_VISUALS.rain, { intensity, wind } = weather;
    const count = Math.round(rain.density * intensity * Math.min(1, width * height / (1280 * 720)));
    if (!count) return;
    if (!this.rainStreaks) {
      const random = seededRandom(9037);
      this.rainStreaks = Array.from({ length: rain.density }, () => [random(), random(), .7 + random() * .65]);
    }
    const slant = clamp(wind[0] * .012, -.65, .65), padding = rain.length * 1.4;
    const spanX = width + padding * 2, spanY = height + padding * 2;
    const trail = new Path2D(), core = new Path2D();
    for (let i = 0; i < count; i++) {
      const [u, v, depth] = this.rainStreaks[i];
      const travel = time * rain.speed * depth;
      const x = ((u * spanX + travel * slant) % spanX + spanX) % spanX - padding;
      const y = (v * spanY + travel) % spanY - padding;
      const dy = rain.length * depth, dx = dy * slant;
      trail.moveTo(x, y); trail.lineTo(x + dx, y + dy);
      core.moveTo(x + dx * .45, y + dy * .45); core.lineTo(x + dx, y + dy);
    }
    c.save();
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    c.strokeStyle = '#c9deeb'; c.lineCap = 'round';
    c.globalAlpha = rain.opacity * intensity * .32; c.lineWidth = 2.8; c.stroke(trail);
    c.globalAlpha = rain.opacity * intensity; c.lineWidth = 1; c.stroke(core);
    c.restore();
  }
  compound(c, x, y, s) {
    const sh = this.env ? TIME_OF_DAY[this.env.time].shadow : [6, 8], k = 1.7, sx = sh[0] * k, sy = sh[1] * k, rnd = seededRandom(Math.floor(x * 31 + y * 17));
    const paint = this.env?.compoundPaint, night = this.env?.time === 'night';
    c.save(); c.translate(x, y); c.scale(s, s); c.rotate(.08);
    // Concrete apron and perimeter fence.
    c.fillStyle = '#8a8b7430'; c.fillRect(-112, -97, 244, 204); c.fillStyle = '#28352233'; c.fillRect(-110, -95, 240, 200);
    c.strokeStyle = '#35403538'; c.lineWidth = 1; c.beginPath();
    for (let i = -100; i < 130; i += 40) { c.moveTo(i, -95); c.lineTo(i, 105); }
    for (let i = -60; i <= 100; i += 40) { c.moveTo(-110, i); c.lineTo(130, i); }
    c.stroke();
    for (let i = 0; i < 18; i++) {
      const px = -104 + rnd() * 222, py = -90 + rnd() * 185;
      ellipse(c, px, py, 2 + rnd() * 6, 1 + rnd() * 2, i % 2 ? '#22292028' : '#c9bb8f23');
    }
    c.strokeStyle = '#c9b57a66'; c.lineWidth = 1.4; c.beginPath();
    for (const px of [37, 83]) { c.moveTo(px, 37); c.lineTo(px, 56); c.lineTo(px + (px < 60 ? 6 : -6), 56); }
    c.stroke();
    c.strokeStyle = '#a6a78b55'; c.lineWidth = 1; c.strokeRect(-125, -112, 263, 232);
    for (let i = -120; i < 130; i += 17) { c.fillStyle = '#c3c1a45c'; c.fillRect(i, -115, 2, 6); c.fillRect(i, 117, 2, 6); }
    // Extruded shadow: the roof outline is dragged along the light direction.
    const shadow = (bx, by, w, h, height) => {
      const dx = sx * height, dy = sy * height; c.fillStyle = '#0d160f3c'; c.beginPath();
      c.moveTo(bx, by); c.lineTo(bx + dx, by + dy); c.lineTo(bx + w + dx, by + dy); c.lineTo(bx + w + dx, by + h + dy); c.lineTo(bx + dx, by + h + dy); c.lineTo(bx, by + h); c.lineTo(bx + w, by + h); c.lineTo(bx + w, by); c.closePath(); c.fill();
    };
    const unit = (ux, uy, w, h, tone) => {
      c.fillStyle = '#0d160f55'; c.fillRect(ux + 2, uy + 3, w, h); c.fillStyle = tone; c.fillRect(ux, uy, w, h);
      c.fillStyle = '#ffffff22'; c.fillRect(ux, uy, w, 1.5); c.fillStyle = '#00000033'; c.fillRect(ux, uy + h - 1.5, w, 1.5);
    };
    // Oblique view: the roof is lifted up and to the left, exposing the south and east walls.
    const walls = (bx, by, w, h, H, tone, loadingBay = false) => {
      const lx = H * .32; shadow(bx, by, w, h, H / 12);
      c.fillStyle = tone[0]; c.beginPath(); c.moveTo(bx, by + h); c.lineTo(bx + w, by + h); c.lineTo(bx + w - lx, by + h - H); c.lineTo(bx - lx, by + h - H); c.closePath(); c.fill();
      c.fillStyle = tone[1]; c.beginPath(); c.moveTo(bx + w, by); c.lineTo(bx + w, by + h); c.lineTo(bx + w - lx, by + h - H); c.lineTo(bx + w - lx, by - H); c.closePath(); c.fill();
      const front = by + h;
      const panel = (left, width, bottom, top, color) => path(c, [
        [left - lx * bottom, front - H * bottom], [left + width - lx * bottom, front - H * bottom],
        [left + width - lx * top, front - H * top], [left - lx * top, front - H * top]
      ], color);
      if (loadingBay) {
        const door = bx + (w - 31) / 2;
        panel(door - 2, 35, .03, .86, '#353c32');
        panel(door, 31, .06, .77, '#777d70');
        for (let i = .17; i < .75; i += .13) panel(door, 31, i, i + .028, '#333b3488');
        panel(bx + 7, 9, .04, .69, '#444c43');
      } else if (H > 8) {
        for (let xx = bx + 8; xx < bx + w - 12; xx += 15) {
          panel(xx, 9, .24, .69, '#262f2b');
          panel(xx + 1, 7, .31, .62, night ? '#cdb67a' : '#577078');
          panel(xx + 4, 1, .30, .63, '#333d37');
        }
      }
      c.fillStyle = '#00000030'; c.fillRect(bx, by + h - 1.5, w, 1.5);
    };
    const flat = (bx, by, w, h, roof, height) => {
      walls(bx, by, w, h, height, [paint?.wallLight ?? '#7c826c', paint?.wallDark ?? '#5d6452']); c.save(); c.translate(-height * .32, -height);
      c.fillStyle = '#2f3a2e'; c.fillRect(bx - 2, by - 2, w + 4, h + 4);                         // wall edge
      c.fillStyle = '#9a9c86'; c.fillRect(bx, by, w, h);                                    // parapet
      c.fillStyle = paint?.roof ?? roof; c.fillRect(bx + 3, by + 3, w - 6, h - 6);                                 // membrane
      for (let i = 0; i < 13; i++) {
        ellipse(c, bx + 8 + rnd() * (w - 16), by + 8 + rnd() * (h - 16), 1 + rnd() * 4, 1 + rnd() * 2, i % 2 ? '#bdbe981f' : '#202c2433');
      }
      if (paint) {
        c.fillStyle = paint.moss;
        for (let i = 0; i < 7; i++) c.fillRect(bx + 5 + i * (w - 20) / 7, by + h - 12 - i % 3 * 2, 7 + i % 3, 5);
      }
      c.fillStyle = '#ffffff14'; c.fillRect(bx + 3, by + 3, w - 6, 3); c.fillStyle = '#00000026'; c.fillRect(bx + 3, by + h - 6, w - 6, 3);
      c.strokeStyle = '#00000020'; c.lineWidth = 1; for (let xx = bx + 14; xx < bx + w - 6; xx += 14) { c.beginPath(); c.moveTo(xx, by + 4); c.lineTo(xx, by + h - 4); c.stroke(); }
      c.strokeStyle = '#ffffff10'; c.beginPath(); c.moveTo(bx + 5, by + h * .5); c.lineTo(bx + w - 5, by + h * .5); c.stroke();
      // Rooftop plant: air handlers, a skylight, a vent stack and a stair hatch.
      unit(bx + w * .16, by + h * .18, 16, 11, '#6d7664'); unit(bx + w * .16 + 20, by + h * .18, 11, 11, '#727b69');
      c.fillStyle = '#38515a'; c.fillRect(bx + w * .55, by + h * .55, 18, 10); c.fillStyle = '#7da3ac66'; c.fillRect(bx + w * .55 + 1, by + h * .55 + 1, 16, 3);
      ellipse(c, bx + w * .8, by + h * .3, 3.2, 3.2, '#4a5246'); ellipse(c, bx + w * .8, by + h * .3, 1.6, 1.6, '#161c14');
      if (w > 70) unit(bx + w * .38, by + h * .62, 12, 9, '#5b6552');
      if (rnd() > .5) { ellipse(c, bx + w * .72, by + h * .72, 5, 5, '#5f6a5c'); ellipse(c, bx + w * .72 - 1, by + h * .72 - 1, 3.2, 3.2, '#8a9582'); }
      // Door canopy on the south side.
      c.fillStyle = '#434f42'; c.fillRect(bx + w * .5 - 9, by + h, 18, 5); c.fillStyle = '#ffffff22'; c.fillRect(bx + w * .5 - 9, by + h, 18, 1);
      c.restore();
    };
    // Gabled warehouse: two roof planes lit differently around a ridge line.
    const gabled = (bx, by, w, h) => {
      const H = 17; walls(bx, by, w, h, H, [paint?.wallLight ?? '#8d927c', paint?.wallDark ?? '#686f5c'], true); c.save(); c.translate(-H * .32, -H);
      const ridgeX = bx + w / 2 - 3, rise = 11;
      path(c, [[bx, by + h], [ridgeX, by + h - rise], [bx + w, by + h]], paint?.wallDark ?? '#686f5c', '#343d33');
      path(c, [[bx - 2, by], [ridgeX, by - rise], [ridgeX, by + h - rise], [bx - 2, by + h]], paint?.roofLight ?? '#8c8f78', '#343d33');
      path(c, [[ridgeX, by - rise], [bx + w + 2, by], [bx + w + 2, by + h], [ridgeX, by + h - rise]], paint?.roofDark ?? '#6e7560', '#343d33');
      if (paint) {
        c.fillStyle = paint.moss;
        for (let i = 0; i < 8; i++) c.fillRect(bx + w - 10 - i % 3 * 3, by + 7 + i * (h - 20) / 8, 8, 7);
      }
      c.strokeStyle = '#20261f50'; c.lineWidth = 1; c.beginPath();
      for (let yy = by + 6; yy < by + h; yy += 6) { c.moveTo(bx, yy); c.lineTo(ridgeX, yy - rise); c.lineTo(bx + w, yy); }
      c.stroke();
      c.fillStyle = '#b4b79e'; c.fillRect(ridgeX - 1, by - rise, 2, h);
      for (let i = 0; i < 3; i++) unit(bx + w * .66, by + 20 + i * 25, 9, 6, '#53605b');
      c.restore();
    };
    flat(-98, -80, 104, 58, '#5c6554', 17);
    gabled(27, -78, 80, 112);
    flat(-98, 2, 58, 78, '#646b58', 14);
    // Shipping containers.
    const tones = ['#7c7954', '#596b4e', '#6a5446'];
    for (let i = 0; i < 3; i++) {
      const cx = -19 + i * 34; walls(cx, 62, 28, 48, 8, ['#4a4e3a', '#3a3d2e']); c.save(); c.translate(-2.6, -8);
      c.fillStyle = tones[i]; c.fillRect(cx, 62, 28, 48);
      c.strokeStyle = '#00000030'; c.lineWidth = 1; for (let j = 0; j < 7; j++) { c.beginPath(); c.moveTo(cx + 3 + j * 3.6, 63); c.lineTo(cx + 3 + j * 3.6, 109); c.stroke(); }
      c.fillStyle = '#ffffff20'; c.fillRect(cx, 62, 28, 2); c.strokeStyle = '#1c2418aa'; c.strokeRect(cx + .5, 62.5, 27, 47); c.restore();
    }
    // Parked trucks beside the yard.
    for (const [tx, ty] of [[-70, 100], [60, 50]]) {
      shadow(tx, ty, 26, 12, .35); c.fillStyle = '#55603f'; c.fillRect(tx, ty, 18, 12); c.fillStyle = '#434d33'; c.fillRect(tx + 18, ty + 1, 8, 10);
      c.fillStyle = '#8aa2a8'; c.fillRect(tx + 22, ty + 2, 3, 8);
    }
    // Generator and water tank.
    ellipse(c, 100, 70, 9, 9, '#2a3a40'); ellipse(c, 100, 70, 7, 7, '#5a707a'); ellipse(c, 98, 68, 3, 3, '#9ab3bb');
    unit(84, 90, 16, 10, '#68705a');
    for (const [lx, ly] of [[-120, -107], [130, 113]]) { ellipse(c, lx, ly, 7, 7, '#d6d8951a'); ellipse(c, lx, ly, 2, 2, '#e2da9b'); }
    c.restore();
  }
  helicopter(c, p, t, ghost = false) {
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bank = reduced ? 0 : (p.bank || 0), pitch = reduced ? 0 : (p.pitch || 0);
    const speed = clamp(Math.hypot(p.vx || 0, p.vy || 0) / 270, 0, 1), heat = clamp(p.heat || 0, 0, 1);
    const canCache = typeof (this.canvas.ownerDocument || (typeof document !== 'undefined' ? document : null))?.createElement === 'function';
    c.save(); c.translate(p.x, p.y);
    if (!ghost) {
      c.save(); c.translate(13, 19); c.rotate(p.angle); c.scale(1.12, .72);
      path(c, [[-14, -6], [-63, -3], [-72, 0], [-62, 4], [-14, 6]], '#0b170c4d');
      path(c, [[-25, -9], [-17, -15], [12, -14], [30, -7], [35, 0], [28, 9], [11, 14], [-18, 13], [-26, 6]], '#0b170c4d');
      c.save(); c.translate(-5, 0); c.rotate(reduced ? 0 : t * 49); c.fillStyle = '#0b170c24'; c.fillRect(-48, -2, 96, 4); c.restore();
      c.restore();
    }
    if (p.basicRockets > 0) {
      const rack = POWERUPS.basicRockets;
      c.save(); c.rotate(p.cannonAngle ?? p.angle);
      if (ghost) c.globalAlpha *= .3;
      for (const side of [-1, 1]) {
        const remaining = Math.floor(p.basicRockets / 2) + (p.basicRockets % 2 && side === p.basicRocketSide ? 1 : 0);
        this.basicRocketPod(c, side, rack.offset, remaining);
      }
      c.restore();
    }
    // The guns are anchored to the simulated firing axis, not the cosmetic hull pose.
    const gunOffsets = !(p.minigunTime > 0) && p.doubleCannonTime > 0 ? [-POWERUPS.doubleCannon.offset, POWERUPS.doubleCannon.offset] : [0];
    for (const offset of gunOffsets) {
      c.save(); c.rotate(p.cannonAngle ?? p.angle); c.translate(20, offset); c.scale(.5, .5);
      if (ghost) c.globalAlpha *= .3;
      c.fillStyle = '#4c5940'; c.fillRect(-4, -5, 26, 10); c.fillStyle = '#b5ac7b'; c.fillRect(17, -2, 25, 4); c.fillStyle = '#303d32'; c.fillRect(-7, -3, 8, 6); c.fillStyle = '#e0e5b9'; c.fillRect(39, -1, 3, 2);
      if (p.minigunTime > 0) {
        c.fillStyle = '#25382e'; c.fillRect(15, -7, 29, 14);
        for (let barrel = 0; barrel < 4; barrel++) {
          const y = Math.sin((reduced ? 0 : t * 45 * p.minigunSpin) + barrel * Math.PI / 2) * 5;
          c.fillStyle = barrel % 2 ? '#a9b5a0' : '#71846d'; c.fillRect(18, y - 1, 25, 2);
        }
        c.fillStyle = POWERUPS.minigun.color; c.fillRect(17, -8, 4, 16); c.fillRect(38, -7, 3, 14);
      }
      if (offset !== 0) {
        c.fillStyle = POWERUPS.doubleCannon.color; c.fillRect(-3, -4, 4, 8);
        c.strokeStyle = '#29392b'; c.lineWidth = 1;
        for (const y of [-1, 1]) { c.beginPath(); c.moveTo(20, y); c.lineTo(39, y); c.stroke(); }
      }
      if (heat > 0) { c.save(); c.globalAlpha *= heat * .75; c.fillStyle = '#e78955'; c.fillRect(27, -2, 13, 4); c.restore(); }
      if (!ghost && !reduced && this.settings.effects && canCache && heat > .1) {
        this.smoke(c, { x: 46 + heat * 5, y: Math.sin(t * 2) * 2, size: 2 + heat * 2, life: .5, maxLife: 1, exhaust: true, smokeVariant: 2 }, heat * .24);
      }
      if (!ghost && !reduced && canCache) this.playerMuzzle(c, p);
      c.restore();
    }

    c.save();
    c.rotate(p.angle);
    c.translate(pitch * 30, bank * 30);
    c.rotate(bank * .45);
    c.scale(1 - Math.abs(pitch) * .3, 1 - Math.abs(bank) * .5);
    if (ghost) c.globalAlpha *= .3;
    if (!ghost && !reduced && this.settings.effects && canCache) {
      for (const side of [-1, 1]) {
        this.smoke(c, { x: -34 - speed * 8 - 2 * Math.sin(t * 2 + side), y: side * 8, size: 3 + speed * 3, life: .5, maxLife: 1, exhaust: true, smokeVariant: side < 0 ? 0 : 1 }, .08 + speed * .16);
        c.strokeStyle = '#e2bc8944'; c.lineWidth = .8; c.beginPath(); c.moveTo(-27, side * 9);
        c.bezierCurveTo(-31, side * 9 + Math.sin(t * 3 + side), -35, side * 8 - Math.sin(t * 3 + side), -40, side * 8); c.stroke();
      }
    }
    // Tail boom, stabilizers, armored pylons and engine housings.
    this.vehicleSurface(c, [[-14, -6], [-63, -3], [-72, 0], [-62, 4], [-14, 6]], '#728471', '#c2cba755');
    path(c, [[-22, -4], [-61, -2], [-65, 0], [-22, 1]], this.vehicleColor('light', '#9aa98b'));
    path(c, [[-36, 1], [-61, 2], [-65, 0], [-36, 4]], this.vehicleColor('dark', '#526b59'));
    this.vehicleSurface(c, [[-52, -3], [-61, -18], [-66, -18], [-63, 0], [-62, 17], [-55, 17]], '#81947b');
    // Tail detail: shaded stabilizer halves, leading edges, tip marks, boom seams and gearbox fairing.
    this.vehicleSurface(c, [[-55, -3], [-61, -17], [-64, -17], [-62, -1]], '#9bab8c');
    path(c, [[-55, 3], [-61, 16], [-64, 16], [-62, 1]], this.vehicleColor('dark', '#6a7e66'));
    c.strokeStyle = '#d3dcb8aa'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-52, -3); c.lineTo(-61, -18); c.moveTo(-55, 17); c.lineTo(-62, 17); c.stroke();
    c.fillStyle = '#d9a45a'; c.fillRect(-66, -18, 3, 2); c.fillRect(-65, 16, 3, 2);
    c.fillStyle = '#3d5143'; for (const x of [-30, -40, -50]) c.fillRect(x, -4, 1, 8);
    path(c, [[-60, -3], [-68, -2], [-70, 0], [-68, 2], [-60, 3]], this.vehicleColor('dark', '#4a604f'), '#b8c79c66');
    c.fillStyle = '#dfe8c288'; c.fillRect(-46, -3, 14, 1);
    for (const side of [-1, 1]) {
      c.save(); c.scale(1, side);
      this.vehicleSurface(c, [[-18, 10], [5, 11], [17, 20], [13, 24], [-18, 23], [-22, 17]], '#334b3c', '#bfca9e99');
      this.vehicleSurface(c, [[-17, 13], [4, 13], [13, 19], [-15, 20]], '#9ba985');
      path(c, [[-15, 20], [13, 20], [11, 23], [-17, 22]], this.vehicleColor('dark', '#61795e'));
      c.fillStyle = '#283d33'; c.fillRect(-16, 15, 36, 4);
      c.fillStyle = this.vehicleColor('dark', '#475f4c'); c.fillRect(-10, 16, 22, 7);
      c.fillStyle = this.vehicleColor('light', '#9aa484'); c.fillRect(4, 19, 19, 3);
      c.fillStyle = '#364b3c'; c.fillRect(10, 18, 3, 5);
      c.restore();
    }
    for (const side of [-1, 1]) {
      c.fillStyle = '#303f32'; c.fillRect(-27, side < 0 ? -8 : 5, 5, 3);
      c.fillStyle = '#b1b797'; c.fillRect(-26, side < 0 ? -7 : 6, 1, 1); c.fillRect(-24, side < 0 ? -7 : 6, 1, 1);
    }
    this.vehicleSurface(c, [[-25, -9], [-17, -15], [12, -14], [30, -7], [35, 0], [28, 9], [11, 14], [-18, 13], [-26, 6]], '#8b9a78', '#c1cba460');
    path(c, [[-24, 0], [-19, 10], [-13, 12], [10, 12], [26, 7], [31, 2]], this.vehicleColor('dark', '#687e62'));
    this.vehicleSurface(c, [[-21, -8], [-11, -11], [4, -10], [4, 10], [-13, 11], [-21, 5]], '#657b61', '#b4c39c55');
    path(c, [[-20, -8], [-12, -11], [3, -10], [5, -4], [-16, -3]], this.vehicleColor('light', '#a4b18b'));
    path(c, [[-19, 2], [4, 3], [2, 9], [-14, 10], [-20, 6]], this.vehicleColor('dark', '#4f6b55'));
    // Layered canopy glass gives the cockpit a distinct forward-facing volume.
    path(c, [[-18, -7], [-10, -10], [2, -9], [7, -5], [-9, -4], [-17, -2]], '#b9d6b477');
    path(c, [[-16, -1], [7, -1], [7, 4], [1, 8], [-11, 8], [-17, 4]], '#18382fbb');
    path(c, [[-13, 0], [4, 0], [2, 3], [-10, 4]], '#7fae9777');
    c.fillStyle = '#d5e8bd99'; c.fillRect(-9, -7, 9, 2); c.fillRect(-13, 5, 7, 1);
    for (const side of [-1, 1]) {
      c.save(); c.scale(1, side);
      this.vehicleSurface(c, [[-26, 7], [-22, 14], [-8, 16], [1, 12], [1, 9], [-5, 7]], '#344c3e', '#bcc99f99');
      this.vehicleSurface(c, [[-23, 8], [-20, 12], [-9, 13], [-4, 10], [-6, 8]], '#9aa987');
      path(c, [[-21, 13], [-9, 14], [-5, 13], [-8, 16], [-20, 15]], this.vehicleColor('dark', '#61795e'));
      c.fillStyle = '#273b31'; c.fillRect(-26, 8, 4, 4);
      c.fillStyle = '#b78053'; c.globalAlpha *= .6; c.fillRect(-27, 9, 2, 2);
      c.restore();
    }
    c.fillStyle = '#435a46'; for (let x = -18; x <= -12; x += 3)c.fillRect(x, 3, 1, 4);
    path(c, [[7, -12], [24, -9], [32, -4], [35, 0], [32, 4], [24, 9], [7, 12], [9, 0]], this.vehicleColor('dark', '#435b4c'), '#b9c9a477');
    // Wraparound windshield: dark tinted panes, bright sky bands, a centre post and glints.
    path(c, [[9, -11], [24, -8], [31, -3], [32, 0], [31, 3], [24, 8], [9, 11], [11, 0]], '#16302c', '#c8e6c466');
    path(c, [[11, -9], [24, -6], [29, -2], [12, -1]], '#2c5e57');
    path(c, [[12, 1], [29, 2], [24, 6], [11, 9]], '#1f453f');
    path(c, [[13, -8], [22, -6], [26, -3], [14, -3]], '#8fd0c088');
    path(c, [[14, -6], [19, -5], [17, -4], [14, -4]], '#e6fff0aa');
    path(c, [[13, 4], [24, 4], [21, 6], [13, 7]], '#6fb3a855');
    c.strokeStyle = this.vehicleColor('light', '#a9bc92'); c.lineWidth = 1.2; c.beginPath(); c.moveTo(11, 0); c.lineTo(32, 0); c.stroke();
    c.fillStyle = '#e9ffe8'; c.fillRect(27, -3, 1, 1); c.fillRect(22, 5, 2, 1);
    c.fillStyle = this.vehicleColor('light', '#b5c096'); c.fillRect(-8, -10, 3, 20); c.fillStyle = this.vehicleColor('dark', '#3c503f'); c.fillRect(-14, -7, 5, 14);
    c.fillStyle = '#d2d7ad'; c.fillRect(4, -12, 1, 2); c.fillRect(4, 10, 1, 2);
    // Small landing rails and armored belly accents improve the grounded silhouette.
    c.strokeStyle = '#263a2f'; c.lineWidth = 2;
    for (const side of [-1, 1]) {
      c.beginPath(); c.moveTo(-14, side * 11); c.lineTo(-11, side * 17); c.lineTo(8, side * 17); c.stroke();
      c.fillStyle = this.vehicleColor('armor', '#718469'); c.fillRect(-9, side < 0 ? -16 : 15, 15, 2);
    }
    c.fillStyle = '#b8c89f'; c.fillRect(-2, -12, 4, 2); c.fillRect(-2, 10, 4, 2);
    c.save(); c.translate(-62, 0); const rotorPhase = reduced ? 0 : Math.abs(Math.sin(t * 42)); ellipse(c, 0, 0, 15 + 4 * rotorPhase, 2 + rotorPhase, '#d8dfb699'); c.save(); c.rotate(reduced ? 0 : Math.sin(t * 42) * .12); ellipse(c, 0, 0, 13 + 3 * rotorPhase, 1, '#aebd9a88'); c.restore();// Two foreshortened blades sweep through the edge-on disc; tips are painted for visibility.
    for (let i = 0; i < 2; i++) { const len = reduced ? 13 : 15 * Math.abs(Math.cos(t * 42 + i * Math.PI / 2)); c.fillStyle = '#eef3d9b0'; c.fillRect(-len, -.6, len * 2, 1.2); c.fillStyle = '#d9a45a'; c.fillRect(-len, -.8, 1.6, 1.6); c.fillRect(len - 1.6, -.8, 1.6, 1.6); }
    c.fillStyle = '#455240'; c.fillRect(-3, -2, 6, 4); ellipse(c, 0, 0, 2.6, 2.6, '#26382d'); ellipse(c, 0, 0, 1.2, 1.2, '#aebb94'); c.restore();
    this.helicopterRotor(c, -5, reduced ? 0 : t * 49);
    if (reduced || Math.sin(t * 5) > 0) ellipse(c, -51, 0, 2, 2, '#f7a26d'); ellipse(c, 1, -19, 1.5, 1.5, '#c1ed95');
    const glow = (x, y, r, color) => { ellipse(c, x, y, r * 4.2, r * 4.2, color + '18'); ellipse(c, x, y, r * 2.8, r * 2.8, color + '33'); ellipse(c, x, y, r * 1.7, r * 1.7, color + '66'); };
    if (!ghost && !reduced && t % 2 < .12) { glow(18, -18, 3, '#ffffff'); glow(18, 18, 3, '#ff5d52'); ellipse(c, 18, -18, 3, 3, '#ffffff'); ellipse(c, 18, 18, 3, 3, '#ff5d52'); }
    if (!ghost && !reduced && t % 1.5 < .12) {
      for (const [x, y, r] of [[-72, 0, 2.5], [-65, -18, 2], [-64, 17, 2]]) { glow(x, y, r, '#ffb35c'); ellipse(c, x, y, r, r, '#ffb35c'); }
    }
    c.restore();
    c.restore();
  }
  helicopterRotor(c, x, angle, scale = 1, blades = 4) {
    const spacing = TAU / blades;
    c.save(); c.translate(x, 0); c.scale(scale, scale); c.rotate(angle);
    ellipse(c, 0, 0, 44, 44, '#dce8ca0e'); ellipse(c, 0, 0, 30, 30, '#dce8ca0c');
    c.strokeStyle = '#e7eed92c'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 45, 0, TAU); c.stroke();
    c.strokeStyle = '#dce8ca55'; c.lineWidth = 3; c.beginPath();
    for (let i = 0; i < blades; i++) { const a = i * spacing + .1; c.moveTo(42 * Math.cos(a), 42 * Math.sin(a)); c.arc(0, 0, 42, a, a + .55); }
    c.stroke();
    for (let i = 0; i < blades; i++) {
      c.rotate(spacing);
      path(c, [[0, -2], [46, -3], [44, 0], [0, 2]], '#e2e7cc99');
      path(c, [[6, -3.5], [16, -3], [16, 3], [6, 3.5]], '#4f6350');
      c.fillStyle = '#d9a45a'; c.fillRect(39, -2.8, 6, 3);
      c.fillStyle = '#f3f1d8'; c.fillRect(33, -2.7, 3, 2.5);
    }
    ellipse(c, 0, 0, 7.5, 7.5, '#1d3027');
    for (let i = 0; i < blades; i++) { const a = (i + .5) * spacing; ellipse(c, 5.6 * Math.cos(a), 5.6 * Math.sin(a), 1, 1, '#a9b58f'); }
    ellipse(c, 0, 0, 6, 6, '#233a30'); ellipse(c, 0, 0, 4, 4, '#60765a'); ellipse(c, -1, -1, 2, 2, '#d2dbb2');
    c.restore();
  }
  penthesilea(c, e, t, reduced) {
    const { gunX, gunY, barrel, turbineRadius } = PENTHESILEA;
    const crash = e.jetCrash, deploy = crash?.airframe?.deploy || 0;
    const wreck = e.wreck || e.jetCrash?.progress > .7, live = !wreck && e.health > 0;
    const motion = live && !reduced && this.settings.effects;
    const dark = '#141e22', steel = wreck ? '#505354' : '#a9b6b1';
    const plate = wreck ? '#3e3936' : '#536562', rim = wreck ? '#655d54' : '#93a396';
    const stripe = wreck ? '#644732' : '#dfa245';
    const bolt = (x,y) => {
      ellipse(c,x,y,1.35,1.35,dark);
      ellipse(c,x-.18,y-.25,.78,.78,steel);
    };
    const cowling = c.createLinearGradient(-12,-12,12,12);
    cowling.addColorStop(0,steel); cowling.addColorStop(.3,rim);
    cowling.addColorStop(.55,plate); cowling.addColorStop(.95,dark);
    const intake = c.createRadialGradient(0,0,2,0,0,12);
    intake.addColorStop(0,'#47565b'); intake.addColorStop(.72,'#19252c'); intake.addColorStop(1,'#080f14');
    c.save(); c.lineWidth = 1;
    if (!e.wreck) {
      const height = 1 - (crash?.progress ?? 0) + (motion ? Math.sin(t*2+e.seed)*.055 : 0);
      c.save(); c.rotate(-e.angle); c.translate(14 * height, 21 * height); c.rotate(e.angle);
      c.globalAlpha *= .3*(1-clamp(deploy*2.2,0,1)); c.fillStyle = '#0b161c'; c.beginPath();
      c.ellipse(0,0,43,25,0,0,TAU);
      for (const side of [-1,1]) {
        c.moveTo(-28,side*8); c.lineTo(-52,side*24); c.lineTo(-24,side*18); c.closePath();
      }
      for (const {x,y,releaseAt} of e.turbines) {
        if (crash && crash.age >= releaseAt) continue;
        c.save(); c.translate(x*.46,0); c.rotate(Math.atan2(y,x*.54));
        c.rect(0,-6,Math.hypot(x*.54,y),12); c.restore();
        c.moveTo(x+16,y); c.arc(x,y,16,0,TAU);
      }
      for (const mount of e.mounts) {
        c.save(); c.translate(gunX,mount.side*gunY); c.rotate(mount.angle-e.angle);
        c.rect(0,-3,barrel,6); c.restore();
      }
      c.fill();
      c.restore();
    }
    for (const [index, turbine] of e.turbines.entries()) {
      const { x, y, disabled } = turbine, side = Math.sign(y);
      const active = live && !disabled, root = x * .46;
      const power = active && turbine.shielded ? (turbine.switching?'#ffda83':'#80f5ff') : '#344546';
      const length = Math.hypot(x-root,y-side*13);
      const fall = crash ? clamp((crash.age-turbine.releaseAt)/1.35,0,1) : 0;
      if (fall >= 1) continue;
      c.save();
      if (fall) {
        c.globalAlpha *= 1-fall;
        if (!reduced) {
          c.translate(x*fall*1.6,y*fall*1.6);
          c.rotate(side*fall*1.3);
          c.scale(1-fall*.55,1-fall*.55);
        }
      }
      c.save(); c.translate(root,side*13); c.rotate(Math.atan2(y-side*13,x-root));
      path(c,[[0,-9],[length,-5],[length,5],[0,9]],plate,dark);
      c.fillStyle = dark; c.fillRect(4,-4,length-7,8);
      for (const edge of [-1,1]) {
        c.fillStyle = steel; c.fillRect(5,edge*3-1,length-8,2);
        c.fillStyle = rim; c.fillRect(1,edge*6-.6,16,1.2);
      }
      const joint = length-16;
      c.fillStyle = power; c.fillRect(5,-1,joint-5,2);
      for (let i=17;i<length-21;i+=4) {
        c.fillStyle=dark; c.fillRect(i,-4,1.7,8);
        c.fillStyle=rim; c.fillRect(i,-4,.65,8);
      }
      c.beginPath(); c.moveTo(8,-5);
      c.bezierCurveTo(15,-12,joint-5,-5,joint,-4);
      c.strokeStyle=dark; c.lineWidth=2.6; c.stroke();
      c.strokeStyle=disabled?plate:'#bf8051'; c.lineWidth=1; c.stroke();
      const sleeve = 17 + (motion ? side*e.bank*2 : 0);
      c.fillStyle=dark; c.fillRect(9,4,joint-9,4);
      c.fillStyle=steel; c.fillRect(10,5,joint-10,1.5);
      c.fillStyle=plate; c.fillRect(9,4,sleeve-9,3);
      c.fillStyle=stripe; c.fillRect(sleeve-2,4,2,3);
      path(c,[[0,-9],[9,-8],[14,-4],[14,4],[9,8],[0,9]],plate,dark);
      bolt(9,-4); bolt(9,4);
      c.fillStyle = stripe; c.fillRect(12,-6,3,12);
      ellipse(c,length-16,0,6,6,dark); ellipse(c,length-16,0,4,4,rim);
      ellipse(c,joint,0,2.7,2.7,dark);
      ellipse(c,joint,0,1.8,1.8,power);
      c.restore();
      c.save(); c.translate(x,y);
      const load = active ? Math.max(0,side*e.imbalance) : 0;
      const tilt = motion && active ? e.pitch*.34 + side*e.bank*.24 + Math.sin(t*3+index)*.045 + load*.1 : 0;
      if (active) {
        const thrust = motion ? clamp(e.boost/1.35 + load*.3 + Math.abs(e.pitch)*.25,0,1) : 0;
        const heat = 21 + thrust*11 + Math.abs(tilt)*10 + (motion ? Math.sin(t*23+index)*1.2 : 0);
        const glow = c.createRadialGradient(-tilt*18,0,7,-tilt*18,0,heat);
        glow.addColorStop(0,'#fff2bb'); glow.addColorStop(.45,'#ff963caa'); glow.addColorStop(1,'#ed642000');
        ellipse(c,-tilt*18,0,heat,heat,glow);
        if (thrust > .1) {
          c.save(); c.globalAlpha *= thrust*.7; c.globalCompositeOperation='lighter';
          c.translate(-e.pitch*13,-e.bank*13);
          c.drawImage(this.playerGlowTexture(),-heat,-heat,heat*2,heat*2);
          c.restore();
        }
      }
      c.rotate(tilt); c.scale(1-Math.abs(tilt)*.34,1);
      ellipse(c,0,0,turbineRadius+1,turbineRadius+1,dark);
      ellipse(c,0,0,15,15,disabled?'#553e32':cowling);
      ellipse(c,0,0,12.4,12.4,active?steel:dark);
      ellipse(c,0,0,11.5,11.5,intake);
      c.save();
      if (motion && active) c.rotate(side*t*9+index);
      for (let blade=0;blade<12;blade++) {
        c.rotate(TAU/12);
        path(c,[[2,0],[7,-2.4],[10,-2.7],[10.6,.4],[6,.2],[4,1]],active?rim:'#423d37');
        if(active)path(c,[[4,-.6],[10,-2.7],[10,-1.7]],'#d8e5de');
      }
      c.restore();
      ellipse(c,0,0,4,4,dark); ellipse(c,-.5,-.5,2.8,2.8,active?steel:'#291d19');
      ellipse(c,0,0,1.4,1.4,plate);
      for(const x of [-10,10])for(const y of [-9,9])bolt(x,y);
      c.lineWidth=2;
      for (const angle of [0,Math.PI]) {
        c.beginPath(); c.arc(0,0,14,angle-.28,angle+.28); c.strokeStyle=stripe; c.stroke();
        for (const offset of [-.12,.12]) {
          c.beginPath(); c.arc(0,0,14,angle+offset-.04,angle+offset+.04); c.strokeStyle=dark; c.stroke();
        }
        c.beginPath(); c.arc(0,0,12.5,angle+.48,angle+1.18);
        c.strokeStyle=disabled?'#301e19':'#9d624b'; c.lineWidth=1; c.stroke();
        c.lineWidth=2;
      }
      if (active && turbine.damage) {
        c.strokeStyle='#ff6336'; c.beginPath(); c.arc(0,0,15,0,TAU*turbine.damage/(e.maxHealth*PENTHESILEA.turbineHealth)); c.stroke();
      }
      if (active) {
        const light=side<0?'#ff615a':'#8afbc6';
        if(motion && (t+index*.07)%1.5<.13)ellipse(c,0,side*14,4,4,light+'66');
        ellipse(c,0,side*14,1.6,1.2,light);
      } else if (!wreck) {
        c.rotate(index*2.3);
        path(c,[[-12,5],[-4,-9],[2,-3],[9,-10],[5,4],[0,11]],'#211c1b','#8d4832');
        path(c,[[-8,4],[-2,-3],[1,2],[5,-4],[1,6]],'#ba461e');
        if(motion){
          const flame=12+Math.sin(t*17+index)*3+Math.sin(t*29-index)*2;
          c.drawImage(this.wreckFlameTexture(),-flame,-flame,flame*2,flame*2);
        }
      }
      c.restore();
      if (active && turbine.shielded) {
        c.save(); c.translate(x,y);
        const radius = PENTHESILEA.shieldRadius;
        const warning = turbine.switching && (!motion || Math.sin(t*18)>0);
        const field = c.createRadialGradient(0,0,6,0,0,radius);
        field.addColorStop(0,'#55defb08'); field.addColorStop(.8,'#55defb33');
        field.addColorStop(1,warning?'#ffd38b99':'#78efffaa');
        ellipse(c,0,0,radius,radius,field);
        c.strokeStyle=warning?'#ffe49a':'#8df6ff';
        c.lineWidth=turbine.flash?3:1.6;
        c.beginPath();c.arc(0,0,radius,0,TAU);c.stroke();
        if (motion && turbine.flash>0) {
          const strength=turbine.flash/.14, arc=1.5-strength*1.3;
          c.rotate(turbine.hitAngle); c.globalAlpha*=strength;
          c.strokeStyle='#efffff'; c.lineWidth=3;
          c.beginPath(); c.arc(0,0,radius,-arc,arc); c.stroke();
          c.lineWidth=1.5;
          c.beginPath(); c.arc(radius,0,2+(1-strength)*18,Math.PI-.95,Math.PI+.95); c.stroke();
        }
        c.restore();
      }
      c.restore();
    }
    c.globalAlpha *= 1-clamp(deploy*2.2,0,1);
    for(const side of [-1,1]){
      c.save();c.scale(1,side);
      path(c,[[-27,8],[-45,12],[-52,24],[-43,23],[-22,18]],plate,dark);
      path(c,[[-44,13],[-49,22],[-46,22],[-41,13]],stripe);
      path(c,[[-44,12],[-29,8],[-30,10],[-44,14]],steel);
      c.restore();
    }
    const hull = [[-39,-12],[-23,-24],[15,-23],[36,-13],[43,0],[36,13],[15,23],[-23,24],[-39,12]];
    this.vehicleSurface(c,hull,plate,dark,wreck);
    path(c,hull,this.tankShade(c));
    for (const side of [-1,1]) {
      c.save(); c.scale(1,side);
      if (!reduced) { c.translate(0,deploy*85); c.rotate(deploy*.8); }
      path(c,[[-35,11],[-21,22],[14,21],[21,16],[8,8],[-25,7]],rim,dark);
      for (const x of [-20,7]) {
        c.fillStyle=dark; c.fillRect(x,8,3,14);
        c.fillStyle=steel; c.fillRect(x+1,9,1,12);
        bolt(x+1.5,20);
      }
      c.fillStyle=dark; c.fillRect(-20,8,28,11);
      for (let i=0;i<3;i++) {
        const x=-15+i*9;
        ellipse(c,x,13,4,4,'#090f12');
        if(live && (e.bursts===3 ? i*2+(side>0?1:0)>=e.round : e.bay===0)){
          ellipse(c,x,13,3,3,steel); ellipse(c,x,13,2,2,'#9b3929');
          ellipse(c,x-.5,12.5,.9,.9,'#ffdb93');
        }
      }
      c.save(); c.translate(0,live?e.bay*8:0);
      path(c,[[-21,8],[7,8],[11,13],[6,18],[-19,18]],plate,dark);
      c.fillStyle=rim;c.fillRect(-19,9,24,1);
      for(let x=-14;x<1;x+=5)path(c,[[x,11],[x+3,11],[x+1,15],[x-2,15]],stripe);
      if (live && e.bay>.6) {
        c.save(); c.translate(0,13); c.scale(1,side);
        c.font='bold 4px monospace'; c.textAlign='center'; c.textBaseline='middle';
        for (let i=0;i<3;i++) {
          const x=-14+i*8;
          c.fillStyle=dark; c.fillRect(x-2.5,-2.5,5,5);
          c.fillStyle='#ede4c9'; c.fillText(String(i*2+(side>0?2:1)),x,0);
        }
        c.restore();
      }
      bolt(-18,13);bolt(5,13);c.restore();
      path(c,[[-38,2],[-20,2],[-24,12],[-36,10]],dark);
      path(c,[[-38,1],[-23,1],[-19,5],[-23,6],[-26,3],[-37,3]],plate,dark);
      c.fillStyle=steel; c.fillRect(-36,1,8,.7);
      bolt(-24,3);
      for(let i=0;i<5;i++){
        const x=-35+i*3;
        path(c,[[x,3],[x+1.7,3],[x,9],[x-1.7,9]],rim);
      }
      c.restore();
    }
    for (const turbine of e.turbines) {
      const {x,y,releaseAt} = turbine, side = Math.sign(y);
      const open = crash ? clamp((crash.age-releaseAt+.26)/.26,0,1) : 0;
      c.save(); c.translate(x*.46,side*13); c.rotate(Math.atan2(y-side*13,x*.54));
      c.translate(10,0);
      c.fillStyle=dark; c.fillRect(-4,-6,9,12);
      c.fillStyle=open ? '#ff743b' : live ? '#a8e5c1' : plate; c.fillRect(-2,-1,6,2);
      for (const edge of [-1,1]) {
        c.save(); c.scale(1,edge); c.translate(-3,5); c.rotate(open*1.2);
        path(c,[[-2,-2],[5,-2],[7,-4],[9,-4],[9,1],[0,2]],plate,dark);
        c.fillStyle=steel; c.fillRect(0,-1.6,5,.7);
        c.fillStyle=stripe; c.fillRect(6,-2,2,3);
        bolt(0,0); c.restore();
      }
      c.restore();
    }
    path(c,[[-16,-8],[19,-10],[40,0],[19,10],[-16,8],[-22,0]],plate,dark);
    path(c,[[-16,-7],[19,-9],[34,-2],[18,-6],[-15,-5]],rim);
    path(c,[[-16,7],[19,9],[34,2],[18,6],[-15,5]],dark);
    for(const y of [-4,4]){
      bolt(-14,y);bolt(15,y);
      c.fillStyle=live?'#ffab47':dark;c.fillRect(18,y-1,4,2);
    }
    ellipse(c,0,0,11,11,dark); ellipse(c,0,0,9,9,cowling);
    ellipse(c,0,0,7,7,intake);
    c.save(); if(motion)c.rotate(t*1.7);
    c.fillStyle=dark;c.fillRect(-9,-3,18,6);c.fillStyle=steel;c.fillRect(-8,-2,16,1);
    c.fillStyle=live?'#92e9da':plate;c.fillRect(-6,1,12,1);c.restore();
    path(c,[[19,-7],[29,-5],[34,-2],[34,2],[29,5],[19,7],[22,0]],'#172e33','#c48772');
    path(c,[[22,0],[34,-.5],[34,.5],[22,1]],rim);
    c.fillStyle='#75aca9'; c.fillRect(24,-4,6,1); c.fillRect(24,3,6,1);
    c.save(); c.translate(31,-7); c.rotate(.42);
    path(c,[[-4,-2],[3,-2],[4,0],[3,2],[-4,2]],plate,dark);
    bolt(-2.5,0);
    ellipse(c,1,0,2.2,2.2,dark);
    ellipse(c,1,0,1.6,1.6,wreck?'#342c2a':'#882a24');
    // The beacon keeps its own cadence through the platform breakup.
    if (!wreck) {
      const phase = (t + e.seed) % 1.35;
      const pulse = reduced ? .45 : Math.max(0,1-phase/.12)**2;
      if (pulse > 0) {
        c.globalAlpha *= pulse;
        if (this.settings.effects) {
          const glow = c.createRadialGradient(1,0,1,1,0,14);
          glow.addColorStop(0,'#ff795aff'); glow.addColorStop(.35,'#ff30228c'); glow.addColorStop(1,'#ff201000');
          c.globalCompositeOperation='lighter';
          ellipse(c,1,0,14,14,glow);
        }
        ellipse(c,1,0,1.6,1.6,'#fff1df');
      }
    }
    c.restore();
    for(const mount of e.mounts){
      if(motion && mount.ignition>0){
        c.save(); c.translate(-15+mount.tube*9,mount.side*13);
        c.rotate(mount.side*.55); c.translate(-30,0);
        this.launcherIgnition(c,mount.ignition); c.restore();
      }
      c.save();c.translate(gunX,mount.side*gunY);c.rotate(mount.angle-e.angle);
      const recoil=motion ? 3*(mount.flash/WEAPON_MUZZLE_TIME)**2 : 0;
      c.save();c.translate(-recoil,0);
      c.fillStyle=dark;c.fillRect(0,-2.6,barrel,5.2);
      c.fillStyle=steel;c.fillRect(5,-1.8,barrel-7,1.4);
      for(const x of [9,12,barrel-3]){c.fillStyle=plate;c.fillRect(x,-3,2,6);}
      if(live && mount.heat>.1){
        c.save(); c.globalAlpha*=mount.heat;
        c.fillStyle='#ff9051'; c.fillRect(8,-1,barrel-8,2);
        if(motion && mount.heat>.65)
          this.smoke(c,{x:barrel+3,y:0,size:5,life:.5,maxLife:1,exhaust:true,smokeVariant:1},.35);
        c.restore();
      }
      if(live && mount.flash>0){
        if(motion){
          c.save(); c.translate(barrel,0); c.scale(.65,.65);
          this.muzzleEffect(c,mount.flash,0,16,.065,true); c.restore();
        }
        else path(c,[[barrel,-3],[barrel+11,0],[barrel,3]],'#fff4bb','#ff9c44');
      }
      c.restore();
      ellipse(c,0,0,8,8,dark);ellipse(c,0,0,6.5,6.5,cowling);
      path(c,[[-6,-3],[3,-5],[7,-3],[7,3],[3,5],[-6,3]],plate,dark);
      c.fillStyle=rim;c.fillRect(-4,-3,8,1);bolt(-2,0);
      c.restore();
    }
    c.restore();
  }
  separationFumes(c, e, frame, reduced) {
    const density = clamp((e.jetCrash.age - PENTHESILEA.rotorStart + .45) / .45, 0, 1);
    if (!density) return;
    const wash = frame.deploy ** 2;
    c.save(); c.translate(e.x, e.y); c.rotate(e.angle);
    c.scale(frame.movingVehicle.scale, frame.movingVehicle.scale);
    c.globalAlpha *= density * (1 - wash);
    for (let i = 0; i < 12; i++) {
      const angle = i * TAU / 12 + (reduced ? 0 : wash * .8);
      const spread = reduced ? 0 : wash * (90 + i % 3 * 16);
      this.smoke(c, {
        x: -16 + Math.cos(angle) * (43 + spread), y: Math.sin(angle) * (13 + spread),
        size: 40 + i % 3 * 6, life: .8 - wash * .45, maxLife: 1,
        jetSmoke: i % 3 ? 'otreraDark' : 'jetGray', smokeVariant: i
      });
    }
    c.restore();
  }
  otrera(c, e, t, reduced) {
    const bank = reduced ? 0 : e.bank || 0, pitch = reduced ? 0 : e.pitch || 0;
    const descent = e.jetCrash?.progress ?? 0;
    const canCache = typeof (this.canvas.ownerDocument || (typeof document !== 'undefined' ? document : null))?.createElement === 'function';
    const hull = [[-70, -5], [-62, -10], [14, -10], [29, -7], [36, -3], [36, 3], [29, 7], [14, 10], [-62, 10], [-70, 5]];
    const deploy = e.deploy ?? 1, rotorHubs = [-52, 16], rotorScale = 1.1*deploy;
    c.save(); c.translate(11 * (1 - descent), 16 * (1 - descent)); c.rotate(e.angle);
    path(c, hull, '#0b170c4d');
    for (const x of rotorHubs) ellipse(c, x, 0, 29 * rotorScale, 15 * rotorScale, '#0b170c24');
    c.restore();

    c.save(); c.rotate(e.turret);
    c.save(); c.translate(OTRERA.rackShift, 0);
    for (const [rack, side] of OTRERA.rackSides.entries()) {
      this.basicRocketPod(c, side, POWERUPS.basicRockets.offset, e.otreraRack[rack]);
    }
    if (e.launchIgnition > 0 && canCache) {
      c.save(); c.translate(POWERUPS.basicRockets.forward - 30, e.rocketTubeOffset);
      this.launcherIgnition(c, e.launchIgnition, reduced); c.restore();
    }
    c.restore();
    c.fillStyle = this.vehicleColor('dark', '#432c3c'); c.fillRect(18, -4, 13, 8);
    c.fillStyle = '#bd9a85'; c.fillRect(29, -1.5, 12, 3);
    if (e.cannonHeat > .1 && !e.jetCrash) {
      c.save(); c.globalAlpha *= e.cannonHeat * .85;
      c.fillStyle = e.cannonOverheated ? '#ff8052' : '#e78955'; c.fillRect(29, -1.5, 12, 3);
      c.restore();
      if (e.cannonOverheated && !reduced && this.settings.effects && canCache)
        this.smoke(c, { x: 43, y: 0, size: 5, life: .5, maxLife: 1, exhaust: true, smokeVariant: 2 }, e.cannonHeat * .35);
    }
    if (!reduced && canCache) {
      c.save(); c.translate(20, 0); c.scale(.5, .5); this.playerMuzzle(c, e); c.restore();
    }
    c.restore();

    c.save(); c.rotate(e.angle); c.translate(pitch * 18, bank * 18); c.rotate(bank * .35);
    c.scale(1 - Math.abs(pitch) * .3, 1 - Math.abs(bank) * .45);
    for (const side of [-1, 1]) {
      c.save(); c.scale(1, side);
      this.vehicleSurface(c, [[-58, 7], [-51, 15], [-28, 15], [-22, 8]], '#432c3c', '#a6a18b88');
      this.vehicleSurface(c, [[-13, 8], [-8, 17], [6, 17], [10, 8]], '#53343e', '#a6a18b88');
      c.restore();
    }
    this.vehicleSurface(c, hull, '#75454a', this.vehicleColor('light', '#c48772'));
    path(c, [[-68, 0], [16, 1], [29, 3], [34, 3], [28, 7], [12, 9], [-61, 9], [-68, 5]], '#151b2840');
    path(c, [[-38, -7], [3, -7], [9, -4], [-35, -4]], '#e6d9bb38');
    path(c, [[19, -7], [29, -5], [34, -2], [34, 2], [29, 5], [19, 7], [22, 0]], '#172e33', '#c48772');
    c.fillStyle = '#75aca9'; c.fillRect(24, -4, 6, 1); c.fillRect(24, 3, 6, 1);
    c.strokeStyle = '#c48772'; c.beginPath(); c.moveTo(22, 0); c.lineTo(34, 0); c.stroke();
    c.fillStyle = '#e0b286'; c.fillRect(-21, -8, 11, 2); c.fillRect(-21, 6, 11, 2);

    if (e.unrestricted) {
      for (const side of [-1,1]) for (const x of [-24,0,17]) {
        ellipse(c,x,side*9,4,2.5,'#241c20');
        ellipse(c,x,side*9,1.5,1.2,'#b07a50');
      }
      if (e.noseShield && !e.jetCrash) {
        c.lineWidth=e.shieldFlash?4:2;c.strokeStyle=e.shieldFlash?'#efffff':'#82efff';
        c.beginPath();c.arc(0,0,39,-.77,.77);c.stroke();
      }
    }
    const rotorTime = e.jetCrash ? t - e.jetCrash.age * descent * .35 : deploy < 1 ? deploy*deploy : t;
    for (const [i, x] of rotorHubs.entries()) {
      ellipse(c, x, 0, 9, 8, '#432c3c');
      this.helicopterRotor(c, x, (reduced ? .3 : rotorTime * 43) * (i ? -1 : 1), rotorScale * 33 / 46, 3);
    }
    c.restore();
  }
  artillerySupports(c, e, char) {
    const extension = clamp(e.supportLegs || 0, 0, 1);
    for (const x of [-17, 17]) for (const side of [-1, 1]) {
      const footX = x + Math.sign(x) * extension * 10, footY = side * (18 + extension * 16);
      c.strokeStyle = char ? '#252d25' : '#354532'; c.lineWidth = 8;
      c.beginPath(); c.moveTo(x, side * 12); c.lineTo(footX, footY); c.stroke();
      c.strokeStyle = char ? '#565b4a' : '#b2ad83'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, side * 14); c.lineTo(footX, footY); c.stroke();
      c.fillStyle = char ? '#30392f' : '#58684d'; c.fillRect(footX - 6, footY - 4, 12, 8);
      c.fillStyle = char ? '#565b4a' : '#a6aa81'; c.fillRect(footX - 5, footY - 4, 10, 1);
      ellipse(c, x, side * 13, 3, 3, char ? '#30392f' : '#7c8966');
    }
  }
  artilleryHull(c, char) {
    const armor = this.vehicleColor('armor', char ? '#354033' : '#596b50', char), dark = this.vehicleColor('dark', char ? '#252e24' : '#354a35', char), light = this.vehicleColor('light', char ? '#555e4b' : '#96a27b', char);
    const hull = [[-32, -12], [-26, -16], [23, -16], [31, -10], [31, 10], [23, 16], [-26, 16], [-32, 12]];
    this.vehicleSurface(c, hull, armor, '#1d2a2088', char); path(c, hull, this.tankShade(c));
    c.fillStyle = dark; c.fillRect(-29, -10, 11, 20); c.fillRect(13, -11, 14, 22);
    c.fillStyle = light; for (let y = -8; y <= 8; y += 4)c.fillRect(16, y, 9, 1);
    for (const side of [-1, 1]) {
      const y = side < 0 ? -15 : 8;
      c.fillStyle = dark; c.fillRect(-28, y, 14, 7);
      c.fillStyle = armor; c.fillRect(-27, y + 1, 12, 5);
      c.fillStyle = light; c.fillRect(-25, y + 1, 2, 5); c.fillRect(-18, y + 1, 2, 5);
      c.fillStyle = char ? '#545747' : '#ce8e59'; c.fillRect(3, side < 0 ? -16 : 13, 7, 3);
    }
    c.fillStyle = light; c.fillRect(-13, -14, 24, 2);
    c.strokeStyle = dark; c.lineWidth = 1; c.strokeRect(-12, -11, 20, 22);
  }
  artilleryTurret(c, e, char) {
    c.save(); c.rotate((e.turret ?? e.angle) - e.angle);
    const armor = this.vehicleColor('armor', char ? '#414a39' : '#7f8b65', char), dark = this.vehicleColor('dark', char ? '#252e24' : '#394b35', char), light = this.vehicleColor('light', char ? '#606651' : '#b3b48b', char);
    const housing = [[-14, -12], [7, -12], [15, -7], [15, 7], [7, 12], [-14, 12], [-17, 8], [-17, -8]];
    this.vehicleSurface(c, housing, armor, '#1d2a2088', char); path(c, housing, this.tankShade(c));
    c.fillStyle = dark; c.fillRect(-15, -8, 6, 16); c.fillRect(-7, -10, 10, 3);
    c.fillStyle = light; c.fillRect(-11, -12, 16, 2);
    ellipse(c, -5, 2, 4, 4, dark); ellipse(c, -5, 2, 2.5, 2.5, light);
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const life = !e.wreck && !char && e.health > 0 ? e.weaponMuzzle || 0 : 0, tip = ARTILLERY.barrelTip;
    c.save(); c.translate(reduced ? 0 : -5 * clamp(life / WEAPON_MUZZLE_TIME, 0, 1), 0);
    c.fillStyle = dark; c.fillRect(8, -4, 14, 8);
    path(c, [[16, -3], [27, -3], [tip - 7, -1.5], [tip, -1.5], [tip, 1.5], [tip - 7, 1.5], [27, 3], [16, 3]], armor, dark);
    c.fillStyle = light; c.fillRect(21, -2.5, 17, 1); c.fillRect(tip - 7, -3, 7, 1);
    c.fillStyle = dark; c.fillRect(tip - 7, -3, 7, 6);
    c.fillStyle = light; c.fillRect(tip - 6, -3, 5, 1);
    c.fillStyle = '#17231a'; c.fillRect(tip - 5, -3, 2, 1); c.fillRect(tip - 5, 2, 2, 1); c.fillRect(tip - 1, -1.5, 1, 3);
    if (life && !reduced) this.muzzleEffect(c, life, tip, 18, .075);
    c.restore(); c.restore();
  }
  spotlightTexture() {
    if (!this.spotlightBeam) {
      const canvas = (this.canvas.ownerDocument || document).createElement('canvas'); canvas.width = 256; canvas.height = 128;
      const pc = canvas.getContext('2d');
      for (let x = 0; x < canvas.width; x++) {
        const progress = (x + .5) / canvas.width, halfWidth = 2 + progress * 58;
        const gradient = pc.createLinearGradient(0, 64 - halfWidth, 0, 64 + halfWidth);
        gradient.addColorStop(0, '#fff5c400'); gradient.addColorStop(.2, '#fff5c460');
        gradient.addColorStop(.5, '#fffbe0'); gradient.addColorStop(.8, '#fff5c460'); gradient.addColorStop(1, '#fff5c400');
        pc.globalAlpha = clamp(progress / .08, 0, 1) * Math.pow(clamp((1 - progress) / .3, 0, 1), 2);
        pc.fillStyle = gradient; pc.fillRect(x, 64 - halfWidth, 1, halfWidth * 2);
      }
      this.spotlightBeam = canvas;
    }
    return this.spotlightBeam;
  }
  commanderSpotlight(c, e, target) {
    if (!e.specialBoss || e.wreck || e.health <= 0 || target.health <= 0) return;
    const turret = e.turret ?? e.angle, scale = COMMANDER.scale;
    const x = e.x + Math.cos(turret) * 14 * scale + Math.sin(turret) * 20 * scale, y = e.y + Math.sin(turret) * 14 * scale - Math.cos(turret) * 20 * scale;
    const dx = target.x - x, dy = target.y - y, length = Math.hypot(dx, dy);
    if (length < 1) return;
    const night = this.env?.time === 'night', reach = length + Math.min(140, Math.max(50, length * .18)), width = Math.min(85, reach * .09), beam = this.spotlightTexture();
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const flicker = !reduced && e.spotlightFlicker > 0 ? .3 + .7 * Math.pow(Math.cos((1 - e.spotlightFlicker / COMMANDER.spotlightFlickerTime) * Math.PI * 2), 2) : 1;
    c.save(); c.translate(x, y); c.rotate(Math.atan2(dy, dx));
    if (this.settings.effects) {
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (night ? .07 : .025) * flicker;
      c.drawImage(beam, 0, -width * 1.2, reach, width * 2.4); c.restore();
    }
    c.globalAlpha = (night ? .25 : .1) * flicker; c.drawImage(beam, 0, -width, reach, width * 2);
    c.globalAlpha = (night ? .36 : .16) * flicker;
    const pool = c.createRadialGradient(length, 0, 0, length, 0, 32); pool.addColorStop(0, '#fff5c4'); pool.addColorStop(1, '#fff5c400');
    c.fillStyle = pool; c.fillRect(length - 32, -32, 64, 64); c.restore();
  }
  commanderHull(c, e, char, t) {
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const live = !e.wreck && !char && e.health > 0;
    c.fillStyle = '#14231655'; c.fillRect(-57, -43, 124, 96);
    for (const x of [-33, 33]) {
      c.save(); c.translate(x, 0); this.tankTracks(c, e, true, char, { left: -30, right: 27, outer: 47, inner: 33 }); c.restore();
    }
    this.vehicleSurface(c, [[-61, -28], [-53, -34], [49, -34], [59, -25], [61, 25], [49, 34], [-53, 34], [-61, 28]], char ? '#30392f' : '#59664c', '#19261d', char);
    for (const x of [-30, 30]) for (const y of [-17, 17]) {
      c.save(); c.translate(x, y); this.goliathHull(c, char); c.restore();
    }
    for (const side of [-1, 1]) {
      const y = side * COMMANDER.exhaustOffset;
      c.fillStyle = char ? '#30392f' : '#4c5946'; c.fillRect(COMMANDER.exhaustForward, y - 3, 9, 6);
      ellipse(c, COMMANDER.exhaustForward, y, 2, 3, '#131b14');
    }
    c.fillStyle = this.vehicleColor('dark', char ? '#262e26' : '#414e3a', char); c.fillRect(-5, -33, 10, 66); c.fillRect(-55, -3, 108, 6);
    c.fillStyle = char ? '#565b4a' : '#aaa078';
    for (const x of [-48, -12, 12, 48]) for (const y of [-29, 29]) c.fillRect(x, y, 3, 2);
    c.strokeStyle = char ? '#626451' : '#c5b78899'; c.lineWidth = 1;
    for (const side of [-1, 1]) {
      c.beginPath(); c.moveTo(-48, side * 25); c.lineTo(-61, side * 52); c.stroke();
      ellipse(c, -61, side * 52, 1.5, 1.5, char ? '#565b4a' : '#e2c482');
      ellipse(c, -48, side * 25, 4, 4, '#28332a');
      if (live) {
        const intensity = reduced ? .6 : .25 + .75 * Math.pow((1 + Math.sin(t * Math.PI + (side > 0 ? Math.PI : 0))) / 2, 4);
        c.save(); c.globalAlpha = intensity;
        if (this.settings.effects) ellipse(c, -48, side * 25, 7, 7, '#ffb34740');
        ellipse(c, -48, side * 25, 2.5, 2.5, '#ffc46b'); c.restore();
      }
    }
  }
  commanderTurret(c, e, char) {
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const live = !e.wreck && !char && e.health > 0;
    c.save(); c.rotate((e.turret ?? e.angle) - e.angle);
    this.vehicleSurface(c, [[-23, -17], [-12, -23], [19, -21], [29, -12], [29, 12], [19, 21], [-12, 23], [-23, 17]], char ? '#4b503d' : '#a49f75', '#202b20', char);
    path(c, [[-23, -17], [-12, -23], [19, -21], [29, -12], [29, 12], [19, 21], [-12, 23], [-23, 17]], this.tankShade(c));
    const muzzle = live ? e.commanderMuzzle : null;
    const charge = live && (e.phase === 'shells' || e.phase === 'advance') ? clamp(1 - e.cooldown / .45, 0, 1) : 0;
    for (let barrel = 0; barrel < 2; barrel++) {
      const life = muzzle && !muzzle.cannon && muzzle.barrel === barrel ? muzzle.life : 0;
      const tip = COMMANDER.shellBarrelTip;
      c.save(); c.translate(reduced ? 0 : -5 * clamp(life / WEAPON_MUZZLE_TIME, 0, 1), barrel ? 9 : -9);
      path(c, [[15, -4], [31, -4], [tip - 9, -2], [tip, -2], [tip, 2], [tip - 9, 2], [31, 4], [15, 4]], char ? '#363d30' : '#b5ac7b', '#28362a');
      path(c, [[19, -4], [31, -4], [tip - 9, -2], [tip - 2, -2], [tip - 9, -1], [31, -2]], char ? '#666959' : '#d0c799');
      path(c, [[31, 2], [tip - 9, 1], [tip, 1], [tip, 2], [tip - 9, 2], [31, 4]], char ? '#283128' : '#6a7150');
      c.fillStyle = char ? '#30392f' : '#647153'; c.fillRect(15, -5, 12, 10); c.fillRect(36, -3.7, 2, 7.4);
      c.fillStyle = char ? '#363d30' : '#7e8967'; c.fillRect(tip - 7, -3, 7, 6);
      c.fillStyle = '#18251c'; c.fillRect(tip - 1.3, -1.5, 1.3, 3); c.fillRect(tip - 6, -3, 3, .8); c.fillRect(tip - 6, 2.2, 3, .8);
      if (charge > 0) { c.save(); c.globalAlpha = charge * .55; ellipse(c, tip, 0, 5, 4, '#ffb46b'); c.restore(); }
      if (life && !reduced) this.muzzleEffect(c, life, tip, 17, .075, true);
      c.restore();
    }
    ellipse(c, -5, 0, 10, 10, char ? '#30392f' : '#5e6a4e');
    ellipse(c, -5, 0, 7, 7, char ? '#565b4a' : '#b2a57d');
    c.fillStyle = char ? '#252d25' : '#8e4738'; c.fillRect(-18, -10, 6, 20);
    c.fillStyle = char ? '#626451' : '#d6c48e'; c.fillRect(-17, -8, 2, 16);
    ellipse(c, 14, -20, 4, 4, char ? '#30392f' : '#394b38'); ellipse(c, 15, -20, 2, 2, live ? '#fff5c4' : '#626451');
    c.restore();
    c.save(); c.rotate((e.cannonAngle ?? e.turret ?? e.angle) - e.angle);
    ellipse(c, 0, 0, 8, 8, char ? '#30392f' : '#46583f');
    for (let barrel = 0; barrel < 2; barrel++) {
      const cannonLife = muzzle?.cannon && muzzle.barrel === barrel ? muzzle.life : 0;
      c.save(); c.translate(reduced ? 0 : -2 * clamp(cannonLife / WEAPON_MUZZLE_TIME, 0, 1), (barrel ? 1 : -1) * COMMANDER.cannonOffset);
      c.fillStyle = char ? '#363d30' : '#69775b'; c.fillRect(-1, -2.5, 10, 5); c.fillRect(8, -1, 31, 2);
      c.fillStyle = char ? '#666959' : '#d0c799'; c.fillRect(9, -1, 25, .65);
      c.fillStyle = char ? '#283128' : '#43513c'; c.fillRect(9, .35, 25, .65); c.fillRect(29, -1.4, 1.8, 2.8);
      c.fillStyle = char ? '#3c4537' : '#7f8968'; c.fillRect(35, -1.75, 4, 3.5);
      c.fillStyle = '#18251c'; c.fillRect(38, -.75, 1, 1.5);
      if (cannonLife && !reduced) this.muzzleEffect(c, cannonLife, 39, 7, .075);
      c.restore();
    }
    c.restore();
  }
  trackBelt(c, char, phase, left, right, y, height) {
    c.fillStyle = '#27352a'; c.fillRect(left, y, right - left, height);
    c.fillStyle = char ? '#4b5041' : '#a1a582';
    phase = (phase % 6 + 6) % 6;
    for (let x = left - 4 + phase; x < right; x += 6) {
      const start = Math.max(x, left), end = Math.min(x + 3, right);
      if (end > start) c.fillRect(start, y + 1, end - start, height - 2);
    }
  }
  tankTracks(c, e, boss, char, dimensions) {
    const { left: trackLeft, right: trackRight, outer: trackOuter, inner: trackInner } = dimensions || { left: boss ? -30 : -23, right: boss ? 27 : 20, outer: boss ? 27 : 22, inner: boss ? 13 : 11 };
    const trackHeight = trackOuter - trackInner;
    this.trackBelt(c, char, e.leftTrackPhase ?? e.trackPhase ?? 0, trackLeft, trackRight, -trackOuter, trackHeight);
    this.trackBelt(c, char, e.rightTrackPhase ?? e.trackPhase ?? 0, trackLeft, trackRight, trackInner, trackHeight);
  }
  tankHull(c, boss, char) {
    this.vehicleSurface(c, [[-25, -11], [-15, -16], [17, -16], [25, -8], [25, 8], [15, 16], [-20, 16]], char ? '#3d4436' : boss ? '#727356' : '#8c8e69', char ? '#141b14' : '#b4b38a55', char);
    path(c, [[-25, -11], [-15, -16], [17, -16], [25, -8], [25, 8], [15, 16], [-20, 16]], this.tankShade(c));
    path(c, [[-21, 9], [-15, 13], [15, 13], [21, 8], [14, 9]], this.vehicleColor('dark', char ? '#292f27' : '#687052', char));
    c.fillStyle = this.vehicleColor('light', char ? '#565b4a' : '#a3a078', char); c.fillRect(-16, -12, 29, 3); c.fillStyle = this.vehicleColor('dark', char ? '#222b22' : '#535f45', char); c.fillRect(-20, -7, 8, 14);
    c.fillStyle = this.vehicleColor('armor', char ? '#30392f' : '#69765a', char); c.fillRect(-18, -5, 4, 10); c.fillRect(17, -6, 4, 12);
    c.fillStyle = char ? '#202820' : '#394b38'; for (let y = -4; y <= 4; y += 4)c.fillRect(-18, y, 4, 1);
    c.fillStyle = this.vehicleColor('dark', char ? '#30392f' : '#5b694d', char); c.fillRect(-10, 9, 10, 4); c.fillStyle = this.vehicleColor('light', char ? '#626451' : '#aab18b', char); c.fillRect(-10, 9, 10, 1);
    c.strokeStyle = char ? '#1f281e' : '#546149'; c.lineWidth = 1; c.beginPath(); c.moveTo(11, -12); c.lineTo(17, -8); c.moveTo(10, 9); c.lineTo(15, 6); c.stroke();
    c.fillStyle = char ? '#74745a' : '#c0bb91'; c.fillRect(12, 10, 5, 1);
  }
  // Lynx SKT-2: steering skis up front, a short track pair at the rear, low turret with a side missile pod.
  lynxHull(c, e, char) {
    const armor = this.vehicleColor('armor', char ? '#3d4436' : '#8c9288', char), dark = this.vehicleColor('dark', char ? '#232a22' : '#4d5552', char), light = this.vehicleColor('light', char ? '#5a5e4e' : '#c4cac4', char);
    const { shadow: [sx, sy], light: sun } = this.localSun(e.angle, e.movingVehicle?.scale ?? 1);
    const steer = e.steer || 0;
    const hull = [[-21, -9], [-7, -10], [13, -7], [20, -3], [20, 3], [13, 7], [-7, 10], [-21, 9]];
    c.save(); c.translate(sx * .7, sy * .7);
    path(c, hull, '#14202a38'); c.fillStyle = '#14202a30'; c.fillRect(-23, -15, 18, 30);
    for (const side of [-1, 1]) { c.save(); c.translate(12, side * 12); c.rotate(steer); c.fillRect(-12, -1.6, 26, 3.2); c.restore(); }
    c.restore();
    this.trackBelt(c, char, e.leftTrackPhase ?? e.trackPhase ?? 0, -23, -5, -15, 6);
    this.trackBelt(c, char, e.rightTrackPhase ?? e.trackPhase ?? 0, -23, -5, 9, 6);
    for (const side of [-1, 1]) {
      c.fillStyle = dark; c.fillRect(2, side * 9 - 1, 9, 2); c.fillRect(13, side * 9 - 1, 4, 2);
      c.save(); c.translate(12, side * 12); c.rotate(steer);
      path(c, [[-12, -1.6], [11, -1.6], [15, 0], [11, 1.6], [-12, 1.6]], char ? '#2d322a' : '#3a4046', '#11161a');
      c.fillStyle = char ? '#55594a' : '#9aa4ad'; c.fillRect(-11, -1.2, 21, .8);
      ellipse(c, 0, 0, 1.7, 1.7, dark); ellipse(c, 0, 0, .8, .8, light);
      c.restore();
    }
    this.vehicleSurface(c, hull, armor, char ? '#141b14' : '#e9eef055', char);
    path(c, hull, this.sunShade(c, sun, 22));
    path(c, [[-19, 5], [-7, 7], [12, 5], [17, 2], [12, 7], [-7, 9], [-19, 8]], dark);
    c.fillStyle = light; c.fillRect(-14, -8, 24, 1.5);
    c.fillStyle = dark; c.fillRect(-20, -5, 6, 10);
    c.fillStyle = char ? '#202820' : '#3a4244'; for (let y = -4; y <= 4; y += 2) c.fillRect(-19, y, 4, 1);
    c.fillStyle = char ? '#202820' : '#2b3236'; c.fillRect(14, -5, 4, 3);
    ellipse(c, 16, -3.5, 1.2, 1.2, char ? '#3a3a2e' : '#9fd0e6');
  }
  lynxTurret(c, e, char, reduced) {
    c.save(); c.rotate((e.turret ?? e.angle) - e.angle);
    const armor = this.vehicleColor('armor', char ? '#3d4436' : '#8c9288', char), dark = this.vehicleColor('dark', char ? '#232a22' : '#4d5552', char), light = this.vehicleColor('light', char ? '#5a5e4e' : '#c4cac4', char);
    const live = !e.wreck && !char && e.health > 0, life = live ? e.weaponMuzzle || 0 : 0;
    // Missile pod on the left cheek: tubes glow before launch.
    path(c, [[-7, -13], [6, -13], [8, -11], [8, -6], [-7, -6]], dark, '#11161a');
    c.fillStyle = light; c.fillRect(-6, -12.5, 12, 1);
    const tell = live ? e.lynxMissileTell || 0 : 0, ignition = live && e.launchIgnition > 0 ? clamp(e.launchIgnition / LAUNCHER_IGNITION_TIME, 0, 1) : 0;
    for (const y of [-10.8, -8.2]) {
      ellipse(c, 7.4, y, 1.3, 1.1, '#10151a');
      if (tell > 0) { ellipse(c, 7.4, y, 1.1 + tell, 1 + tell * .8, `rgba(255,${150 - tell * 70},70,${.35 + tell * .6})`); }
    }
    if (ignition && this.settings.effects) { c.save(); c.globalAlpha *= ignition; c.drawImage(this.weaponFlameTexture(), -22, -17, 18, 14); c.restore(); }
    const turret = [[-8, -6], [5, -6], [10, -3], [10, 3], [5, 6], [-8, 6], [-10, 2], [-10, -2]];
    this.vehicleSurface(c, turret, armor, char ? '#171b16' : '#e9eef066', char);
    path(c, turret, this.tankShade(c));
    const recoil = !reduced ? 1.5 * clamp(life / WEAPON_MUZZLE_TIME, 0, 1) : 0;
    c.save(); c.translate(-recoil, 0);
    c.fillStyle = char ? '#363d30' : '#3a4044'; c.fillRect(6, -1.5, 15, 3);
    c.fillStyle = char ? '#242c23' : '#1d2226'; c.fillRect(17, -2, 5, 4);
    c.fillStyle = char ? '#666959' : '#a7b0b6'; c.fillRect(7, -1.5, 9, .8);
    if (life && !reduced) this.muzzleEffect(c, life, 22, 7, .05);
    c.restore();
    ellipse(c, -2, 1, 3.4, 3.4, dark); ellipse(c, -2, 1, 2, 2, armor);
    c.fillStyle = '#dc9a6c'; c.fillRect(-5, -1, 4, 1.4);
    c.restore();
  }
  // Banshee HVR: skirted hovercraft riding a cushion of blown snow, ducted fan at the stern.
  bansheeHull(c, e, char, t, reduced) {
    const armor = this.vehicleColor('armor', char ? '#3d4436' : '#8c9288', char), dark = this.vehicleColor('dark', char ? '#232a22' : '#4d5552', char), light = this.vehicleColor('light', char ? '#5a5e4e' : '#c4cac4', char);
    const live = !e.wreck && !char && e.health > 0, scale = e.movingVehicle?.scale ?? 1;
    const { shadow: [sx, sy], light: sun } = this.localSun(e.angle, scale);
    const speed = live ? clamp((e.hoverSpeed || 0) / Math.max(1, e.speed || 60), 0, 1.4) : 0, drift = live ? e.drift || 0 : 0;
    const lift = live ? 1.9 : .6;
    ellipse(c, sx * lift, sy * lift, 29, 19, '#14202a3a');
    if (live && this.settings.effects) {
      ellipse(c, 0, 0, 33, 23, '#f4f8ff26');
      if (speed > .08) {
        for (let i = 0; i < 14; i++) {
          const phase = ((reduced ? .5 : t * 2.6) + i * .371 + (e.seed || 0)) % 1;
          const side = i % 2 ? 1 : -1, spread = (i >> 1) / 7;
          const a = Math.PI + side * (.35 + spread * 1.5) - drift * .6;
          const r = 27 + phase * (10 + speed * 18), size = (2.5 + phase * 6) * (.6 + speed * .5);
          c.globalAlpha = (1 - phase) * clamp(speed, 0, 1) * (.55 + (side === Math.sign(-drift) ? .35 : 0));
          ellipse(c, Math.cos(a) * r, Math.sin(a) * r * .72, size, size * .8, '#f6faff');
        }
        c.globalAlpha = 1;
      }
    }
    // Inflated skirt.
    ellipse(c, 0, 0, 27, 17, char ? '#1c1f1c' : '#262b2f');
    c.strokeStyle = char ? '#2e322b' : '#3d454b'; c.lineWidth = 1;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 21, Math.sin(a) * 12.5); c.lineTo(Math.cos(a) * 26.5, Math.sin(a) * 16.5); c.stroke();
    }
    c.strokeStyle = char ? '#3a3d34' : '#59636b'; c.beginPath(); c.ellipse(0, 0, 25, 15.5, 0, 0, TAU); c.stroke();
    const deck = [[-19, -11], [9, -11], [21, -5], [23, 0], [21, 5], [9, 11], [-19, 11], [-21, 0]];
    this.vehicleSurface(c, deck, armor, char ? '#141b14' : '#e9eef055', char);
    path(c, deck, this.sunShade(c, sun, 24));
    path(c, [[-17, 7], [8, 7], [18, 3], [20, 5], [9, 10], [-17, 10]], dark);
    c.fillStyle = light; c.fillRect(-15, -10, 22, 1.2);
    // Cabin and windscreen.
    path(c, [[6, -7], [14, -5], [16, 0], [14, 5], [6, 7]], dark);
    path(c, [[11, -5], [15, -3], [15.5, 0], [15, 3], [11, 5]], char ? '#2a2c26' : '#5d8ea3');
    c.fillStyle = char ? '#3a3d34' : '#bfe6f2'; c.fillRect(12, -3.5, 1, 3);
    // Ducted thrust fan and twin rudders.
    c.fillStyle = char ? '#1a1d19' : '#1d2226'; c.fillRect(-26, -12, 6, 24);
    c.fillStyle = dark; c.fillRect(-25, -11, 4, 22);
    if (live && !reduced) {
      c.strokeStyle = '#c9d4da66'; c.lineWidth = 1; c.beginPath();
      for (let i = 0; i < 4; i++) { const y = ((t * 140 + i * 5.5) % 22) - 11; c.moveTo(-25, y); c.lineTo(-21, y); }
      c.stroke();
    }
    c.fillStyle = light; c.fillRect(-26, -12, 6, 1); c.fillRect(-26, 11, 6, 1);
    const rudder = live ? clamp(-drift, -1, 1) * .35 : 0;
    for (const y of [-6, 6]) { c.save(); c.translate(-26, y); c.rotate(rudder); c.fillStyle = char ? '#232a22' : '#3a4244'; c.fillRect(-5, -1, 5, 2); c.restore(); }
    for (const [x, y] of [[-14, -8], [-14, 8], [2, -8], [2, 8]]) ellipse(c, x, y, .8, .8, char ? '#55594a' : '#d8dee0');
  }
  bansheeGun(c, e, char, reduced) {
    c.save(); c.rotate((e.turret ?? e.angle) - e.angle);
    const live = !e.wreck && !char && e.health > 0, life = live ? e.weaponMuzzle || 0 : 0, spin = live ? e.minigunSpin || 0 : 0;
    const dark = this.vehicleColor('dark', char ? '#232a22' : '#4d5552', char), armor = this.vehicleColor('armor', char ? '#3d4436' : '#8c9288', char);
    ellipse(c, 0, 0, 6.5, 6.5, dark); ellipse(c, 0, 0, 5, 5, armor);
    path(c, [[-3, -4], [9, -4], [11, -2.5], [11, 2.5], [9, 4], [-3, 4]], char ? '#30392f' : '#3a4246', '#151a1d');
    c.fillStyle = char ? '#242c23' : '#262c2f'; c.fillRect(-6, -5.5, 6, 3);
    const phase = reduced ? 0 : e.barrelPhase || 0;
    for (let i = 0; i < 3; i++) {
      const a = phase + i * TAU / 3, y = Math.sin(a) * 2, depth = Math.cos(a);
      c.fillStyle = depth > 0 ? (char ? '#4a4e40' : '#7c868c') : (char ? '#2a2e26' : '#3a4247');
      c.fillRect(10, y - .7, 14, 1.4);
    }
    c.fillStyle = char ? '#242c23' : '#1d2226'; c.fillRect(18, -3, 2, 6); c.fillRect(11, -3, 2, 6);
    if (spin > .05 && !reduced) { c.globalAlpha *= spin * .5; c.fillStyle = '#c9d4da'; c.fillRect(13, -2.4, 11, 4.8); c.globalAlpha = 1; }
    if (spin > .3 && live && this.settings.effects) ellipse(c, 11, 0, 2 + spin * 1.5, 2 + spin * 1.5, `rgba(255,170,90,${(spin - .3) * .35})`);
    if (life && !reduced) this.scaledMuzzleFire(c, life, 25, .6, .04);
    c.restore();
  }
  // Kári: a heavy assault hovercraft. Twin horizontal thrust fans at the stern are its weak points; a central lift fan feeds the skirt.
  kariHull(c, e, char, t, reduced) {
    const armor = this.vehicleColor('armor', char ? '#3a4035' : '#8a918a', char), dark = this.vehicleColor('dark', char ? '#20261f' : '#474f50', char), light = this.vehicleColor('light', char ? '#555a4a' : '#c8cec8', char);
    const live = !e.wreck && !char && e.health > 0, stage = live ? kariStage(e) : 2, fans = e.kariFans ?? KARI.fans.map(([x, y]) => ({ x, y, disabled: true, flash: 0 }));
    const scale = e.movingVehicle?.scale ?? ENEMIES.kari.scale, { shadow: [sx, sy], light: sun } = this.localSun(e.angle, scale);
    const speed = live ? clamp((e.hoverSpeed || 0) / Math.max(1, e.speed || 60), 0, 1.4) : 0, drift = live ? e.drift || 0 : 0;
    const gale = KARI.gale, range = gale.range / scale, half = gale.halfAngle[Math.min(stage, 1)];
    if (char) this.bossScorch(c, 68, 48, e.age, e.seed);
    // Gale tell: a pulsing wedge while spooling, racing wind lines while blowing.
    if (live && stage < 2 && (e.kariState === 'spool' || e.kariState === 'gale')) {
      const blowing = e.kariState === 'gale', power = blowing ? 1 : clamp(e.galePower || 0, 0, 1);
      const origin = stage === 1 ? fans.find(fan => !fan.disabled) : { x: KARI.sternX, y: 0 };
      if (origin) {
        c.save(); c.translate(origin.x, origin.y);
        const cone = [[0, 0], [-Math.cos(half) * range, -Math.sin(half) * range], [-Math.cos(half) * range, Math.sin(half) * range]];
        const fill = c.createLinearGradient(0, 0, -range, 0);
        const pulse = reduced ? .6 : .5 + .5 * Math.sin(t * (6 + power * 14));
        fill.addColorStop(0, blowing ? '#eaf6ff55' : `rgba(220,240,255,${.08 + power * .18 * pulse})`); fill.addColorStop(1, '#eaf6ff00');
        path(c, cone, fill);
        c.strokeStyle = blowing ? '#f4fbff55' : `rgba(190,230,255,${.2 + power * .4 * pulse})`; c.lineWidth = 1.5 / scale * 1.6;
        c.setLineDash(blowing ? [] : [10, 8]); c.beginPath(); c.moveTo(cone[1][0], cone[1][1]); c.lineTo(0, 0); c.lineTo(cone[2][0], cone[2][1]); c.stroke(); c.setLineDash([]);
        if (blowing && !reduced) {
          c.strokeStyle = '#ffffff66'; c.lineWidth = 1.2; c.beginPath();
          for (let i = 0; i < 18; i++) {
            const phase = (t * 2.2 + i * .618) % 1, a = Math.PI + (((i * 37) % 19) / 9 - 1) * half * .9, r = 30 + phase * range;
            c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a) * (r + 40), Math.sin(a) * (r + 40));
          }
          c.stroke();
        }
        c.restore();
      }
    }
    const lift = live ? (stage === 2 ? .7 : 2) : .4;
    ellipse(c, sx * lift, sy * lift, 70, 48, '#14202a40');
    if (live && this.settings.effects) {
      ellipse(c, 0, 0, 78, 56, stage === 2 ? '#c8d4dc22' : '#f4f8ff28');
      const spray = stage === 2 ? .5 + speed : speed;
      if (spray > .08) {
        for (let i = 0; i < 22; i++) {
          const phase = ((reduced ? .5 : t * 2.2) + i * .371 + (e.seed || 0)) % 1, side = i % 2 ? 1 : -1, spread = (i >> 1) / 11;
          const a = Math.PI + side * (.3 + spread * 1.7) - drift * .6, r = 66 + phase * (18 + spray * 30), size = (5 + phase * 12) * (.6 + spray * .4);
          c.globalAlpha = (1 - phase) * clamp(spray, 0, 1) * .65;
          ellipse(c, Math.cos(a) * r, Math.sin(a) * r * .74, size, size * .8, stage === 2 ? '#dfe6ea' : '#f6faff');
        }
        c.globalAlpha = 1;
      }
    }
    // Lift air escaping from under the skirt all the way round.
    const liftSpin = live ? clamp(e.liftSpin ?? 1, 0, 1) : 0;
    if (liftSpin > .3 && this.settings.effects) {
      for (let i = 0; i < 26; i++) {
        const phase = ((reduced ? .4 : t * 1.5) + i * .618) % 1, a = (i + .5) / 26 * TAU, r = 1 + phase * .24, size = 3 + phase * 6;
        c.globalAlpha = (1 - phase) * liftSpin * .38;
        ellipse(c, Math.cos(a) * 67 * r, Math.sin(a) * 46 * r, size, size * .8, '#f6faff');
      }
      c.globalAlpha = 1;
    }
    // Skirt: fat and segmented while inflated, slumped and torn once both fans are gone.
    const sag = stage === 2 ? .92 : 1;
    ellipse(c, 0, 0, 68 * sag, 47 * sag, char ? '#1b1e1b' : '#24292d');
    c.strokeStyle = char ? '#2d3029' : '#3b434a'; c.lineWidth = 1.4;
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * TAU, inner = stage === 2 ? 56 + (i % 3) * 3 : 56;
      c.beginPath(); c.moveTo(Math.cos(a) * inner * sag, Math.sin(a) * (inner - 18) * sag); c.lineTo(Math.cos(a) * 67 * sag, Math.sin(a) * 46 * sag); c.stroke();
    }
    c.strokeStyle = char ? '#383b33' : '#58626a'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 0, 64 * sag, 43 * sag, 0, 0, TAU); c.stroke();
    if (stage === 2) for (const [x, y, w] of [[40, -38, 12], [-20, 40, 15], [52, 26, 9]]) path(c, [[x - w / 2, y], [x, y + Math.sign(y) * 6], [x + w / 2, y]], '#14181a');
    // Main deck.
    const deck = [[-52, -36], [30, -36], [52, -22], [60, 0], [52, 22], [30, 36], [-52, 36], [-60, 24], [-60, -24]];
    this.vehicleSurface(c, deck, armor, char ? '#141b14' : '#e9eef055', char);
    path(c, deck, this.sunShade(c, sun, 60));
    path(c, [[-50, 28], [28, 28], [46, 18], [50, 21], [30, 34], [-50, 34]], dark);
    c.fillStyle = light; c.fillRect(-46, -34, 72, 1.6);
    // Bow ramp seams and deck hatches.
    c.strokeStyle = char ? '#1a1f19' : '#3c4446'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(34, -30); c.lineTo(34, 30); c.moveTo(34, -30); c.lineTo(55, -12); c.moveTo(34, 30); c.lineTo(55, 12); c.stroke();
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(38 + i * 4, -22 + i * 3); c.lineTo(38 + i * 4, 22 - i * 3); c.stroke(); }
    // Drone launch bay between the thrust fans.
    path(c, [[-46, -9], [-28, -9], [-28, 9], [-46, 9]], char ? '#191d18' : '#2a3134', '#151a1c');
    c.strokeStyle = char ? '#23271f' : '#3f484b'; c.lineWidth = .9; c.beginPath(); c.moveTo(-46, 0); c.lineTo(-28, 0); c.stroke();
    if (live && stage === 2 && !reduced) { c.fillStyle = Math.sin(t * 8) > 0 ? '#7fd0ff' : '#2f6f9a'; c.fillRect(-44, -7, 2, 2); c.fillRect(-32, 5, 2, 2); }
    this.kariLiftFan(c, char, live, liftSpin, reduced ? 0 : e.liftPhase || 0, t, reduced, { armor, dark, light });
    // Twin-tube interceptor launchers; the lamp is green when ready and amber while reloading.
    const ready = !(e.interceptorCooldown > 0), tube = KARI.interceptorTube;
    for (const [i, [x, y]] of KARI.interceptors.entries()) {
      const pod = e.interceptorPods?.[i];
      c.save(); c.translate(x, y);
      ellipse(c, 0, 0, 7, 7, char ? '#141914' : '#252c2f'); ellipse(c, 0, 0, 5.8, 5.8, dark);
      c.rotate(pod?.aim ?? 0);
      path(c, [[-6, -4.6], [tube - 3, -4.6], [tube - 3, 4.6], [-6, 4.6]], armor, char ? '#141914' : '#20272a');
      for (const side of [-2.3, 2.3]) {
        c.fillStyle = char ? '#1d211b' : '#39444a'; c.fillRect(-4, side - 1.6, tube + 4, 3.2);
        c.fillStyle = '#0b0e10'; c.fillRect(tube - 1.5, side - 1.2, 1.5, 2.4);
        if (live && ready) path(c, [[tube - 2, side - 1], [tube + 1, side], [tube - 2, side + 1]], '#db7745');
      }
      c.fillStyle = light; c.fillRect(-1, -4.6, 1.2, 9.2);
      if (live) ellipse(c, -4.4, 0, 1.1, 1.1, ready ? '#8dffa0' : '#ffb04a');
      if (live && pod?.flash > 0 && !reduced) this.scaledMuzzleFire(c, pod.flash, tube + 1, .7, .08);
      c.restore();
    }
    // Bridge at the bow.
    path(c, [[20, -12], [37, -12], [44, -7], [46, 0], [44, 7], [37, 12], [20, 12]], dark, char ? '#141914' : '#2e3638');
    path(c, [[37, -9], [43, -5], [44, 0], [43, 5], [37, 9]], char ? '#2a2c26' : '#5d8ea3');
    c.fillStyle = char ? '#3a3d34' : '#bfe6f2'; c.fillRect(39.5, -4, 1.2, 6);
    path(c, [[22, -8], [34, -8], [34, 8], [22, 8]], this.sunShade(c, sun, 14));
    c.strokeStyle = char ? '#3a3d34' : '#9aa4a6'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(24, -9); c.lineTo(17, -19); c.moveTo(24, 9); c.lineTo(17, 19); c.stroke();
    ellipse(c, 28, 0, 3.5, 3.5, char ? '#2a2c26' : '#3c4447'); if (live && !reduced) { c.save(); c.translate(28, 0); c.rotate(t * 2.4); c.fillStyle = light; c.fillRect(-.8, -6, 1.6, 12); c.restore(); }
    // Sponson mounts (the guns are drawn by KariGun).
    for (const [x, y] of KARI.sponsons) { ellipse(c, x, y, 11, 9, dark); ellipse(c, x, y, 8.5, 7, char ? '#2c3229' : '#626a6b'); }
    for (const fan of fans) this.kariThrustFan(c, e, fan, { char, live, drift, t, reduced, armor, dark, light });
    for (const [x, y] of [[-44, -30], [-44, 30], [48, -14], [48, 14]]) ellipse(c, x, y, 1, 1, char ? '#55594a' : '#d8dee0');
    if (live && e.hit > 0) { c.globalAlpha = clamp(e.hit * 4, 0, .45); ellipse(c, 0, 0, 58, 40, '#fff6c4'); c.globalAlpha = 1; }
  }
  // Lift fan: faces straight up, pulls air down through the deck and out along four trunks to the skirt.
  kariLiftFan(c, char, live, spin, phase, t, reduced, { armor, dark, light }) {
    const r = KARI.liftRadius;
    c.save(); c.translate(...KARI.liftFan);
    for (const a of [1.05, 2.09, 4.19, 5.24]) {
      c.save(); c.rotate(a);
      c.fillStyle = char ? '#171a16' : '#2b3335'; c.fillRect(r, -5, 18, 10);
      c.fillStyle = armor; c.fillRect(r, -3.8, 17, 7.6);
      c.fillStyle = dark; for (let x = r + 6; x < r + 16; x += 3) c.fillRect(x, -3, 1.2, 6);
      c.restore();
    }
    ellipse(c, 0, 0, r + 4, r + 4, char ? '#171a16' : '#1c2124');
    ellipse(c, 0, 0, r + 3, r + 3, char ? '#2a2823' : light);
    ellipse(c, 0, 0, r + 1.6, r + 1.6, dark);
    const well = c.createRadialGradient(0, 0, 3, 0, 0, r);
    well.addColorStop(0, '#050709'); well.addColorStop(.7, char ? '#0d0e0c' : '#10161a'); well.addColorStop(1, char ? '#1c1d19' : '#303a3f');
    ellipse(c, 0, 0, r, r, well);
    c.fillStyle = char ? '#2b2822' : '#56636a';
    for (let i = 0; i < 9; i++) {
      c.save(); c.rotate(phase + i * TAU / 9); c.globalAlpha *= reduced ? 1 : 1 - spin * .4;
      c.beginPath(); c.moveTo(3, -1); c.quadraticCurveTo(r * .55, -4.5, r - 1, -3); c.lineTo(r - 1, .5); c.quadraticCurveTo(r * .55, -.5, 3, 1.5); c.fill(); c.restore();
    }
    if (live && spin > .3 && this.settings.effects) {
      // Snow spiralling inward and shrinking as it is swallowed.
      c.lineCap = 'round'; c.strokeStyle = '#f2f9ff';
      for (let i = 0; i < 16; i++) {
        const p = ((reduced ? .35 : t * 1.3) + i * .618) % 1, a = i / 16 * TAU + p * 1.7, from = (r + 15) * (1 - p) + 4, to = Math.max(3, from - 5);
        c.globalAlpha = Math.sin(p * Math.PI) * spin * .75; c.lineWidth = 1.7 - p;
        c.beginPath(); c.moveTo(Math.cos(a) * from, Math.sin(a) * from); c.lineTo(Math.cos(a + .22) * to, Math.sin(a + .22) * to); c.stroke();
      }
      c.globalAlpha = 1; c.lineCap = 'butt';
    }
    // Fixed intake guard above the blades.
    c.strokeStyle = char ? '#24261f' : '#879297'; c.lineWidth = .9; c.beginPath();
    for (let i = 0; i < 3; i++) { const a = .52 + i * Math.PI / 3, x = Math.cos(a) * r, y = Math.sin(a) * r; c.moveTo(-x, -y); c.lineTo(x, y); }
    c.moveTo(r * .62, 0); c.arc(0, 0, r * .62, 0, TAU); c.stroke();
    ellipse(c, 0, 0, 3.6, 3.6, char ? '#2a2622' : '#3a4246'); ellipse(c, 0, 0, 1.7, 1.7, char ? '#3a332b' : light);
    c.restore();
  }
  // Thrust fan on a horizontal axis: seen from above the rotor is edge-on, so blades sweep across the duct mouth.
  kariThrustFan(c, e, fan, { char, live, drift, t, reduced, armor, dark, light }) {
    const dead = char || fan.disabled, r = KARI.fanRadius, spin = dead ? 0 : clamp(e.fanSpin || 0, 0, 1), phase = reduced ? .3 : e.fanPhase || 0;
    c.save(); c.translate(fan.x, fan.y);
    if (!dead && spin > .2 && !reduced && this.settings.effects) {
      c.strokeStyle = '#f2f9ff'; c.lineWidth = 1.3;
      for (let i = 0; i < 9; i++) {
        const p = (t * (1.6 + spin * 2) + i * .618) % 1, y = (i / 8 * 2 - 1) * (r - 3), x = -18 - p * (16 + spin * 26);
        c.globalAlpha = (1 - p) * spin * .6; c.beginPath(); c.moveTo(x, y * (1 + p * .15)); c.lineTo(x - 5 - spin * 8, y * (1.05 + p * .15)); c.stroke();
      }
      c.globalAlpha = 1;
    }
    // Engine pod and side braces ahead of the rotor.
    c.strokeStyle = char ? '#1d211b' : '#343c3f'; c.lineWidth = 2.4; c.beginPath();
    for (const side of [-1, 1]) { c.moveTo(20, side * 3); c.lineTo(9, side * (r - 1)); } c.stroke();
    path(c, [[5, -3], [11, -5.5], [22, -5.5], [26, -3], [26, 3], [22, 5.5], [11, 5.5], [5, 3]], dead ? '#2a2823' : armor, char ? '#141914' : '#2b3234');
    c.fillStyle = dead ? '#1b1a17' : dark; for (const x of [13, 16, 19]) c.fillRect(x, -4, 1.4, 8);
    // Open rotor slot between the intake lip and the shroud.
    c.fillStyle = dead ? '#110f0d' : '#12171a'; c.fillRect(1, -r, 8, r * 2);
    if (!dead) {
      const blades = Array.from({ length: 6 }, (_, i) => phase + i * TAU / 6).sort((a, b) => Math.cos(a) - Math.cos(b));
      for (const a of blades) {
        const tip = Math.sin(a) * (r - 1), depth = Math.cos(a), width = 2 + Math.abs(depth) * 1.6;
        path(c, [[5 - width * .3, 0], [5 - width / 2, tip], [5 + width / 2, tip], [5 + width * .3, 0]], depth > 0 ? '#a3b0b6' : '#4b565c');
      }
      if (spin > .5 && !reduced) { c.globalAlpha = (spin - .5) * .7; c.fillStyle = '#b9c6cc'; c.fillRect(3, -r + 1, 4, r * 2 - 2); c.globalAlpha = 1; }
    } else {
      path(c, [[4, 0], [2, -9], [5, -12], [6, 0]], '#38312b'); path(c, [[4, 0], [7, 7], [4, 10], [3, 0]], '#38312b');
      if (live && this.settings.effects) { const glow = .4 + .2 * (reduced ? 0 : Math.sin(t * 7 + fan.y)); ellipse(c, 4, 0, 6, r * .7, `rgba(255,110,50,${glow})`); }
    }
    path(c, [[3, -3.2], [8, -2.6], [11, 0], [8, 2.6], [3, 3.2]], dead ? '#2a2622' : light);
    // Shroud: a barrel lying on its side, brightest along the top.
    const barrel = c.createLinearGradient(0, -r - 2, 0, r + 2);
    barrel.addColorStop(0, '#0b0f11cc'); barrel.addColorStop(.28, '#0b0f1133'); barrel.addColorStop(.48, dead ? '#ffffff0a' : '#ffffff4d'); barrel.addColorStop(.7, '#0b0f1133'); barrel.addColorStop(1, '#0b0f11cc');
    const shroud = [[2, -r - 2], [-12, -r + .5], [-12, r - .5], [2, r + 2]], lip = [[8, -r - 2.5], [11, -r - 1.5], [11, r + 1.5], [8, r + 2.5]];
    path(c, shroud, dead ? '#2a2823' : armor, char ? '#141914' : '#23292c'); path(c, shroud, barrel);
    c.fillStyle = dead ? '#1d1c19' : dark; c.fillRect(-4, -r - .5, 1.3, r * 2 + 1); c.fillRect(-12, -r + .5, 2, r * 2 - 1);
    c.strokeStyle = dead ? '#24211d' : '#7e898d'; c.lineWidth = .9; c.beginPath();
    for (const y of [-r - 1.5, -r / 2, r / 2, r + 1.5]) { c.moveTo(1, y); c.lineTo(9, y); } c.stroke();
    path(c, lip, dead ? '#2a2823' : dark); path(c, lip, barrel);
    if (dead) { path(c, [[-12, -9], [-6, -6], [-9, -2], [-4, 2], [-12, 5]], '#0f0e0c'); path(c, [[2, 8], [-3, 11], [2, 14]], '#0f0e0c'); }
    // Vertical rudders in the slipstream.
    c.fillStyle = dead ? '#1d1c19' : '#30383b';
    for (const y of [-10, 0, 10]) { c.save(); c.translate(-12, y); c.rotate(dead ? .5 : clamp(-drift, -1, 1) * .35); c.fillRect(-9, -1.1, 9, 2.2); c.restore(); }
    if (live && fan.flash > 0) { c.globalAlpha = clamp(fan.flash * 7, 0, .8); c.fillStyle = '#fff3c4'; c.fillRect(-13, -r - 3, 25, r * 2 + 6); c.globalAlpha = 1; }
    c.restore();
  }
  kariSponson(c, e, gun, char, reduced) {
    const live = !e.wreck && !char && e.health > 0, spin = live ? gun.spin || 0 : 0, life = live ? gun.muzzle || 0 : 0;
    const dark = this.vehicleColor('dark', char ? '#232a22' : '#4d5552', char), armor = this.vehicleColor('armor', char ? '#3d4436' : '#8c9288', char);
    ellipse(c, 0, 0, 8, 8, dark); ellipse(c, 0, 0, 6.2, 6.2, armor);
    path(c, [[-5, -5], [10, -5], [13, -3], [13, 3], [10, 5], [-5, 5]], char ? '#30392f' : '#3a4246', '#151a1d');
    c.fillStyle = char ? '#242c23' : '#262c2f'; c.fillRect(-8, -7, 7, 3.5);
    const phase = reduced ? 0 : gun.phase || 0;
    for (let i = 0; i < 6; i++) {
      const a = phase + i * TAU / 6, y = Math.sin(a) * 2.6, depth = Math.cos(a);
      c.fillStyle = depth > 0 ? (char ? '#4a4e40' : '#7c868c') : (char ? '#2a2e26' : '#3a4247');
      c.fillRect(12, y - .7, KARI.barrel - 12, 1.4);
    }
    c.fillStyle = char ? '#242c23' : '#1d2226'; c.fillRect(13, -3.6, 2.4, 7.2); c.fillRect(KARI.barrel - 6, -3.6, 2.4, 7.2);
    if (spin > .05 && !reduced) { c.globalAlpha *= spin * .5; c.fillStyle = '#c9d4da'; c.fillRect(15, -3, KARI.barrel - 15, 6); c.globalAlpha = 1; }
    if (spin > .3 && live && this.settings.effects) ellipse(c, 13, 0, 2.5 + spin * 2, 2.5 + spin * 2, `rgba(255,170,90,${(spin - .3) * .35})`);
    if (life && !reduced) this.scaledMuzzleFire(c, life, KARI.barrel + 1, .65, .04);
  }
  // Gale whiteout: blowing snow closes in around the pilot.
  whiteoutOverlay(c, g, time) {
    const p = g.player, strength = clamp(p.whiteout || 0, 0, 1);
    if (g.state !== 'playing' || strength <= .01 || p.health <= 0) return;
    const { width, height } = g.viewport, reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const zoom = g.camera.zoom || 1, cx = (p.x - g.camera.x) * zoom, cy = (p.y - g.camera.y) * zoom;
    c.save(); c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    const fog = c.createRadialGradient(cx, cy, 60 + (1 - strength) * 200, cx, cy, Math.max(width, height) * (.9 - strength * .35));
    fog.addColorStop(0, 'rgba(236,245,252,0)'); fog.addColorStop(1, `rgba(236,245,252,${.35 + strength * .55})`);
    c.fillStyle = fog; c.fillRect(0, 0, width, height);
    c.globalAlpha = strength * .25; c.fillStyle = '#eef6fb'; c.fillRect(0, 0, width, height);
    if (this.settings.effects && !reduced) {
      const random = seededRandom(17);
      c.globalAlpha = strength * .8; c.strokeStyle = '#ffffff'; c.lineWidth = 1.4; c.beginPath();
      for (let i = 0; i < 70; i++) {
        const speed = 900 + random() * 700, x = ((random() * width + time * speed) % (width + 80)) - 40, y = (random() * height + time * speed * .12) % height;
        const length = 14 + random() * 26; c.moveTo(x, y); c.lineTo(x - length, y - length * .12);
      }
      c.stroke();
    }
    c.restore();
  }
  // Static: a dart drone with an EMP emitter; blue charge, red lock, bright dive streak.
  staticDrone(c, e, t, reduced) {
    const live = !e.wreck && !e.charred && e.health > 0, phase = live ? e.staticPhase : null, unit = TUNDRA_UNITS.static;
    if (phase === 'dive' && this.settings.effects) {
      const streak = c.createLinearGradient(-8, 0, -60, 0);
      streak.addColorStop(0, '#bfeaffcc'); streak.addColorStop(1, '#4fb5ff00');
      path(c, [[-6, -6], [-60, -2], [-60, 2], [-6, 6]], streak);
    }
    this.drone(c, e, t, reduced, true);
    ellipse(c, 0, 0, 3.2, 3.2, e.charred ? '#2a2c26' : '#1a3346');
    ellipse(c, 0, 0, 1.8, 1.8, e.charred ? '#3a3d34' : '#7fd0ff');
    if (!live) return;
    if (phase === 'charge') {
      const p = clamp(1 - e.staticTimer / unit.charge, 0, 1);
      if (this.settings.effects) {
        const glow = c.createRadialGradient(13, 0, 0, 13, 0, 6 + p * 14);
        glow.addColorStop(0, '#e8f8ffee'); glow.addColorStop(.35, '#7fd0ff99'); glow.addColorStop(1, '#2f8fff00');
        ellipse(c, 13, 0, 6 + p * 14, 6 + p * 14, glow);
      }
      if (!reduced) {
        c.strokeStyle = `rgba(190,235,255,${.4 + p * .5})`; c.lineWidth = 1; c.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = t * 23 + i * 2.1, r = 5 + p * 9;
          c.moveTo(13, 0); c.lineTo(13 + Math.cos(a) * r * .5, Math.sin(a * 1.3) * r * .5); c.lineTo(13 + Math.cos(a + .4) * r, Math.sin(a + .7) * r);
        }
        c.stroke();
      }
      ellipse(c, 13, 0, 2 + p * 2, 2 + p * 2, '#e8f8ff');
    } else if (phase === 'lock') {
      const on = reduced || Math.sin(t * 40) > 0;
      if (on) {
        for (const [x, y] of [[10, -13], [10, 13], [-13, -17], [-13, 17]]) ellipse(c, x, y, 2.6, 2.6, '#ff4b3e');
        if (this.settings.effects) ellipse(c, 13, 0, 9, 9, '#ff4b3e40');
      }
    } else if (phase === 'dive') {
      ellipse(c, 13, 0, 4, 4, '#ffe0d8');
      if (this.settings.effects) ellipse(c, 13, 0, 10, 10, '#ff6b5a45');
    }
  }
  // Draw code shadows `t` with the frame time, so HUD text goes through here.
  translateLabel(key) { return t(key); }
  empMissile(c, b) {
    c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx));
    if (this.settings.effects) {
      const trail = c.createLinearGradient(0, 0, -46, 0);
      trail.addColorStop(0, '#d8f4ffcc'); trail.addColorStop(1, '#3fa8ff00');
      path(c, [[-3, -2.5], [-46, -1], [-46, 1], [-3, 2.5]], trail);
      const glow = c.createRadialGradient(2, 0, 0, 2, 0, 13);
      glow.addColorStop(0, '#bfeaffaa'); glow.addColorStop(1, '#3fa8ff00');
      ellipse(c, 2, 0, 13, 13, glow);
    }
    path(c, [[-7, -1.6], [-10, -4], [-4, -1.8], [4, -1.8], [8, 0], [4, 1.8], [-4, 1.8], [-10, 4], [-7, 1.6]], '#2b4a63', '#a8e2ff');
    ellipse(c, 5, 0, 2.2, 1.6, '#e8f8ff');
    c.restore();
  }
  empExplosion(c, e) {
    const progress = 1 - e.life / e.maxLife;
    c.save(); c.globalAlpha = (1 - progress) * .9;
    c.strokeStyle = '#9fe0ff'; c.lineWidth = 3 * (1 - progress);
    c.beginPath(); c.arc(e.x, e.y, e.size * progress * 1.2, 0, TAU); c.stroke();
    c.strokeStyle = '#e8f8ff'; c.lineWidth = 1.5 * (1 - progress);
    c.beginPath(); c.arc(e.x, e.y, e.size * progress * .7, 0, TAU); c.stroke();
    if (progress < .5) {
      const flash = c.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.size * .7);
      flash.addColorStop(0, '#f2fbffdd'); flash.addColorStop(.4, '#7fd0ff88'); flash.addColorStop(1, '#2f8fff00');
      c.fillStyle = flash; c.fillRect(e.x - e.size, e.y - e.size, e.size * 2, e.size * 2);
      c.strokeStyle = '#d8f4ff'; c.lineWidth = 1.2; c.beginPath();
      const random = seededRandom(Math.floor(e.x * 7 + e.y * 13));
      for (let i = 0; i < 6; i++) {
        let a = random() * TAU, x = e.x, y = e.y; c.moveTo(x, y);
        for (let s = 0; s < 4; s++) { a += (random() - .5) * 1.2; const r = e.size * (.12 + random() * .14); x += Math.cos(a) * r; y += Math.sin(a) * r; c.lineTo(x, y); }
      }
      c.stroke();
    }
    c.restore();
  }
  // EMP status: blue interference over the screen and a reversed-controls warning.
  empOverlay(c, g, time) {
    const p = g.player;
    if (g.state !== 'playing' || !(p.empTime > 0) || p.health <= 0) return;
    const { width, height } = g.viewport, reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const strength = clamp(p.empTime / TUNDRA_UNITS.static.empTime, 0, 1);
    c.save(); c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    if (this.settings.effects) {
      if (!this.empStaticPattern) {
        const tile = this.canvas.ownerDocument.createElement('canvas');
        tile.width = 128; tile.height = 64;
        const noise = tile.getContext('2d'), random = seededRandom(4471);
        for (let i = 0; i < 1300; i++) {
          noise.fillStyle = random() < .5 ? '#0a1a2a90' : '#bfe8ff80';
          noise.fillRect(Math.floor(random() * 128), Math.floor(random() * 64), 1 + Math.floor(random() * 7), 1);
        }
        this.empStaticPattern = c.createPattern(tile, 'repeat');
      }
      const frame = reduced ? 0 : Math.floor(time * 14), offset = frame * 41 % 128;
      c.globalAlpha = .1 + strength * .2;
      c.translate(offset, (frame * 23) % 64); c.fillStyle = this.empStaticPattern; c.fillRect(-offset, -((frame * 23) % 64), width, height);
      c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      if (!reduced) {
        const random = seededRandom(frame + 1);
        c.globalAlpha = .18 * strength; c.fillStyle = '#7fd0ff';
        for (let i = 0; i < 3; i++) c.fillRect(0, random() * height, width, 2 + random() * 10);
      }
      const edge = c.createRadialGradient(width / 2, height / 2, height * .35, width / 2, height / 2, height * .85);
      edge.addColorStop(0, '#3fa8ff00'); edge.addColorStop(1, '#3fa8ff');
      c.globalAlpha = .22 * strength; c.fillStyle = edge; c.fillRect(0, 0, width, height);
    }
    const blink = reduced || Math.sin(time * 9) > -.3;
    c.globalAlpha = blink ? .95 : .45; c.font = 'bold 18px monospace'; c.textAlign = 'center';
    c.fillStyle = '#0a1622cc'; const text = t('emp.warning'), w = c.measureText(text).width + 28;
    c.fillRect(width / 2 - w / 2, 108, w, 30);
    c.strokeStyle = '#7fd0ff'; c.lineWidth = 1; c.strokeRect(width / 2 - w / 2 + .5, 108.5, w - 1, 29);
    c.fillStyle = '#bfeaff'; c.fillText(text, width / 2, 129);
    c.fillStyle = '#7fd0ff'; c.fillRect(width / 2 - w / 2, 136, w * strength, 2);
    c.restore();
  }
  bastionBooster(c, side, heat, thrust, time, armor, rim, dark, char) {
    c.save(); c.translate(QUARRY_DOZER.boosterX, side * QUARRY_DOZER.boosterY);
    if (thrust > 0) {
      const length = thrust * (49 + 4 * Math.sin(time * 74 + side) + 3 * Math.sin(time * 113));
      c.save(); c.globalCompositeOperation = 'lighter';
      c.drawImage(this.weaponFlameTexture(), -length * 1.35, -15, length * 1.6, 30);
      const jet = c.createLinearGradient(0, 0, -length, 0);
      jet.addColorStop(0, '#fffce8'); jet.addColorStop(.24, '#ffd66c');
      jet.addColorStop(.64, '#ff7334bd'); jet.addColorStop(1, '#e8461900');
      path(c, [[1,-3.5],[-length*.35,-5],[-length,0],[-length*.38,5],[1,3.5]], jet);
      path(c, [[0,-2.4],[-length*.55,0],[0,2.4]], '#fffde6');
      c.restore();
    }
    path(c, [[0,-5],[8,-3],[8,3],[0,5]], '#2b2a26', '#141812');
    path(c, [[1,-3],[8,-2],[8,-.5],[1,-1]], rim);
    path(c, [[6,-5],[19,-5],[24,-2],[24,2],[19,5],[6,5]], armor, dark);
    c.fillStyle = rim; c.fillRect(8,-4,11,1);
    for (const x of [7,16]) {
      c.fillStyle = dark; c.fillRect(x,-5,3,10);
      c.fillStyle = rim; c.fillRect(x+.4,-4,1,7);
    }
    c.fillStyle = char ? dark : '#d5a54d'; c.fillRect(11,-3,3,6);
    ellipse(c,0,0,1.8,5.3,dark);
    if (heat > 0) {
      c.globalAlpha *= heat;
      c.drawImage(this.weaponFlameTexture(),-10,-10,20,20);
      ellipse(c,0,0,1.3,4,thrust ? '#fffde1' : '#ff993d');
    }
    c.restore();
  }
  bastionHull(c, e, char, time, reduced) {
    const live = !char && !e.wreck && e.health > 0, shield = live && bastionShield(e);
    const hot = live && e.dozerPhase === 'overheat', charge = e.dozerCharge ?? 0;
    const armor = this.vehicleColor('armor', char ? '#3d4436' : '#727356', char);
    const rim = this.vehicleColor('light', char ? '#565b4a' : '#a3a078', char);
    const plate = this.vehicleColor('dark', char ? '#292f27' : '#4c5d46', char), dark = '#192219';
    const energy = !live ? dark : hot ? '#ff783b' : charge >= 1 ? '#fff393' : '#65efff';
    const vent = hot ? clamp(Math.min(QUARRY_DOZER.overheat - e.dozerTimer, e.dozerTimer) * 4, 0, 1) : 0;
    const { opening, closing, rackX, rackY } = QUARRY_DOZER;
    const rack = !live ? 0 : e.dozerPhase === 'opening' ? 1 - e.dozerTimer / opening
      : e.dozerPhase === 'closing' ? e.dozerTimer / closing : e.dozerPhase === 'salvo' ? 1 : 0;
    const spread = !live ? 0 : 1 - Math.max(vent, rack);
    const windup = live && e.dozerPhase === 'windup' ? 1 - e.dozerTimer / QUARRY_DOZER.windup : 0;
    const animated = live && !reduced && this.settings.effects;
    const pushing = live && e.dozerPhase === 'push';
    const burn = pushing ? clamp(e.dozerTimer / QUARRY_DOZER.accelerationTime, 0, 1) : 1;
    const thrust = clamp((1 - burn) * 3.5, 0, 1);
    const brake = live && e.tracksLocked ? e.skidTime / QUARRY_DOZER.brakeTime : 0;
    const travel = animated ? clamp(Math.hypot(e.vx ?? 0, e.vy ?? 0) / 90, 0, 1) : 0;
    const load = animated ? 2.6 * thrust - 2.3 * brake + 1.4 * windup : 0;
    const steel = char ? '#73675c' : '#ced7cf', copper = char ? '#5c493d' : '#c2804c';
    const fastener = (x, y, radius) => {
      ellipse(c,x,y,radius,radius,dark);
      ellipse(c,x,y,radius * .63,radius * .63,rim);
      ellipse(c,x,y,radius * .3,radius * .3,dark);
    };
    const { shadow: sun, light } = this.localSun(e.angle, e.movingVehicle?.scale ?? ENEMIES.quarryDozer.scale);
    c.save(); c.lineWidth = .8;
    if (char) this.bossScorch(c, 50, 38, e.age, e.seed);
    tpShadow(c, [[-44,-33],[38,-33],[45,-12],[47,0],[45,12],[38,33],[-44,33]], sun, 9, '#10140e55');
    tpShadow(c, [[-42,-13],[-32,-22],[18,-21],[39,-11],[43,0],[39,11],[18,21],[-32,22],[-42,13]], sun, 16, '#10140e3a');
    for (const side of [-1,1]) {
      c.fillStyle = plate; c.fillRect(-12, side * 26 - 4, 21, 8);
      fastener(-2,side * 26,3.4);
    }
    for (const left of [-42, 2]) {
      for (const side of [-1, 1]) {
        const compression = (left < 0 ? 1 : -1) * load;
        const vibration = travel * Math.sin(time * (pushing ? 27 : 10) + side + left) * .65;
        c.save(); c.translate(left + 18, 26 * side);
        c.rotate((left < 0 ? -1 : 1) * (e.trackSteer ?? 0));
        c.translate(-18, 0);
        c.fillStyle = '#10160f66'; c.fillRect(1 + sun[0] * .35, -8 + sun[1] * .35, 36, 16);
        const phase = side < 0 ? e.leftTrackPhase : e.rightTrackPhase;
        this.trackBelt(c, char, phase ?? e.trackPhase ?? 0, 0, 36, -8, 16);
        c.translate(0, vibration - compression * .42 * side);
        const guard = [[0,-3],[5,-6],[30,-6],[36,-2],[32,5],[4,5]];
        this.vehicleSurface(c, guard, armor, dark, char);
        path(c, [[4,3],[32,3],[32,5],[4,5]], plate);
        c.fillStyle = rim; c.fillRect(6, -5, 23, 1);
        for (const x of [6, 29]) fastener(x,0,2.5);
        c.fillStyle = dark; c.fillRect(10,-3,15,6);
        c.fillStyle = steel; c.fillRect(11,-1.2,13,2.4);
        c.translate(-compression * .65,0);
        for (let x = 12; x < 20; x += 2) {
          c.fillStyle = armor; c.fillRect(x,-2.5,1.6,5);
          c.fillStyle = rim; c.fillRect(x,-2.5,.6,3);
        }
        c.fillStyle = copper; c.fillRect(21,-2,1.5,4);
        if (live && e.tracksLocked) {
          c.fillStyle = '#ff864e'; c.fillRect(24,-2,1.5,4);
        }
        c.restore();
      }
    }
    const hull = [[-42,-13],[-32,-22],[18,-21],[39,-11],[43,0],[39,11],[18,21],[-32,22],[-42,13]];
    c.save(); c.translate(-load, travel * .5 * Math.sin(time * 12));
    this.vehicleSurface(c, hull, armor, '#18251c', char); path(c, hull, this.sunShade(c, light, 40));
    const litRim = light[1] < 0 ? -1 : 1, rimGlow = `#fff5cc${Math.round(24 + Math.abs(light[1]) * 40).toString(16)}`;
    path(c, [[-42,13 * litRim],[-32,22 * litRim],[18,21 * litRim],[39,11 * litRim],[18,18 * litRim],[-31,19 * litRim]], rimGlow);
    path(c, [[-42,-13 * litRim],[-32,-22 * litRim],[18,-21 * litRim],[39,-11 * litRim],[18,-17 * litRim],[-31,-18 * litRim]], '#10181066');
    if (light[0] > .2) path(c, [[39,-11],[43,0],[39,11],[37,0]], '#fff5cc30');
    else if (light[0] < -.2) path(c, [[-42,-13],[-40,0],[-42,13],[-44,0]], '#fff5cc30');
    path(c, [[24,-10],[38,-11],[44,-3],[44,3],[38,11],[24,10]], plate, dark);
    for (const x of [34,37,40]) {
      c.fillStyle = dark; c.fillRect(x,-5,1.8,10);
      c.fillStyle = rim; c.fillRect(x,-5,.6,9);
    }
    c.fillStyle = dark; c.fillRect(-41,-12,19,24);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = hot ? '#ffb251' : i < charge * 6 ? energy : armor;
      c.fillRect(-40,-11 + i * 3.8,16,2.6);
      c.fillStyle = hot ? '#fff5bf' : rim; c.fillRect(-38,-11 + i * 3.8,12,.6);
    }
    for (const x of [-39,-26]) { c.fillStyle = copper; c.fillRect(x,-11,1,22); }
    if (hot && this.settings.effects) {
      const glow = c.createRadialGradient(-32,0,1,-32,0,19);
      glow.addColorStop(0,'#ffdf7dc9'); glow.addColorStop(1,'#ff4a1400');
      ellipse(c,-32,0,19,19,glow);
    }
    for (const side of [-1, 1]) {
      c.save(); c.scale(1, side);
      path(c, [[-42,vent*11],[-23,vent*11],[-23,12+vent*6],[-38,12+vent*6]], armor, dark);
      c.fillStyle = dark;
      for (let x = -38; x < -24; x += 3) c.fillRect(x, 3 + vent * 9, 1.5, 6);
      c.fillStyle = rim; c.fillRect(-40,1 + vent * 11,15,.8);
      for (const x of [-37,-27]) fastener(x,11 + vent * 6,1.3);
      path(c,[[-26,13],[-19,10],[11,11],[20,18],[13,21],[-24,21]],plate,dark);
      c.fillStyle = dark; c.fillRect(-17,18,26,1.5);
      for (const x of [-21,13]) fastener(x,19,1.25);
      c.beginPath(); c.moveTo(-34,12); c.lineTo(-21,16); c.lineTo(12,16); c.lineTo(24,20);
      c.lineWidth = 4; c.strokeStyle = dark; c.stroke();
      c.lineWidth = 1.3; c.strokeStyle = energy; c.stroke();
      for (const x of [-19,-10,8]) {
        c.fillStyle = dark; c.fillRect(x,13.8,2.4,4.4);
        c.fillStyle = steel; c.fillRect(x+.4,14.2,1,3.6);
      }
      if (animated && (windup || charge)) {
        c.fillStyle = '#f1ffff'; c.fillRect(-17 + (time * 28) % 24,15.4,3,1.2);
      }
      c.lineWidth = .8;
      c.save(); c.translate(rackX,rackY);
      c.fillStyle = dark; c.fillRect(-25,-4,26,8);
      if (rack > 0) {
        c.fillStyle = steel; c.fillRect(-24,-3,23,1); c.fillRect(-24,2,23,1);
        if (e.rocketsFired < (side < 0 ? 1 : 2)) {
          path(c,[[-23,-3],[-17,-1.6],[-5,-1.6],[0,0],[-5,1.6],[-17,1.6],[-23,3]],steel,dark);
          path(c,[[-6,-1.6],[0,0],[-6,1.6]],'#ff7347');
          c.fillStyle = copper; c.fillRect(-18,-1.6,2,3.2);
        } else if (e.launchIgnition > 0 && side === (e.rocketsFired === 1 ? -1 : 1)) {
          c.save(); c.translate(-30,0); this.launcherIgnition(c,e.launchIgnition,reduced); c.restore();
        }
      }
      c.translate(0,rack * 9);
      this.vehicleSurface(c,[[-25,-4],[-2,-4],[1,-1],[1,4],[-23,4],[-25,2]],armor,dark,char);
      c.fillStyle = rim; c.fillRect(-22,-3,19,1);
      c.fillStyle = dark; c.fillRect(-23,-1,5,3);
      c.fillStyle = copper; c.fillRect(-22,-1,2,3);
      for (let i = 0; i < QUARRY_DOZER.bursts; i++) {
        c.fillStyle = live && (rack || i < e.burstsFired) ? '#ffb251' : dark;
        c.fillRect(-14 + i * 3,0,1.8,2);
      }
      c.restore();
      this.vehicleSurface(c, [[9,4],[36,3],[30,12],[16,15]], armor, dark, char);
      path(c, [[15,11],[30,9],[36,3],[30,12],[16,15]], '#111b2266');
      for (const x of [24,27]) fastener(x,7,1.1);
      c.fillStyle = live ? '#ffd590' : dark; c.fillRect(30,5,4,3);
      c.fillStyle = dark; c.fillRect(34,1,5,2);
      c.fillStyle = energy; c.fillRect(35,1.5,3,1);
      c.translate(18,17); c.rotate(.1 + spread * .68);
      c.translate(windup * 2 - brake,0);
      c.fillStyle = dark; c.fillRect(0,-4,23,8);
      c.fillStyle = rim; c.fillRect(1,-2,20,4);
      c.beginPath(); c.moveTo(-5,2); c.bezierCurveTo(1,10,11,8,16,3);
      c.strokeStyle = dark; c.lineWidth = 2.6; c.stroke();
      c.strokeStyle = copper; c.lineWidth = .9; c.stroke();
      fastener(0,0,4);
      for (const x of [5,8,11]) { c.fillStyle = armor; c.fillRect(x,-3,1.5,6); }
      path(c, [[13,-5],[21,-7],[25,-4],[25,5],[14,5]], armor, dark);
      for (let x = 15; x <= 19; x += 2) {
        c.fillStyle = copper; c.fillRect(x,-4,1.4,8);
        c.fillStyle = steel; c.fillRect(x,-4,1.4,1);
      }
      c.fillStyle = energy; c.fillRect(21,-4,3,8);
      if (shield) { c.fillStyle = '#f2ffff'; c.fillRect(22,-3,1,6); }
      c.restore();
    }
    for (const side of [-1,1]) {
      this.bastionBooster(c, side, Math.max(thrust, windup * windup), animated ? thrust : 0, time, armor, rim, dark, char);
    }
    ellipse(c,-5 + sun[0] * .5,sun[1] * .5,10,10,'#0e130d55');
    tpShadow(c,[[9,-10],[21,-10],[24,-7],[24,7],[21,10],[9,10]],sun,4,'#0e130d44');
    ellipse(c,-5,0,10,10,dark); ellipse(c,-5,0,8,8,armor);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      ellipse(c,-5 + Math.cos(a)*9,Math.sin(a)*9,.6,.6,rim);
    }
    c.save(); c.translate(-18,-9); c.rotate(-.54);
    c.fillStyle = dark; c.fillRect(-.7,-14,1.4,14);
    c.fillStyle = steel; c.fillRect(-.45,-14,.45,12);
    fastener(0,0,2.1);
    ellipse(c,0,-14,1.1,1.1,live ? '#ff7547' : dark); c.restore();
    c.save(); c.translate(-5,0); c.rotate(live && !reduced ? time * 2.5 : -.5);
    if (animated) path(c,[[0,0],[8,-3],[8,3]],'#6af9ff49');
    c.fillStyle = dark; c.fillRect(-3,-9,6,18);
    c.fillStyle = rim; c.fillRect(-2,-8,2,16);
    for (let y = -7; y <= 6; y += 3) {
      c.fillStyle = energy; c.fillRect(1,y,2,2);
    }
    fastener(0,0,2); c.restore();
    path(c,[[9,-10],[21,-10],[24,-7],[24,7],[21,10],[9,10]],dark,rim);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = armor; c.fillRect(12,-8 + i * 3,9,2);
      if (live) {
        c.fillStyle = energy; c.fillRect(12,-8 + i * 3,9 * clamp(charge * 6 - i,0,1),2);
      }
    }
    if (char) {
      path(c,[[10,-9],[17,-11],[21,-3],[14,1]],'#0d0b0a');
      path(c,[[25,-14],[33,-16],[35,-10],[27,-8]],'#2b2a24',dark);
      for (const [x, y, w] of [[-30,-16,22],[-6,10,18],[4,-17,16]]) {
        const soot = c.createLinearGradient(x,y,x + w,y);
        soot.addColorStop(0,'#0b090900'); soot.addColorStop(.5,'#0b0909a0'); soot.addColorStop(1,'#0b090900');
        c.fillStyle = soot; c.fillRect(x,y - 2,w,4);
      }
    }
    c.restore();
    if (shield) {
      const angle = QUARRY_DOZER.shieldAngle, radius = e.radius / ENEMIES.quarryDozer.scale;
      c.save(); c.beginPath(); c.arc(0,0,radius,-angle,angle);
      c.strokeStyle = energy; c.globalAlpha *= .18 + .42 * charge + e.shieldFlash * 3;
      const field = c.createRadialGradient(0,0,radius-16,0,0,radius);
      field.addColorStop(0,`${energy}00`); field.addColorStop(.8,`${energy}77`); field.addColorStop(1,energy);
      c.lineWidth = 6; c.stroke(); c.fillStyle = field; c.fill();
      c.restore(); c.strokeStyle = energy; c.lineWidth = 1.6; c.stroke();
      for (let i = 0; i < 12; i++) {
        const a = -angle + 2 * angle * i / 12;
        c.beginPath(); c.arc(0,0,radius - 3,a + .012,a + angle / 6 - .012);
        c.strokeStyle = i < 12 * windup ? '#fff7bc' : '#e1ffffaa'; c.lineWidth = 1; c.stroke();
      }
      if (e.shieldFlash > 0 && animated) {
        const a = e.shieldHitAngle;
        c.globalAlpha *= e.shieldFlash / .12;
        c.beginPath(); c.arc(0,0,radius,Math.max(-angle,a-.21),Math.min(angle,a+.21));
        c.lineWidth = 5; c.strokeStyle = '#ffffff'; c.stroke();
      }
    }
    c.restore();
  }
  refractBastionWave(c, radius, charge, strength) {
    const { waveAngle } = QUARRY_DOZER;
    const { a, b, e: x, f: y } = c.getTransform();
    const scale = Math.hypot(a, b), extent = (radius + 20) * scale;
    const left = Math.max(0, Math.floor(x - extent)), top = Math.max(0, Math.floor(y - extent));
    const w = Math.min(c.canvas.width, Math.ceil(x + extent)) - left;
    const h = Math.min(c.canvas.height, Math.ceil(y + extent)) - top;
    if (w <= 0 || h <= 0) return;

    // Sample every band from the same undistorted scene.
    const scene = this.waveScene ??= this.canvas.ownerDocument.createElement('canvas');
    if (scene.width < w) scene.width = Math.ceil(w / 256) * 256;
    if (scene.height < h) scene.height = Math.ceil(h / 256) * 256;
    const ctx = scene.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(c.canvas, left, top, w, h, 0, 0, w, h);

    const depth = Math.min(radius * .7, 32 + charge * 16);
    const bands = 16;
    for (let i = 0; i < bands; i++) {
      const t = (i + .5) / bands;
      const inner = radius - depth * (.75 - i / bands);
      const outer = inner + depth / bands;
      const shift = Math.sin(t * TAU) * Math.sin(t * Math.PI) * depth * .32 * strength;
      const zoom = 1 + shift / (inner + depth / bands / 2);
      c.save();
      c.beginPath(); c.arc(0, 0, outer, -waveAngle, waveAngle);
      c.arc(0, 0, inner, waveAngle, -waveAngle, true); c.closePath(); c.clip();
      c.setTransform(zoom, 0, 0, zoom, x, y);
      c.drawImage(scene, 0, 0, w, h, left - x, top - y, w, h);
      c.restore();
    }
  }
  drawBastionAttack(c, e, reduced) {
    const { waveAngle, discharge, windup, warning } = QUARRY_DOZER;
    c.save(); c.translate(e.x, e.y); c.rotate(e.angle);
    if (e.dozerPhase === 'windup') {
      const range = QUARRY_DOZER.range + bastionSkidDistance(1);
      const width = e.radius + 22;
      c.fillStyle = '#ffc07424'; c.fillRect(0, -width, range, width * 2);
      c.strokeStyle = '#ffc074'; c.lineWidth = 2; c.setLineDash([12, 10]);
      c.strokeRect(0,-width,range,width * 2);
      c.fillStyle = '#ffbb64aa'; c.fillRect(0,-3,range * (1 - e.dozerTimer / windup),6);
      c.setLineDash([]);
      for (let x = 100; x < range; x += 72) {
        const armed = x < range * (1 - e.dozerTimer / windup);
        for (const side of [-1,1]) {
          const y = side * (width - 23);
          path(c, [[x-12,y-10],[x,y],[x-12,y+10],[x-5,y+10],[x+7,y],[x-5,y-10]],
            armed ? '#ffd98ac9' : '#ffc07455');
        }
      }
    } else if (e.dozerPhase === 'warning') {
      const range = 220 + 140 * e.dozerCharge, ready = clamp(1 - e.dozerTimer / warning, 0, 1);
      const field = c.createRadialGradient(0,0,0,0,0,range);
      field.addColorStop(0,'#ff72200a'); field.addColorStop(.84,'#ff682431'); field.addColorStop(1,'#ff993977');
      c.beginPath(); c.moveTo(0,0); c.arc(0,0,range,-waveAngle,waveAngle); c.closePath();
      c.fillStyle = field; c.fill(); c.setLineDash([10,7]);
      c.strokeStyle = '#ffab62'; c.lineWidth = 2; c.stroke(); c.setLineDash([]);
      for (const side of [-1,1]) {
        c.beginPath(); c.arc(0,0,range-5,side*waveAngle,side*waveAngle*(1-ready),side>0);
        c.strokeStyle = '#ffe2a4'; c.lineWidth = 3; c.stroke();
      }
    } else {
      const fading = e.dozerPhase === 'overheat';
      const fade = fading ? clamp((QUARRY_DOZER.overheat - e.dozerTimer) / QUARRY_DOZER.waveFade, 0, 1) : 0;
      const progress = fading ? 1 : clamp(1 - e.dozerTimer / discharge, 0, 1);
      const radius = e.waveRange * progress, charge = fading ? e.spentCharge : e.dozerCharge;
      const strength = 1 - fade * fade * (3 - 2 * fade);
      if (reduced) {
        c.globalAlpha *= strength;
        c.beginPath(); c.arc(0,0,radius,-waveAngle,waveAngle);
        c.strokeStyle = '#ffffff55'; c.lineWidth = 2; c.stroke();
      } else if (radius > 1) {
        this.refractBastionWave(c, radius, charge, strength);
      }
    }
    c.restore();
  }
  quarryCrawlerHull(c, e, char, time, reduced) {
    const armor = char ? '#494039' : '#9d6243', rim = char ? '#60534a' : '#e5a564', dark = '#342a30';
    const unit = 1 / ENEMIES.quarryCrawler.scale, contour = 1.8 * unit;
    const active = !char && !e.wreck && e.health > 0, open = active && e.coreExposed;
    const hatch = QUARRY_CRAWLER.hatchTime, timer = e.crawlerTimer;
    const travel = open ? 1 : !active ? 0
      : e.crawlerPhase === 'opening' ? clamp(1 - timer / hatch, 0, 1)
      : e.crawlerPhase === 'closing' ? clamp(timer / hatch, 0, 1) : 0;
    const aperture = travel * travel * (3 - 2 * travel);
    const step = e.crawlerStep ?? 0, { plantPhase, gait } = QUARRY_CRAWLER;
    const swing = clamp(step / plantPhase, 0, 1);
    const plant = clamp((step - plantPhase) / (1 - plantPhase), 0, 1);
    const shoeGrip = active ? (e.crawlerLift ?? 0) : 0;
    const shoeX = e.shoeX ?? 0, shoeY = e.shoeY ?? 0;
    const shoeAngle = e.shoeAngle ?? 0, shoeCos = Math.cos(shoeAngle), shoeSin = Math.sin(shoeAngle);
    const shoeLift = (reduced || step >= plantPhase ? 0 : Math.sin(swing * Math.PI) * 5) * shoeGrip;
    const { rear, front, shoeOffset, shoeHalfWidth } = gait;
    const hull = [[rear, -15], [-33, -24], [26, -24], [front, -15], [front, 15], [26, 24], [-33, 24], [rear, 15]];
    const clearance = reduced ? 0 : Math.sin(Math.PI * plant) * shoeGrip;
    const steel = char ? '#645c56' : '#b6b7a8', glint = char ? '#766b60' : '#ffe1ae';
    const pivot = (x, y, radius) => {
      ellipse(c, x, y, radius, radius, dark);
      ellipse(c, x, y, radius * .76, radius * .76, steel);
      ellipse(c, x, y, radius * .45, radius * .45, dark);
      ellipse(c, x - radius * .19, y - radius * .28, radius * .24, radius * .16, glint);
    };
    const { shadow: sun, light } = this.localSun(e.angle, 1 / unit);
    c.save(); c.lineWidth = contour;
    if (char) this.bossScorch(c, 52, 40, e.age, e.seed);
    // The body rides above the walking shoes, so its shadow lengthens as the hull lifts.
    tpLiftedShadow(c, hull, sun, 11 + clearance * 7, '#20141f4d');
    const shoeSun = [sun[0] * shoeCos + sun[1] * shoeSin, sun[1] * shoeCos - sun[0] * shoeSin];
    c.save(); c.rotate(shoeAngle);
    for (const side of [-1, 1]) {
      const y = shoeY + side * (shoeOffset - shoeLift * .45);
      tpShadow(c, [[shoeX + rear, y - 7], [shoeX + front, y - 7], [shoeX + front, y + 7], [shoeX + rear, y + 7]], shoeSun, 3 + shoeLift * 1.4, '#21192466');
      path(c, [[-10, side * 18], [9, side * 18], [shoeX + 7, y], [shoeX - 7, y]], dark, rim);
      const heel = shoeX + rear, toe = shoeX + front;
      path(c, [[heel, y - 6], [heel + 7, y - shoeHalfWidth], [toe - 8, y - shoeHalfWidth], [toe, y - 5],
        [toe, y + 5], [toe - 8, y + shoeHalfWidth], [heel + 7, y + shoeHalfWidth], [heel, y + 6]], dark, rim);
      c.fillStyle = armor; c.fillRect(heel + 8, y - 6, toe - heel - 16, 12);
      for (const end of [heel + 4, toe - 4]) {
        c.fillStyle = steel; c.fillRect(end - 1.6, y - 5, 3.2, 10);
        for (const notch of [-3, 0, 3]) {
          c.fillStyle = dark; c.fillRect(end - 1.6, y + notch, 3.2, .7);
        }
      }
      for (let x = heel + 9; x < toe - 9; x += 7) {
        c.fillStyle = char ? '#524945' : '#795344';
        c.fillRect(x, y + side * 8 - 1.35, 6, 2.7);
        c.fillStyle = rim; c.fillRect(x, y + side * 8 - 1.35, 6, .45);
      }
      for (const x of [heel + 8, toe - 24]) {
        c.fillStyle = char ? '#6d6250' : '#e5b34f'; c.fillRect(x, y - 5, 16, 10);
        for (const stripe of [0, 7]) {
          const sx = x + stripe;
          path(c, [[sx, y + side * 5], [sx + 3, y + side * 5],
            [sx + 9, y - side * 5], [sx + 6, y - side * 5]], dark);
        }
      }
      for (const x of [heel + 29, shoeX, toe - 29]) {
        c.fillStyle = dark; c.fillRect(x - 2, y - 6, 4, 12);
        c.fillStyle = rim; c.fillRect(x - 1, y - 5, 1, 10);
      }
      c.fillStyle = '#281f23aa';
      for (let x = heel + 26; x < toe - 25; x += 6) {
        c.fillRect(x, y - 7, .8, 2.4);
        c.fillRect(x, y + 4.6, .8, 2.4);
      }
      for (const edge of [-8, 8]) {
        c.fillStyle = rim;
        for (const x of [heel + 11, heel + 25, toe - 25, toe - 11]) c.fillRect(x - 1, y + edge - 1, 2, 2);
      }
      if (!char) {
        c.fillStyle = '#f9d5a077';
        c.fillRect(heel + 5, y - 2, 4, 1);
        c.fillRect(toe - 9, y + 3, 5, 1);
      }
    }
    c.restore();
    path(c, hull, armor, dark);
    path(c, hull, this.sunShade(c, light, 30));
    if (char) {
      for (const [x, y, rx, ry] of [[-6, -18, 9, 4], [24, 9, 7, 5], [-28, 18, 8, 3]]) ellipse(c, x, y, rx, ry, '#0b08097a');
    }
    path(c, [[-39, -13], [-35, -15], [-24, -15], [-22, -12], [-22, 12], [-24, 15], [-35, 15], [-39, 13]], dark, rim);
    for (const y of [-14, 14]) {
      for (const x of [-35, -25]) pivot(x, y, .95);
    }
    for (const side of [-1, 1]) {
      path(c, [[-35, side * 16], [25, side * 17], [32, side * 23], [-30, side * 23]], dark, rim);
      path(c, [[18, side * 12], [33, side * 12], [37, side * 16], [28, side * 21], [18, side * 18]], armor, dark);
      for (const x of [20, 23, 26, 29]) {
        c.fillStyle = dark; c.fillRect(x, side * 15 - 1.2, 1.5, 2.4);
      }
      for (const x of [18, 30, 34]) {
        ellipse(c, x, side * 18, .8, .8, rim);
      }
    }
    const hose = (x, y, tx, ty, bend, jacket) => {
      c.save();
      c.beginPath(); c.moveTo(x, y);
      c.bezierCurveTo(x + bend, y + (ty - y) * .65, tx + bend, ty, tx, ty);
      c.strokeStyle = '#19191e'; c.lineWidth = 1.65; c.stroke();
      c.strokeStyle = char ? '#484044' : jacket; c.lineWidth = .65; c.stroke();
      for (const [px, py] of [[x, y], [tx, ty]]) {
        ellipse(c, px, py, 1.15, 1.15, dark);
        ellipse(c, px, py, .76, .76, steel);
      }
      c.restore();
    };
    // The retrofit cooler sits on a welded extension above the extra lift cylinder.
    path(c, [[12, -22], [25, -22], [29, -16], [21, -9], [14, -12]], char ? dark : '#9a5740', steel);
    for (let x = 13; x < 25; x += 1.8) {
      ellipse(c, x, -22, .65, .36, steel);
    }
    c.fillStyle = dark; c.fillRect(15, -20, 10, 8);
    for (let x = 16; x < 25; x += 1.5) {
      c.fillStyle = steel; c.fillRect(x, -19, .65, 6);
    }
    hose(17, -13, 12, -11, 2, '#cd774a');
    hose(24, -13, 16, -6, 4, '#7599a4');
    // Original pressure tank with retaining bands and twin dials.
    c.fillStyle = dark; c.fillRect(-25, 1, 8, 14);
    c.fillStyle = char ? armor : '#887950'; c.fillRect(-24, 2, 6, 12);
    for (const y of [3, 12]) {
      c.fillStyle = steel; c.fillRect(-25, y, 8, 1);
    }
    for (const y of [6, 10]) {
      ellipse(c, -21, y, 2, 2, dark);
      ellipse(c, -21, y, 1.5, 1.5, glint);
      c.save(); c.translate(-21, y); c.rotate((active ? clearance : 0) * 1.7 + (y === 6 ? -.9 : -.4));
      c.fillStyle = char ? dark : '#a33620'; c.fillRect(-.22, -1.4, .44, 1.6); c.restore();
    }
    hose(-18, 13, -8, 19, 2, '#887950');
    for (const side of [-1, 1]) {
      const railY = shoeY + side * (shoeOffset - shoeLift * .45);
      const linkages = side < 0
        ? [[-5, -9, -8, 18], [4, 2, 1, 19], [12, 12, 16, 20], [23, 29, 25, 16]]
        : [[-5, -12, -8, 19], [10, 7, 6, 18], [23, 25, 28, 16]];
      for (const [anchor, pin, port, depth] of linkages) {
        const jointX = (shoeX + pin) * shoeCos - railY * shoeSin;
        const jointY = (shoeX + pin) * shoeSin + railY * shoeCos;
        const baseY = side * (anchor > 20 ? 18 : 21);
        const dx = jointX - anchor, dy = jointY - baseY, length = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);
        c.save(); c.translate(anchor, baseY); c.rotate(angle);
        // Keep the combined piston area equal on both sides.
        const thickness = 1.22 * Math.sqrt(4 / linkages.length);
        c.scale(1, thickness);
        c.fillStyle = dark; c.fillRect(0, -1.6, length, 3.2);
        c.fillStyle = steel; c.fillRect(0, -1, length, 2);
        c.fillStyle = glint; c.fillRect(0, -.95, length, .45);
        const sleeve = Math.min(7, length * .68);
        c.fillStyle = dark; c.fillRect(0, -2.25, sleeve, 4.5);
        c.fillStyle = armor; c.fillRect(0, -1.8, sleeve, 3.6);
        c.fillStyle = dark; c.fillRect(2, -2, .7, 4);
        c.fillStyle = rim; c.fillRect(sleeve - 1, -2.1, 1, 4.2);
        c.restore();
        pivot(anchor, baseY, 2.8); pivot(jointX, jointY, 2.6);
        const bend = port < anchor ? -1 : 1;
        // Both fittings rotate with the barrel, never with the sliding rod.
        const cos = Math.cos(angle), sin = Math.sin(angle), offset = -side * bend * thickness * 1.45;
        const cap = sleeve * .42, gland = sleeve * .78;
        hose(port, side * depth, anchor + cap * cos - offset * sin, baseY + cap * sin + offset * cos,
          bend * (4 + Math.max(0, 15 - length) * .35), side < 0 && anchor >= 12 ? '#e09254' : '#77717a');
        hose(anchor - bend * 2, baseY, anchor + gland * cos + offset * sin,
          baseY + gland * sin - offset * cos, -bend * 4, '#67616a');
      }
    }
    for (let y = -12; y <= 12; y += 6) {
      c.fillStyle = '#18161b'; c.fillRect(-37, y - 1.5, 12, 3);
      c.fillStyle = armor; c.fillRect(-36, y - 1.5, 10, 1.5);
      c.fillStyle = rim; c.fillRect(-36, y - 1.5, 10, .45);
    }
    hose(-24, 4, -28, 1, -3, '#67616a');
    const { drones } = QUARRY_CRAWLER, nextDrone = e.crawlerDroneIndex;
    for (const side of [-1, 1]) {
      const x = drones.bayX, y = side * drones.bayY;
      const halfX = drones.bayLength / 2, halfY = drones.bayWidth / 2;
      const arming = open && nextDrone < drones.count && side === (nextDrone % 2 ? 1 : -1)
        && QUARRY_CRAWLER.rechargeTime - timer >= drones.firstLaunch + nextDrone * drones.interval - .24;
      path(c, [[x - halfX, y - halfY + 2], [x - halfX + 3, y - halfY], [x + halfX - 3, y - halfY],
        [x + halfX, y - halfY + 2], [x + halfX, y + halfY - 2], [x + halfX - 3, y + halfY],
        [x - halfX + 3, y + halfY], [x - halfX, y + halfY - 2]], dark, rim);
      c.fillStyle = '#130f16'; c.fillRect(x - halfX + 3, y - halfY + 2, drones.bayLength - 6, drones.bayWidth - 4);
      for (const offset of [-4, 4]) {
        c.fillStyle = arming ? '#fff1aa' : '#9d6243';
        c.fillRect(x - halfX + 4, y + offset - .5, drones.bayLength - 8, 1);
      }
      ellipse(c, x, y, arming ? 3.5 : 1.5, arming ? 2 : 1, arming ? '#ffd47c' : '#5e433e');
    }
    const attack = active ? e.crawlerAttack : null;
    ellipse(c, 0, 0, 18, 18, dark);
    for (let i = 0; i < 16; i++) {
      const angle = TAU * i / 16;
      c.strokeStyle = i % 4 === 0 ? steel : armor;
      c.lineWidth = 4 * unit;
      c.beginPath(); c.arc(0, 0, 16.4, angle + .04, angle + .35); c.stroke();
      ellipse(c, Math.cos(angle) * 14.6, Math.sin(angle) * 14.6, .5, .5, rim);
    }
    c.lineWidth = contour;
    if (aperture > 0) {
      const radius = QUARRY_CRAWLER.coreRadius * unit;
      const charge = open ? clamp(1 - timer / QUARRY_CRAWLER.rechargeTime, 0, 1) : travel;
      c.save();
      c.globalAlpha *= aperture * (open ? 1 : .55);
      const glow = c.createRadialGradient(0, 0, radius * .3, 0, 0, radius * (1.3 + charge * .35));
      glow.addColorStop(0, '#fff0ad');
      glow.addColorStop(.52, '#ff962cef');
      glow.addColorStop(1, '#ff662000');
      c.fillStyle = glow;
      c.beginPath(); c.arc(0, 0, radius * 1.65, 0, TAU); c.fill();
      if (open) {
        c.strokeStyle = '#fff0ae'; c.lineWidth = 2.5 * unit;
        c.beginPath(); c.arc(0, 0, radius, 0, TAU); c.stroke();
        c.strokeStyle = '#ffae57'; c.lineWidth = 3 * unit;
        c.beginPath(); c.arc(0, 0, radius + 6 * unit, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - charge)); c.stroke();
      }
      for (let i = 0; i < 3; i++) {
        const angle = i * TAU / 3 + (reduced ? 0 : time * (2 + charge * 3));
        c.strokeStyle = '#ffea9c'; c.lineWidth = 2 * unit;
        c.beginPath(); c.arc(0, 0, radius * .64, angle, angle + .65); c.stroke();
      }
      const hotSpot = radius * (.3 + charge * .18);
      ellipse(c, 0, 0, hotSpot, hotSpot, '#fff7c0');
      c.restore();
      for (const side of [-1, 1]) {
        const plume = c.createLinearGradient(-34, side * 11, -56, side * 17);
        plume.addColorStop(0, '#ffd29e88'); plume.addColorStop(1, '#eab89b00');
        c.save(); c.globalAlpha *= aperture * (reduced ? .65 : .55 + .3 * Math.sin(time * 8 + side));
        path(c, [[-34, side * 8], [-34, side * 13], [-55, side * 22], [-58, side * 12]], plume);
        c.restore();
      }
    }
    for (const side of [-1, 1]) {
      const edge = aperture * 15;
      path(c, [[-17, side * edge], [17, side * edge], [13, side * (edge + 7)], [-13, side * (edge + 7)]], armor, rim);
      if (!char) for (let x = -12; x < 13; x += 7) {
        path(c, [[x, side * (edge + 2)], [x + 3, side * (edge + 2)], [x + 5, side * (edge + 5)], [x + 2, side * (edge + 5)]], '#30252c');
      }
    }
    c.save(); c.translate(-30, -8);
    ellipse(c, 0, 0, 4.2, 4.2, dark);
    ellipse(c, 0, 0, 3.4, 3.4, steel);
    ellipse(c, 0, 0, 2.8, 2.8, active ? '#d96c10' : dark);
    if (active) {
      c.rotate(reduced ? -.65 : time * TAU * 1.25);
      if (this.settings.effects) {
        const sweep = c.createRadialGradient(0, 0, 1, 0, 0, 18);
        sweep.addColorStop(0, '#ffdf79db'); sweep.addColorStop(.38, '#ffac3480'); sweep.addColorStop(1, '#ff810000');
        c.fillStyle = sweep; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 18, -.52, .52); c.fill();
      }
      ellipse(c, 1.25, 0, 1.2, 1.9, '#fff5bc');
    }
    c.restore();
    const mountX = QUARRY_CRAWLER.weaponMount.x;
    ellipse(c, mountX + sun[0] * .45, sun[1] * .45, 14.5, 14.5, '#1c121a55');
    ellipse(c, mountX, 0, 14.5, 14.5, dark);
    ellipse(c, mountX, 0, 13.8, 13.8, steel);
    for (const side of [-1, 1]) {
      const portX = mountX - 10, portY = side * 10;
      ellipse(c, portX, portY, 2, 2, dark);
      hose(side < 0 ? 21 : 19, side * 14, portX, portY, -5, side < 0 ? '#cd774a' : '#7599a4');
    }
    this.drawMuskieTurret(c, e, attack, armor, rim, dark, reduced || !this.settings.effects, sun);
    c.restore();
  }
  drawMuskieTurret(c, e, attack, armor, rim, dark, reduced, sun = [3, 4]) {
    const { x, muzzle: tip, barrels } = QUARRY_CRAWLER.weaponMount;
    const kind = attack?.weapon.kind, rockets = kind === 'capacitorRockets';
    const elapsed = attack ? attack.elapsed - attack.weapon.windup : 0;
    const charge = attack ? clamp(1 + elapsed / attack.weapon.windup, 0, 1) : 0;
    const lasers = kind === 'laserBolts';
    const shot = lasers ? attack.shots - 1 : -1;
    const flash = shot >= 0 ? clamp(1 - (elapsed - shot * attack.weapon.interval) / .08, 0, 1)
      : rockets && attack.rockets ? clamp(1 - elapsed / .12, 0, 1) : 0;
    const color = rockets ? '#70f5c5' : lasers ? '#ffa4ef' : '#83eaff';
    c.save();
    c.translate(x, 0);
    const yaw = (e.turret ?? e.angle) - e.angle, yawCos = Math.cos(yaw), yawSin = Math.sin(yaw);
    const turretSun = [sun[0] * yawCos + sun[1] * yawSin, sun[1] * yawCos - sun[0] * yawSin];
    c.rotate(yaw);
    // Barrels and housing sit above the hull deck and throw a sun-matched shadow onto it.
    tpLiftedShadow(c, [[6, barrels[0] - 4], [tip, barrels[0] - 4], [tip, barrels.at(-1) + 4], [6, barrels.at(-1) + 4]], turretSun, 6, '#1c121a4a');
    tpLiftedShadow(c, [[-7, -10], [10, -11], [14, -7], [14, 7], [10, 11], [-7, 10]], turretSun, 5, '#1c121a40');
    ellipse(c, 0, 0, 12, 13, dark);
    path(c, [[-7, -10], [10, -11], [14, -7], [14, 7], [10, 11], [-7, 10]], armor, rim);
    const turretLit = Math.hypot(...turretSun) ? -Math.sign(turretSun[1] || 1) : -1;
    path(c, [[-6, 8 * turretLit], [9, 9 * turretLit], [12, 6 * turretLit], [9, 4 * turretLit], [-6, 5 * turretLit]], '#fff0d133');
    const powered = !e.wreck && e.health > 0;
    c.fillStyle = dark; c.fillRect(-6, -4.5, 10, 9);
    for (let y = -3.5; y <= 3.5; y += 1.6) {
      c.fillStyle = armor; c.fillRect(-5, y, 8, 1);
      c.fillStyle = rim; c.fillRect(-5, y, 8, .35);
    }
    for (const y of [-7, 7]) {
      ellipse(c, -4, y, 2.2, 2.2, dark);
      ellipse(c, -4, y, 1.5, 1.5, rim);
      for (const bolt of [1, 4]) ellipse(c, bolt, y, .65, .65, dark);
    }
    c.save(); c.translate(-4, -7); c.rotate(-2.48);
    c.fillStyle = dark; c.fillRect(0, -.55, 17, 1.1);
    c.fillStyle = rim; c.fillRect(0, -.48, 17, .35);
    for (let i = 1; i < 6; i++) c.fillRect(i, -1, .55, 2);
    ellipse(c, 17, 0, 1, 1, powered ? '#ff9356' : dark);
    c.restore();
    path(c, [[-5, 5], [3, 5], [5, 7], [3, 10], [-5, 10]], dark, rim);
    ellipse(c, 1, 7.5, 2, 2, armor);
    ellipse(c, 1, 7.5, 1.45, 1.45, powered ? color : dark);
    if (powered) ellipse(c, 1.45, 7, .58, .58, '#f3ffff');
    for (const y of barrels) {
      const outer = y !== 0;
      const half = outer ? 2 : 3.5;
      c.fillStyle = dark; c.fillRect(6, y - half - 1, tip - 6, half * 2 + 2);
      c.fillStyle = rim; c.fillRect(11, y - half, tip - 11, 1.5);
      c.fillStyle = armor; c.fillRect(tip - 8, y - half - 1, 2, half * 2 + 2);
      for (let i = 8; i < tip - 9; i += 2) {
        c.fillStyle = armor; c.fillRect(i, y - half, 1, half * 2);
        c.fillStyle = rim; c.fillRect(i, y - half, 1, .65);
      }
      c.fillStyle = rim; c.fillRect(tip - 2, y - half - .5, .8, half * 2 + 1);
      c.fillStyle = attack ? color : armor; c.fillRect(tip - 5, y - half, 2, half * 2);
      if (attack && (lasers ? elapsed < attack.weapon.active : rockets ? outer : !outer)) {
        ellipse(c, tip, y, 1.5 + charge * 2, half * (.5 + charge * .5), color);
        if (flash > 0 && !reduced && (!lasers || y === barrels[shot % barrels.length])) {
          path(c, [[tip - 1, y - 4], [tip + 15 * flash, y], [tip - 1, y + 4]], `${color}aa`);
          ellipse(c, tip + 2, y, 2 + flash * 4, 2 + flash, '#fff7ff');
        }
      }
    }
    c.restore();
  }
  goliathHull(c, char) {
    const armor = this.vehicleColor('armor', char ? '#3d4436' : '#727356', char), dark = this.vehicleColor('dark', char ? '#292f27' : '#4c5d46', char), light = this.vehicleColor('light', char ? '#565b4a' : '#a3a078', char);
    this.vehicleSurface(c, [[-30, -12], [-24, -18], [15, -18], [27, -12], [29, 0], [27, 12], [15, 18], [-24, 18], [-30, 12]], armor, '#18251c88', char);
    path(c, [[-30, -12], [-24, -18], [15, -18], [27, -12], [29, 0], [27, 12], [15, 18], [-24, 18], [-30, 12]], this.tankShade(c));
    for (const side of [-1, 1]) {
      path(c, [[-24, side * 13], [16, side * 13], [23, side * 17], [17, side * 20], [-23, side * 20], [-28, side * 17]], dark);
      c.fillStyle = light; c.fillRect(-22, side < 0 ? -19 : 18, 37, 2);
      c.fillStyle = char ? '#222b22' : '#394b38'; c.fillRect(-28, side < 0 ? -12 : 7, 5, 5);
    }
    this.vehicleSurface(c, [[10, -12], [22, -11], [28, -7], [28, 7], [22, 11], [10, 12]], char ? '#4b503d' : '#899074', '#18251c88', char);
    c.fillStyle = light; c.fillRect(19, -8, 6, 2); c.fillRect(19, 6, 6, 2);
    this.vehicleSurface(c, [[-13, -12], [7, -13], [14, -8], [14, 8], [7, 13], [-13, 12], [-17, 7], [-17, -7]], armor, '#18251c88', char);
    c.fillStyle = char ? '#222b22' : '#394b38'; c.fillRect(-27, -9, 10, 18);
    c.fillStyle = light; for (let y = -7; y <= 7; y += 3)c.fillRect(-26, y, 8, 1);
    c.fillStyle = dark; c.fillRect(-29, -14, 7, 4); c.fillRect(-29, 10, 7, 4);
    ellipse(c, -18, 0, 4, 4, dark); ellipse(c, -18, 0, 2.5, 2.5, light);
    c.strokeStyle = char ? '#626451' : '#c5b78899'; c.lineWidth = 1; c.beginPath(); c.moveTo(-20, -4); c.lineTo(-23, -14); c.lineTo(-25, -20); c.moveTo(-16, 4); c.lineTo(-18, 12); c.stroke();
    ellipse(c, -25, -20, 1.5, 1.5, char ? '#565b4a' : '#e2c482');
  }
  tankTurret(c, e, char, recoilAmount = 2.5, flashSize = 10) {
    c.save(); c.rotate((e.turret ?? e.angle) - e.angle);
    this.vehicleSurface(c, [[-9, -10], [9, -10], [16, -5], [16, 5], [8, 10], [-9, 10], [-13, 4], [-13, -4]], char ? '#4b503d' : '#a49f75', char ? '#171b16' : '#c5b68966', char);
    path(c, [[-9, -10], [9, -10], [16, -5], [16, 5], [8, 10], [-9, 10], [-13, 4], [-13, -4]], this.tankShade(c));
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const life = !e.wreck && !char && e.health > 0 ? e.weaponMuzzle || 0 : 0;
    const recoil = !reduced ? recoilAmount * clamp(life / WEAPON_MUZZLE_TIME, 0, 1) : 0;
    c.save(); c.translate(-recoil, 0);
    c.fillStyle = char ? '#363d30' : '#b5ac7b'; c.fillRect(5, -3, 27, 6); c.fillStyle = '#4c5940'; c.fillRect(27, -4, 5, 8);
    c.fillStyle = char ? '#666959' : '#d0c799'; c.fillRect(8, -3, 15, 1); c.fillStyle = char ? '#242c23' : '#6a7457'; c.fillRect(22, -3, 2, 6);
    if (life && !reduced) this.muzzleEffect(c, life, 32, flashSize, .075);
    c.restore();
    ellipse(c, -1, -1, 5, 5, this.vehicleColor('dark', '#5b674a', char)); ellipse(c, -1, -1, 3, 3, this.vehicleColor('armor', char ? '#383e32' : '#87926b', char)); c.fillStyle = '#dc9a6c'; c.fillRect(-4, -2, 6, 2); c.restore();
  }
  basicRocketPod(c, side, offset, remaining, char = false) {
    const rack = POWERUPS.basicRockets, perSide = rack.ammo / 2, y0 = side * offset;
    c.fillStyle = this.vehicleColor('dark', char ? '#252e27' : '#475b48', char); c.fillRect(-14, y0 - 10, 36, 20);
    c.strokeStyle = char ? '#596250' : '#f39e7999'; c.lineWidth = 1; c.strokeRect(-14, y0 - 10, 36, 20);
    if (offset > 16) {
      c.fillStyle = this.vehicleColor('armor', '#788a67', char); c.fillRect(-8, side < 0 ? -offset : 16, 8, offset - 16);
    }
    for (let tube = 0; tube < perSide; tube++) {
      const y = basicRocketTubeOffset(side, tube, offset);
      c.fillStyle = '#17251c'; c.fillRect(-10, y - 1, 34, 2);
      if (tube >= perSide - remaining) {
        c.fillStyle = '#d7cba0'; c.fillRect(-7, y - 1, 27, 2);
        path(c, [[20, y - 1.4], [rack.forward, y], [20, y + 1.4]], rack.color);
      }
    }
  }
  rocketPodCover(c, y, closed) {
    const width = 10 * closed;
    for (const side of [-1, 1]) {
      const edge = y + side * 10, top = side < 0 ? edge : edge - width;
      c.fillStyle = this.vehicleColor('armor', '#788a67'); c.fillRect(-14, top, 39, width);
      c.strokeStyle = '#202b20'; c.lineWidth = .8; c.strokeRect(-14, top, 39, width);
    }
  }
  aaHull(c, char) {
    const armor = this.vehicleColor('armor', char ? '#354036' : '#64765d', char), dark = this.vehicleColor('dark', char ? '#252e27' : '#3c5141', char), light = this.vehicleColor('light', char ? '#596250' : '#a5b18b', char);
    const hull = [[-23, -9], [-16, -14], [14, -14], [23, -7], [23, 7], [14, 14], [-16, 14], [-23, 9]];
    this.vehicleSurface(c, hull, armor, '#1b2a2088', char); path(c, hull, this.tankShade(c));
    c.fillStyle = dark; c.fillRect(-20, -9, 8, 18); c.fillRect(13, -8, 6, 16);
    c.fillStyle = light; for (let y = -7; y <= 7; y += 3)c.fillRect(-19, y, 6, 1);
    c.fillStyle = dark; c.fillRect(-8, -12, 18, 24);
    c.fillStyle = armor; c.fillRect(-7, -11, 16, 22);
    c.fillStyle = light; c.fillRect(-14, -14, 25, 2); c.fillRect(15, -7, 4, 2); c.fillRect(15, 5, 4, 2);
    c.fillStyle = char ? '#596250' : '#d8b36e'; c.fillRect(3, 12, 6, 2);
  }
  aaGun(c, e, char, t = 0) {
    c.save(); c.rotate((e.turret ?? e.angle) - e.angle);
    const housing = [[-14, -9], [-9, -12], [8, -12], [14, -7], [14, 7], [8, 12], [-9, 12], [-14, 9]];
    this.vehicleSurface(c, housing, char ? '#414c3c' : '#859474', '#1c2b2088', char); path(c, housing, this.tankShade(c));
    c.fillStyle = this.vehicleColor('light', char ? '#596250' : '#b8c29b', char); c.fillRect(-8, -12, 14, 2);
    c.fillStyle = this.vehicleColor('dark', char ? '#252e27' : '#3c5141', char); c.fillRect(4, -4, 9, 8);
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const muzzle = !e.wreck && !char && e.health > 0 ? e.aaMuzzle : null;
    for (let i = 0; i < 2; i++) {
      const y = i ? 8 : -8, active = muzzle?.barrel === i && muzzle.life > 0;
      const recoil = active && !reduced ? 3 * clamp(muzzle.life / AA_MUZZLE_TIME, 0, 1) : 0, tip = 32 - recoil;
      c.fillStyle = char ? '#555648' : '#b5ac7b'; c.fillRect(5 - recoil, y - 1.5, 27, 3);
      c.fillStyle = char ? '#73755e' : '#d5d0a3'; c.fillRect(8 - recoil, y - 1.5, 20, .7);
      c.fillStyle = char ? '#303b2e' : '#52664b'; c.fillRect(12 - recoil, y - 2, 3, 4); c.fillRect(tip - 4, y - 2, 4, 4);
      c.fillStyle = '#1c2b20'; c.fillRect(tip - 1, y - 1, 1, 2);
      if (active && !reduced) {
        if (this.settings.effects) this.smoke(c, { x: tip + 4, y, size: 5, life: muzzle.life, maxLife: AA_MUZZLE_TIME, exhaust: true, smokeVariant: i }, .55);
        if (AA_MUZZLE_TIME - muzzle.life < AA_FLASH_TIME) {
          if (this.settings.arcadeBloom) this.arcadeGlow(c, tip, y, 34, 1 - (AA_MUZZLE_TIME - muzzle.life) / AA_FLASH_TIME);
          path(c, [[tip, y - 3], [tip + 7, y - 2], [tip + 12, y], [tip + 7, y + 2], [tip, y + 3]], '#ffac58');
          path(c, [[tip, y - 1.5], [tip + 8, y], [tip, y + 1.5]], '#fff4bd');
        }
      }
    }
    ellipse(c, -7, 0, 5, 5, char ? '#303b2e' : '#435b44');
    c.save(); c.translate(-7, 0); c.rotate(!e.wreck && !char && e.health > 0 && !reduced ? t * 1.8 : 0);
    c.fillStyle = char ? '#596250' : '#b8c29b'; c.fillRect(-1, -6, 2, 12);
    ellipse(c, 0, -3, 7, 2.5, char ? '#414c3c' : '#91a28b');
    c.strokeStyle = char ? '#73755e' : '#d6e0bd'; c.lineWidth = 1; c.beginPath(); c.ellipse(0, -3, 6, 1.5, 0, 0, Math.PI); c.stroke();
    ellipse(c, 0, 5, 1, 1, char ? '#596250' : '#d8b36e'); c.restore(); c.restore();
  }
  droneRotor(c, x, y, phase, detailed = false, reduced = false) {
    ellipse(c, x, y, 10.5, 10.5, '#b9cbb31c');
    c.save(); c.translate(x, y);
    if (detailed) {
      ellipse(c, 0, 0, 6, 6, '#263a32');
      ellipse(c, -1, -1, 4.8, 4.8, '#536a5a');
      if (this.settings.effects && !reduced) {
        c.strokeStyle = '#dce8c92b'; c.lineWidth = 3;
        for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, 8.5, phase + i * Math.PI / 2, phase + i * Math.PI / 2 + .85); c.stroke(); }
      }
      c.save(); c.rotate(phase); c.fillStyle = '#c5d7b873'; c.fillRect(-9, -.65, 18, 1.3); c.restore();
    }
    c.strokeStyle = detailed ? '#d3e2c36a' : '#d3e2c34a'; c.lineWidth = 1.5;
    for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(0, 0, 9, phase + i * Math.PI, phase + i * Math.PI + 1.25); c.stroke(); }
    ellipse(c, 0, 0, 4.5, 4.5, '#384a3c'); ellipse(c, 0, 0, 2.4, 2.4, '#a9b394'); ellipse(c, 0, 0, 1, 1, '#39483a');
    c.restore();
  }
  drone(c, e, t, reduced, dart = false, target) {
    const armor = this.vehicleColor('armor', '#829578', e.charred), dark = this.vehicleColor('dark', '#334b3d', e.charred), light = this.vehicleColor('light', '#a9b698', e.charred);
    const paint = !e.charred && !e.wreck && e.health > 0 ? (this.activeVehiclePaint ?? this.env?.vehiclePaint) : null;
    const motors = dart ? [[10, -13], [10, 13], [-13, -17], [-13, 17]] : [[14, -15], [14, 15], [-14, -15], [-14, 15]];
    c.strokeStyle = this.vehicleColor('dark', '#455847', e.charred); c.lineWidth = dart ? 3 : 4; c.lineCap = 'round'; c.beginPath();
    for (const [x, y] of motors) { c.moveTo(dart ? (x > 0 ? 3 : -5) : x * .35, y * .3); c.lineTo(x, y); } c.stroke();
    for (let i = 0; i < motors.length; i++)this.droneRotor(c, motors[i][0], motors[i][1], (reduced ? 0 : t * 18) + (e.seed || 0) + i * 1.3, !dart, reduced);
    c.save(); c.scale(dart ? 1 : .8, dart ? .75 : .8);
    if (dart) {
      const hull = [[-14, -5], [-8, -8], [4, -6], [17, 0], [4, 6], [-8, 8], [-14, 5]];
      const panel = [[-10, -4], [3, -4], [12, 0], [3, 4], [-10, 4]];
      c.lineWidth = paint?.hazard ? 1.5 : 3;
      this.vehicleSurface(c, hull, '#7c876b', paint?.hazard ? light : '#c4c7a466', e.charred);
      this.vehicleSurface(c, panel, '#a8ad89', undefined, e.charred, 'light');
      if (paint?.hazard) {
        c.fillStyle = dark;
        for (const x of [-7, -1]) c.fillRect(x, -4, 3, 8);
      }
      path(c, [[4, -3], [14, 0], [4, 3]], '#d38a5e');
      c.fillStyle = '#4b5a48'; c.fillRect(-10, -2, 6, 4);
    } else {
      const hull = [[-16, -5], [-11, -10], [5, -12], [14, -7], [19, 0], [14, 7], [5, 12], [-11, 10], [-16, 5]];
      this.vehicleSurface(c, hull, '#647b64', '#bdc9a677', e.charred); path(c, hull, this.tankShade(c));
      this.vehicleSurface(c, [[-11, -8], [4, -9], [10, -5], [10, 5], [4, 9], [-11, 8], [-13, 3], [-13, -3]], armor, '#344d3c', e.charred);
      path(c, [[-11, 5], [4, 6], [11, 2], [13, 7], [5, 11], [-11, 9]], this.vehicleColor('dark', '#3d5947', e.charred));
      c.fillStyle = dark; c.fillRect(-13, -5, 6, 10); c.fillRect(-5, -5, 10, 10);
      c.fillStyle = light; c.fillRect(-4, -5, 8, 1); c.fillRect(-4, 4, 8, 1);
      c.fillStyle = this.vehicleColor('armor', '#627960', e.charred); for (let y = -4; y <= 4; y += 2)c.fillRect(-12, y, 4, 1);
      c.strokeStyle = '#4d6751'; c.lineWidth = 1; c.beginPath(); c.moveTo(7, -8); c.lineTo(12, -4); c.moveTo(7, 8); c.lineTo(12, 4); c.stroke();
      for (const [x, y] of [[-9, -7], [-9, 7], [5, -7], [5, 7]]) ellipse(c, x, y, .7, .7, '#c0c9a2');
      ellipse(c, 13, 6, 5, 4, '#1b302b66');
      c.fillStyle = '#3d5145'; c.fillRect(8, 3, 5, 5);
      ellipse(c, 14, 6, 3.8, 3.2, '#253b34'); ellipse(c, 15, 6, 2.3, 2.2, '#578e9b');
      ellipse(c, 15.7, 5.4, .9, 1, '#b6edf0');
    }
    if (dart) { ellipse(c, 13, 0, 2.5, 3, '#33483e'); ellipse(c, 14, -.5, 1, 1.3, '#a6d9cd'); }
    c.restore();
    if (!dart && this.settings.effects) {
      ellipse(c, motors[0][0], motors[0][1], 3, 3, '#ff6b6330');
      ellipse(c, motors[1][0], motors[1][1], 3, 3, '#99e9bd30');
    }
    if (paint?.beacon) {
      const near = target && Math.hypot(e.x - target.x, e.y - target.y) <= paint.beaconFlashRange;
      const flashing = near && !reduced && paint.beaconFlashRate > 0;
      const brightness = flashing && Math.sin(t * TAU * paint.beaconFlashRate) < 0 ? .2 : 1;
      c.save(); c.globalAlpha *= brightness;
      for (const [x, y] of motors) {
        if (this.settings.effects) {
          const glow = c.createRadialGradient(x, y, 0, x, y, 11);
          glow.addColorStop(0, paint.beaconCore); glow.addColorStop(.25, paint.beaconGlow); glow.addColorStop(1, '#00000000');
          ellipse(c, x, y, 11, 11, glow);
        }
        ellipse(c, x, y, 2.8, 2.8, paint.beacon);
        ellipse(c, x, y, 1.8, 1.8, paint.beaconCore);
      }
      c.restore();
    } else {
      ellipse(c, motors[0][0], motors[0][1], 1.2, 1.2, dart ? '#e5bf7c' : '#ff857b');
      ellipse(c, motors[1][0], motors[1][1], 1.2, 1.2, dart ? '#d77b68' : '#a6edc2');
    }
    if (!dart && (reduced || Math.sin(t * 2 + (e.seed || 0)) > -.4)) ellipse(c, -13, 0, 1.1, 1.1, '#e5bf7c');
  }
  droneGun(c, e, char, reduced, firing = true) {
    const life = firing && !e.wreck && !char && e.health > 0 ? e.weaponMuzzle || 0 : 0;
    c.fillStyle = char ? '#30392f' : '#52634b'; c.fillRect(-6, -3.5, 5, 7);
    c.fillStyle = char ? '#596250' : '#9dad8c'; c.fillRect(-5, -3.5, 3, 1); c.fillRect(-5, 2.5, 3, 1);
    ellipse(c, -3, 0, 2.4, 2.4, char ? '#252e27' : '#2c4235');
    c.save(); c.translate(reduced ? 0 : -clamp(life / WEAPON_MUZZLE_TIME, 0, 1), 0);
    path(c, [[-5, -2], [-1, -2], [1, -1.5], [6, -1.5], [6, 1.5], [-1, 1.5], [-3, 2], [-5, 2]], char ? '#30392f' : '#354a3b', '#17251d');
    c.fillStyle = char ? '#535b49' : '#879779'; c.fillRect(0, -2, 6, .7);
    c.fillStyle = char ? '#252e27' : '#293e32'; c.fillRect(5, -1, 5, 2); c.fillRect(9, -.6, 4, 1.2);
    c.fillRect(11, -1.2, 1, 2.4); c.fillRect(0, 1, 2, 3); c.fillRect(4, 1, 2, 3);
    c.fillStyle = '#15251b'; c.fillRect(12, -.8, 1, 1.6);
    if (life && !reduced) this.muzzleEffect(c, life, 13, 3, .045);
    c.restore();
  }
  rocketHull(c, e, char) {
    const armor = this.vehicleColor('armor', char ? '#353e34' : '#627363', char), dark = this.vehicleColor('dark', char ? '#232e27' : '#334b43', char), light = this.vehicleColor('light', char ? '#596250' : '#9cae91', char);
    c.fillStyle = '#182a1e77'; c.fillRect(-34, -15, 70, 37);
    for (const x of [-27, -12, 23]) for (const y of [-19, 11]) {
      c.save(); c.translate(x, y + 4); if (x === 23) c.rotate(e.steering || 0);
      c.fillStyle = '#17221d'; c.beginPath(); c.roundRect(-6, -4, 12, 8, 2); c.fill();
      c.fillStyle = dark; c.fillRect(-5, -3, 10, 6);
      c.fillStyle = light; c.fillRect(-3, -1, 6, 2);
      c.fillStyle = '#17221d'; for (const offset of [-4, 0, 4]) c.fillRect(offset, -4, 1, 8);
      c.restore();
    }
    this.vehicleSurface(c, [[-35, -12], [-30, -15], [10, -15], [16, -10], [16, 10], [10, 15], [-30, 15], [-35, 12]], armor, '#1a2b2288', char);
    c.fillStyle = dark; c.fillRect(-31, -11, 40, 22);
    c.fillStyle = light; c.fillRect(-32, -15, 40, 2); c.fillRect(-32, 13, 40, 2);
    for (const x of [-29, -16, 1]) {
      c.fillStyle = armor; c.fillRect(x, -17, 10, 5); c.fillRect(x, 12, 10, 5);
      c.fillStyle = dark; c.fillRect(x + 1, -15, 8, 1); c.fillRect(x + 1, 14, 8, 1);
    }
    const cab = [[12, -14], [27, -14], [35, -8], [35, 8], [27, 14], [12, 14], [9, 8], [9, -8]];
    this.vehicleSurface(c, cab, char ? '#485143' : '#879784', '#1a2b2288', char); path(c, cab, this.tankShade(c));
    path(c, [[23, -11], [28, -10], [32, -6], [32, 6], [28, 10], [23, 11]], dark);
    path(c, [[24, -9], [28, -8], [30, -5], [30, -1], [24, -1]], char ? '#303d34' : '#557e7d');
    path(c, [[24, 1], [30, 1], [30, 5], [28, 8], [24, 9]], char ? '#303d34' : '#557e7d');
    c.fillStyle = light; c.fillRect(14, -12, 7, 2); c.fillRect(14, 10, 7, 2);
    c.fillStyle = dark; c.fillRect(13, -7, 7, 14);
    c.fillStyle = armor; for (let y = -5; y <= 5; y += 3)c.fillRect(14, y, 5, 1);
    c.strokeStyle = dark; c.lineWidth = 2; c.beginPath(); c.moveTo(23, -12); c.lineTo(25, -18); c.moveTo(23, 12); c.lineTo(25, 18); c.stroke();
    c.fillStyle = light; c.fillRect(24, -19, 4, 2); c.fillRect(24, 17, 4, 2);
    c.fillStyle = dark; c.fillRect(34, -10, 3, 20);
    c.fillStyle = char ? '#596250' : '#e5c18b'; c.fillRect(35, -8, 2, 3); c.fillRect(35, 5, 2, 3);
    c.fillStyle = '#18271f'; c.fillRect(35, -3, 2, 6);
    c.fillStyle = char ? '#3e4437' : '#b45e4d'; c.fillRect(-35, -10, 2, 3); c.fillRect(-35, 7, 2, 3);
  }
  rocketGun(c, e, char, reduced) {
    c.save(); c.rotate((e.turret ?? e.angle) - e.angle);
    const armor = this.vehicleColor('armor', char ? '#3c473a' : '#70836a', char), dark = this.vehicleColor('dark', char ? '#232e27' : '#334b43', char), light = this.vehicleColor('light', char ? '#66715a' : '#b4c29c', char);
    const live = !e.wreck && !char && e.health > 0, launching = live && e.launchIgnition > 0;
    ellipse(c, -3, 0, 10, 10, dark);
    this.vehicleSurface(c, [[-25, -10], [-20, -13], [20, -13], [28, -8], [28, 8], [20, 13], [-20, 13], [-25, 10]], armor, '#1a2b2288', char);
    c.fillStyle = dark; c.fillRect(-22, -10, 49, 20);
    c.fillStyle = light; c.fillRect(-20, -13, 39, 2); c.fillRect(-20, 11, 39, 2);
    for (const x of [-21, 9]) {
      c.fillStyle = armor; c.fillRect(x, -11, 4, 22);
      c.fillStyle = light; c.fillRect(x, -11, 4, 1);
    }
    for (const [tube, y] of [-6, 0, 6].entries()) {
      this.vehicleSurface(c, [[-20, y - 2.5], [30, y - 2.5], [30, y + 2.5], [-20, y + 2.5]], armor, undefined, char);
      c.fillStyle = light; c.fillRect(-19, y - 2.5, 48, 1);
      c.fillStyle = dark; c.fillRect(-18, y + 1.5, 47, 1); c.fillRect(-24, y - 2, 4, 4);
      ellipse(c, 30, y, 2.5, 2.8, light); ellipse(c, 30, y, 1.6, 2, '#15251c');
      const loaded = e.tubesFired === undefined ? y !== 0 || (!launching && e.cooldown < .7) : tube >= e.tubesFired;
      if (live && loaded) ellipse(c, 30, y, .8, 1.2, '#c9b17c');
    }
    for (const x of [-18, -12, -6]) {
      c.fillStyle = char ? '#596250' : '#d9a164'; c.fillRect(x, -13, 3, 2);
      c.fillStyle = dark; c.fillRect(x + 2, -13, 1, 2);
    }
    c.fillStyle = dark; c.fillRect(1, -15, 8, 3);
    c.fillStyle = live ? (launching ? '#ee8162' : e.cooldown < .7 ? '#b3df9a' : '#e5ba72') : '#596250'; c.fillRect(3, -14, 4, 1);
    if (launching) this.launcherIgnition(c, e.launchIgnition, reduced);
    c.restore();
  }
  jet(c, e, char, time, reduced) {
    const attacker = e.type === 'warpig', armor = this.vehicleColor('armor', char ? '#38403d' : attacker ? '#7d8b72' : '#899da7', char);
    const light = this.vehicleColor('light', char ? '#535b50' : attacker ? '#b1b59a' : '#c1d0d0', char), dark = this.vehicleColor('dark', char ? '#252e2b' : attacker ? '#4a5b48' : '#455b66', char);
    for (const side of [-1, 1]) {
      const points = attacker ? [[9, 8], [5, 51], [-8, 53], [-14, 9]]
        : [[18, 7], [-19, 39], [-29, 38], [-16, 8]];
      this.vehicleSurface(c, points.map(([x, y]) => [x, y * side]), armor, '#20302b99', char);
      const tail = attacker ? [[-32, 6], [-34, 25], [-44, 25], [-46, 5]]
        : [[-26, 6], [-39, 23], [-47, 21], [-42, 4]];
      this.vehicleSurface(c, tail.map(([x, y]) => [x, y * side]), dark, '#20302b99', char, attacker ? 'armor' : 'dark');
      c.strokeStyle = light; c.lineWidth = 1;
      c.beginPath(); c.moveTo(attacker ? 2 : 8, side * 15); c.lineTo(attacker ? 0 : -20, side * (attacker ? 47 : 33)); c.stroke();
      c.fillStyle = dark; c.fillRect(attacker ? -9 : -23, side < 0 ? (attacker ? -48 : -35) : (attacker ? 46 : 33), 7, 2);
      c.save(); c.scale(1, side);
      c.strokeStyle = char ? '#11191788' : '#263c4266'; c.lineWidth = .65;
      c.beginPath();
      c.moveTo(attacker ? -9 : -18, 14); c.lineTo(attacker ? -5 : -23, attacker ? 48 : 35);
      c.moveTo(-10, 21); c.lineTo(attacker ? 6 : 1, 21);
      c.moveTo(attacker ? -8 : -22, attacker ? 40 : 32); c.lineTo(attacker ? 4 : -14, attacker ? 40 : 32);
      c.moveTo(-36, 10); c.lineTo(-40, attacker ? 23 : 19);
      c.stroke();
      c.fillStyle = char ? '#68706566' : '#d5dcc288';
      for (let i = 0; i < 5; i++) c.fillRect(attacker ? -7 + i * .45 : -13 - i * 1.6, 15 + i * 5, .8, .8);
      if (!char) {
        const mx = attacker ? -2 : -15, my = attacker ? 36 : 29;
        path(c, [[mx, my - 3], [mx + 3, my], [mx, my + 3], [mx - 3, my]], '#d6d8bcbb', '#334b4b88');
        c.fillStyle = dark; c.fillRect(mx - 1, my - 1, 2, 2);
        c.fillStyle = '#d6d8bc88'; c.fillRect(mx - 5, my - .5, 2, 1); c.fillRect(mx + 3, my - .5, 2, 1);
        c.fillStyle = '#28363230'; c.fillRect(attacker ? -6 : -24, attacker ? 43 : 34, 3, 5);
        c.strokeStyle = '#e0dbc04d'; c.beginPath(); c.moveTo(-38, 11); c.lineTo(-40, 16); c.stroke();
      }
      c.restore();
      if (!char) {
        const rack = side * (attacker ? 28 : 23);
        path(c, [[-7, rack - 2], [12, rack - 2], [17, rack], [12, rack + 2], [-7, rack + 2]], '#d3ccb0', '#526258');
      }
    }
    if (attacker) for (const side of [-1, 1]) {
      const y = side * 13;
      this.vehicleSurface(c, [[-42, y - 5], [-12, y - 5], [-7, y], [-12, y + 5], [-42, y + 5]], dark, light, char);
      c.strokeStyle = '#172c3277'; c.lineWidth = .7;
      for (const x of [-35, -24, -15]) { c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x, y + 4); c.stroke(); }
      c.fillStyle = '#17231f55'; c.fillRect(-45, y - 4, 8, 8);
      ellipse(c, -41, y, 3, 5, '#26352f');
      ellipse(c, -41, y, 1.5, 3.5, '#101e22'); ellipse(c, -40, y, .65, 2, '#8e9b8c88');
      if (!char && e.health > 0) path(c, [[-44, y], [-54 - (reduced ? 0 : Math.sin(time * 31) * 2), y], [-43, y + 2]], '#e6ae6e88');
      path(c, [[-40, side * 19], [-32, side * 19], [-36, side * 22], [-46, side * 22]], armor, light);
    }
    else if (!char && e.health > 0) {
      path(c, [[-37, -5], [-58 - (reduced ? 0 : Math.sin(time * 37) * 4), 0], [-37, 5]], '#e5a56fcc');
      path(c, [[-39, -2], [-51, 0], [-39, 2]], '#fff0bd');
    }
    const body = attacker ? [[51, 0], [36, -7], [-31, -8], [-46, -4], [-48, 0], [-46, 4], [-31, 8], [36, 7]]
      : [[56, 0], [29, -5], [8, -9], [-28, -8], [-43, -5], [-43, 5], [-28, 8], [8, 9], [29, 5]];
    this.vehicleSurface(c, body, armor, '#22352b', char); path(c, body, this.tankShade(c));
    c.strokeStyle = char ? '#17221e88' : '#293f4666'; c.lineWidth = .7;
    for (const x of [-23, -10, 2, 36]) {
      c.beginPath(); c.moveTo(x, -5); c.lineTo(x, 5); c.stroke();
    }
    c.strokeRect(-22, -4, 10, 8);
    c.fillStyle = char ? '#61695b66' : '#d4dcc899';
    for (const x of [-21, -13, 0, 35]) for (const y of [-5, 5]) c.fillRect(x, y, .8, .8);
    if (!char) {
      for (const side of [-1, 1]) {
        c.fillStyle = '#20333b99'; c.fillRect(attacker ? -4 : -18, side < 0 ? -8 : 5, attacker ? 8 : 12, 3);
        c.fillStyle = '#b7c8c077';
        for (let i = 0; i < 4; i++) c.fillRect((attacker ? -3 : -17) + i * 2.5, side < 0 ? -8 : 5, .7, 3);
      }
      path(c, [[37, -4], [46, -2], [45, 0], [36, -2]], '#d6dcc23b');
      path(c, [[-30, -5], [-23, -4], [-18, -1], [-30, -2]], '#172c303b');
      c.save(); c.fillStyle = '#e1dfc7bb'; c.font = 'bold 5px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(attacker ? 'WP-07' : 'FR-21', -12, 0); c.restore();
    }
    path(c, [[attacker ? 33 : 30, 0], [18, -4], [9, -3], [6, 0], [9, 3], [18, 4]], char ? dark : '#263f48', light);
    if (!char) {
      path(c, [[attacker ? 28 : 26, -.5], [18, -2.7], [11, -2], [9, -.3], [18, -.8]], '#b6d7dc88');
      c.strokeStyle = '#d0d5bd99'; c.lineWidth = .7;
      c.beginPath(); c.moveTo(18, -4); c.lineTo(17, 4); c.stroke();
    }
    c.strokeStyle = light; c.lineWidth = 1; c.beginPath(); c.moveTo(-26, 0); c.lineTo(3, 0); c.stroke();
    if (attacker) {
      c.fillStyle = '#283b32'; c.fillRect(44, -3, 10, 4);
      for (const y of [-2, 0]) { c.fillStyle = light; c.fillRect(48, y, 6, 1); }
    } else {
      this.vehicleSurface(c, [[-40, 0], [-28, -3], [-13, 0], [-28, 3]], dark, light, char, 'dark');
      ellipse(c, -41, 0, 2, 4, '#243239');
      ellipse(c, -41, 0, 1, 2.8, char ? dark : '#101e27');
      c.strokeStyle = '#b2bdba88'; c.lineWidth = .6;
      for (const y of [-3, 0, 3]) { c.beginPath(); c.moveTo(-39, y); c.lineTo(-35, y * .8); c.stroke(); }
    }
    if (!char) { ellipse(c, attacker ? 1 : -21, attacker ? -49 : -36, 1.5, 1, '#e78b73'); ellipse(c, attacker ? 1 : -21, attacker ? 49 : 36, 1.5, 1, '#b9daa0'); }
  }
  drawMuskieAttack(c, e, reduced) {
    const { weapon, elapsed, x, y, endX, endY, rockets, charge, flyTime } = e.crawlerAttack;
    if (weapon.kind === 'laserBolts') return;
    const capacitor = weapon.kind === 'capacitorRockets';
    if (capacitor && !rockets) return;
    const active = elapsed - weapon.windup - (capacitor ? flyTime : 0);
    const charging = active < 0;
    const progress = capacitor ? charge : clamp(elapsed / weapon.windup, 0, 1);
    const color = capacitor ? '#70f5c5' : '#83eaff';
    if (capacitor) {
      for (const rocket of rockets) {
        this.missile(c, { x: rocket.x, y: rocket.y, vx: Math.cos(rocket.angle), vy: Math.sin(rocket.angle) });
        if (progress > 0) {
          const radius = 8 + progress * 18;
          const glow = c.createRadialGradient(rocket.x, rocket.y, 0, rocket.x, rocket.y, radius);
          glow.addColorStop(0, '#eafff6'); glow.addColorStop(.24, '#70f5c5b0'); glow.addColorStop(1, '#70f5c500');
          ellipse(c, rocket.x, rocket.y, radius, radius, glow);
        }
      }
      if (progress <= 0) return;
    }
    const phase = reduced ? 0 : elapsed;
    const heat = charging ? progress : clamp(1 - active / weapon.active, 0, 1);
    c.save();
    if (!capacitor) {
      const radius = 9 + heat * 18;
      const glow = c.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, '#f4ffff'); glow.addColorStop(.24, '#83eaffcc'); glow.addColorStop(1, '#83eaff00');
      ellipse(c, x, y, radius, radius, glow);
    }
    c.translate(x, y); c.rotate(Math.atan2(endY - y, endX - x));
    const length = Math.hypot(endX - x, endY - y);
    if (charging) {
      c.fillStyle = `${color}18`;
      c.fillRect(0, -weapon.width, length, weapon.width * 2);
      c.strokeStyle = capacitor ? color : '#ffc28a';
      c.globalAlpha = .55 + progress * .45;
      c.lineWidth = 2; c.setLineDash([9, 12]);
      c.lineDashOffset = -phase * 28;
      c.beginPath();
      for (const side of [-1, 1]) {
        c.moveTo(0, weapon.width * side); c.lineTo(length, weapon.width * side);
      }
      c.stroke(); c.setLineDash([]);
      if (!capacitor) {
        c.strokeStyle = '#d7fbff'; c.globalAlpha = .22 + progress * .48; c.lineWidth = 1;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(length, 0); c.stroke();
      }
    } else if (capacitor) {
      const random = seededRandom(1 + Math.floor((e.seed ?? 0) * 100000) + (reduced ? 0 : Math.floor(active * 30)));
      c.lineCap = 'round';
      for (let strand = -2; strand <= 2; strand++) {
        const thickness = .65 + random() * 2.1;
        c.beginPath(); c.moveTo(0, 0);
        for (let i = 1; i < 16; i++) {
          const fraction = i / 16;
          const deviation = (strand * 5 + (random() - .5) * 12) * Math.sin(Math.PI * fraction);
          c.lineTo(length * fraction, deviation);
        }
        c.lineTo(length, 0);
        c.globalAlpha = .25 + heat * .2; c.strokeStyle = color; c.lineWidth = thickness * 2.4; c.stroke();
        c.globalAlpha = .5 + heat * .5; c.strokeStyle = '#e0fff3'; c.lineWidth = thickness * .34; c.stroke();
      }
    } else {
      const glowWidth = weapon.width * 2.8;
      const field = c.createLinearGradient(0, -glowWidth, 0, glowWidth);
      field.addColorStop(0, `${color}00`); field.addColorStop(.22, `${color}18`);
      field.addColorStop(.42, `${color}80`); field.addColorStop(.5, `${color}dd`);
      field.addColorStop(.58, `${color}80`); field.addColorStop(.78, `${color}18`); field.addColorStop(1, `${color}00`);
      c.fillStyle = field; c.globalAlpha = .55 + heat * .45;
      c.fillRect(0, -glowWidth, length, glowWidth * 2);
      c.lineCap = 'round';
      for (const [width, stroke] of [[18, color], [7, '#efffff']]) {
        c.strokeStyle = stroke; c.lineWidth = width;
        c.beginPath(); c.moveTo(0, 0);
        c.lineTo(length, 0); c.stroke();
      }
      c.globalAlpha = .55 + heat * .45;
      ellipse(c, 0, 0, 8 + heat * 8, 6 + heat * 6, '#efffff');
      if (!reduced) {
        const sparkTravel = (elapsed - weapon.windup) * weapon.sparkSpeed;
        const sparkCount = Math.ceil(length / 87);
        for (let i = 0; i < sparkCount; i++) {
          const sparkX = (i * length / sparkCount + sparkTravel) % length;
          const sparkY = Math.sin(i * 3.4) * weapon.width * .8;
          const tail = Math.min(sparkX, 15 + i % 4 * 5);
          c.globalAlpha = heat * (.35 + i % 3 * .2);
          path(c, [[sparkX - tail, sparkY], [sparkX, sparkY - 1.5], [sparkX, sparkY + 1.5]], '#83eaff');
          ellipse(c, sparkX, sparkY, 2.5, 1.25, '#efffff');
        }
      }
    }
    c.restore();
  }
  drawMuskieLaser(c, b) {
    c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx));
    const radius = this.settings.effects ? 19 : 9;
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, '#fff4ff'); glow.addColorStop(.24, '#ffb6f5dd');
    glow.addColorStop(.52, '#f053dc80'); glow.addColorStop(1, '#cd3bff00');
    c.scale(2.3, 1);
    ellipse(c, -3, 0, radius, radius, glow);
    ellipse(c, 0, 0, 7.5, 2.2, '#fff7ff');
    c.restore();
  }
  enemy(c, e, t, target) {
    const vehicle = e.movingVehicle || createVehicle(e.type, e.specialBoss), gun = 'gun' in e ? e.gun : createGun(e.type, e.specialBoss), drone = vehicle.airborne;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const descent = e.jetCrash?.progress ?? 0, scale = vehicle.scale * (1 - descent * .5);
    if (vehicle.helicopter) {
      const previousPaint = this.activeVehiclePaint;
      this.activeVehiclePaint = this.env?.vehiclePaintOverrides?.[e.type];
      c.save(); c.translate(e.x, e.y); c.scale(scale, scale);
      this.otrera(c, e, t, reduced);
      if (e.hit > 0) {
        c.globalAlpha *= clamp(e.hit * 5, 0, .65);
        ellipse(c, 0, 0, 22, 14, '#fff6c4');
      }
      c.restore();
      this.activeVehiclePaint = previousPaint;
      if (e.jetCrash) {
        const points = WRECK_FIRE_POINTS.otrera.slice(0, 3).map(([x, y]) => ({ x, y, strength: .8 }));
        this.objectFire(c, e, { level: .8, points }, e.jetCrash.age, scale);
      } else if (e.incendiaryBurnTime > 0) this.objectFire(c, e, { level: .6, points: INCENDIARY_FIRE_POINTS }, t, scale);
      return;
    }
    if (drone && !e.turbines) { c.save(); c.translate(e.x + 5 * (1 - descent), e.y + 8 * (1 - descent)); c.rotate(e.visualHeading ?? e.angle); c.scale(scale, scale); ellipse(c, 0, 0, vehicle.jet ? 47 : 23, vehicle.jet ? 32 : 14, '#10231638'); ellipse(c, 0, 0, 16, 9, '#10231620'); c.restore(); }
    c.save(); c.translate(e.x, e.y); c.rotate(drone ? (e.visualHeading ?? e.angle) : e.angle);
    const char = e.charred; c.scale(scale, scale);
    let heading = e.angle;
    if (vehicle.jet) {
      if (!e.jetCrash) c.scale(1, 1 - Math.abs(reduced ? 0 : e.visualBank || 0) * .5);
    } else if (drone && !e.turbines) {
      const bank = reduced ? 0 : (e.visualBank || 0), pitch = reduced ? 0 : (e.visualPitch || 0);
      c.translate(pitch * 4, bank * 4 + (reduced ? 0 : Math.sin(t * 2 + (e.seed || 0)) * 1.2)); c.rotate(bank * .4); c.scale(1 - Math.abs(pitch) * .2, 1 - Math.abs(bank) * .3);
      heading = (e.visualHeading ?? e.angle) + bank * .4;
    }
    const previousPaint = this.activeVehiclePaint;
    this.activeVehiclePaint = !e.wreck && !char && e.health > 0 ? this.env?.vehiclePaintOverrides?.[e.type] : undefined;
    vehicle.draw(this, c, e, char, t, reduced, target);
    if (gun) gun.draw(this, c, e, char, { heading, time: t, reduced });
    this.activeVehiclePaint = previousPaint;
    if (vehicle.antenna) { c.strokeStyle = '#c5b78866'; c.lineWidth = 1; c.beginPath(); c.moveTo(-14, -12); c.lineTo(-18, -32); c.stroke(); }
    if (e.hit > 0) { c.globalAlpha = clamp(e.hit * 5, 0, .65); ellipse(c, 0, 0, 22, 17, '#fff6c4'); c.globalAlpha = 1; }
    if (e.charge > .4) { c.strokeStyle = `rgba(243,151,94,${e.charge * .6})`; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, 31, 0, TAU * e.charge); c.stroke(); }
    c.restore();
    const airframe = e.jetCrash?.airframe;
    if (airframe?.deploy > 0) {
      const frameScale = airframe.movingVehicle.scale;
      c.save(); c.translate(e.x,e.y); c.scale(frameScale,frameScale);
      c.globalAlpha *= Math.min(1,airframe.deploy*4);
      this.activeVehiclePaint = this.env?.vehiclePaintOverrides?.otrera;
      this.otrera(c,airframe,t,reduced);
      this.activeVehiclePaint = previousPaint;
      c.restore();
    }
    if (e.jetCrash && !airframe?.deploy) {
      const points = WRECK_FIRE_POINTS[e.type].slice(0, 3).map(([x, y]) => ({ x, y, strength: .85 }));
      this.objectFire(c, e, { level: .85, points }, e.jetCrash.age, scale);
    }
    if (airframe && this.settings.effects) this.separationFumes(c, e, airframe, reduced);
    if (e.specialBoss && !e.wreck && !char && e.health > 0 && e.damageFires?.length) this.objectFire(c, e, { level: .6, points: e.damageFires }, t, vehicle.scale);
    if (!e.wreck && !char && e.health > 0 && e.incendiaryBurnTime > 0) {
      this.objectFire(c, { ...e, angle: drone ? (e.visualHeading ?? e.angle) : e.angle }, { level: .6, points: INCENDIARY_FIRE_POINTS }, t, vehicle.scale);
    }
    if (!e.wreck && e.health > 0 && e.health < e.maxHealth && !isBossEnemy(e)) { c.fillStyle = '#0f1b0eaa'; c.fillRect(e.x - 17, e.y - 35, 34, 3); c.fillStyle = '#e7b181'; c.fillRect(e.x - 17, e.y - 35, 34 * e.health / e.maxHealth, 3); }
  }
  wreck(c, d) {
    if (d.shipParts) { drawBorealisWreck(this, c, d); return; }
    if (d.jetWreck) {
      if (this.geometry?.crownsNear(d.x, d.y).length) return;
      c.save();
      this.clipTreeCrowns(c, d.x, d.y, Math.max(d.size, 82 * d.wreckScale));
      this.jetDebris(c, d);
      c.restore();
      this.objectFire(c, d, wreckFireState(d), d.age, d.wreckScale);
      return;
    }
    const progress = d.transition ? clamp((d.transitionAge || 0) / WRECK_TRANSITION_TIME, 0, 1) : 1;
    const vehicle = { ...d, hit: 0, charge: 0 };
    c.save();
    if (progress < 1) { c.globalAlpha = 1 - progress; this.enemy(c, vehicle, 0); }
    if (progress > 0) { c.globalAlpha = progress; this.enemy(c, { ...vehicle, charred: true }, 0); }
    c.restore();
    if (d.type === 'quarryCrawler' && d.age < QUARRY_CRAWLER.meltdown.arcLife) this.drawMuskieMeltdownArcs(c, d);
    const fire = wreckFireState(d);
    const scale = d.movingVehicle?.scale ?? (d.specialBoss ? COMMANDER.scale : ENEMIES[d.type].scale);
    this.objectFire(c, d, fire, d.age || 0, scale);
  }
  drawMuskieMeltdownArcs(c, wreck) {
    const reduced = !this.settings.effects || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { arcLife, coreDelay, arcRange } = QUARRY_CRAWLER.meltdown;
    const random = seededRandom(1 + Math.floor((wreck.seed ?? 0) * 100000) + (reduced ? 0 : Math.floor(wreck.age * 20)));
    c.save(); c.translate(wreck.x, wreck.y); c.rotate(wreck.angle);
    c.scale(wreck.movingVehicle.scale, wreck.movingVehicle.scale);
    c.globalAlpha *= wreck.age < coreDelay ? .85 : clamp((arcLife - wreck.age) / (arcLife - coreDelay), 0, 1);
    c.lineJoin = 'round';
    for (let i = 0; i < (reduced ? 3 : 7); i++) {
      const side = i % 2 ? 1 : -1;
      const startX = (random() - .5) * 42, endX = (random() - .5) * 100;
      const startY = side * random() * 12, endY = side * (28 + random() * 16);
      c.beginPath(); c.moveTo(startX, startY);
      for (let j = 1; j < 8; j++) {
        const t = j / 8;
        c.lineTo(startX + (endX - startX) * t + (random() - .5) * 10, startY + (endY - startY) * t);
      }
      c.lineTo(endX, endY);
      c.strokeStyle = '#42bfff88'; c.lineWidth = 2.4; c.stroke();
      c.strokeStyle = '#d2f9ff'; c.lineWidth = .4 + random() * .45; c.stroke();
    }
    c.restore();
    c.save(); c.translate(wreck.x, wreck.y);
    if (wreck.age < coreDelay) {
      c.globalAlpha *= .24 + .42 * wreck.age / coreDelay;
      c.strokeStyle = '#9bdeff'; c.lineWidth = 2; c.setLineDash([12, 14]);
      c.beginPath(); c.arc(0, 0, arcRange, 0, TAU); c.stroke();
    } else for (const { x, y, age } of wreck.meltdownArcs ?? []) {
      if (wreck.age - age >= .26) continue;
      c.save();
      const dx = x - wreck.x, dy = y - wreck.y;
      const length = Math.hypot(dx, dy), angle = Math.atan2(dy, dx);
      c.rotate(angle); c.globalAlpha *= 1 - (wreck.age - age) / .26;
      c.lineJoin = 'round';
      c.beginPath(); c.moveTo(0, 0);
      for (let i = 1; i < 12; i++) c.lineTo(length * i / 12, (random() - .5) * 28);
      c.lineTo(length, 0);
      c.strokeStyle = '#42bfff99'; c.lineWidth = 11; c.stroke();
      c.strokeStyle = '#e6fbff'; c.lineWidth = 3; c.stroke();
      c.restore();
    }
    c.restore();
  }
  drawMuskieCoreCloud(c, e) {
    const age = e.maxLife - e.life, size = e.size;
    const rise = 1 - Math.exp(-age * 1.65), spread = .24 + rise * .49;
    const height = size * (.08 + rise * .9), fade = clamp(e.life / 1.4, 0, 1);
    const heat = Math.exp(-age * 1.65);
    const full = this.settings.effects && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const random = seededRandom(3741);
    c.save(); c.translate(e.x, e.y);
    if (age < 1.1) {
      const shock = age / 1.1;
      c.globalAlpha *= 1 - shock;
      c.strokeStyle = '#ffe1a9'; c.lineWidth = 4;
      c.beginPath(); c.ellipse(0, 0, size * (.12 + shock), size * (.07 + shock * .64), 0, 0, TAU); c.stroke();
      c.globalAlpha = 1;
    }
    if (age < .45) {
      const radius = size * (.35 + age);
      const flash = c.createRadialGradient(0, 0, 0, 0, 0, radius);
      flash.addColorStop(0, '#fff8db'); flash.addColorStop(.32, '#ffc879dd'); flash.addColorStop(1, '#ff762a00');
      c.globalAlpha = 1 - age / .45;
      ellipse(c, 0, 0, radius, radius, flash);
      c.globalAlpha = 1;
    }
    c.globalAlpha *= fade;
    const puff = (x, y, rx, ry, light, fire) => {
      c.save(); c.translate(x, y); c.scale(rx, ry);
      const shade = c.createRadialGradient(-.26, -.38, .06, 0, 0, 1);
      shade.addColorStop(0, light);
      shade.addColorStop(.46, '#786368f5');
      shade.addColorStop(.76, '#332c38e8');
      shade.addColorStop(1, '#211b2800');
      ellipse(c, 0, 0, 1, 1, shade);
      if (fire > .02) {
        const glow = c.createRadialGradient(.2, .38, 0, .2, .38, .66);
        glow.addColorStop(0, `rgba(255,226,146,${fire})`);
        glow.addColorStop(.48, `rgba(255,108,38,${fire * .7})`);
        glow.addColorStop(1, '#a6180500');
        ellipse(c, .2, .36, .72, .58, glow);
      }
      c.restore();
    };
    const dust = size * (.2 + rise * .6);
    puff(0, 5, dust, dust * .23, '#af8065', heat * .55);
    for (let i = 0; i < 7; i++) {
      const level = i / 7, sway = Math.sin(i * 2.4 + (full ? age * 1.4 : 0));
      const radius = size * (.19 - level * .08);
      puff(sway * radius * .44, -height * level, radius, radius * 1.13, '#ae948f', heat * (.85 - level * .36));
    }
    const cap = size * spread;
    puff(0, -height + cap * .12, cap * .95, cap * .31, '#5e454b', heat * .9);
    for (const front of [false, true]) {
      if (front) puff(-cap * .05, -height - cap * .19, cap * .78, cap * .52, '#d6b6a4', heat * .32);
      const count = full ? 12 : 7;
      for (let i = 0; i < count; i++) {
        const angle = Math.PI * (i + .5) / count;
        const depth = Math.sin(angle), wobble = full ? Math.sin(age * 2 + i * 2.4) * .06 : 0;
        const x = Math.cos(angle) * cap * (.78 + wobble);
        const y = -height + depth * cap * (front ? .21 : -.32);
        const radius = cap * (.23 + random() * .18);
        puff(x, y, radius, radius * (front ? .78 : .9), front ? '#b79891' : '#ddbaaa', heat * (front ? .72 : .34));
      }
    }
    if (full) {
      for (let i = 0; i < 20; i++) {
        const a = random() * TAU, speed = .18 + random() * .72;
        const travel = age * size * speed;
        const x = Math.cos(a) * travel, y = Math.sin(a) * travel * .52 - height * .32;
        c.globalAlpha = fade * clamp(1 - age / (1.2 + speed), 0, 1);
        ellipse(c, x, y, 1.5 + speed * 2, 1 + speed, '#ffc477');
      }
    }
    c.restore();
  }
  clipTreeCrowns(c, x, y, radius) {
    // Clip each crown separately so overlapping crowns do not reopen holes.
    for (const tree of this.geometry?.crownsNear(x, y, radius) ?? []) {
      const extent = Math.hypot(tree.x - x, tree.y - y) + tree.crown + radius;
      c.beginPath(); c.rect(x - extent, y - extent, extent * 2, extent * 2);
      c.moveTo(tree.x + tree.size * .96, tree.y);
      c.ellipse(tree.x, tree.y, tree.size * .96, tree.size * .92, 0, 0, TAU);
      c.clip('evenodd');
    }
  }
  jetDebris(c, d) {
    const attacker = d.type === 'warpig', random = seededRandom(Math.floor(d.seed * 1000000));
    c.save(); c.translate(d.x, d.y); c.rotate(d.angle);
    ellipse(c, 0, 0, d.size, d.size * .66, '#15181299');
    ellipse(c, -3, 0, d.size * .7, d.size * .4, '#080d0ba0');
    c.scale(d.wreckScale, d.wreckScale);
    const dark = '#202824', metal = '#48504a', edge = '#6b7064';
    if (d.type === 'penthesilea') {
      this.penthesilea(c,d,0,true);
      c.restore();
      return;
    }
    if (d.type === 'otrera') {
      path(c, [[-63, -6], [-47, -10], [-12, -8], [-7, -3], [-16, 1], [-10, 7], [-54, 7]], '#392b31', metal);
      path(c, [[2, -7], [19, -10], [35, -4], [39, 3], [26, 9], [9, 8], [14, 2]], '#403337', metal);
      path(c, [[22, -6], [32, -4], [35, 1], [25, 4], [18, 1]], '#151e20', '#54605b');
      for (const [x, y, angle] of [[-52, -2, -.55], [19, 3, 1.15]]) {
        c.save(); c.translate(x, y); c.rotate(angle);
        path(c, [[-28, -2], [13, -3], [25, 2], [-23, 3]], metal, dark);
        ellipse(c, 0, 0, 6, 5, dark); c.restore();
      }
      for (const side of [-1, 1]) {
        c.save(); c.translate(-3, side * 24); c.rotate(side * .35);
        c.fillStyle = '#45373a'; c.fillRect(-13, -5, 29, 10);
        c.strokeStyle = metal; c.strokeRect(-13, -5, 29, 10); c.restore();
      }
      c.restore();
      return;
    }
    path(c, [[-40, -7], [-16, -9], [-8, -4], [-13, 1], [-7, 7], [-35, 7], [-44, 2]], dark, metal);
    path(c, [[-5, -6], [19, -5], [39, 0], [21, 5], [3, 6], [7, 1]], '#303a33', metal);
    path(c, [[14, -4], [23, -3], [29, 0], [16, 1], [10, -1]], '#111a19', '#54605b');
    for (const side of [-1, 1]) {
      c.save(); c.translate((side < 0 ? -3 : 7), side * 10); c.rotate(side * (attacker ? .2 : .35));
      path(c, attacker ? [[-18, side * 5], [5, side * 6], [1, side * 47], [-13, side * 48], [-14, side * 18]]
        : [[-22, side * 6], [4, side * 7], [-23, side * 38], [-35, side * 35], [-23, side * 19]], '#323b33', metal);
      c.strokeStyle = edge; c.lineWidth = .7; c.beginPath(); c.moveTo(-11, side * 18); c.lineTo(-7, side * 30); c.stroke();
      c.restore();
      const ex = -43, ey = attacker ? side * 13 : 0;
      if (attacker || side === -1) {
        c.fillStyle = '#303630'; c.fillRect(ex - 6, ey - 4, 17, 8);
        ellipse(c, ex - 6, ey, 2.5, 4.5, '#0b100e'); ellipse(c, ex - 6, ey, 1, 2.5, '#687064');
      }
      path(c, [[-43, side * 21], [-32, side * 24], [-40, side * 37], [-48, side * 32]], dark, metal);
    }
    for (let i = 0; i < 10; i++) {
      const x = (random() - .5) * 112, y = (random() - .5) * 106, size = 2 + random() * 5;
      c.save(); c.translate(x, y); c.rotate(random() * TAU);
      path(c, [[-size, -2], [size, -1], [size * .4, 3], [-size * .6, 1]], i % 2 ? dark : metal, '#171e19');
      c.restore();
    }
    c.restore();
  }
  objectFire(c, d, fire, age = d.age || 0, scale = 1) {
    if (!fire.level) return;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const seed = d.seed || 0, texture = this.wreckFlameTexture();
    c.save(); c.translate(d.x, d.y); c.scale(scale, scale);
    for (let i = 0; i < (this.settings.effects ? fire.points.length : Math.min(fire.points.length, d.specialBoss ? 5 : 2)); i++) {
      const { x, y, strength } = fire.points[i]; if (strength <= 0) continue;
      const phase = seed * 2 + i * 2.7, wave = reduced ? 0 : Math.sin(age * 2.2 + phase), sway = reduced ? 0 : Math.sin(age * 1.7 + phase) * 1.5;
      const fireScale = d.specialBoss ? .55 : 1;
      const width = (5 + 8 * strength) * (1 + .12 * wave) * fireScale, height = (8 + 22 * strength) * (1 + (reduced ? 0 : .14 * Math.sin(age * 2.6 + phase))) * fireScale;
      c.save(); c.translate(x * Math.cos(d.angle) - y * Math.sin(d.angle), x * Math.sin(d.angle) + y * Math.cos(d.angle));
      c.globalAlpha *= Math.sqrt(strength) * .9 * (reduced ? 1 : .9 + .1 * Math.sin(age * 1.9 + phase));
      c.drawImage(texture, -width + sway, -height, width * 2, height * 1.25);
      if (this.settings.effects) c.drawImage(texture, -width * .55 - sway * .25, -height * .7, width * 1.1, height * .85);
      if (!reduced && fire.level < .55) { ellipse(c, sway + width * .35, -height * .8, 1, 1.4, '#ffc66d'); }
      c.restore();
    }
    c.restore();
  }
  screenSmoke(c, p, alpha) {
    this.smoke(c, p, alpha);
  }
  comicOverlay(c, width, height, monochrome = false) {
    const key = monochrome ? 'inkComicPattern' : 'comicPattern';
    if (!this[key]) {
      const tile = this.canvas.ownerDocument.createElement('canvas');
      tile.width = tile.height = 8;
      const ink = tile.getContext('2d');
      if (!ink) throw new Error('Unable to create comic print texture context');
      ink.fillStyle = monochrome ? '#ffffff12' : '#dbaa6614';
      ink.fillRect(0, 0, 8, 8);
      ink.fillStyle = monochrome ? '#08080864' : '#231e2b38';
      const radius = monochrome ? 1.4 : 1.15;
      ink.beginPath();
      ink.arc(2, 2, radius, 0, TAU);
      ink.moveTo(6 + radius, 6);
      ink.arc(6, 6, radius, 0, TAU);
      ink.fill();
      const pattern = c.createPattern(tile, 'repeat');
      if (!pattern) throw new Error('Unable to create comic print pattern');
      this[key] = pattern;
    }
    c.save();
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    if (monochrome) {
      c.globalCompositeOperation = 'saturation';
      c.fillStyle = '#808080';
      c.fillRect(0, 0, width, height);
      c.globalCompositeOperation = 'source-over';
    }
    c.fillStyle = this[key];
    c.fillRect(0, 0, width, height);
    c.restore();
  }
  damageStatic(c, g, time) {
    const { health, maxHealth } = g.player;
    const { width, height } = g.viewport;
    if (!this.settings.effects || g.state !== 'playing' || !(health > 0 && maxHealth > 0 && width > 0 && height > 0)) return;
    const strength = clamp(1 - health / (maxHealth * .35), 0, 1);
    if (!strength) return;
    if (!this.damageStaticPattern) {
      const tile = this.canvas.ownerDocument.createElement('canvas');
      tile.width = 128; tile.height = 64;
      const noise = tile.getContext('2d');
      if (!noise) throw new Error('Unable to create damage static texture context');
      const random = seededRandom(9039);
      for (let i = 0; i < 1600; i++) {
        noise.fillStyle = random() < .5 ? '#101520a0' : '#e5f1ff90';
        noise.fillRect(Math.floor(random() * 128), Math.floor(random() * 64), 1 + Math.floor(random() * 6), 1);
      }
      this.damageStaticPattern = c.createPattern(tile, 'repeat');
      if (!this.damageStaticPattern) throw new Error('Unable to create damage static pattern');
    }
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const frame = reduced ? 0 : Math.floor(time * 9), offset = frame * 37 % 128;
    const band = Math.max(2, Math.round(height * (.018 + strength * .06)));
    const drift = reduced ? 0 : Math.sin(time * 2.4) * .075;
    c.save();
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    if (!reduced) {
      const critical = clamp(1 - health / (maxHealth * .18), 0, 1);
      const phase = ((time + 1.7) % 5.4) / 1.1;
      const dropout = phase < 1 ? Math.sin(Math.PI * phase) ** 2 * critical : 0;
      if (!this.damageVideoContext) {
        const buffer = this.canvas.ownerDocument.createElement('canvas');
        this.damageVideoContext = buffer.getContext('2d');
        if (!this.damageVideoContext) throw new Error('Unable to create damage video context');
      }
      const video = this.damageVideoContext, buffer = video.canvas;
      const resolution = 4 + Math.round(dropout * 24);
      const w = Math.max(1, Math.round(width / resolution)), h = Math.max(1, Math.round(height / resolution));
      const bufferWidth = Math.max(1, Math.round(width / 4)), bufferHeight = Math.max(1, Math.round(height / 4));
      if (buffer.width !== bufferWidth) buffer.width = bufferWidth;
      if (buffer.height !== bufferHeight) buffer.height = bufferHeight;
      video.globalCompositeOperation = 'copy';
      video.drawImage(this.canvas, 0, 0, w, h);
      c.imageSmoothingEnabled = false;
      if (dropout > 0) {
        c.globalAlpha = Math.min(1, dropout * 2);
        c.drawImage(buffer, 0, 0, w, h, 0, 0, width, height);
        c.globalAlpha = Math.min(.82, dropout * 1.5);
        c.fillStyle = '#090f19';
        c.fillRect(0, 0, width, height);
      }
      c.globalAlpha = Math.min(1, strength * 1.6);
      for (const [position, direction] of [[.18 + drift, -1], [.82 - drift, 1]]) {
        const sourceY = Math.floor(position * h), rows = Math.min(h - sourceY, Math.max(1, Math.ceil(band / height * h)));
        const shift = direction * Math.min(64, width * .09) * strength * (.55 + .45 * Math.sin(time * 13 + direction));
        c.drawImage(buffer, 0, sourceY, w, rows, shift, sourceY / h * height, width, rows / h * height);
      }
    }
    c.translate(offset, 0);
    c.fillStyle = this.damageStaticPattern;
    c.globalAlpha = strength * .24;
    c.fillRect(-offset, 0, width, height);
    c.globalAlpha = strength * .7;
    c.fillRect(-offset, Math.round(height * (.18 + drift)), width, band);
    c.fillRect(-offset, Math.round(height * (.82 - drift)), width, band);
    c.restore();
  }
  pixelateScene(c, width, height) {
    if (!this.pixelContext) {
      const buffer = this.canvas.ownerDocument.createElement('canvas');
      this.pixelContext = buffer.getContext('2d');
      if (!this.pixelContext) throw new Error('Unable to create pixel effect context');
    }
    const pixel = this.pixelContext, buffer = pixel.canvas;
    const w = Math.max(1, Math.round(width / 2)), h = Math.max(1, Math.round(height / 2));
    if (buffer.width !== w) buffer.width = w;
    if (buffer.height !== h) buffer.height = h;
    pixel.globalCompositeOperation = 'copy';
    pixel.drawImage(this.canvas, 0, 0, w, h);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = false;
    c.globalCompositeOperation = 'copy';
    c.drawImage(buffer, 0, 0, this.canvas.width, this.canvas.height);
    c.restore();
  }
  briefingOverlay(c, width, height) {
    if (!this.briefingPattern) {
      const tile = this.canvas.ownerDocument.createElement('canvas');
      tile.width = tile.height = 96;
      const video = tile.getContext('2d');
      if (!video) throw new Error('Unable to create briefing texture context');
      const random = seededRandom(9038);
      video.fillStyle = '#52737812';
      video.fillRect(0, 0, tile.width, tile.height);
      for (let i = 0; i < 1800; i++) {
        video.fillStyle = random() < .5 ? '#17242b18' : '#f3e7d316';
        video.fillRect(Math.floor(random() * tile.width), Math.floor(random() * tile.height), 1, 1);
      }
      video.fillStyle = '#0b152423';
      for (let y = 2; y < tile.height; y += 3) video.fillRect(0, y, tile.width, 1);
      this.briefingPattern = c.createPattern(tile, 'repeat');
      if (!this.briefingPattern) throw new Error('Unable to create briefing video pattern');
    }
    c.save();
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    c.globalCompositeOperation = 'saturation';
    c.fillStyle = '#80808059';
    c.fillRect(0, 0, width, height);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = this.briefingPattern;
    c.fillRect(0, 0, width, height);
    c.restore();
  }
  arcadeGlow(c, x, y, radius, strength) {
    if (!(radius > 0 && strength > 0)) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha *= strength * .48;
    c.drawImage(this.playerGlowTexture(), x - radius, y - radius, radius * 2, radius * 2);
    c.restore();
  }
  thermalOverlay(c, g) {
    const { width, height } = g.viewport;
    c.save();
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    c.globalCompositeOperation = 'color'; c.fillStyle = '#41649c'; c.fillRect(0, 0, width, height);
    c.globalCompositeOperation = 'source-over'; c.fillStyle = '#070e2452'; c.fillRect(0, 0, width, height);
    c.restore();

    // Heat comes from scene objects, not from bright pixels in the color pass.
    const { x, y, zoom } = g.camera, right = x + width / zoom, bottom = y + height / zoom;
    let remaining = width < 600 ? 60 : 120;
    const heat = (px, py, radius, strength) => {
      if (remaining <= 0 || !(strength > 0) || px + radius < x || px - radius > right || py + radius < y || py - radius > bottom) return;
      const sprite = this.playerGlowTexture();
      c.globalAlpha = Math.min(1, strength);
      c.drawImage(sprite, px - radius, py - radius, radius * 2, radius * 2);
      remaining--;
    };
    c.save(); c.globalCompositeOperation = 'screen';
    const p = g.player;
    if (p.health > 0) heat(p.x - Math.cos(p.angle) * 13, p.y - Math.sin(p.angle) * 13, 30, .85);
    for (const e of g.explosions) heat(e.x, e.y, e.size * .7, e.life / e.maxLife);
    for (const source of g.decals) if (source.burnTime > 0) heat(source.x, source.y, 36, wreckFireState(source).level);
    for (const source of g.props || []) if (source.burnTime > 0) heat(source.x, source.y, source.radius * 1.25, wreckFireState(source).level);
    for (const e of g.enemies) {
      if (e.health <= 0 || e.escaped) continue;
      heat(e.x - Math.cos(e.angle) * 8, e.y - Math.sin(e.angle) * 8, e.specialBoss ? 40 : 20, .74);
    }
    for (const b of g.bullets) {
      if (b.kind !== 'enemyRocket' && ((b.kind !== 'rocket' && b.kind !== 'enemyUnguidedRocket') || b.launchDelay > 0)) continue;
      const speed = Math.hypot(b.vx, b.vy) || 1;
      heat(b.x - b.vx / speed * 12, b.y - b.vy / speed * 12, 14, .9);
    }
    c.restore();
  }
  stormLens(c, { width, height }, time) {
    const { type, intensity } = this.env.weather;
    if (!this.settings.effects || type !== 'rain' || !intensity) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) time = 0;
    c.save(); c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    const count = Math.round(intensity * (width < 600 ? 6 : 11));
    for (let i = 0; i < count; i++) {
      const age = time / (4 + i % 4) + i * .618;
      const cycle = Math.floor(age), phase = age - cycle;
      const side = i % 2, u = ((i * 73 + cycle * 31) % 97) / 97;
      const x = width * (side ? .73 + u * .24 : .03 + u * .24);
      const slide = Math.max(0, (phase - .52) / .48) ** 2;
      const y = height * (.08 + ((i * 41 + cycle * 23) % 83) / 118) + slide * 68;
      const r = 5 + i % 4 * 3;
      c.globalAlpha = Math.min(1, phase * 8, (1 - phase) * 4) * .74;
      ellipse(c, x, y, r, r * (1.18 + slide), '#162b3b40');
      ellipse(c, x, y, r * .8, r * (.93 + slide), '#b9dfed28');
      ellipse(c, x - r * .31, y - r * .55, r * .29, r * .14, '#e3f7ff9a');
    }
    c.restore();
  }
  drawMuskiePrint(c, mark) {
    const { rear, front, shoeOffset, shoeHalfWidth } = QUARRY_CRAWLER.gait;
    c.scale(mark.scale, mark.scale);
    c.lineWidth = 1.5 / mark.scale;
    if (mark.kind === 'muskieBelly') {
      path(c, [[rear + 2, -13], [-31, -22], [25, -22], [front - 2, -13], [front - 2, 13],
        [25, 22], [-31, 22], [rear + 2, 13]], '#241912b0', '#eed2ac65');
      for (const side of [-1, 1]) {
        c.fillStyle = '#160e0ca8'; c.fillRect(-29, side * 13 - 2, 56, 4);
      }
    } else for (const y of [-shoeOffset, shoeOffset]) {
      path(c, [[rear, y - 6], [rear + 7, y - shoeHalfWidth], [front - 8, y - shoeHalfWidth], [front, y - 5],
        [front, y + 5], [front - 8, y + shoeHalfWidth], [rear + 7, y + shoeHalfWidth], [rear, y + 6]],
        '#241912cf', '#eed2ac75');
      for (let x = rear + 9; x < front - 6; x += 8) {
        c.fillStyle = '#e5c49866'; c.fillRect(x, y - 7, 2, 14);
      }
    }
  }
  draw(g, dt, upgrades = {}) {
    const c = this.ctx, W = g.world.width, H = g.world.height, vw = g.viewport.width, vh = g.viewport.height, t = g.visualTime, camera = g.camera, zoom = camera.zoom;
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0); c.clearRect(0, 0, vw, vh);
    c.setTransform(this.scale * zoom, 0, 0, this.scale * zoom, -camera.x * this.scale * zoom, -camera.y * this.scale * zoom);
    c.save(); if (g.state !== 'over' && this.settings.shake && g.shake > 0) { c.translate((Math.random() - .5) * g.shake, (Math.random() - .5) * g.shake); }
    const terrainMargin = this.settings.shake ? g.shake || 0 : 0;
    this.drawTerrain(c, { left: camera.x - terrainMargin, top: camera.y - terrainMargin, right: camera.x + vw / zoom + terrainMargin, bottom: camera.y + vh / zoom + terrainMargin }, this.scale * zoom);
    this.riverCurrent(c, g, t);
    drawSeaSurface(this, c, g, t);
    if (g.mission?.target && g.state === 'playing') {
      const x = g.mission.target[0] * W, y = g.mission.target[1] * H, radius = g.mission.radius;
      c.save(); c.strokeStyle = '#dbea9baa'; c.fillStyle = '#dbea9b0c'; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, radius, 0, TAU); c.fill(); c.setLineDash([12, 12]); c.stroke(); c.setLineDash([]);
      path(c, [[x, y - 15], [x + 15, y], [x, y + 15], [x - 15, y]], '#dbea9b');
      if (g.mission.stage === 'hold' && g.mission.hold > 0) {
        c.lineWidth = 5; c.beginPath(); c.arc(x, y, radius - 7, -Math.PI / 2, -Math.PI / 2 + TAU * g.mission.hold / g.mission.holdDuration); c.stroke();
      }
      c.restore();
    }
    for (const mark of g.treadMarks || []) {
      c.save(); c.translate(mark.x, mark.y); c.rotate(mark.angle); c.globalAlpha = clamp(mark.life / mark.maxLife, 0, 1) * .45;
      if (mark.kind === 'muskieShoes' || mark.kind === 'muskieBelly') this.drawMuskiePrint(c, mark);
      else if (mark.kind === 'kariGrind') {
        c.scale(mark.scale ?? 1, mark.scale ?? 1); c.globalAlpha *= .6;
        ellipse(c, 0, 0, 15, 12, '#9aa7b030');
        c.fillStyle = '#56636c'; for (const y of [-11, -4, 5, 12]) c.fillRect(-9, y, 18, .5);
      } else if (mark.kind === 'wake') {
        const left = clamp(mark.life / mark.maxLife, 0, 1), spread = 13 + (1 - left) * 22, wobble = Math.sin(mark.x * .31 + mark.y * .17) * 7;
        c.strokeStyle = '#eef8fa'; c.lineCap = 'butt';
        c.globalAlpha = left * .1; c.lineWidth = spread * 1.7; c.beginPath(); c.moveTo(-11, 0); c.lineTo(11, 0); c.stroke();
        c.lineCap = 'round'; c.globalAlpha = left * .42; c.lineWidth = 1 + left * 2.4;
        c.beginPath(); for (const side of [-1, 1]) { c.moveTo(-13, side * (spread + 2)); c.lineTo(11, side * (spread - 2)); } c.stroke();
        c.globalAlpha = left * .4; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-8, wobble); c.lineTo(5, wobble - 1); c.moveTo(0, -wobble * .6); c.lineTo(9, -wobble * .6 + 1); c.stroke();
      } else if (mark.kind === 'hover') {
        c.scale(mark.scale ?? 1, mark.scale ?? 1);
        c.globalAlpha *= .3; ellipse(c, 0, 0, 16, 17, '#9aa7b0');
        ellipse(c, 0, -16, 13, 1.4, '#6d7a85'); ellipse(c, 0, 16, 13, 1.4, '#6d7a85');
      } else if (mark.kind === 'lynx' && !mark.skid) {
        const offset = mark.trackOffset, width = mark.trackWidth;
        c.fillStyle = '#111812'; c.fillRect(-20, -offset - width / 2, 12, width); c.fillRect(-20, offset - width / 2, 12, width);
        c.fillStyle = '#2a3238'; for (const side of [-offset, offset]) { c.save(); c.translate(12, side); c.rotate(mark.steer || 0); c.fillRect(-9, -.8, 18, 1.6); c.restore(); }
      } else if (mark.skid) {
        for (const y of [-mark.trackOffset, mark.trackOffset]) {
          c.fillStyle = '#241811'; c.fillRect(-11, y - mark.trackWidth / 2, 22, mark.trackWidth);
          c.fillStyle = '#100e0b'; c.fillRect(-11, y - 6, 22, 3); c.fillRect(-11, y + 4, 22, 2);
        }
      } else {
        const length = mark.trackLength || 16, width = mark.trackWidth || 6, offset = mark.trackOffset || 18;
        c.fillStyle = '#111812'; c.fillRect(-length / 2, -offset - width / 2, length, width); c.fillRect(-length / 2, offset - width / 2, length, width);
      }
      c.restore();
    }
    for (const mark of g.shellMarks || []) this.shellMark(c, mark);
    this.drawSwayingTrees(c, g, t);
    for (const prop of g.props || []) this.prop(c, prop, t);
    for (const d of g.decals) {
      if (d.wreck) this.wreck(c, d);
      else { c.save(); c.translate(d.x, d.y); c.rotate(d.angle); ellipse(c, 0, 0, d.size, d.size * .66, '#1c211c88'); ellipse(c, 0, 0, d.size * .65, d.size * .42, '#0c150d66'); c.fillStyle = '#4a4b37'; c.fillRect(-11, -6, 21, 12); c.restore(); }
    }
    // A very slow cloud shadow drifts over the map.
    if (this.settings.effects) { c.save(); c.translate(camera.x * .3, camera.y * .3); const x = (t * 12) % (W + 600) - 300, cloud = c.createRadialGradient(x, H * .35, 30, x, H * .35, 380); cloud.addColorStop(0, '#14231524'); cloud.addColorStop(1, '#14231500'); c.fillStyle = cloud; c.fillRect(-W, -H, W * 3, H * 3); c.restore(); }
    this.waterGlints(c, t);
    this.rotorWash(c, g, t);
    this.weather(c, g, t);
    if (this.env.drawAtmosphere) this.env.drawAtmosphere(c, {
      game: g, environment: this.env, geometry: this.geometry, state: this.biomeAtmosphere ??= {},
      enabled: this.settings.effects && !matchMedia('(prefers-reduced-motion: reduce)').matches
    });
    for (const p of g.pickups) this.powerup(c, p, t, g.player);
    for (const p of g.particles) if (p.screenSmoke) this.screenSmoke(c, p, SCREEN_SMOKE_RENDER.behind);
    const reducedBossEffects = !this.settings.effects || matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const e of g.enemies) {
      if (e.shipParts) drawBorealisLights(this, c, e, t);
      this.commanderSpotlight(c, e, g.player);
      const fadingWave = e.dozerPhase === 'overheat' && e.dozerTimer > QUARRY_DOZER.overheat - QUARRY_DOZER.waveFade;
      if (e.health > 0 && (e.dozerPhase === 'windup' || e.dozerPhase === 'warning' || e.dozerPhase === 'discharge' || fadingWave)) this.drawBastionAttack(c, e, reducedBossEffects);
    }
    const seaLinks = this.geometry?.sea?.links;
    for (const e of g.enemies) {
      if (seaLinks?.length && e.movingVehicle?.amphibious) {
        // Hovercraft slide under the sea bridges.
        c.save(); c.beginPath(); c.rect(e.x - 160, e.y - 160, 320, 320);
        for (const { x, y, vertical, length, width } of seaLinks) { const w = vertical ? width + 12 : length, h = vertical ? length : width + 12; c.rect(x - w / 2, y - h / 2, w, h); }
        c.clip('evenodd'); this.enemy(c, e, t, g.player); c.restore();
      } else this.enemy(c, e, t, g.player);
      if (e.crawlerAttack && e.health > 0) this.drawMuskieAttack(c, e, reducedBossEffects);
    }
    for (const p of g.particles) if (p.screenSmoke) this.screenSmoke(c, p, SCREEN_SMOKE_RENDER.front);
    if (g.state === 'ready') { this.enemy(c, { x: camera.x + vw * .7 / zoom, y: camera.y + vh * .73 / zoom, angle: -2.2, type: 'tank', health: 3, maxHealth: 3 }, t); this.enemy(c, { x: camera.x + vw * .87 / zoom, y: camera.y + vh * .57 / zoom, angle: -2.5, type: 'tank', health: 3, maxHealth: 3 }, t); }
    for (const b of g.bullets) {
      if (b.kind === 'muskieLaser') this.drawMuskieLaser(c, b);
      else if (b.kind === 'interceptor' && !b.cannonRoundScale) {
        c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx)); c.scale(1, .75);
        // The streak never reaches back past the launch tube.
        const length = clamp((MISSILE_INTERCEPTOR.life - b.life) * MISSILE_INTERCEPTOR.speed, 34, 150);
        if (this.settings.effects) {
          c.save(); c.globalCompositeOperation = 'lighter';
          c.globalAlpha = .75; c.drawImage(this.tracerGlowTexture(), -length, -9, length + 10, 18);
          c.globalAlpha = .8; c.drawImage(this.playerGlowTexture(), -24, -20, 40, 40);
          c.restore();
        }
        const trail = c.createLinearGradient(-length, 0, -4, 0);
        trail.addColorStop(0, '#ffb15e00'); trail.addColorStop(.6, b.friendly ? '#8fdcff88' : '#ff9b4a88'); trail.addColorStop(1, b.friendly ? '#e2f8ff' : '#fff0bd');
        path(c, [[-length, 0], [-4, -2.6], [-4, 2.6]], trail);
        if (this.settings.effects) {
          c.strokeStyle = b.friendly ? '#d9f6ff99' : '#fff1cb99'; c.lineWidth = 1.1; c.beginPath();
          c.moveTo(-14, -9); c.lineTo(8, 0); c.lineTo(-14, 9); c.stroke();
        }
        path(c, [[-6, -2], [2, -2], [6, 0], [2, 2], [-6, 2]], '#fff1cb');
        path(c, [[-6, -4], [-2, -2], [-2, 2], [-6, 4]], b.friendly ? '#78cbea' : '#db7745');
        c.restore();
      } else if (b.kind === 'rocket' || b.kind === 'enemyRocket' || b.kind === 'enemyUnguidedRocket') this.missile(c, b);
      else if (b.friendly && b.kind === 'gun' && b.tracer) this.gunProjectile(c, b);
      else if (b.minigunRound) this.minigunRound(c, b);
      else this.bullet(c, b);
    }
    for (const warning of g.warnings || []) {
      if (warning.shell) this.incomingShell(c, warning);
      c.save(); c.globalAlpha = .5 + .5 * Math.abs(Math.sin(t * 9)); c.strokeStyle = '#ffb46f'; c.lineWidth = 2; c.beginPath(); c.arc(warning.x, warning.y, warning.radius, 0, TAU); c.stroke();
      c.beginPath(); c.moveTo(warning.x - 8, warning.y); c.lineTo(warning.x + 8, warning.y); c.moveTo(warning.x, warning.y - 8); c.lineTo(warning.x, warning.y + 8); c.stroke(); c.restore();
    }
    if (g.player.health > 0) {
      if (g.player.dashTime > 0) { for (let i = 1; i < 4; i++)this.helicopter(c, { ...g.player, x: g.player.x - g.player.vx * .026 * i, y: g.player.y - g.player.vy * .026 * i }, t, true); }
      c.globalAlpha = g.player.invulnerable > 0 && Math.floor(t * 18) % 2 === 0 ? .55 : 1; this.helicopter(c, g.player, t); c.globalAlpha = 1;
      if (g.player.shieldTime > 0) {
        c.save(); c.strokeStyle = POWERUPS.shield.color; c.fillStyle = '#83d7ed0b'; c.lineWidth = 2;
        c.beginPath(); c.arc(g.player.x, g.player.y, 46, 0, TAU); c.fill(); c.stroke();
        if (g.touch) { c.lineWidth = 4; c.beginPath(); c.arc(g.player.x, g.player.y, 46, -Math.PI / 2, -Math.PI / 2 + TAU * g.player.shieldTime / POWERUPS.shield.duration); c.stroke(); } c.restore();
      }
      if (g.player.invulnerable > 0) { c.strokeStyle = '#dbea9b40'; c.lineWidth = 1; c.beginPath(); c.arc(g.player.x, g.player.y, 43, 0, TAU); c.stroke(); }
    }
    for (const p of g.particles) { if (p.screenSmoke) continue; if (p.smoke) { this.smoke(c, p, p.fume ? .15 : p.gunFume ? .4 : 1); } else if (p.flare) { this.flare(c, p); } else if (p.contactFlash) { this.missileImpact(c, p); } else if (p.flakFlash) { c.save(); c.globalAlpha = clamp(p.life / p.maxLife, 0, 1); const glow = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size); glow.addColorStop(0, '#fff6d0ee'); glow.addColorStop(.4, '#ff9c4ca0'); glow.addColorStop(1, '#ff792600'); c.fillStyle = glow; c.fillRect(p.x - p.size, p.y - p.size, p.size * 2, p.size * 2); c.restore(); } else { c.globalAlpha = clamp(p.life / p.maxLife, 0, 1); c.strokeStyle = p.color; c.lineWidth = p.size; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .025, p.y - p.vy * .025); c.stroke(); c.globalAlpha = 1; } } c.globalAlpha = 1;
    for (const e of g.explosions) { if (e.style === 'fuel') { this.fuelExplosion(c, e); continue; } if (e.style === 'emp') { this.empExplosion(c, e); continue; } if (e.style === 'tankBlast') { this.tankBlast(c, e); continue; } if (e.style === 'muskieCore') { c.globalAlpha = 1; this.drawMuskieCoreCloud(c, e); continue; } const progress = 1 - e.life / e.maxLife; c.globalAlpha = (1 - progress) * .75; c.strokeStyle = '#ffcf8b'; c.lineWidth = 3 * (1 - progress); c.beginPath(); c.arc(e.x, e.y, e.size * progress, 0, TAU); c.stroke(); if (progress < .4) { const flash = c.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.size * .6); flash.addColorStop(0, '#fff6c9aa'); flash.addColorStop(1, '#ffc06b00'); c.fillStyle = flash; c.fillRect(e.x - e.size, e.y - e.size, e.size * 2, e.size * 2); } } c.globalAlpha = 1;
    if (this.settings.arcadeBloom) {
      for (const e of g.explosions) this.arcadeGlow(c, e.x, e.y, e.size * 1.15, (e.life / e.maxLife) ** 3);
      for (const p of g.particles) if (p.flare) this.arcadeGlow(c, p.x, p.y, p.size * 5, p.life / p.maxLife);
    }
    const lighting = TIME_OF_DAY[this.env.time];
    if (lighting.sceneAlpha) {
      c.save(); c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      c.globalAlpha = lighting.sceneAlpha; c.fillStyle = lighting.tint; c.fillRect(0, 0, vw, vh);
      c.restore();
    }
    if (this.settings.pixel) this.pixelateScene(c, vw, vh);
    else if (this.settings.inkComic) this.comicOverlay(c, vw, vh, true);
    else if (this.settings.comic) this.comicOverlay(c, vw, vh);
    else if (this.settings.briefing) this.briefingOverlay(c, vw, vh);
    else if (this.settings.thermal) this.thermalOverlay(c, g);
    else if (this.settings.chopperCam) {
      c.save();
      c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      c.globalCompositeOperation = 'color';
      c.fillStyle = '#50c96b';
      c.fillRect(0, 0, vw, vh);
      c.restore();
    }
    this.foregroundRain(c, g.viewport, t);
    this.stormLens(c, g.viewport, t);
    this.damageStatic(c, g, t);
    this.empOverlay(c, g, t);
    this.whiteoutOverlay(c, g, t);
    if (g.touch && g.player.health > 0) this.activePowerups(c, g.player, camera, g.viewport, g.testRange?.unlimited ? g.testRange.powerup : null);
    for (const f of g.floaters) { c.globalAlpha = clamp(f.life, 0, 1); c.font = `bold ${f.big ? 19 : 12}px monospace`; c.fillStyle = f.color; c.textAlign = 'center'; c.fillText(f.text, f.x, f.y); } c.globalAlpha = 1;
    // Enemy arrival indicators give the pilot time to react.
    if (g.state === 'playing' && !(g.player.empTime > 0)) for (const e of g.enemies) {
      if (e.health <= 0 || e.escaped || e.movingVehicle?.jet) continue;
      const left = camera.x, right = left + vw / zoom, top = camera.y, bottom = top + vh / zoom;
      // A ship only needs a pointer while no part of its hull is in view.
      if (e.shipParts && e.x + BOREALIS.halfLength > left && e.x - BOREALIS.halfLength < right && e.y + BOREALIS.halfBeam > top) continue;
      if (e.x < left + 15 || e.x > right - 15 || e.y < top + 15 || e.y > bottom - 15) {
        const x = clamp(e.x, left + 18, right - 18), y = clamp(e.y, top + 100 / zoom, bottom - 70 / zoom);
        c.save(); c.translate(x, y); c.rotate(Math.atan2(e.y - (top + vh / (2 * zoom)), e.x - (left + vw / (2 * zoom))));
        path(c, [[6, 0], [-5, -5], [-5, 5]], '#efaa76'); c.restore();
      }
    }
    if (g.mission?.target && g.state === 'playing') {
      const tx = g.mission.target[0] * W, ty = g.mission.target[1] * H;
      const x = clamp(tx, camera.x + 35 / zoom, camera.x + (vw - 35) / zoom), y = clamp(ty, camera.y + 220 / zoom, camera.y + (vh - 90) / zoom);
      if (x !== tx || y !== ty) {
        c.save(); c.translate(x, y); c.rotate(Math.atan2(ty - y, tx - x));
        path(c, [[14, 0], [-9, -9], [-4, 0], [-9, 9]], '#dbea9b'); c.restore();
      }
    }
    c.restore();
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    if (g.state === 'playing' && g.player.health > 0) {
      this.jetApproaches(c, g);
      if (g.touch) this.contextualAbilities(c, g, upgrades);
      this.missileLocks(c, g);
      this.missileWarnings(c, g);
    }
    if (g.state === 'playing' && !g.touch) {
      const x = (g.pointer.x - camera.x) * zoom, y = (g.pointer.y - camera.y) * zoom, colour = CROSSHAIR[this.settings.crosshair] ?? CROSSHAIR.green;
      c.save(); c.translate(x, y); c.lineCap = 'round';
      c.beginPath(); c.arc(0, 0, 12, 0, TAU);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(dx * 7, dy * 7); c.lineTo(dx * 21, dy * 21); }
      // Wide soft strokes instead of a canvas shadow; they stay visible on snow and sand.
      for (const [width, style] of [[6, `${colour.glow}1c`], [3, colour.edge], [1.4, `${colour.core}d0`]]) { c.lineWidth = width; c.strokeStyle = style; c.stroke(); }
      ellipse(c, 0, 0, 1.6, 1.6, `${colour.core}c0`);
      const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      const pulse = reduced ? 1 : .8 + .2 * Math.cos(g.time * TAU * 2), mirrored = x < 90;
      this.crosshairHull(c, g, colour, mirrored, pulse);
      this.crosshairWeapons(c, g, upgrades, colour, mirrored, y > vh - 60, pulse);
      this.crosshairPowerups(c, g, y < 90 ? 70 : y > vh - 60 ? -70 : -56);
      this.hullWarnings(c, g, 0, y < 90 ? 94 : y > vh - 60 ? -94 : y > vh - 100 ? -80 : 66, reduced);
      this.crosshairEnemies(c, g);
      this.crosshairHit(c, g); c.restore();
    } else if (g.state === 'playing') {
      const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.hullWarnings(c, g, (g.player.x - camera.x) * zoom, (g.player.y - camera.y) * zoom + 84, reduced);
    }
    const mobileControls = typeof matchMedia === 'function' && matchMedia('(pointer:coarse), (max-width:600px)').matches;
    if (g.state === 'playing' && vw > 1000 && !mobileControls) {
      const x = 110, y = vh - 130, r = 64, sweep = t * 1.3 % TAU;
      const radarRange = this.radarRange(g), radarScale = (r - 7) / radarRange;
      c.save(); c.translate(x, y);
      ellipse(c, 0, 0, r, r, '#111f1288');
      c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip();
      const trail = 1.2, segments = 32;
      c.fillStyle = '#dbea9b';
      for (let i = 0; i < segments; i++) {
        const start = sweep - trail + i * trail / segments;
        c.globalAlpha = .2 * ((i + 1) / segments) ** 2;
        c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, start, start + trail / segments); c.closePath(); c.fill();
      }
      c.globalAlpha = 1; c.strokeStyle = '#c9df8a38'; c.lineWidth = 1;
      for (const rr of [r * .5, r]) { c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.stroke(); }
      c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r); c.stroke();
      c.strokeStyle = '#dbea9bcc';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(sweep) * r, Math.sin(sweep) * r); c.stroke();
      const jammed = g.player.empTime > 0;
      if (jammed) {
        const random = seededRandom(Math.floor(t * 18) + 7);
        c.fillStyle = '#9fe0ff';
        for (let i = 0; i < 60; i++) { c.globalAlpha = .15 + random() * .45; c.fillRect((random() - .5) * 2 * r, (random() - .5) * 2 * r, 1 + random() * 5, 1); }
        c.globalAlpha = 1; c.font = 'bold 10px monospace'; c.textAlign = 'center'; c.fillStyle = '#bfeaff'; c.fillText(this.translateLabel('emp.noSignal'), 0, 4);
      }
      if (!jammed) for (const e of g.enemies) {
        if (e.health <= 0 || Math.hypot(e.x - g.player.x, e.y - g.player.y) > radarRange) continue;
        const dx = (e.x - g.player.x) * radarScale, dy = (e.y - g.player.y) * radarScale;
        const age = (sweep - Math.atan2(dy, dx) + TAU) % TAU;
        const echo = Math.exp(-age * 1.5);
        c.globalAlpha = .25 + .75 * echo;
        ellipse(c, dx, dy, 2, 2, '#efae7c');
        c.globalAlpha = .3 * echo;
        ellipse(c, dx, dy, 4.5, 4.5, '#efae7c');
      }
      c.globalAlpha = 1;
      if (g.mission?.target) {
        const dx = (g.mission.target[0] * W - g.player.x) * radarScale, dy = (g.mission.target[1] * H - g.player.y) * radarScale;
        const targetDistance = Math.hypot(dx, dy), beyondRange = targetDistance > r - 7, factor = beyondRange ? (r - 7) / targetDistance : 1;
        const tx = dx * factor, ty = dy * factor;
        if (beyondRange) {
          c.save(); c.translate(tx, ty); c.rotate(Math.atan2(dy, dx));
          path(c, [[4, 0], [-3, -3], [-3, 3]], '#dbea9b'); c.restore();
        } else path(c, [[tx, ty - 3], [tx + 3, ty], [tx, ty + 3], [tx - 3, ty]], '#dbea9b');
      }
      c.save(); c.rotate(g.player.angle);
      path(c, [[5, 0], [-3, -3], [-1, 0], [-3, 3]], '#dbea9b', '#172513'); c.restore();
      c.restore();
    }
  }
}
