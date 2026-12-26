import { ENEMY_DATA } from './enemy-data.js';
import { LEVEL_DATA } from './level-data.js';
import { WEAPON_DATA } from './weapon-data.js';
export const ENEMIES = ENEMY_DATA;
export const MAPS = LEVEL_DATA;
export const WEAPONS = WEAPON_DATA;
export const DIFFICULTY_SCORE_MULTIPLIERS = { easy: .75, normal: 1, hard: 1.5 };
export const ARTILLERY = {deploymentTime:2,volleyCount:9,repositionMargin:90,turretOffset:-8,barrelTip:56};
export const COMMANDER = {wave:15,healthMultiplier:5,speed:18,radius:112,scale:1.8,shellCount:12,shellInterval:.3,shellBarrelTip:15+49*1.3,shellSpeedMultiplier:1.8,shellDamageMultiplier:2,reloadTime:1,cannonCount:30,cannonOffset:5,advanceTime:3,turnMultiplier:.125,spotlightFlickerTime:1.2,exhaustForward:-66,exhaustOffset:24,trackOffset:72,trackLength:96,trackWidth:24};
export const ROCKET_IGNITION_DELAY = .3;
export const OTRERA = {
  name: 'Otrera', arrivalFraction: .9, rackSides: [-1, 1], rackSize: 5, rackShift: -19, rocketRange: 1350,
  phases: [
    { gunRange: 920, burstMultiplier: 1, healthCap: 1 },
    { distance: 900, gunRange: 0, burstMultiplier: 0, healthCap: .66 },
    { distance: 450, gunRange: 540, burstMultiplier: 2, healthCap: .33 }
  ],
  repairDelay: 6, repairRate: .01,
  cannonHeatPerShot: .055, cannonCoolTime: 2.4, cannonCoolingDelay: .15,
  salvoCount: 6, salvoSpeed: 480, salvoLife: 3.3, salvoDamage: 12, salvoLead: 1.65, salvoSpread: .055,
  missileDamage: 20, missileLife: 4.2, missileLead: .55
};
export const otreraPhase = enemy => {
  const health = enemy.health / enemy.maxHealth;
  return health < OTRERA.phases[2].healthCap ? 2 : health < OTRERA.phases[1].healthCap ? 1 : 0;
};
// Bastion keeps the quarryDozer identifier for ranked runs and statistics.
export const QUARRY_DOZER = {
  bursts: 4, gunX: 30, gunY: 9, rackX: 6, rackY: 13, ramRange: 540,
  opening: .36, salvo: .56, closing: .36, rocketInterval: .26, watch: 1,
  rocket: { speed: 215, maxSpeed: 520, acceleration: 140, turn: 2.5, life: 6, damage: 16 },
  range: 260, windup: 1.05, chargeSpeed: 410, accelerationTime: .55,
  boosterX: -47, boosterY: 21,
  brakeTime: .84, skidYaw: .12,
  capacity: 28, shieldAngle: Math.PI / 4, warning: .65, discharge: .8, overheat: 2.8,
  waveAngle: Math.PI / 3, waveDamage: 32, bonusDamage: 40, waveFade: .34
};
// Kári: huge Tundra hovercraft. Fans are the weak points; turned on the player they blow a Gale.
// Local hull units; the vehicle scale applies. Stage = fans lost (0, 1, 2).
export const KARI = {
  fans: [[-58, -25], [-58, 25]], fanRadius: 17, fanHealth: .14, liftFan: [-4, 0], liftRadius: 16, bayX: -37, interceptors: [[24, -25], [24, 25]], interceptorTube: 10, sponsons: [[6, -41], [6, 41]], barrel: 26,
  sternX: -72, sweep: .3, sweepRate: 2.4, gunArc: [-.5, 2.7], spinUp: .7, spinDown: .5,
  orbitSpeed: .7,
  suction: { inner: 110, range: 230, slow: .5 },
  missiles: { first: 1, interval: 2, speed: 200, maxSpeed: 470, acceleration: 260, turn: 2, life: 5, damage: 16 },
  gale: { first: 5, interval: [9, 6], align: 2.4, spool: 1.4, blow: 2.8, recover: 1.3, range: 950, halfAngle: [.36, .24],
    push: [250, 220], rocketPush: 1600, alignTurn: 1.15, blowTurn: .3, whiteout: 3.5 },
  lurch: { yaw: .35, wobble: .5, rate: 1.6 },
  drones: { first: 1.5, interval: 6.5, cap: 3 },
  arena: {
    dryPonds: [[.5, .5, .2, .14, .25]], dryBeds: [], roads: [], groveCount: 7,
    compounds: [[.13, .16, .62], [.87, .19, .58], [.14, .85, .55], [.86, .84, .6]]
  }
};
// BOREALIS: icebreaker warship moored on the frozen shore. Heading is always +x, land lies to +y; hull units are world pixels.
// Phase 1 moored, phase 2 under way (after `breakaway` weapons are lost), phase 3 engine room exposed (after `breach`).
export const BOREALIS = {
  halfLength: 900, halfBeam: 150, offshore: 195,
  parts: [
    ['gunFront', 'gun', 560, 0, 46], ['hatchFront', 'hatch', 400, 0, 38], ['flakFront', 'flak', 290, 80, 26],
    ['lightFront', 'light', 170, 100, 24], ['engine', 'engine', -190, 0, 58], ['lightAft', 'light', -300, 100, 24],
    ['flakAft', 'flak', -380, 80, 26], ['hatchAft', 'hatch', -480, 0, 38], ['gunAft', 'gun', -610, 0, 46], ['deck', 'deck', -770, 0, 60]
  ],
  partHealth: { gun: .1, flak: .07, light: .04, hatch: .08, deck: .24, engine: .35 },
  breakaway: 5, breach: 7, sinkTime: 7,
  sail: { delay: 2.4, speed: 58, damagedSpeed: 24, acceleration: 22, reach: 700 },
  light: { range: 950, speed: 235, trackSpeed: 205, catchRadius: 62, loseRadius: 120, alertTime: 3.5 },
  gun: { range: 1080, reload: 4.6, alertReload: 2.8, flight: 1.25, blast: 82, damage: 22, scatter: 170, barrel: 90, spacing: 16, turn: 1.5, fireball: 64, muzzleBlast: 125, impactFireball: 1.35 },
  flak: { range: 640, rounds: 14, interval: .075, pause: 2.6, alertPause: 1.5, speed: 600, damage: 3, spread: .09, turn: 3.6, interceptRange: 430, interceptTime: 2.8 },
  hatch: { range: 1150, swing: 2.4, rackScale: 1.3, rest: 5.2, opening: .7, open: 2.8, closing: .6, missiles: 3, interval: .42, speed: 190, maxSpeed: 440, acceleration: 230, turn: 1.9, life: 5, damage: 14 },
  deck: { range: 1200, first: 6, interval: 7.5, cap: 3 },
  broadside: { first: 5, interval: 9, warning: 1.3, step: .09, speed: 400, damage: 13, life: 2.1, range: 760, ports: [-660, -550, -430, -300, -170, -40, 90, 220, 350, 480] },
  lastStand: { interval: 2.6, rockets: 3, speed: 330, damage: 14, life: 3, spread: .3, range: 900 },
  arena: {
    sea: { shore: .25, quay: 1000 }, landing: [.5, .355], dryPonds: [], dryBeds: [], groveCount: 12,
    compounds: [[.2, .5, .7], [.79, .53, .7], [.38, .76, .8], [.74, .84, .6]],
    roads: [
      { pts: [[-.06, .42], [.2, .4], [.32, .41], [.5, .42], [.68, .43], [.84, .4], [1.06, .43]], curve: true, width: 76, shoulder: 105, surface: '#343f3288', edge: '#9a96754a', centre: true, surfaceType: 'asphalt' },
      { pts: [[.57, .42], [.57, .66], [.6, 1.05]], curve: false, width: 39, shoulder: 53, surface: '#424c3877', edge: '#9a967530', centre: false, surfaceType: 'dirt' }
    ]
  }
};
// Where a lobbed naval shell appears on screen: on its line to the warning circle, lifted towards the camera halfway.
export function lobbedShellAt(warning, progress = clamp(1 - warning.life / warning.total, 0, 1)) {
  const { x0, y0 } = warning.shell, height = Math.sin(progress * Math.PI);
  return { x: x0 + (warning.x - x0) * progress, y: y0 + (warning.y - y0) * progress - 34 * height, height, progress };
}
// Half the hull width at a hull x position; 0 outside the hull.
export function borealisHalfWidth(x) {
  const { halfLength, halfBeam } = BOREALIS;
  if (Math.abs(x) >= halfLength) return 0;
  if (x > 470) return halfBeam * (1 - ((x - 470) / (halfLength - 470)) ** 2.1) ** .72;
  if (x < -790) return halfBeam * (.74 + .26 * Math.sqrt(1 - ((-790 - x) / (halfLength - 790)) ** 2));
  return halfBeam;
}
export function borealisContains(enemy, x, y, margin = 0) {
  const width = borealisHalfWidth(x - enemy.x);
  return width > 0 && Math.abs(y - enemy.y) < width + margin;
}
// Named bosses by wave. The schedule repeats with the map list; other boss waves use the regional boss.
const NAMED_BOSSES = { 30: 'penthesilea', 35: 'quarryDozer', 40: 'quarryDozer', 45: 'quarryCrawler', 50: 'kari', 55: 'kari', 60: 'borealis' };
export const namedBossForWave = wave => NAMED_BOSSES[(Math.max(1, wave) - 1) % MAPS.length + 1] ?? null;
export const kariStage = enemy => enemy.kariFans ? enemy.kariFans.filter(fan => fan.disabled).length : 0;
export function bastionSkidDistance(t) {
  return QUARRY_DOZER.chargeSpeed*QUARRY_DOZER.brakeTime*(.35*t*t+.1*t*t*t);
}
export function bastionShield(e) {
  return ['approach','watch','align','windup','push'].includes(e.dozerPhase);
}
// Muskie retains its original quarryCrawler ID for saved statistics.
export const QUARRY_CRAWLER = { driveTime: 7, rechargeTime: 4, hatchTime: .55, stepTime: 1.65, plantPhase: .4, coreRadius: 19,
  meltdown: { coreDelay: 1.45, cloudLife: 3.6, arcLife: 2.45, arcRange: 255, arcDamage: 30 },
  burnPoints: [[0, 0], [20, -16], [-21, 8], [-23, -20], [27, 12], [-19, 27], [15, -29], [-30, -5], [8, 21]],
  gait: { shoeOffset: 32, shoeTravel: 13, rear: -41, front: 40, shoeHalfWidth: 10, bellyShake: 9 },
  drones: { count: 10, firstLaunch: .42, interval: .34, damage: 24, bayX: -21, bayY: 21, bayLength: 23, bayWidth: 12 },
  weaponMount: { x: 35, muzzle: 25, barrels: [-8, 0, 8] },
  weapons: [
    { kind: 'arcCutter', windup: 1, active: .42, range: 2340, width: 23, damage: 34, sparkSpeed: 4212 },
    { kind: 'laserBolts', windup: .65, active: 1.05, range: 740, speed: 880, damage: 9, interval: .105, boltLife: .9 },
    { kind: 'capacitorRockets', windup: .75, active: .48, range: 740, speed: 660, damage: 26, width: 14, halfSpan: 115, minFlightTime: 1 / 3 }
  ] };
