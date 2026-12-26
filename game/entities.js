import { TAU, COMMANDER, ENEMIES, PENTHESILEA, QUARRY_CRAWLER, isBossEnemy, otreraPhase } from '../core.js';
import { WRECK_COAST_TIME, WRECK_FIRE_TIME, WRECK_SMOKE_TIME, SCREEN_SMOKE_INTERVAL, SCREEN_SMOKE_LOW_INTERVAL, SCREEN_SMOKE_LIFETIME, SCREEN_SMOKE_DRIFT, TREAD_MARK_SPACING, TREAD_MARK_LIFETIME, TREAD_MARK_LIMIT } from './constants.js';
import { JET_GRAY_SMOKE_HEALTH, JET_BLACK_SMOKE_HEALTH, JET_CRASH_TIME } from './constants.js';
import { POWERUP_DROPS } from './powerups.js';

const AIRCRAFT_SMOKE_OUTLETS = {
  otrera: [[-52, -12], [-52, 12], [-9, 3]],
  warpig: [[-44, -13], [-44, 13]],
  frmFighter: [[-43, 0]]
};
const PROP_DEBRIS = {
  wood: { dust: 'crateDust', colors: ['#ba915b', '#725235'], force: .46, size: 1 },
  sand: { dust: 'sandDust', colors: ['#c7b689', '#8e805e'], force: .34, size: 1.2 },
  concrete: { dust: 'concreteDust', colors: ['#b2a591', '#827664'], force: .52, size: 1.45 }
};
export function createEntities(runtime) {
  const { g, settings, sound } = runtime;
  function burst(x, y, color, count = 10, force = 1, smoke = false, rate = 1) {
    const limit = settings.effects ? 650 : 180, amount = settings.effects ? count : Math.ceil(count * .45);
    for (let i = 0; i < amount && g.particles.length < limit; i++) {
      const a = Math.random() * TAU, speed = (30 + Math.random() * 170) * force * rate, life = (smoke ? 1.1 + Math.random() : .15 + Math.random() * .5) / rate;
      g.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life, maxLife: life, color, size: smoke ? 6 + Math.random() * 12 : 1 + Math.random() * 2.5, smoke });
    }
  }
  function fireSplinters(x, y, size) {
    const limit = settings.effects ? 650 : 180, amount = settings.effects ? Math.ceil(10 + size / 12) : Math.ceil(5 + size / 24);
    for (let i = 0; i < amount && g.particles.length < limit; i++) {
      const a = Math.random() * TAU, speed = (100 + Math.random() * 240) * size / 75, life = .16 + Math.random() * .28;
      g.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life, maxLife: life, color: Math.random() < .45 ? '#fff0ad' : '#ff9b59', size: .8 + Math.random() * 1.7, fireSplinter: true });
    }
  }
  function propDebrisBurst({ x, y, radius }, material) {
    const { dust, colors, force, size } = PROP_DEBRIS[material];
    const rate = material === 'wood' ? 1 : 1.2;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const full = settings.effects && !reduced, limit = settings.effects ? 650 : 180;
    for (let i = 0; i < (full ? 6 : 2) && g.particles.length < limit; i++) {
      const a = i * 2.4, speed = (13 + Math.random() * 18) * rate, life = (.3 + Math.random() * .24) / rate;
      g.particles.push({ x: x + Math.cos(a) * radius * .5, y: y + Math.sin(a) * radius * .5,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life, maxLife: life,
        smoke: true, propDust: dust, size: (3 + Math.random() * 4) * size });
    }
    burst(x, y, colors[0], full ? 8 : 3, force, false, rate);
    burst(x, y, colors[1], full ? 6 : 3, force, false, rate);
  }
  function destructionSound(x, y, gain = 1) { sound.play('explode', { position: { x, y }, gain }); }
  function explosion(x, y, size = 75, life = .65, gain = 1, style) {
    g.explosions.push({ x, y, size, life, maxLife: life, style });
    burst(x, y, '#f9c57f', 46, size / 65);
    burst(x, y, '#28342a', 16, .45, true); fireSplinters(x, y, size);
    g.shake = Math.max(g.shake, size / 6); destructionSound(x, y, gain);
  }
  function fuelExplosion(prop, size) {
    explosion(prop.x, prop.y, size, 1.15, 1, 'fuel');
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const full = settings.effects && !reduced, limit = settings.effects ? 650 : 180;
    for (let i = 0; i < (full ? 24 : 6) && g.particles.length < limit; i++) {
      const a = i * 2.4, smoke = i % 3 === 0, life = smoke ? 3.5 + Math.random() * 2 : .5 + Math.random() * .6, speed = smoke ? 15 : 100 + Math.random() * 170;
      g.particles.push({
        x: prop.x + Math.cos(a) * size * .15, y: prop.y + Math.sin(a) * size * .1,
        vx: Math.cos(a) * speed, vy: smoke ? -28 - Math.random() * 24 : Math.sin(a) * speed,
        life, maxLife: life, smoke, persistent: smoke, color: i % 2 ? '#ffad59' : '#463629', size: smoke ? 20 + Math.random() * 14 : 2 + Math.random() * 3
      });
    }
    if (reduced) return;
    const count = settings.effects ? (prop.radius > 30 ? 4 : 2) : 1;
    for (let i = 0; i < count; i++) {
      const angle = prop.rot + i * TAU / count + .4, offset = size * (.2 + i * .05);
      g.deathBursts.push({
        x: prop.x + Math.cos(angle) * offset, y: prop.y + Math.sin(angle) * offset,
        size: size * (.3 + i * .035), life: .7, delay: .12 + i * .16, gain: .45, style: 'fuel', prop
      });
    }
  }
  function flakBurst(x, y) {
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const limit = settings.effects ? 650 : 180, full = settings.effects && !reduced;
    const add = (particle, essential = false) => {
      if (g.particles.length < limit) g.particles.push(particle);
      else if (essential && g.particles.length) { const index = g.particles.findIndex(p => !p.screenSmoke && !p.flakFlash); g.particles[index < 0 ? 0 : index] = particle; }
    };
    if (!reduced) add({ x, y, vx: 0, vy: 0, life: .1, maxLife: .1, flakFlash: true, size: 12 }, true);
    for (let i = 0; i < (full ? 4 : 2); i++) {
      const a = i * TAU / 4 + .4, life = 1.15 + i * .12;
      add({ x: x + Math.cos(a) * 4, y: y + Math.sin(a) * 4, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9 - 5, life, maxLife: life, smoke: true, flakSmoke: true, smokeVariant: i % 3, size: 10 + i }, reduced && i === 0);
    }
    if (full) for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5 + .25, life = .18;
      add({ x, y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life, maxLife: life, color: '#ffc078', size: 1.5 });
    }
    g.shake = Math.max(g.shake, 3); destructionSound(x, y);
  }
  function missileContact(x, y) {
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const limit = settings.effects ? 650 : 180;
    const life = reduced ? .22 : .32;
    const flash = { x, y, vx: 0, vy: 0, life, maxLife: life, contactFlash: true, reduced, size: reduced ? 14 : 32 };
    if (g.particles.length < limit) g.particles.push(flash);
    else {
      const index = g.particles.findIndex(p => !p.screenSmoke && !p.flakFlash && !p.contactFlash && !p.flare);
      if (index >= 0) g.particles[index] = flash;
    }
    if (!settings.effects || reduced) return;
    for (let i = 0; i < 8 && g.particles.length < limit; i++) {
      const a = i * TAU / 8 + .4;
      g.particles.push({ x, y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, life: .25, maxLife: .25, color: i % 2 ? '#ff9c58' : '#fff1be', size: 2 });
    }
    for (let i = 0; i < 3 && g.particles.length < limit; i++) {
      g.particles.push({ x, y, vx: (i - 1) * 18, vy: -18, life: .8, maxLife: .8, smoke: true, smokeVariant: i, size: 10 });
    }
  }
  // An interceptor meets its rocket in the air: a real fireball, but no splash damage. The report arrives late.
  function interceptBlast(x, y, soundAt) {
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    g.explosions.push({ x, y, size: 66, life: .5, maxLife: .5 }, { x, y, size: 50, life: .7, maxLife: .7, style: 'fuel' });
    missileContact(x, y);
    burst(x, y, '#f9c57f', reduced ? 8 : 26, .9);
    burst(x, y, '#28342a', reduced ? 3 : 9, .4, true);
    if (!reduced) { fireSplinters(x, y, 70); g.shake = Math.max(g.shake, 5); }
    sound.play('explode', { position: { x, y }, gain: .7, pitch: 1.25, at: soundAt });
  }
  // Launch flash at the tube, sparks along the shot and backblast smoke behind it.
  function interceptorLaunch(x, y, angle) {
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const limit = settings.effects ? 650 : 180, full = settings.effects && !reduced, cos = Math.cos(angle), sin = Math.sin(angle);
    const add = particle => { if (g.particles.length < limit) g.particles.push({ x, y, maxLife: particle.life, ...particle }); };
    add({ vx: 0, vy: 0, life: .16, contactFlash: true, reduced, size: reduced ? 12 : 24 });
    for (let i = 0; i < (full ? 10 : 3); i++) {
      const a = angle + (Math.random() - .5) * .7, speed = 220 + Math.random() * 320;
      add({ vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: .12 + Math.random() * .16, color: i % 2 ? '#fff0ad' : '#ff9b59', size: 1 + Math.random() * 1.4, fireSplinter: true });
    }
    for (let i = 0; i < (full ? 6 : 1); i++) {
      const back = 30 + Math.random() * 70, drift = (Math.random() - .5) * 50;
      add({ vx: -cos * back - sin * drift, vy: -sin * back + cos * drift, life: .7 + Math.random() * .5, smoke: true, smokeVariant: i % 3, size: 6 + Math.random() * 6 });
    }
  }
  function float(text, x, y, color = '#e2eda9', big = false) { g.floaters.push({ text, x, y, life: 1.2, color, big }); }
  function emitWreckSmoke(source) {
    const limit = settings.effects ? 650 : 180;
    const wreck = source.wreck, muskie = wreck?.type === 'quarryCrawler';
    const count = settings.effects ? (muskie ? 5 : 2) : 1;
    for (let i = 0; i < count && g.particles.length < limit; i++) {
      const life = 4.5 + Math.random() * 2;
      let x = source.x, y = source.y;
      if (muskie) {
        const points = QUARRY_CRAWLER.burnPoints, index = source.outlet ?? 0;
        const [dx, dy] = points[index], scale = wreck.movingVehicle.scale;
        source.outlet = (index + 1) % points.length;
        x += (dx * Math.cos(wreck.angle) - dy * Math.sin(wreck.angle)) * scale;
        y += (dx * Math.sin(wreck.angle) + dy * Math.cos(wreck.angle)) * scale;
      }
      g.particles.push({ x: x + (Math.random() - .5) * 16, y: y - 12, vx: (Math.random() - .5) * 16,
        vy: -22 - Math.random() * 28, life, maxLife: life, smoke: true, persistent: true,
        color: '#111812b8', size: (14 + Math.random() * 12) * (muskie ? 1.75 : 1) });
    }
    source.timer = settings.effects ? .32 : .6;
  }
  function emitScreenSmoke(tank) {
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const limit = settings.effects ? 650 : 180;
    if (g.particles.length < limit) {
      const a = tank.angle, life = SCREEN_SMOKE_LIFETIME * (.85 + Math.random() * .3), side = (Math.random() - .5) * 28, spread = (Math.random() - .5) * 8;
      g.particles.push({
        x: tank.x - Math.cos(a) * 15 - Math.sin(a) * side, y: tank.y - Math.sin(a) * 15 + Math.cos(a) * side,
        vx: -Math.cos(a) * SCREEN_SMOKE_DRIFT - Math.sin(a) * spread, vy: -Math.sin(a) * SCREEN_SMOKE_DRIFT + Math.cos(a) * spread - 3,
        life, maxLife: life, smoke: true, screenSmoke: true, size: 15 + Math.random() * 7
      });
    }
    tank.screenSmokeTimer = (settings.effects && !reduced ? SCREEN_SMOKE_INTERVAL : SCREEN_SMOKE_LOW_INTERVAL);
  }
  function emitCommanderFume(tank, dt) {
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!settings.effects || reduced) return;
    tank.engineFumeTimer = (tank.engineFumeTimer || 0) - dt;
    if (tank.engineFumeTimer > 0) return;
    tank.engineFumeTimer = .09;
    const cos = Math.cos(tank.angle), sin = Math.sin(tank.angle), forward = COMMANDER.exhaustForward * COMMANDER.scale;
    for (const side of [-1, 1]) {
      if (g.particles.length >= 650) return;
      const n = tank.engineFumeCount = (tank.engineFumeCount || 0) + 1, lateral = side * COMMANDER.exhaustOffset * COMMANDER.scale, life = .8 + (Math.sin(n * 4.1) + 1) * .2;
      g.particles.push({
        x: tank.x + forward * cos - lateral * sin, y: tank.y + forward * sin + lateral * cos,
        vx: -cos * 22 + Math.sin(n * 12.9898) * 4, vy: -sin * 22 - 5 + Math.sin(n * 78.233) * 4,
        life, maxLife: life, smoke: true, tankFume: true, smokeVariant: n % 3, size: 5 + (Math.sin(n * 2.3) + 1) * 1.5
      });
    }
  }
  function emitCommanderSparks(tank, dt) {
    if (!tank.damageFires?.length) return;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!settings.effects || reduced) return;
    tank.damageSparkTimer = (tank.damageSparkTimer || 0) - dt;
    if (tank.damageSparkTimer > 0) return;
    tank.damageSparkTimer = 1.3 + Math.random() * 2;
    const point = tank.damageFires[Math.floor(Math.random() * tank.damageFires.length)], x = point.x * COMMANDER.scale, y = point.y * COMMANDER.scale;
    burst(tank.x + x * Math.cos(tank.angle) - y * Math.sin(tank.angle), tank.y + x * Math.sin(tank.angle) + y * Math.cos(tank.angle), '#ffc66d', 5, .35);
  }
  const bastionBlasts = [
    // Delay, hull offset and blast size: racks, boosters, then generator.
    [.12, 8, -22, 54, .32], [.29, 5, 22, 62, .4],
    [.48, -32, 17, 48, .25], [.61, -32, -17, 55, .31], [.92, 0, 0, 112, 1]
  ];
  function hasWreckCookoff(e) {
    return e.type === 'artillery' || e.type === 'quarryCrawler' || e.jetWreck || e.rackBlasts !== undefined;
  }
  function updateAmmoCookoff(e, dt, scale = 1) {
    const falling = Boolean(e.jetCrash), jet = falling || e.jetWreck, rack = e.rackBlasts !== undefined;
    const scheduledCrashBlasts = e.jetCrash?.blastsRemaining !== undefined;
    e.ammoSparkTimer = (e.ammoSparkTimer ?? (falling ? .15 : .5)) - dt;
    const canExplode = !scheduledCrashBlasts && (!rack || e.rackBlasts > 0);
    if (canExplode) e.ammoExplosionTimer = (e.ammoExplosionTimer ?? (falling ? .3 + Math.random() * .25 : 1.5 + Math.random())) - dt;
    const explode = canExplode && e.ammoExplosionTimer <= 0;
    if (e.ammoSparkTimer > 0 && !explode) return;
    const muskie = e.type === 'quarryCrawler';
    const forward = (muskie ? -32 + Math.random() * 64 : rack ? -8 + Math.random() * 22 : e.type === 'otrera' ? -48 + Math.random() * 72 : jet ? -36 + Math.random() * 20 : -26 + Math.random() * 12) * scale;
    const side = (Math.random() < .5 ? -1 : 1) * (muskie ? 6 + Math.random() * 25 : rack ? (e.gun?.rackOffset ?? 0) + 3 : jet ? e.type === 'warpig' ? 13 : 3 : 9 + Math.random() * 5) * scale;
    const effectScale = muskie ? 1.4 : scale;
    const angle = rack ? e.turret ?? e.angle : e.angle;
    const x = e.x + Math.cos(angle) * forward - Math.sin(angle) * side;
    const y = e.y + Math.sin(angle) * forward + Math.cos(angle) * side;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const underCanopy = e.jetWreck && (g.geometry?.crownsNear(e.x, e.y).length || g.geometry?.crownsNear(x, y).length);
    if (e.ammoSparkTimer <= 0) {
      if (settings.effects && !reduced && !underCanopy) burst(x, y, '#ffc66d', 7, .55 * effectScale);
      e.ammoSparkTimer = falling ? .2 + Math.random() * .35 : .6 + Math.random() * 1.1;
    }
    if (explode) {
      if (!underCanopy && (!falling || e.type === 'otrera' || settings.effects && !reduced))
        explosion(x, y, ((rack ? 38 : 16) + Math.random() * 12) * effectScale, rack ? .5 : .35, falling ? .3 : .5);
      if (rack) e.rackBlasts--;
      e.ammoExplosionTimer = rack ? .25 + Math.random() * .2 : falling ? .45 + Math.random() * .5 : 1.8 + Math.random() * 2.2;
    }
  }
  function emitJetSmoke(e, dt, ox = e.previousX ?? e.x, oy = e.previousY ?? e.y) {
    const otrera = e.movingVehicle?.helicopter, phase = otrera ? otreraPhase(e) : null;
    let outlets = AIRCRAFT_SMOKE_OUTLETS[e.type];
    if (e.turbines) {
      const smoking = e.maxHealth * PENTHESILEA.turbineHealth * JET_GRAY_SMOKE_HEALTH;
      outlets = e.turbines.filter(t => e.jetCrash ? e.jetCrash.age < t.releaseAt : t.disabled || t.damage >= smoking)
        .map(t => [t.x, t.y, !t.disabled && !e.jetCrash]);
      if (!outlets.length) return;
    } else if (otrera ? !phase && !e.jetCrash : !e.movingVehicle?.jet) return;
    const healthy = !otrera && !e.turbines && !e.jetCrash && e.health / e.maxHealth >= JET_GRAY_SMOKE_HEALTH;
    const black = Boolean(e.jetCrash || e.turbines) || (otrera ? phase === 2 : e.health / e.maxHealth < JET_BLACK_SMOKE_HEALTH);
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const interval = !settings.effects || reduced ? .14 : otrera || e.turbines ? (black ? .05 : .075) : healthy ? .05 : black ? .025 : .045;
    const limit = settings.effects ? 650 : 180, cos = Math.cos(e.angle), sin = Math.sin(e.angle);
    const descent = e.jetCrash?.progress ?? 0, scale = e.movingVehicle.scale * (1 - descent * .5);
    const bank = reduced || e.jetCrash ? 0 : (otrera ? e.bank : e.visualBank) || 0;
    const smokeStyle = otrera || e.turbines ? (black ? 'otreraDark' : 'otreraLight') : healthy ? 'jetExhaust' : black ? 'jetBlack' : 'jetGray';
    e.jetSmokeTimer = (e.jetSmokeTimer ?? 0) - dt;
    while (e.jetSmokeTimer <= 0) {
      const fraction = dt > 0 ? Math.max(0, Math.min(1, 1 + e.jetSmokeTimer / dt)) : 1;
      e.jetSmokeTimer += interval;
      for (const [outlet, side, venting] of outlets) {
        if (g.particles.length >= limit) break;
        const n = e.jetSmokeCount = (e.jetSmokeCount || 0) + 1, life = venting ? .85 : healthy ? .65 : black ? 2.4 : 1.6;
        const forward = outlet * scale, lateral = side * scale * (1 - Math.abs(bank) * .5);
        g.particles.push({
          x: ox + (e.x - ox) * fraction + cos * forward - sin * lateral,
          y: oy + (e.y - oy) * fraction + sin * forward + cos * lateral,
          vx: e.vx * .02 - cos * 14 + Math.sin(n * 4.7) * 3, vy: e.vy * .02 - sin * 14 - 4,
          life, maxLife: life, smoke: true, jetSmoke: venting ? 'otreraLight' : smokeStyle, smokeVariant: n % 3,
          size: (venting ? 5 : healthy ? 3 + Math.sin(n * 2.3) * .5 : (black ? 9 : 6) + (Math.sin(n * 2.3) + 1) * 1.5) *
            (otrera ? .9 : 1)
        });
      }
    }
  }
  function startJetCrash(e, allowDrop = true) {
    e.jetCrash = { age: 0, progress: 0, allowDrop };
    e.jetFiring = false; e.jetSpin = 0; e.flareRemaining = 0; e.charge = 0; e.hit = 0;
    if (e.movingVehicle.helicopter || e.turbines) {
      e.jetCrash.spin = (Math.random() < .5 ? -1 : 1) * (4.6 + Math.random() * 1.4);
      e.turret = e.angle; e.bank = 0; e.pitch = 0; e.muzzle = 0;
      if (e.turbines) {
        e.jetCrash.spin = (Math.sign(e.imbalance) || Math.sign(e.jetCrash.spin)) * 2.5;
        e.jetCrash.airframe = runtime.createAirframe(e);
        e.incendiaryBurnTime = 0;
        e.turbines.forEach((t, i) => { t.releaseAt = .42 + (i % 3 * 2 + Math.floor(i / 3)) * .19; });
      } else {
        e.jetCrash.blastsRemaining = 4 + Math.floor(Math.random() * 2);
        e.jetCrash.blastInterval = (JET_CRASH_TIME - .35) / (e.jetCrash.blastsRemaining - 1);
        e.jetCrash.nextBlast = .15;
      }
    }
    explosion(e.x, e.y, ENEMIES[e.type].deathExplosion * .6, .35, .55);
  }
  function emitJetVapor(e, dt) {
    if (!e.movingVehicle?.jet) return;
    const turn = Math.abs(e.jetTurnRate || 0);
    if (e.escaped || turn < .08) { e.jetVaporTimer = 0; return; }
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const interval = !settings.effects || reduced ? .06 : .012, limit = settings.effects ? 650 : 180;
    const strength = Math.min(1, turn / .8), life = .65 + strength * .4;
    const scale = e.movingVehicle.scale, bank = reduced ? 0 : e.visualBank || 0;
    const forward = (e.type === 'warpig' ? -2 : -24) * scale;
    const span = (e.type === 'warpig' ? 51 : 38) * scale * (1 - Math.abs(bank) * .5);
    const ox = e.previousX ?? e.x, oy = e.previousY ?? e.y;
    e.jetVaporTimer = (e.jetVaporTimer ?? 0) - dt;
    while (e.jetVaporTimer <= 0) {
      const fraction = dt > 0 ? Math.max(0, Math.min(1, 1 + e.jetVaporTimer / dt)) : 1;
      const angle = e.angle - e.jetTurnRate * dt * (1 - fraction), cos = Math.cos(angle), sin = Math.sin(angle);
      e.jetVaporTimer += interval;
      for (const side of [-1, 1]) {
        if (g.particles.length >= limit) break;
        g.particles.push({
          x: ox + (e.x - ox) * fraction + cos * forward - sin * span * side,
          y: oy + (e.y - oy) * fraction + sin * forward + cos * span * side,
          vx: -cos * 5, vy: -sin * 5 - 2,
          life, maxLife: life, smoke: true, jetSmoke: 'jetVapor', smokeVariant: side < 0 ? 1 : 2,
          size: 4 + strength * 2
        });
      }
    }
  }
  function updateSeparation(e, dt) {
    const crash = e.jetCrash, frame = crash.airframe, ox = e.x, oy = e.y;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    crash.age += dt;
    crash.progress = Math.min(.56, crash.age * .35);
    const drift = Math.exp(-2.5 * dt);
    e.vx *= drift; e.vy *= drift;
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (!reduced) e.angle += crash.spin * Math.max(0, 1 - crash.age / 2) * dt;
    e.visualHeading = frame.angle = frame.turret = e.angle;
    frame.x = e.x; frame.y = e.y;
    frame.spool = Math.max(0, Math.min(1, (crash.age - PENTHESILEA.rotorStart) / (PENTHESILEA.separationTime - PENTHESILEA.rotorStart)));
    // Let the rotor beat give away the airframe before the shell opens.
    frame.deploy = Math.max(0, (frame.spool - .16) / .84);
    for (const t of e.turbines) {
      if (crash.age < t.releaseAt || crash.age - dt >= t.releaseAt) continue;
      const scale = 1 - crash.progress * .5;
      const point = e.movingVehicle.point(e, t.x * scale, t.y * scale);
      explosion(point.x, point.y, 48, .38, .42);
    }
    if (crash.age < PENTHESILEA.rotorStart) emitJetSmoke(e, dt, ox, oy);
    if (frame.spool < 1) return e;
    delete frame.spool;
    delete frame.deploy;
    frame.nextReversal = g.time + 3;
    return frame;
  }
  function updateJetCrash(e, dt) {
    const crash = e.jetCrash, step = Math.min(dt, JET_CRASH_TIME - crash.age);
    const ox = e.x, oy = e.y;
    crash.age += step; crash.progress = Math.min(1, crash.age / JET_CRASH_TIME);
    e.x += e.vx * step; e.y += e.vy * step;
    if (crash.spin) {
      const drift = Math.exp(-2 * step);
      e.vx *= drift; e.vy *= drift;
      e.angle += crash.spin * (.7 + crash.progress * .6) * step;
      e.turret = e.angle;
    }
    e.visualHeading = e.angle;
    emitJetSmoke(e, step, ox, oy);
    const scale = e.movingVehicle.scale * (1 - crash.progress * .5);
    while (crash.blastsRemaining > 0 && crash.age >= crash.nextBlast) {
      const forward = (-40 + Math.random() * 66) * scale, side = (Math.random() - .5) * 32 * scale;
      const cos = Math.cos(e.angle), sin = Math.sin(e.angle);
      explosion(e.x + cos * forward - sin * side, e.y + sin * forward + cos * side,
        (24 + Math.random() * 19) * scale, .35, .3);
      crash.blastsRemaining--;
      crash.nextBlast += crash.blastInterval;
    }
    if (crash.progress < 1) updateAmmoCookoff(e, step, scale);
    if (crash.progress < 1) return;
    const size = ENEMIES[e.type].deathExplosion;
    if (!g.geometry?.crownsNear(e.x, e.y).length) explosion(e.x, e.y, size);
    // Open water swallows the wreck.
    if (g.geometry?.sea && g.geometry.inWater(e.x, e.y)) {
      burst(e.x, e.y, '#e6f4f7', 26, .9); burst(e.x, e.y, '#9fc6d2', 16, .7);
      if (e.jetCrash.allowDrop) runtime.dropPowerup(e, isBossEnemy(e) ? POWERUP_DROPS.boss : POWERUP_DROPS.enemy);
      e.jetCrash = null;
      return;
    }
    const wreck = { x: e.x, y: e.y, angle: e.angle, size: size * .5, type: e.type, seed: e.seed,
      wreck: true, jetWreck: true, age: 0, burnTime: WRECK_FIRE_TIME, wreckScale: e.movingVehicle.scale * .5 };
    g.decals.push(wreck);
    if (g.decals.length > 55) { const removed = g.decals.shift(); g.wreckSmoke = g.wreckSmoke.filter(source => source.wreck !== removed); }
    const smoke = { x: wreck.x, y: wreck.y, life: WRECK_SMOKE_TIME, timer: 0, wreck };
    g.wreckSmoke.push(smoke); emitWreckSmoke(smoke);
    if (e.jetCrash.allowDrop) runtime.dropPowerup(e, isBossEnemy(e) ? POWERUP_DROPS.boss : POWERUP_DROPS.enemy);
    e.jetCrash = null;
  }
  function updateEffects(dt) {
    for (const burst of g.deathBursts) burst.delay -= dt;
    const pendingBursts = [];
    for (const burst of g.deathBursts) {
      if (burst.prop && !g.props.includes(burst.prop)) continue;
      if (burst.delay <= 0) explosion(burst.x, burst.y, burst.size, burst.life, burst.gain ?? 1, burst.style);
      else pendingBursts.push(burst);
    }
    g.deathBursts = pendingBursts;
    for (const decal of g.decals) {
      if (!decal.wreck) continue;
      const oldAge = decal.age || 0, newAge = oldAge + dt;
      if (decal.transition && !decal.stopped) {
        const start = Math.min(oldAge, WRECK_COAST_TIME), end = Math.min(newAge, WRECK_COAST_TIME);
        const travel = (end - start) - (end * end - start * start) / (2 * WRECK_COAST_TIME);
        const dx = decal.initialVx * travel, dy = decal.initialVy * travel, x = decal.x, y = decal.y;
        decal.x += dx; decal.y += dy;
        const vehicle = decal.movingVehicle;
        const forward = dx * Math.cos(decal.angle) + dy * Math.sin(decal.angle), scale = vehicle?.scale ?? (decal.specialBoss ? COMMANDER.scale : decal.type === 'boss' ? 1.8 : 1);
        decal.leftTrackPhase = ((decal.leftTrackPhase ?? decal.trackPhase ?? 0) + forward / scale) % 6;
        decal.rightTrackPhase = ((decal.rightTrackPhase ?? decal.trackPhase ?? 0) + forward / scale) % 6;
        decal.trackPhase = ((decal.trackPhase || 0) + forward / scale) % 6;
        const distance = Math.abs(forward), previous = decal.treadDistance || 0;
        for (let at = TREAD_MARK_SPACING - previous; at <= distance; at += TREAD_MARK_SPACING) {
          const boss = decal.type === 'boss', fraction = at / distance;
          g.treadMarks.push({ x: x + dx * fraction, y: y + dy * fraction, angle: decal.angle, life: TREAD_MARK_LIFETIME, maxLife: TREAD_MARK_LIFETIME, trackOffset: vehicle?.trackOffset ?? (decal.specialBoss ? COMMANDER.trackOffset : boss ? 36 : 18), trackLength: vehicle?.trackLength ?? (decal.specialBoss ? COMMANDER.trackLength : boss ? 30 : 16), trackWidth: vehicle?.trackWidth ?? (boss ? 24 : 6) });
          if (g.treadMarks.length > TREAD_MARK_LIMIT) g.treadMarks.shift();
        }
        decal.treadDistance = (previous + distance) % TREAD_MARK_SPACING;
        decal.vx = end === WRECK_COAST_TIME ? 0 : decal.initialVx * (1 - end / WRECK_COAST_TIME); decal.vy = end === WRECK_COAST_TIME ? 0 : decal.initialVy * (1 - end / WRECK_COAST_TIME);
        if (end === WRECK_COAST_TIME) { decal.stopped = true; decal.transitionAge = newAge - WRECK_COAST_TIME; }
      } else if (decal.transition && decal.stopped) {
        decal.transitionAge += dt;
      }
      decal.age = newAge; decal.burnTime = Math.max(0, WRECK_FIRE_TIME - newAge);
      if (decal.type === 'quarryDozer' && oldAge < bastionBlasts.at(-1)[0]) {
        for (const [delay, x, y, size, gain] of bastionBlasts) {
          if (oldAge >= delay || newAge < delay) continue;
          const cos = Math.cos(decal.angle), sin = Math.sin(decal.angle), scale = decal.movingVehicle.scale;
          explosion(decal.x + (x * cos - y * sin) * scale, decal.y + (x * sin + y * cos) * scale,
            size, .75, gain);
        }
      }
      if (hasWreckCookoff(decal) && decal.burnTime > 0)
        updateAmmoCookoff(decal, dt, decal.wreckScale ?? (decal.type === 'artillery' ? 1 : decal.movingVehicle?.scale ?? 1));
    }
    for (const [index, enemy] of g.enemies.entries()) {
      if (enemy.jetCrash?.airframe) { g.enemies[index] = updateSeparation(enemy, dt); continue; }
      if (enemy.jetCrash) { updateJetCrash(enemy, dt); continue; }
      if (enemy.health <= 0) continue;
      emitJetSmoke(enemy, dt);
      emitJetVapor(enemy, dt);
      if (enemy.specialBoss) {
        enemy.spotlightFlicker = Math.max(0, (enemy.spotlightFlicker || 0) - dt);
        emitCommanderFume(enemy, dt); emitCommanderSparks(enemy, dt);
      }
      if (!enemy.smokeScreen) continue;
      enemy.screenSmokeTimer -= dt;
      if (enemy.screenSmokeTimer <= 0) emitScreenSmoke(enemy);
    }
    g.enemies = g.enemies.filter(e => !e.escaped && (e.health > 0 || e.jetCrash));
    for (const source of g.wreckSmoke) {
      if (source.wreck && !g.decals.includes(source.wreck)) { source.life = 0; continue; }
      if (source.prop && !g.props.includes(source.prop)) { source.life = 0; continue; }
      if (source.prop) {
        source.prop.age += dt; source.prop.burnTime = Math.max(0, WRECK_FIRE_TIME - source.prop.age);
      }
      const remains = source.wreck ?? source.prop;
      if (remains) { source.x = remains.x; source.y = remains.y; }
      source.life -= dt; source.timer -= dt;
      if (source.life > 0 && source.timer <= 0) { emitWreckSmoke(source); source.timer *= 1 + (1 - source.life / WRECK_SMOKE_TIME) * 2; }
      if (remains && !hasWreckCookoff(remains) && remains.burnTime > 0 && settings.effects && !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        remains.sparkTimer = (remains.sparkTimer ?? (1 + (remains.seed || 0) * .3)) - dt;
        if (remains.sparkTimer <= 0) { burst(remains.x, remains.y, '#ffb65f', 3, .35); remains.sparkTimer = 1.5 + (remains.seed || 0) * .25; }
      }
    }
    g.wreckSmoke = g.wreckSmoke.filter(source => source.life > 0 && (!source.wreck || g.decals.includes(source.wreck)) && (!source.prop || g.props.includes(source.prop)));
    for (const p of g.particles) {
      const drag = p.screenSmoke ? .12 : p.persistent ? 0.35 : p.gale ? .25 : p.smoke ? 1.5 : 3;
      const flareDrift = p.flare ? Math.sin(g.time * 15 + p.flarePhase) * p.flareWobble : 0;
      p.x += (p.vx + flareDrift) * dt; p.y += (p.vy + flareDrift * .55) * dt; p.vx *= Math.exp(-dt * drag); p.vy *= Math.exp(-dt * drag); p.life -= dt;
    }
    g.particles = g.particles.filter(p => p.life > 0);
    for (const e of g.explosions) e.life -= dt; g.explosions = g.explosions.filter(e => e.life > 0);
    for (const f of g.floaters) { f.y -= dt * 30; f.life -= dt; } g.floaters = g.floaters.filter(f => f.life > 0);
  }
  return { burst, propDebrisBurst, fireSplinters, destructionSound, explosion, fuelExplosion, flakBurst, missileContact, interceptBlast, interceptorLaunch, float, emitWreckSmoke, emitScreenSmoke, startJetCrash, updateEffects };
}