export const PENTHESILEA = {
  turbines: [[42,-47],[0,-64],[-45,-47],[42,47],[0,64],[-45,47]],
  turbineRadius: 15, turbineHealth: .18, criticalLoss: 4, gunX: 24, gunY: 16, barrel: 19,
  shieldRadius: 19, transferWarning: .85, separationTime: 3.6, rotorStart: 1.6,
  gunPitch: .88, missiles: 6, missileDamage: 16, missileInterval: .23,
  flares: { range: 540, chance: .95, count: 4, interval: .09, life: .65 }
};
export const isBossEnemy = enemy => ['boss', 'otrera', 'penthesilea', 'quarryCrawler', 'quarryDozer', 'kari', 'borealis'].includes(enemy.type);
// The ocean borrows Otrera until its own bosses arrive: Goliath cannot swim.
export const regionalBoss = map => ['forest', 'ocean'].includes(map.tiles?.biome ?? map.layout) ? 'otrera' : 'boss';
export const LEGACY_JET_TYPES = { a10: 'warpig', f16: 'frmFighter' };
export const JETS = {
  warpig: { name: 'HM-AJ Warpig', stages: ['acquire', 'cannon', 'missiles'], attackRange: 1200, missileRange: 750, missileLife: 4.5, missileCount: 1, missileDamage: 18, missileInterval: .18, spinUp: .6, maxActive: 2 },
  frmFighter: { name: 'FRM Fighter', stages: ['acquire', 'missiles', 'distract'], attackRange: 1600, missileRange: 825, missileLife: 4.5, missileCount: 2, missileDamage: 20, missileInterval: .16, rocketBursts: 2, maxActive: 1 }
};
// Jets can arrive as a two-ship flight. Tactics escalate with the wave: cover -> pair strike -> pincer.
export const JET_FLIGHTS = {
  chance: { base: .2, perWave: .03, max: .65, difficulty: { easy: -.1, normal: 0, hard: .1 } },
  tactics: [
    { until: 6, pool: ['cover'] },
    { until: 11, pool: ['cover', 'pair'] },
    { until: 16, pool: ['cover', 'pair', 'pincer'] },
    { until: Infinity, pool: ['pair', 'pincer'] }
  ],
  behind: 170, aside: 150, coverAside: 480, lane: 110, lookAhead: 200, pincerTimeout: 8, regroupTimeout: 6
};
export function jetFlightChance(wave, difficulty = 'normal') {
  const config = JET_FLIGHTS.chance;
  return clamp(config.base + wave * config.perWave + (config.difficulty[difficulty] ?? 0), 0, config.max);
}
export function jetFlightTactic(wave, difficulty = 'normal', random = Math.random) {
  const shifted = wave + ({ easy: -2, normal: 0, hard: 3 }[difficulty] ?? 0);
  const { pool } = JET_FLIGHTS.tactics.find(tier => shifted < tier.until);
  return pool[Math.floor(random() * pool.length)];
}
export function jetPassStage(enemy, pass = enemy.jetPass ?? 1) {
  return enemy.jetScout ? 'acquire' : JETS[enemy.type].stages[(pass - 1) % JETS[enemy.type].stages.length];
}
export const TAU = Math.PI * 2;
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a, b, t) => a + (b - a) * t;
export function selectRocketTarget(enemies, origin) {
  let target = null, nearest = Infinity;
  for (const enemy of enemies) {
    if (enemy.health <= 0 || enemy.escaped) continue;
    const turbine = selectTurbine(enemy, origin);
    const d = distance(turbine?.lock ?? enemy, origin);
    if (d < nearest) { target = enemy; nearest = d; }
  }
  return target;
}
export function selectTurbine(enemy, origin, autoAim = false) {
  const parts = enemy?.turbines ?? enemy?.kariFans ?? enemy?.shipParts;
  if (!parts) return null;
  // A ship is far too long to aim at its centre: always take the nearest exposed part.
  const ship = Boolean(enemy.shipParts);
  let closest = null, nearest = autoAim && !ship ? distance(enemy, origin) : Infinity;
  for (const turbine of parts) {
    if (turbine.disabled || turbine.shielded) continue;
    const gap = distance(turbine.lock, origin);
    if (gap < nearest && (autoAim || ship || gap <= turbine.lock.radius + 8)) {
      closest = turbine;
      nearest = gap;
    }
  }
  return closest;
}
export function armorDamageMultiplier(enemy,origin){
  if(enemy.turbines)return .38;
  if(enemy.unrestricted&&enemy.noseShield&&origin){
    const dx=origin.x-enemy.x,dy=origin.y-enemy.y;
    if(dx*Math.cos(enemy.angle)+dy*Math.sin(enemy.angle)>Math.hypot(dx,dy)*.72)return 0;
  }
  if(enemy.type==='quarryDozer'&&origin){
    const dx=origin.x-enemy.x,dy=origin.y-enemy.y;
    const forward=dx*Math.cos(enemy.angle)+dy*Math.sin(enemy.angle);
    const edge=Math.hypot(dx,dy)*Math.cos(QUARRY_DOZER.shieldAngle);
    if(bastionShield(enemy)&&forward>edge)return 0;
    if(enemy.dozerPhase==='overheat'&&forward < -edge)return 2;
  }
  const directional=enemy.movingVehicle?.directionalArmor??['tank','boss','artillery','aa'].includes(enemy.type);
  if(!origin||!directional)return 1;
  const dx=origin.x-enemy.x,dy=origin.y-enemy.y,length=Math.hypot(dx,dy);
  if(!length)return 1;
  const facing=(dx*Math.cos(enemy.angle)+dy*Math.sin(enemy.angle))/length;
  return facing>=Math.SQRT1_2?1:facing<=-Math.SQRT1_2?1.7:1.4;
}
export function turn(current, target, rate) {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + delta * clamp(rate, 0, 1);
}
export function predictIntercept(origin, target, speed, maxTime) {
  const dx = target.x - origin.x, dy = target.y - origin.y, vx = target.vx ?? 0, vy = target.vy ?? 0;
  const a = vx * vx + vy * vy - speed * speed, b = 2 * (dx * vx + dy * vy), c = dx * dx + dy * dy;
  let time = Infinity;
  // Solve the constant-velocity intercept and choose the earliest future meeting.
  if (Math.abs(a) < 1e-6) {
    if (b < 0) time = -c / b;
  } else {
    const discriminant = b * b - 4 * a * c;
    if (discriminant >= 0) {
      const root = Math.sqrt(discriminant), first = (-b - root) / (2 * a), second = (-b + root) / (2 * a);
      time = Math.min(first >= 0 ? first : Infinity, second >= 0 ? second : Infinity);
    }
  }
  // An unreachable target is pursued directly rather than led indefinitely.
  const lead = Number.isFinite(time) ? clamp(time, 0, maxTime) : 0;
  return { x: target.x + vx * lead, y: target.y + vy * lead };
}
export function segmentHitsCircle(ax, ay, bx, by, cx, cy, radius) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((cx - ax) * dx + (cy - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(ax + dx * t - cx, ay + dy * t - cy) <= radius;
}
export function segmentCircleHitTime(ax, ay, bx, by, cx, cy, radius) {
  const dx = bx - ax, dy = by - ay, fx = ax - cx, fy = ay - cy;
  const c = fx * fx + fy * fy - radius * radius;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy, projection = fx * dx + fy * dy;
  if (!a || projection >= 0) return null;
  const discriminant = projection * projection - a * c;
  if (discriminant < 0) return null;
  const time = (-projection - Math.sqrt(discriminant)) / a;
  return time >= 0 && time <= 1 ? time : null;
}
export function wavePlan(wave, difficulty = 'normal', reinforcements = null) {
  const factor = { easy: 0.8, normal: 1, hard: 1.2 }[difficulty] || 1;
  const boss = wave % 5 === 0;
  const specialBoss=wave===COMMANDER.wave;
  const plan = { count: boss&&!specialBoss ? 5 + Math.floor(wave / 2) : Math.round((4 + wave * 2) * factor),specialBoss,
    interval: Math.max(0.4, 1.6 - wave * 0.065), boss,
    health: 1 + Math.floor((wave - 1) / 5) * 0.18,
    damage: ({ easy: 0.7, normal: 1, hard: 1.3 }[difficulty] || 1),
    scoreMultiplier: DIFFICULTY_SCORE_MULTIPLIERS[difficulty] || 1 };
  if(reinforcements){
    const {count=boss&&!specialBoss?4+wave*2:4+wave*4,interval=2,batchSize=5,maxActive=28}=reinforcements;
    Object.assign(plan,{count:Math.round(count*factor),interval,batchSize,maxActive});
  }
  return plan;
}
// Tundra-only units. CSV rows hold the primary weapon; these hold their secondary behaviour.
export const TUNDRA_UNITS = {
  lynx: { missileEvery: [5, 6], missileTell: .7, missileDamage: 18, missileSpeed: 170, missileLife: 7,
    // Car handling: distances in px, angles in radians. Smaller maxSteer or longer wheelbase = wider turns.
    drive: { wheelbase: 26, rearAxle: 14, maxSteer: .55, steerRate: 2.4, acceleration: 60, brake: 130, cornerBraking: .35, snowSlip: .12,
      orbitBand: 130, orbitSpeed: .85, avoidRange: 45, lookAhead: [28, 62], pathInterval: .12, reverseTime: .9, reverseSpeed: .6, stuckLimit: 4 } },
  static: { approachRange: 330, charge: .8, lock: .4, diveSpeed: 560, diveTime: 1.15, retryTime: 1.6, retrySpeed: .45, empTime: 2.5, empImmunity: 2.5 },
  banshee: { spinUp: .75, spinDown: .5, orbitSpeed: .8 }
};
const TUNDRA_SPAWNS = ['skiTank','empDrone','skiTank','drone','skiTank','empDrone','aa','skiTank','kamikaze','empDrone','skiTank','artillery','skiTank','rocketSemi'];
// Placeholder crews until the boats, submarines and mines join. On open water only the hovercraft can drive.
const OCEAN_SPAWNS = {
  platforms: ['drone','skiTank','empDrone','aa','warpig','kamikaze','skiTank','hovercraft','frmFighter','artillery','empDrone','kamikaze'],
  open: ['drone','hovercraft','warpig','kamikaze','empDrone','frmFighter','hovercraft','kamikaze','warpig','drone']
};
export function enemyType(wave, index, biome, site) {
  if (biome === 'ocean') {
    const spawns = OCEAN_SPAWNS[site];
    if (spawns) return spawns[index % spawns.length];
    biome = 'tundra';
  }
  if (biome === 'tundra') {
    for (const type of ['frmFighter','warpig','hovercraft']) {
      const stats=ENEMIES[type];
      if (stats.spawnModulo && wave >= stats.spawnWave && index % stats.spawnModulo === stats.spawnRemainder) return type;
    }
    const type = TUNDRA_SPAWNS[index % TUNDRA_SPAWNS.length];
    return wave >= ENEMIES[type].spawnWave ? type : 'skiTank';
  }
  if (biome === 'forest') {
    const types = ['drone','kamikaze','warpig','aa','drone','frmFighter','rocketCarrier','warpig','artillery','rocketCarrierHeavy','warpig','kamikaze','frmFighter','rocketSemi'];
    const type = types[index % types.length];
    if (JETS[type] && wave < 22) return 'drone';
    return wave >= ENEMIES[type].spawnWave ? type : 'drone';
  }
  for (const type of ['frmFighter','warpig','rocketSemi','aa','kamikaze','artillery','drone']) {
    if (biome === 'desert' && type === 'frmFighter') continue;
    const stats=ENEMIES[type];
    if (stats.spawnModulo && wave >= stats.spawnWave && index % stats.spawnModulo === stats.spawnRemainder) return type;
  }
  return 'tank';
}
export function earlyJetEncounter(wave, count, random = Math.random, biome) {
  const types = Object.keys(JETS).filter(type => biome !== 'desert' || type !== 'frmFighter');
  if (wave < 3 || wave >= Math.min(...types.map(type => ENEMIES[type].spawnWave)) || count < 1 || random() >= .05) return null;
  return { type: types[Math.floor(random() * types.length)], index: Math.floor(random() * (count + 1)) };
}
export function seededRandom(seed = 73) {
  return () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
}
export function mapForWave(wave) {
  return MAPS[(Math.max(1, wave)-1)%MAPS.length];
}
export const UPGRADES = [
  { id: 'damage', icon: '✳', title: 'Armor-Piercing Rounds', description: 'Cannon damage increased by 25%.', detail: '+25% DAMAGE', max: 4 },
  { id: 'fireRate', icon: '≋', title: 'Rapid Feed', description: 'Cannon fires 18% faster.', detail: '+18% FIRE RATE', max: 4 },
  { id: 'armor', icon: '⬡', title: 'Composite Armor', description: 'Maximum hull +25. Repairs 35 immediately.', detail: '+25 HULL', max: 4 },
  { id: 'engine', icon: '↗', title: 'Turbine Upgrade', description: 'Movement speed +12%. Dash recharges faster.', detail: '+12% SPEED', max: 3 },
  { id: 'rockets', icon: '⌁', title: 'Missile System', description: 'One extra rocket. Rockets recharge 20% faster.', detail: '+1 ROCKET CAPACITY', max: 3 },
  { id: 'repair', icon: '+', title: 'Field Repairs', description: 'Fully repairs the hull.', detail: 'FULL REPAIR', max: Infinity },
];
