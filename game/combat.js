import { environmentFor, environmentGeometry, generateProps, PROP_TYPES } from '../environment.js';
import { TAU, clamp, distance, turn, predictIntercept, segmentHitsCircle, segmentCircleHitTime, armorDamageMultiplier, selectRocketTarget, isBossEnemy, ENEMIES, WEAPONS, COMMANDER, OTRERA, QUARRY_CRAWLER, otreraPhase, ROCKET_IGNITION_DELAY, lobbedShellAt } from '../core.js';
import { seaRoute } from '../biomes/ocean/platform.js';
import { FLARE_RANGE, FLARE_COOLDOWN, FLARE_DEFLECTION_CHANCE, MISSILE_ALARM_INTERVAL, PLAYER_ACCELERATION, PLAYER_BANK_RESPONSE, PLAYER_DECELERATION, PLAYER_TOUCH_TURN_RATE, PLAYER_TURN_RATE, PLAYER_CANNON_TURN_RATE, ROCKET_RAIL_FORWARD, ROCKET_RAIL_OFFSET, ROCKET_NOZZLE_OFFSET, ROCKET_TRAIL_SPACING, ROCKET_TRAIL_LOW_SPACING, ROCKET_TRAIL_STEP_LIMIT, WRECK_SMOKE_TIME, WRECK_FIRE_TIME, WRECK_STOP_SPEED } from './constants.js';
import { SHELL_MARK_LIFETIME, SHELL_MARK_LIMIT, MUZZLE_FUME_OFFSET, HELICOPTER_FUME_INTERVAL, HELICOPTER_FUME_OFFSET, WEAPON_MUZZLE_TIME, LAUNCHER_IGNITION_TIME } from './constants.js';
import { ENEMY_FIRE_MARGIN, ENEMY_ROCKET_FIRE_MARGIN, MAX_ENEMY_SHOOTERS, MISSILE_INTERCEPT_RADIUS, JET_FLARES, JET_ATTACK_REST, MUSKIE_FLARES, MUSKIE_INTERCEPTOR, MISSILE_INTERCEPTOR, INTERCEPTOR_LAUNCH_SOUND_DELAY, INTERCEPTOR_BLAST_SOUND_DELAY, TREAD_MARK_LIMIT } from './constants.js';
import { POWERUPS, POWERUP_DROPS, basicRocketTubeOffset } from './powerups.js';
import { corridorGoal, sustainUnlimitedPowerup } from './test-range.js';
import { updateAirWingmen, updateJetFlights } from './vehicles.js';
import { QUARRY_DOZER, PENTHESILEA, TUNDRA_UNITS, KARI, BOREALIS, kariStage, selectTurbine } from '../core.js';
import { createBorealis } from './borealis.js';

const TUNDRA_RADIO_SIGHTINGS = { skiTank: 'skiTankSeen', hovercraft: 'hovercraftSeen', empDrone: 'empDroneSeen', kari: 'kariSeen', borealis: 'borealisSeen' };

export { updateDroneVisual } from './vehicles.js';
export function createCombat(runtime) {
    const { g: game, settings, sound, keys, pointer, $, t } = runtime;
    const burst = (...args) => runtime.burst(...args), explosion = (...args) => runtime.explosion(...args), float = (...args) => runtime.float(...args);
    const positionalAudio = source => {
        const p = game.player, distanceToSource = distance(source, p), width = game.viewport.width; return { pan: clamp((source.x - p.x) / (width * .35), -1, 1), gain: clamp(1 - distanceToSource / (width * .7), .15, 1) }; };

    // Dark gunpowder fume is left in the world at the barrel tip, drifting forward then lingering.
    function emitMuzzleFume(offset = 0) {
        const p = game.player, reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (!settings.effects || reduced) return;
        const cos = Math.cos(p.cannonAngle), sin = Math.sin(p.cannonAngle);

        for (let i = 0; i < 2 && game.particles.length < 650; i++) {
            const n = p.muzzleFumeCount = (p.muzzleFumeCount || 0) + 1, life = .65 + (Math.sin(n * 5.7) + 1) * .2;
            game.particles.push({
                x: p.x + cos * MUZZLE_FUME_OFFSET - sin * offset, y: p.y + sin * MUZZLE_FUME_OFFSET + cos * offset, vx: cos * (22 + i * 10) + Math.sin(n * 12.9898) * 7, vy: sin * (22 + i * 10) + Math.sin(n * 78.233) * 7,
                life, maxLife: life, smoke: true, gunFume: true, smokeVariant: n % 3, size: 3.2 + (Math.sin(n * 2.3) + 1) * .9
            });
        }
    }

    function gun() {
        const p = game.player, w = WEAPONS.gun, minigun = p.minigunTime > 0, offsets = !minigun && p.doubleCannonTime > 0 ? [-POWERUPS.doubleCannon.offset, POWERUPS.doubleCannon.offset] : [0];
        p.cannonShotIndex = ((p.cannonShotIndex || 0) + 1) % 5;
        for (const offset of offsets) {
            const a = p.cannonAngle + (Math.random() - .5) * w.spread * (minigun ? POWERUPS.minigun.spread : 1);
            runtime.recordStatistics('cannon');
            game.bullets.push({ x: p.x + Math.cos(a) * 39 - Math.sin(p.cannonAngle) * offset, y: p.y + Math.sin(a) * 39 + Math.cos(p.cannonAngle) * offset, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, life: w.life, friendly: true, damage: (w.damage + (runtime.upgrades.damage || 0) * w.damagePerUpgrade) * (minigun ? POWERUPS.minigun.damage : 1), kind: 'gun', shot: { kills: 0 }, incendiary: p.incendiaryTime > 0, tracer: game.cannonTracersEnabled !== false && p.cannonShotIndex === 0 });
            emitMuzzleFume(offset);
        }
        p.muzzle = w.muzzleTime; p.muzzleSmoke = WEAPON_MUZZLE_TIME;
        if (minigun) return;
        p.cooldown = w.cooldown * Math.pow(w.cooldownUpgradeFactor, runtime.upgrades.fireRate || 0) / (p.rapidFireTime > 0 ? POWERUPS.rapidFire.fireRate : 1);
        p.heat = Math.min(1, p.heat + w.heatPerShot * (p.rapidFireTime > 0 ? POWERUPS.rapidFire.heat : 1));
        if (p.heat >= 1) { p.overheated = true; float(t('heat.cooling'), p.x, p.y - 55, '#ff998b', true); }
        sound.play('shot', (p.x - game.camera.x) * game.camera.zoom / game.viewport.width * 1.4 - .7);
    }

    function rocketRecharge() {
        return WEAPONS.rocket.rechargeTime * Math.pow(WEAPONS.rocket.rechargeUpgradeFactor, runtime.upgrades.rockets || 0);
    }
    function launchRocket() {
        const p = game.player, w = WEAPONS.rocket, basic = p.basicRockets > 0;
        if (game.state !== 'playing' || (!basic && !p.rockets) || p.rocketCooldown > 0) return;
        runtime.recordStatistics('rocket');
        if (basic) {
            const definition = POWERUPS.basicRockets, a = p.cannonAngle, side = p.basicRocketSide;
            const tube = Math.floor((definition.ammo - p.basicRockets) / 2);
            const offset = basicRocketTubeOffset(side, tube);
            game.bullets.push({
                x: p.x + Math.cos(a) * definition.forward - Math.sin(a) * offset,
                y: p.y + Math.sin(a) * definition.forward + Math.cos(a) * offset,
                vx: Math.cos(a) * definition.speed, vy: Math.sin(a) * definition.speed,
                life: w.life, friendly: true, damage: w.damage + (runtime.upgrades.damage || 0) * w.damagePerUpgrade,
                kind: 'rocket', shot: { kills: 0 }, unguided: true, trail: 0, launchAngle: a, launchDelay: 0
            });
            p.basicRockets--; p.basicRocketSide *= -1; p.rocketCooldown = w.launchCooldown;
            sound.play('rocket'); runtime.updateHud(); return;
        }
        const target = selectRocketTarget(game.enemies, game.touch ? p : pointer);
        const turbine = selectTurbine(target, game.touch ? p : pointer, game.touch);
        const a = p.angle;
        const railAngle = a + Math.PI / 2, side = p.rocketSide;
        p.rocketSide *= -1;
        game.bullets.push({ x: p.x + Math.cos(a) * ROCKET_RAIL_FORWARD + Math.cos(railAngle) * ROCKET_RAIL_OFFSET * side, y: p.y + Math.sin(a) * ROCKET_RAIL_FORWARD + Math.sin(railAngle) * ROCKET_RAIL_OFFSET * side, vx: Math.cos(a) * w.launchSpeed, vy: Math.sin(a) * w.launchSpeed, life: w.life, friendly: true, damage: w.damage + (runtime.upgrades.damage || 0) * w.damagePerUpgrade, kind: 'rocket', shot: { kills: 0 }, target, turbine, trail: 0, launchAngle: a, launchDelay: ROCKET_IGNITION_DELAY });
        p.rockets--; p.rocketCooldown = w.launchCooldown; sound.play('rocket'); runtime.updateHud();
    }
    function dash() {
        const p = game.player; if (game.state !== 'playing' || p.dashCooldown > 0) return;
        const move = movement(), len = Math.hypot(move.x, move.y), a = len > .1 ? Math.atan2(move.y, move.x) : p.angle;
        p.vx = Math.cos(a) * 850; p.vy = Math.sin(a) * 850; p.dashTime = .22; p.invulnerable = .55; p.dashCooldown = 3.5 * Math.pow(.87, runtime.upgrades.engine || 0);
        burst(p.x, p.y, '#b2c382', 12, .6); sound.play('dash');
    }
    function applyEmp(x, y) {
        const p = game.player;
        burst(x, y, '#8fd8ff', 34, 1.2); burst(x, y, '#e8f8ff', 14, .7);
        if (p.empImmunity > 0 || p.shieldTime > 0 || game.state !== 'playing') return;
        p.empTime = TUNDRA_UNITS.static.empTime; p.empImmunity = p.empTime + TUNDRA_UNITS.static.empImmunity;
        game.shake = Math.max(game.shake, 9); sound.play('empCrackle');
        float(t('emp.hit'), p.x, p.y - 58, '#8fd8ff', true);
    }
    // Helper radio: first sightings queue as banners, attack callouts float near the player.
    function radioCall(key) {
        const p = game.player;
        if (key.endsWith('Seen')) {
            if (p.radioSeen[key]) return; p.radioSeen[key] = true; p.radioQueue.push(key); return;
        }
        if ((p.radioCooldown[key] || 0) > 0) return;
        p.radioCooldown[key] = 8;
        float(t(`radio.${key}`), p.x, p.y - 74, '#9fe8ff', true);
    }
    function updateRadio(dt) {
        const p = game.player;
        for (const key in p.radioCooldown) p.radioCooldown[key] -= dt;
        if (p.radioQueue.length && game.bannerTime <= 0) {
            const key = p.radioQueue.shift();
            runtime.announce(t('radio.tag'), t(`radio.${key}Title`), t(`radio.${key}`), 3.6);
        }
    }
    function tundraRadio(e, inField) {
        const sighting = TUNDRA_RADIO_SIGHTINGS[e.type]; if (!sighting) return;
        if (inField) radioCall(sighting);
        if (e.type === 'hovercraft' && e.bansheeSpinning && inField) radioCall('hovercraftSpin');
        if (e.type === 'empDrone' && e.staticPhase !== e.radioPhase) {
            if (e.staticPhase === 'dive' && game.player.empTime > 0) radioCall('empDroneDive');
            e.radioPhase = e.staticPhase;
        }
    }
    function movement() {
        let x = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) + runtime.joystick.x;
        let y = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp')) + runtime.joystick.y;
        const length = Math.hypot(x, y); if (length > 1) { x /= length; y /= length; }
        if (game.player.empTime > 0) { x = -x; y = -y; }
        return { x, y };
    }
    function updateCamera(dt, instant = false) {
        const { width: W, height: H } = game.world, camera = game.camera, p = game.player;
        camera.zoom = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1.08;
        const width = game.viewport.width / camera.zoom, height = game.viewport.height / camera.zoom;
        const x = clamp(p.x - width / 2, 0, W - width), y = clamp(p.y - height / 2, 0, H - height);
        const response = instant ? 1 : 1 - Math.exp(-3 * dt);
        camera.x = clamp(camera.x + (x - camera.x) * response, 0, W - width);
        camera.y = clamp(camera.y + (y - camera.y) * response, 0, H - height);
        if (pointer.screenX !== null) { pointer.x = camera.x + pointer.screenX / camera.zoom; pointer.y = camera.y + pointer.screenY / camera.zoom; }
    }
    function awardScore(base) {
        const points = Math.round(base * game.plan.scoreMultiplier);
        game.score += points;
        return points;
    }
    function turbineHit(e, ox, oy, b, padding) {
        let first = null;
        for (const turbine of e.turbines ?? e.kariFans) {
            if (turbine.disabled) continue;
            const point = turbine.lock;
            const radius = turbine.shielded ? PENTHESILEA.shieldRadius * e.movingVehicle.scale : point.radius;
            const time = segmentCircleHitTime(ox, oy, b.x, b.y, point.x, point.y, radius + padding);
            if (time !== null && (!first || time < first.time)) first = { turbine, point, time };
        }
        return first;
    }

    // Feedback on the crosshair for the player's own shots. A hit never cuts a longer "destroyed" mark short.
    function markHit(destroyed) {
        const last = game.hitMark, age = last ? game.time - last.time : Infinity;
        if (!destroyed && last?.destroyed && age >= 0 && age < .4) return;
        game.hitMark = { time: game.time, destroyed };
    }

    function damageTurbine(e, hit, b) {
        const { turbine, point } = hit;
        e.threatened = turbine;
        e.threatUntil = game.time + 1.6;
        turbine.damage += b.damage;
        markHit(turbine.damage >= e.maxHealth * PENTHESILEA.turbineHealth);
        burst(point.x, point.y, '#ffb664', 5, .4);
        if (turbine.damage < e.maxHealth * PENTHESILEA.turbineHealth) return;
        turbine.disabled = true;
        turbine.shielded = false;
        e.boost = 1.35;
        explosion(point.x, point.y, 56, .55, .45);
        const side = Math.sign(turbine.y);
        e.imbalance += side;
        e.surge += side * .85;
        e.vx -= Math.sin(e.angle) * side * 80;
        e.vy += Math.cos(e.angle) * side * 80;
        const sideLost = e.turbines.every(t => t.disabled || Math.sign(t.y) !== side);
        if (++e.lostEngines >= PENTHESILEA.criticalLoss || sideLost) {
            separateFortress(e);
        }
    }

    function damageKariFan(e, fan, damage) {
        if (fan.disabled || e.health <= 0) return;
        fan.damage += damage; fan.flash = .12;
        markHit(fan.damage >= e.maxHealth * KARI.fanHealth);
        burst(fan.lock.x, fan.lock.y, '#ffb664', 4, .35);
        if (fan.damage < e.maxHealth * KARI.fanHealth) return;
        fan.disabled = true;
        explosion(fan.lock.x, fan.lock.y, 78, .7, .5);
        game.shake = Math.max(game.shake, 12);
        const stage = kariStage(e);
        if (stage === 2) { e.vx *= .3; e.vy *= .3; e.groundedAt = game.time; }
        game.player.radioQueue.push(stage === 1 ? 'kariFanOne' : 'kariFanTwo');
    }
    // Gale cone from the stern (or the surviving fan): pushes the pilot, whites out the view, throws rockets off.
    function updateKari(e, dt, reduced) {
        const p = game.player, stage = kariStage(e), gale = KARI.gale, scale = e.movingVehicle.scale;
        if (e.kariState !== e.radioState) {
            if (e.kariState === 'spool') { radioCall('kariGale'); sound.play('kariGale', positionalAudio(e)); }
            e.radioState = e.kariState;
        }
        const fans = e.kariFans.filter(fan => !fan.disabled), axis = e.angle + Math.PI, ax = Math.cos(axis), ay = Math.sin(axis);
        if (fans.length && (e.kariState === 'spool' || e.kariState === 'gale') && settings.effects) {
            const blowing = e.kariState === 'gale', rate = blowing ? (reduced ? 30 : 75) : 14;
            e.snowTimer = (e.snowTimer || 0) - dt * rate;
            while (e.snowTimer < 0 && game.particles.length < 640) {
                e.snowTimer += 1;
                const fan = fans[Math.floor(Math.random() * fans.length)], spread = (Math.random() - .5) * 2 * gale.halfAngle[stage] * (blowing ? .9 : .5);
                const speed = blowing ? 520 + Math.random() * 280 : 60 + Math.random() * 80, a = axis + spread, life = blowing ? gale.range / speed : .5;
                game.particles.push({ x: fan.lock.x + (Math.random() - .5) * 20, y: fan.lock.y + (Math.random() - .5) * 20, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
                    life, maxLife: life, color: Math.random() < .75 ? '#f4f9ff' : '#c9dbe6', size: 1.2 + Math.random() * (blowing ? 2.2 : 1.2), gale: true });
            }
        }
        if (e.kariState === 'gale' && fans.length) {
            const origin = stage === 1 ? fans[0].lock : { x: e.x + ax * -KARI.sternX * scale, y: e.y + ay * -KARI.sternX * scale };
            const inCone = (x, y) => {
                const dx = x - origin.x, dy = y - origin.y, along = dx * ax + dy * ay;
                if (along <= 0 || along > gale.range) return 0;
                return Math.abs(Math.atan2(dx * -ay + dy * ax, along)) < gale.halfAngle[stage] ? 1 - along / gale.range * .55 : 0;
            };
            const strength = inCone(p.x, p.y);
            if (strength > 0 && game.state === 'playing') {
                p.windX = (p.windX || 0) + ax * gale.push[stage] * strength; p.windY = (p.windY || 0) + ay * gale.push[stage] * strength;
                p.whiteout = Math.min(1, (p.whiteout || 0) + dt * gale.whiteout);
            }
            for (const b of game.bullets) {
                if (!b.friendly || b.kind !== 'rocket' || b.life <= 0 || (b.launchDelay > 0)) continue;
                const force = inCone(b.x, b.y);
                if (!force) continue;
                if (!b.galeDeflected) { b.galeDeflected = true; b.unguided = true; b.target = null; b.turbine = null; radioCall('kariDeflect'); }
                b.vx += ax * gale.rocketPush * force * dt; b.vy += ay * gale.rocketPush * force * dt;
            }
        }
        if (stage < 2) kariSuction(e, dt, reduced);
        if (stage === 2) {
            e.missileTimer -= dt;
            if (e.missileTimer <= 0) { e.missileTimer += KARI.missiles.interval; launchKariMissile(e); }
            e.droneTimer -= dt;
            const drones = game.enemies.filter(other => other.kariDrone && other.health > 0).length;
            if (e.droneTimer <= 0 && drones < KARI.drones.cap) {
                e.droneTimer = KARI.drones.interval;
                const x = e.x + Math.cos(e.angle) * KARI.bayX * scale, y = e.y + Math.sin(e.angle) * KARI.bayX * scale;
                runtime.spawnKariDrone(x, y);
                burst(x, y, '#8fd8ff', 10, .5); sound.play('missile', positionalAudio(e).pan, positionalAudio(e).gain * .7);
                radioCall('kariDrones');
            }
        }
    }

    // The lift fan drags on a helicopter passing over or close to the hull. Applied on the next player step.
    function kariSuction(e, dt, reduced) {
        const p = game.player, { inner, range, slow } = KARI.suction, scale = e.movingVehicle.scale, cos = Math.cos(e.angle), sin = Math.sin(e.angle);
        const x = e.x + (KARI.liftFan[0] * cos - KARI.liftFan[1] * sin) * scale, y = e.y + (KARI.liftFan[0] * sin + KARI.liftFan[1] * cos) * scale;
        const gap = Math.hypot(p.x - x, p.y - y), strength = clamp((range - gap) / (range - inner), 0, 1);
        if (!strength || p.health <= 0) return;
        p.suction = Math.max(p.suction || 0, slow * strength);
        if (!settings.effects) return;
        e.suctionTimer = (e.suctionTimer || 0) - dt * (reduced ? 12 : 55) * strength;
        while (e.suctionTimer < 0 && game.particles.length < 640) {
            e.suctionTimer += 1;
            const px = p.x + (Math.random() - .5) * 90, py = p.y + (Math.random() - .5) * 90, distanceToFan = Math.max(1, Math.hypot(x - px, y - py));
            const speed = 260 + Math.random() * 160, life = Math.min(.7, distanceToFan / speed);
            game.particles.push({ x: px, y: py, vx: (x - px) / distanceToFan * speed, vy: (y - py) / distanceToFan * speed,
                life, maxLife: life, color: Math.random() < .7 ? '#f4f9ff' : '#c9dbe6', size: 1 + Math.random() * 1.4, gale: true });
        }
    }

    function launchKariMissile(e) {
        const p = game.player, scale = e.movingVehicle.scale, cos = Math.cos(e.angle), sin = Math.sin(e.angle), pod = e.interceptorPods[e.missilePod ^= 1];
        const podX = e.x + (pod.x * cos - pod.y * sin) * scale, podY = e.y + (pod.x * sin + pod.y * cos) * scale, aim = Math.atan2(p.y - podY, p.x - podX);
        const x = podX + Math.cos(aim) * KARI.interceptorTube * scale, y = podY + Math.sin(aim) * KARI.interceptorTube * scale;
        const { speed, maxSpeed, acceleration, turn, life, damage } = KARI.missiles;
        game.bullets.push({ x, y, vx: Math.cos(aim) * speed, vy: Math.sin(aim) * speed, friendly: false, kind: 'enemyRocket', maxSpeed, acceleration, turn, life, damage, trail: 0 });
        pod.aim = aim - e.angle; pod.flash = WEAPON_MUZZLE_TIME;
        runtime.interceptorLaunch(x, y, aim);
        sound.play('missile', positionalAudio({ x, y }));
    }

    // Shots from behind the fan line reach the fans even though the hull circle overlaps them.
    function kariRearShot(e, x, y) {
        return (x - e.x) * Math.cos(e.angle) + (y - e.y) * Math.sin(e.angle) < KARI.fans[0][0] * e.movingVehicle.scale;
    }

    function separateFortress(e) {
        e.health = 0;
        runtime.startJetCrash(e, false);
    }

    const ship = createBorealis(runtime, { burst, explosion, positionalAudio, radioCall, hitEnemy, markHit, launchInterceptor, interceptorTarget });

    function hitEnemy(e, damage, source = 'other', origin, shot, coreHit = false) {
        if (e.health <= 0 || e.escaped || (e.type === 'quarryCrawler' && (!e.coreExposed || !coreHit))) return;
        // Kári's hull is sealed until both fans are dead; the shot that grounds it does not carry over.
        if (e.kariFans && (kariStage(e) < 2 || e.groundedAt === game.time)) {
            if (!coreHit && origin) {
                const a = Math.atan2(origin.y - e.y, origin.x - e.x);
                burst(e.x + Math.cos(a) * e.radius * .6, e.y + Math.sin(a) * e.radius * .6, '#dfe9ee', 4, .25);
            }
            return;
        }
        // The ship only takes damage through its parts; see game/borealis.js.
        if (e.shipParts && !coreHit) return;
        const damageTaken = damage * armorDamageMultiplier(e, origin);
        if (damageTaken === 0 && (e.type === 'quarryDozer' || e.unrestricted)) {
            const a = Math.atan2(origin.y - e.y, origin.x - e.x);
            if (!e.unrestricted) e.dozerCharge = Math.min(1, e.dozerCharge + damage / QUARRY_DOZER.capacity);
            e.shieldHitAngle = Math.atan2(Math.sin(a - e.angle), Math.cos(a - e.angle));
            if (!e.shieldFlash) sound.play('bastionShieldHit', { position: e });
            e.shieldFlash = .12;
            burst(e.x + Math.cos(a) * e.radius, e.y + Math.sin(a) * e.radius, '#a8ebff', 5, .25);
            return;
        }
        e.health -= damageTaken; e.hit = .12;
        if (shot && source !== 'burn' && damageTaken > 0) markHit(e.health <= 0);
        if (e.turbines && e.health <= 0) { separateFortress(e); return; }
        if (e.type === 'otrera' && !e.unrestricted && damageTaken > 0) e.repairAt = game.time + OTRERA.repairDelay;
        const ground = !flying(e), cannonWreck = ground && source === 'cannon' && e.health <= 0;
        if (!cannonWreck && !e.shipParts) burst(e.x, e.y, '#ebd99c', 4, .5);
        if (e.specialBoss && e.health > 0) {
            const stage = e.health <= e.maxHealth / 3 ? 2 : e.health <= e.maxHealth * 2 / 3 ? 1 : 0;
            while ((e.damageStage || 0) < stage) {
                e.damageStage = (e.damageStage || 0) + 1; e.damageFires ??= [];
                e.spotlightFlicker = COMMANDER.spotlightFlickerTime; e.damageSparkTimer = .4;
                for (let i = 0; i < 3; i++) {
                    const x = (e.damageStage === 1 ? -42 : 14) + (i - 1) * 14 + (Math.random() - .5) * 6, y = (i % 2 ? 1 : -1) * (19 + Math.random() * 5);
                    e.damageFires.push({ x, y, strength: .55 });
                    const sx = x * COMMANDER.scale, sy = y * COMMANDER.scale;
                    explosion(e.x + sx * Math.cos(e.angle) - sy * Math.sin(e.angle), e.y + sx * Math.sin(e.angle) + sy * Math.cos(e.angle), 28 + Math.random() * 14, .6);
                }
            }
        }
        if (e.health <= 0) {
            e.skidVoice?.stop();
            delete e.skidVoice;
            e.driveVoice?.stop();
            delete e.driveVoice;
            const boss = isBossEnemy(e);
            if (boss) game.bossDefeated = true;
            delete e.aaMuzzle; delete e.launchIgnition; delete e.weaponMuzzle; delete e.commanderMuzzle;
            if (!(e.muskieDrone || e.kariDrone)) {
                game.kills++; game.combo = game.comboTimer > 0 ? game.combo + 1 : 1; game.comboTimer = 4;
                runtime.recordStatistics('kill', e.specialBoss ? 'commander' : e.unrestricted ? 'penthesilea' : e.type);
                if (shot) runtime.recordStatistics('mostKillsWithOneShot', ++shot.kills);
                const multiplier = Math.min(5, 1 + Math.floor(game.combo / 3)), points = awardScore(e.points * multiplier);
                float(`+${points}${multiplier > 1 ? ' ×' + multiplier : ''}`, e.x, e.y - 35, '#e0efa6', multiplier > 1);
            }
            delete e.incendiaryShot;
            const stats = ENEMIES[e.type];
            const carrier = e.type === 'rocketCarrier' || e.type === 'rocketCarrierHeavy';
            const crashes = e.movingVehicle.jet || e.movingVehicle.helicopter || e.type === 'penthesilea';
            const allowDrop = source !== 'muskie' && !(e.muskieDrone || e.kariDrone);
            if (crashes) runtime.startJetCrash(e, allowDrop);
            else if (e.type === 'quarryCrawler') startMuskieMeltdown(e);
            else if (e.shipParts) ship.sink(e);
            else if (!carrier) {
                if (cannonWreck && !e.specialBoss) runtime.destructionSound(e.x, e.y);
                else if (e.type === 'empDrone') { explosion(e.x, e.y, stats.deathExplosion, .5, .8, 'emp'); burst(e.x, e.y, '#8fd8ff', 26, 1.1); }
                else explosion(e.x, e.y, stats.deathExplosion, e.specialBoss ? BOSS_EXPLOSION_LIFE * 2 : boss ? BOSS_EXPLOSION_LIFE : undefined);
            }
            if (e.specialBoss) {
                const largeBursts = new Set([2 + Math.floor(Math.random() * 3), 7 + Math.floor(Math.random() * 3), 12 + Math.floor(Math.random() * 3)]);
                for (let i = 0; i < 15; i++) {
                    const x = ((i % 5 - 2) * 24 + (Math.random() - .5) * 8) * COMMANDER.scale, y = ((Math.floor(i / 5) - 1) * 24 + (Math.random() - .5) * 8) * COMMANDER.scale;
                    game.deathBursts.push({ x: e.x + x * Math.cos(e.angle) - y * Math.sin(e.angle), y: e.y + x * Math.sin(e.angle) + y * Math.cos(e.angle), size: largeBursts.has(i) ? 72 + Math.random() * 28 : 24 + Math.random() * 18, life: 1.3, delay: .16 + i * .13 });
                }
            } else if ((e.type === 'boss' || e.type === 'kari') && !cannonWreck) {
                const kari = e.type === 'kari';
                for (let i = 0; i < (kari ? 9 : 5); i++) {
                    const a = Math.random() * TAU, distance = 10 + Math.random() * (kari ? 90 : 38);
                    game.deathBursts.push({ x: e.x + Math.cos(a) * distance, y: e.y + Math.sin(a) * distance, size: 58 + Math.random() * 28, life: BOSS_EXPLOSION_LIFE, delay: (.1 + i * .12 + Math.random() * .05) * 2 });
                }
            }
            if ((e.type === 'kamikaze' || e.type === 'empDrone') && distance(e, game.player) < stats.explosionRadius + 17) {
                damagePlayer(e.muskieDrone ? QUARRY_CRAWLER.drones.damage : stats.projectileDamage);
            }
            if (boss) sound.setMusicScene('waves');
            if (e.movingVehicle.amphibious && game.geometry?.afloat(e.x, e.y)) {
                // Open water swallows the wreck.
                if (cannonWreck) explosion(e.x, e.y, stats.deathExplosion);
                burst(e.x, e.y, '#e6f4f7', 26, .9); burst(e.x, e.y, '#9fc6d2', 16, .7);
            } else if (ground) {
                let vx = cannonWreck && e.movingVehicle.tracked !== false ? (e.vx || 0) : 0;
                let vy = cannonWreck && e.movingVehicle.tracked !== false ? (e.vy || 0) : 0;
                const stopped = Math.hypot(vx, vy) <= WRECK_STOP_SPEED;
                if (stopped) vx = vy = 0;
                const wreck = { ...e, wreck: true, age: 0, burnTime: WRECK_FIRE_TIME, transition: cannonWreck && e.type !== 'quarryCrawler', stopped, transitionAge: 0, vx, vy, initialVx: vx, initialVy: vy };
                if (carrier) {
                    wreck.rackBlasts = 1 + Math.floor(Math.random() * 3);
                    wreck.ammoExplosionTimer = .05;
                }
                game.decals.push(wreck); if (game.decals.length > 55) { const removed = game.decals.shift(); game.wreckSmoke = game.wreckSmoke.filter(source => source.wreck !== removed); }
                if (!e.shipParts) {
                    const smoke = { x: e.x, y: e.y, life: WRECK_SMOKE_TIME, timer: 0, wreck };
                    game.wreckSmoke.push(smoke); runtime.emitWreckSmoke(smoke);
                }
            }
            if (!crashes && allowDrop) runtime.dropPowerup(e.shipParts ? { ...e, y: game.geometry.sea.shore + 60 } : e, boss ? POWERUP_DROPS.boss : POWERUP_DROPS.enemy);
        } else sound.play('hit', { position: { x: e.x, y: e.y } });
    }
    function damagePlayer(amount, source = 'other') {
        const p = game.player; if (p.invulnerable > 0 || p.shieldTime > 0 || game.state !== 'playing') return;
        const previousHealth = p.health;
        p.health = Math.max(0, p.health - amount * game.plan.damage); p.invulnerable = .65; game.shake = 10; game.combo = 0; game.comboTimer = 0;
        runtime.recordStatisticsDamage(previousHealth - p.health);
        burst(p.x, p.y, '#f5c78d', 14); sound.play(source === 'enemyRifle' || source === 'enemyGun' ? 'shot' : 'damage');
        $('damage-flash').classList.remove('hit'); void $('damage-flash').offsetWidth; $('damage-flash').classList.add('hit');
        if (p.health <= 25 && p.health > 0) runtime.announce(t('hull.repairing'), t('supply.collect'), t('supply.note'), 1.8);
        if (p.health <= 0) {
            if (game.testRange) { p.health = p.maxHealth; p.invulnerable = 1; p.x = game.world.width * .43; p.y = game.world.height * .52; }
            else runtime.endGame();
        } runtime.updateHud();
    }

    // Props are plain data from environment.js so missions and generated levels can rebuild them for any map.
    const BOSS_EXPLOSION_LIFE = 1.3;
    function startMuskieMeltdown(e) {
        const { coreDelay, cloudLife } = QUARRY_CRAWLER.meltdown;
        const cos = Math.cos(e.angle), sin = Math.sin(e.angle), scale = e.movingVehicle.scale;
        explosion(e.x, e.y, 74, .6, .65);
        const vents = [[-30, -18], [24, 29], [-16, 32], [34, -26], [-37, 15], [12, -32], [27, 16], [-26, -32]];
        for (const [i, [x, y]] of vents.entries()) {
            game.deathBursts.push({ x: e.x + (x * cos - y * sin) * scale, y: e.y + (x * sin + y * cos) * scale,
                size: (i % 3 === 1 ? 93 : 57) + Math.random() * 18, life: .85, delay: .12 + i * .155, gain: .6 });
        }
        game.deathBursts.push({ x: e.x, y: e.y, size: ENEMIES.quarryCrawler.deathExplosion, life: cloudLife,
            delay: coreDelay, style: 'muskieCore' });
        game.deathBursts.push({ x: e.x - 26 * cos * scale, y: e.y - 26 * sin * scale, size: 96, life: .8,
            delay: coreDelay + .24, gain: .55 });
    }

    function bossClearDelay() {
        if (game.decals.some(d => d.type === 'quarryCrawler')) {
            const cloud = QUARRY_CRAWLER.meltdown;
            return Math.max(1.4, ...game.deathBursts.filter(b => b.style === 'muskieCore').map(b => b.delay + cloud.cloudLife),
                ...game.explosions.filter(b => b.style === 'muskieCore').map(b => b.life));
        }
        const ship = game.decals.find(d => d.shipParts);
        if (ship) return Math.max(1.4, BOREALIS.sinkTime - ship.age);
        return game.decals.some(d => d.specialBoss) ? Math.max(1.4, ...game.deathBursts.map(b => b.delay + b.life)) : 1.4;
    }

    function muskieTarget(e) {
        return e.type !== 'quarryCrawler' && e.health > 0 && !e.escaped;
    }
    function updateMuskieMeltdown() {
        const { coreDelay, arcLife, arcRange, arcDamage } = QUARRY_CRAWLER.meltdown;
        const p = game.player;
        for (const wreck of game.decals) {
            if (wreck.type !== 'quarryCrawler' || wreck.age < coreDelay || wreck.age >= arcLife) continue;
            wreck.arcHits ??= new WeakSet();
            wreck.meltdownArcs ??= [];
            for (const target of [p, ...game.enemies]) {
                if (wreck.arcHits.has(target) || distance(wreck, target) > arcRange) continue;
                if (target === p ? p.shieldTime > 0 || p.invulnerable > 0 : !muskieTarget(target)) continue;
                wreck.arcHits.add(target);
                wreck.meltdownArcs.push({ x: target.x, y: target.y, age: wreck.age });
                if (target === p) damagePlayer(arcDamage);
                else hitEnemy(target, arcDamage, 'muskie', wreck);
                if (game.state !== 'playing') return;
            }
        }
    }
    function refreshGeometry() { game.geometry = environmentGeometry(environmentFor(game.map), game.world.width, game.world.height, game.map.seed); }

    function buildProps() { refreshGeometry(); game.props = generateProps(environmentFor(game.map), game.world.width, game.world.height, game.map.seed, game.geometry); }

    function damageProp(prop, damage, shot) {
        if (prop.destroyed) return;
        const definition = PROP_TYPES[prop.type];
        prop.health -= damage; prop.hitFlash = .12;
        burst(prop.x, prop.y, definition.hitColor ?? '#c9b27c', 3, .2);
        if (prop.health > 0) return;
        prop.destroyed = true; prop.scorch = !!(definition.explosive || definition.flammable);
        if (prop.scorch) {
            prop.age = 0; prop.burnTime = WRECK_FIRE_TIME;
            const smoke = { x: prop.x, y: prop.y, life: WRECK_SMOKE_TIME, timer: 0, prop };
            game.wreckSmoke.push(smoke); runtime.emitWreckSmoke(smoke);
        }
        if (definition.statistic) runtime.recordStatistics(definition.statistic);
        if (definition.statistic === 'cratesDestroyed') runtime.dropPowerup(prop, POWERUP_DROPS.crate);
        if (prop.hostile) { const points = awardScore(prop.points); float(`+${points}`, prop.x, prop.y - 20, '#e0efa6'); }
        const fuel = definition.destructionEffect === 'fuel';
        if (fuel) runtime.fuelExplosion(prop, definition.explosionRadius ?? prop.radius * 2);
        else if (definition.destructionEffect) runtime.propDebrisBurst(prop, definition.destructionEffect);
        if (!definition.explosive) return;
        if (!fuel) explosion(prop.x, prop.y, definition.explosionRadius);
        if (distance(game.player, prop) < definition.explosionRadius + 17) damagePlayer(definition.explosionDamage);
        if (game.state !== 'playing') return;
        for (const e of game.enemies) if (e.health > 0 && distance(e, prop) < definition.explosionRadius + e.radius) {
            hitEnemy(e, definition.explosionDamage, 'other', undefined, shot);
            if (game.state !== 'playing') return;
        }
        for (const other of game.props) if (!other.destroyed && distance(other, prop) < definition.explosionRadius) {
            damageProp(other, definition.chainDamage, shot);
            if (game.state !== 'playing') return;
        }
    }

    // Ground units cannot wade through rivers or lakes: they steer to a bridge when water blocks the way
    // and are stopped at the shore otherwise. Air units ignore water.
    const flying = e => e.movingVehicle.airborne;

    function crossesWater(e, target) {
        const w = game.geometry;
        for (let i = 1; i <= 12; i++) { const f = i / 12; if (w.inWater(e.x + (target.x - e.x) * f, e.y + (target.y - e.y) * f, e.radius * .5)) return true; }
        return false;
    }

    function groundGoal(e, target) {
        const entry = corridorGoal(e, game.world);
        if (entry) return entry;
        const w = game.geometry;
        if (!w || flying(e)) return target;
        if (w.sea?.links.length) return seaRoute(w.sea, e, target);
        if (!w.bridges.length || !crossesWater(e, target)) return target;
        let best = null, bestCost = Infinity;
        for (const b of w.bridges) { const cost = distance(e, b) + distance(b, target); if (cost < bestCost) { best = b; bestCost = cost; } }
        const half = best.length / 2, ends = [-1, 1].map(k => ({ x: best.x + Math.cos(best.angle) * half * k, y: best.y + Math.sin(best.angle) * half * k }));
        const [near, far] = distance(e, ends[0]) < distance(e, ends[1]) ? ends : [ends[1], ends[0]];
        return w.onBridge(e.x, e.y) || distance(e, near) < 18 ? far : near;
    }

    // Water, trees and buildings are solid for ground units; a unit already inside one may still walk out of it.
    function groundMove(e, vx, vy, dt, coverProps) {
        const w = game.geometry, r = e.radius * .5, bm = e.radius + 22, { width: W, height: H } = game.world;
        if (!w || flying(e)) return [vx, vy];
        const treeAt = (x, y) => w.treeAt(x, y, r);
        // Clearance zones around obstacles: full margin, 60% and the bare footprint. A unit already inside a
        // zone may only move without entering the next, deeper one, so it can slide along walls and back out.
        // The moored BOREALIS keeps hovercraft ashore.
        const amphibious = e.movingVehicle.amphibious && !game.enemies.some(other => other.shipParts);
        const wet = (x, y, margin) => amphibious ? w.hoverBlocked(x, y, margin * 3.2) : w.inWater(x, y, margin);
        const at = (x, y, k) => wet(x, y, r * k) || w.treeAt(x, y, r * k) || w.inBuilding(x, y, bm * k);
        const zone = at(e.x, e.y, 1) ? (at(e.x, e.y, .6) ? (at(e.x, e.y, 0) ? 3 : 2) : 1) : 0;
        // Distance outside the nearest building footprint; used so a unit pressed into a wall may only back away or slide.
        const gap = (x, y) => w.buildings.reduce((best, b) => { const cos = Math.cos(-b.angle), sin = Math.sin(-b.angle), dx = x - b.x, dy = y - b.y; return Math.min(best, Math.max(Math.abs(dx * cos - dy * sin) - b.hw, Math.abs(dx * sin + dy * cos) - b.hh)); }, Infinity);
        const wallOnly = zone === 2 && !wet(e.x, e.y, r * .6) && !w.treeAt(e.x, e.y, r * .6), here = wallOnly ? gap(e.x, e.y) : 0;
        const coverAt = (x, y) => coverProps.find(prop => {
            if (prop.destroyed || (e.type === 'quarryCrawler' && PROP_TYPES[prop.type].explosive)) return false;
            const radius = prop.radius + r, dx = e.x - prop.x, dy = e.y - prop.y;
            if (dx * dx + dy * dy <= radius * radius) return dx * (x - e.x) + dy * (y - e.y) < 0;
            return segmentCircleHitTime(e.x, e.y, x, y, prop.x, prop.y, radius) !== null;
        });
        const rockAt = (x, y) => w.rockHit(e.x, e.y, x, y, e.radius);
        const solid = (x, y) => rockAt(x, y) || coverAt(x, y) || (x > 0 && x < W && y > 0 && y < H && (zone === 3 ? false : wallOnly ? at(x, y, 0) || (at(x, y, .6) && gap(x, y) < here - .01) : at(x, y, [1, .6, 0][zone])));
        if (!solid(e.x + vx * dt, e.y + vy * dt)) { e.detour = 0; return [vx, vy]; }
        if (Math.abs(vx) > .01 && !solid(e.x + vx * dt, e.y)) return [vx, 0];
        if (Math.abs(vy) > .01 && !solid(e.x, e.y + vy * dt)) return [0, vy];
        // Wedged against an obstacle: steer around it, or along a wall in a remembered direction.
        const tx = e.x + vx * dt, ty = e.y + vy * dt;
        const obstacle = rockAt(tx, ty) || treeAt(tx, ty) || coverAt(tx, ty), speed = Math.hypot(vx, vy);
        if (obstacle) {
            const side = Math.sign((e.x - obstacle.x) * vy - (e.y - obstacle.y) * vx) || 1, nx = -(e.y - obstacle.y), ny = e.x - obstacle.x, len = Math.hypot(nx, ny) || 1;
            const sx = nx / len * side * speed, sy = ny / len * side * speed;
            if (!solid(e.x + sx * dt, e.y + sy * dt)) return [sx, sy];
        }
        if (!e.detour) e.detour = Math.sign(vx * (game.player.y - e.y) - vy * (game.player.x - e.x)) || 1;
        for (const side of [e.detour, -e.detour]) {
            const px = -vy * side, py = vx * side;
            if (!solid(e.x + px * dt, e.y + py * dt)) { e.detour = side; return [px, py]; }
        }
        return [0, 0];
    }

    function detonate(b, coreTarget, directTarget, directOrigin) {
        explosion(b.x, b.y, 135);
        for (const prop of game.props) if (!prop.destroyed && distance(prop, b) < 135) {
            damageProp(prop, 4, b.shot);
            if (game.state !== 'playing') return;
        }
        for (const e of game.enemies) {
            const d = distance(e, b);
            if (e.kariFans && e.health > 0) for (const fan of e.kariFans) {
                const gap = distance(fan.lock, b);
                // Tight radius: a blast on the bow or deck must not wear the fans down.
                if (gap < 50 + fan.lock.radius) damageKariFan(e, fan, b.damage * (1 - clamp(gap / 130, 0, .6)));
            }
            if (e.shipParts) { if (e.health > 0) ship.blast(e, b); }
            else if (d < 135 + e.radius) hitEnemy(e, b.damage * (1 - clamp(d / 230, 0, .65)), 'rocket', e === directTarget ? directOrigin : b, b.shot, e === coreTarget);
        }
        game.bullets.forEach(other => { if (!other.friendly && distance(other, b) < 135) other.life = 0; });
    }

    function fireEnemy(e) {
        if (e.health <= 0 || !e.movingVehicle.canFire(e)) return;
        if (e.gun) e.gun.fire(e, runtime, positionalAudio(e));
    }

    function incomingMissile() {
        const p = game.player; let threat = null, nearest = FLARE_RANGE;
        for (const bullet of game.bullets) {
            if (bullet.kind !== 'enemyRocket' || bullet.life <= 0 || bullet.decoyed) continue;
            const d = distance(bullet, p), closing = bullet.vx * (p.x - bullet.x) + bullet.vy * (p.y - bullet.y) > 0;
            if (closing && d < nearest) { threat = bullet; nearest = d; }
        }
        return threat;
    }

    function deployFlares() {
        const p = game.player;
        if (game.state !== 'playing' || p.flareCooldown > 0) return false;
        p.flareCooldown = FLARE_COOLDOWN;
        for (const spread of [-.3, 0, .3]) {
            const angle = p.angle + Math.PI + spread + (Math.random() - .5) * .24, life = .85;
            const speed = (130 + Math.random() * 70) * 3;
            game.particles.push({ x: p.x + Math.cos(angle) * 25, y: p.y + Math.sin(angle) * 25, vx: p.vx + Math.cos(angle) * speed, vy: p.vy + Math.sin(angle) * speed, life, maxLife: life, color: '#ffc866', size: 5, flare: true, flarePhase: Math.random() * TAU, flareWobble: 35 + Math.random() * 40 });
        }
        const missile = incomingMissile();
        if (missile && Math.random() < FLARE_DEFLECTION_CHANCE) {
            missile.decoyed = true; missile.decoyTimer = .85;
            runtime.recordStatistics('missilesAvoided');
            missile.decoyX = p.x - Math.cos(p.angle) * 48; missile.decoyY = p.y - Math.sin(p.angle) * 48;
        }
        sound.play('flare'); runtime.updateHud();
        return true;
    }

    function updateEnemyFlares(e, dt) {
        const otrera = e.type === 'otrera', muskie = e.type === 'quarryCrawler';
        const fortress = e.type === 'penthesilea';
        if ((!otrera && !muskie && !fortress && e.type !== 'frmFighter') || e.jetScout) return;
        const flares = fortress ? PENTHESILEA.flares : muskie ? MUSKIE_FLARES : JET_FLARES;
        e.flareCooldown = Math.max(0, (e.flareCooldown || 0) - dt);
        e.flareTimer = Math.max(0, (e.flareTimer || 0) - dt);
        if (muskie && !e.coreExposed) { e.flareRemaining = 0; return; }
        const incoming = game.bullets.filter(b => b.friendly && b.kind === 'rocket' && !b.unguided && !b.decoyed
            && b.life > 0 && b.target === e && distance(b, e) < flares.range
            && (!fortress || b.flareChecked !== e)
            && (!(otrera || muskie) || (e.x - b.x) * b.vx + (e.y - b.y) * b.vy > 0));
        if (!e.flareRemaining && !e.flareCooldown && incoming.length) {
            e.flareRemaining = otrera ? 5 : flares.count; e.flareCooldown = flares.cooldown ?? 0; e.flareTimer = 0;
        }
        if (!e.flareRemaining || (e.flareTimer > 0 && !(fortress && incoming.length))) return;
        const side = e.flareRemaining % 2 ? 1 : -1;
        const angle = fortress ? e.angle + side * 1.85 : e.angle + Math.PI + side * .65;
        const point = {
            x: e.x - Math.cos(e.angle) * 32 - Math.sin(e.angle) * side * 12,
            y: e.y - Math.sin(e.angle) * 32 + Math.cos(e.angle) * side * 12
        };
        if (game.particles.length < 650) game.particles.push({
            ...point, vx: e.vx * .35 + Math.cos(angle) * 260,
            vy: e.vy * .35 + Math.sin(angle) * 260, life: flares.life, maxLife: flares.life,
            color: '#ffc866', size: 5, flare: true, flarePhase: e.seed + side, flareWobble: 45
        });
        if (otrera) incoming.sort((a, b) => distance(a, e) - distance(b, e));
        // A fortress salvo contests each new lock once, not once per flare.
        for (const missile of fortress ? incoming : incoming.slice(0, 1)) {
            if (fortress) missile.flareChecked = e;
            if (!otrera && Math.random() >= flares.chance) continue;
            const reach = fortress ? 270 : 100;
            missile.decoyed = true; missile.decoyTimer = flares.life;
            missile.decoyX = point.x + Math.cos(angle) * reach; missile.decoyY = point.y + Math.sin(angle) * reach;
            missile.target = null;
            missile.turbine = null;
            if (otrera) e.breakUntil = Math.max(e.breakUntil, game.time + .47);
        }
        e.flareRemaining--; e.flareTimer = flares.interval;
        sound.play('flare', positionalAudio(e));
    }

    function interceptorTarget(b, friendly) {
        return b && b.life > 0 && b.friendly !== friendly && !b.decoyed && !(b.launchDelay > 0)
            && (b.kind === 'rocket' || b.kind === 'enemyRocket' || b.kind === 'enemyUnguidedRocket');
    }

    function aimInterceptor(b) {
        const { speed } = MISSILE_INTERCEPTOR;
        const point = predictIntercept(b, b.target, speed, b.life);
        const angle = Math.atan2(point.y - b.y, point.x - b.x);
        b.vx = Math.cos(angle) * speed; b.vy = Math.sin(angle) * speed;
    }

    // The interceptor outruns its own noise, so its sounds are scheduled slightly after what the player sees.
    const soundTimeAfter = delay => sound.ctx ? sound.ctx.currentTime + delay : undefined;

    function launchInterceptor(origin, target, friendly, cannon = false) {
        if (!interceptorTarget(target, friendly)) return false;
        const b = { x: origin.x, y: origin.y, target, friendly, kind: 'interceptor', life: MISSILE_INTERCEPTOR.life };
        aimInterceptor(b);
        game.bullets.push(b);
        if (cannon) {
            burst(b.x, b.y, '#ffe1a3', 5, .25);
            b.cannonRoundScale = 1;
            sound.play('shot', { ...positionalAudio(origin), pitch: PENTHESILEA.gunPitch });
        } else {
            runtime.interceptorLaunch(b.x, b.y, Math.atan2(b.vy, b.vx));
            sound.play('interceptor', { ...positionalAudio(origin), at: soundTimeAfter(INTERCEPTOR_LAUNCH_SOUND_DELAY) });
        }
        return true;
    }

    function updateBossInterceptor(e, dt) {
        e.interceptorCooldown = Math.max(0, (e.interceptorCooldown ?? 0) - dt);
        // Kári holds fire during a Gale: the wind already covers its stern, leaving its flanks open.
        if (e.interceptorCooldown > 0 || (e.turbines ? e.bursts === 3 : e.kariFans ? e.kariState === 'gale' : !e.coreExposed)) return;
        let target = null, nearest = MUSKIE_INTERCEPTOR.range;
        for (const b of game.bullets) {
            if (!interceptorTarget(b, false)) continue;
            const dx = e.x - b.x, dy = e.y - b.y, range = Math.hypot(dx, dy);
            if (range >= nearest || dx * b.vx + dy * b.vy <= 0) continue;
            if (b.target !== e && !segmentHitsCircle(b.x, b.y, b.x + b.vx * .65, b.y + b.vy * .65, e.x, e.y, e.radius + 22)) continue;
            if (game.bullets.some(other => other.kind === 'interceptor' && other.life > 0 && other.target === b)) continue;
            target = b; nearest = range;
        }
        if (!target) return;
        const side = Math.sign(Math.cos(e.angle) * (target.y - e.y) - Math.sin(e.angle) * (target.x - e.x)) || 1;
        if (e.turbines) {
            const mount = e.mounts.find(m => m.side === side);
            const point = e.movingVehicle.point(e, PENTHESILEA.gunX, side * PENTHESILEA.gunY);
            mount.angle = Math.atan2(target.y - point.y, target.x - point.x);
            mount.flash = WEAPON_MUZZLE_TIME;
            const reach = PENTHESILEA.barrel * e.movingVehicle.scale;
            point.x += Math.cos(mount.angle) * reach; point.y += Math.sin(mount.angle) * reach;
            launchInterceptor(point, target, false, true);
            e.interceptorCooldown = 2.8;
            e.defending = .48;
            return;
        }
        if (e.kariFans) {
            const pod = e.interceptorPods.find(({ y }) => Math.sign(y) === side), scale = e.movingVehicle.scale, cos = Math.cos(e.angle), sin = Math.sin(e.angle);
            const x = e.x + (pod.x * cos - pod.y * sin) * scale, y = e.y + (pod.x * sin + pod.y * cos) * scale, aim = Math.atan2(target.y - y, target.x - x);
            const reach = KARI.interceptorTube * scale;
            if (!launchInterceptor({ x: x + Math.cos(aim) * reach, y: y + Math.sin(aim) * reach }, target, false)) return;
            pod.aim = aim - e.angle; pod.flash = WEAPON_MUZZLE_TIME;
            e.interceptorCooldown = MUSKIE_INTERCEPTOR.cooldown;
            return;
        }
        const origin = { x: e.x - 26 * Math.cos(e.angle) - side * 29 * Math.sin(e.angle),
            y: e.y - 26 * Math.sin(e.angle) + side * 29 * Math.cos(e.angle) };
        if (launchInterceptor(origin, target, false)) e.interceptorCooldown = MUSKIE_INTERCEPTOR.cooldown;
    }

    function expireMissile(b) {
        b.life = 0;
        runtime.missileContact(b.x, b.y);
        runtime.destructionSound(b.x, b.y, .35);
    }

    function updateBastion(e, previousPhase, dt, reduced) {
        const phase = e.dozerPhase, p = game.player, config = QUARRY_DOZER;
        const changed = phase !== previousPhase;
        if (changed) {
            if (phase === 'opening') sound.play('muskieOpen', { position: e, gain: .55 });
            if (phase === 'closing') sound.play('muskieClose', { position: e, gain: .55 });
            if (phase === 'windup') sound.play('bastionCharge', { position: e });
            if (phase === 'push') e.driveVoice = sound.play('bastionLaunch', { position: e });
            if (phase === 'warning') {
                e.waveRange = game.viewport.width / game.camera.zoom;
                e.driveVoice?.stop();
                delete e.driveVoice;
                if (e.tracksLocked) e.skidVoice = sound.play('bastionSkid', { position: e });
            }
            if (phase === 'discharge') {
                sound.play('bastionPulse', { position: e, gain: .75 + e.dozerCharge * .5 });
            }
            if (phase === 'overheat') sound.play('bastionVent', { position: e });
        }
        const cos = Math.cos(e.angle), sin = Math.sin(e.angle);
        if (phase === 'salvo' && e.rocketsFired < 2 && config.salvo - e.dozerTimer >= e.rocketsFired * config.rocketInterval) {
            const side = e.rocketsFired++ ? 1 : -1, scale = e.movingVehicle.scale;
            const x = e.x + (config.rackX * cos - side * config.rackY * sin) * scale;
            const y = e.y + (config.rackX * sin + side * config.rackY * cos) * scale;
            const angle = e.angle + side * .24, { speed, maxSpeed, acceleration, turn, life, damage } = config.rocket;
            game.bullets.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
                friendly: false, kind: 'enemyRocket', maxSpeed, acceleration, turn, life, damage, trail: 0 });
            e.launchIgnition = LAUNCHER_IGNITION_TIME;
            sound.play('missile', { position: { x, y } });
        }
        if (e.ramImpact) {
            e.skidVoice?.stop();
            sound.play('bastionImpact', { position: e });
            if (!reduced) {
                game.shake = Math.max(game.shake, 8 * clamp(1 - distance(e, p) / 950, 0, 1));
                if (settings.effects) burst(e.x + cos * e.radius, e.y + sin * e.radius, '#ffcb69', 26, 1.25);
            }
        }
        if (!e.tracksLocked) delete e.skidVoice;
        const speed = Math.hypot(e.vx, e.vy);
        if (changed && phase === 'push' && !reduced) {
            game.shake = Math.max(game.shake, 5 * clamp(1 - distance(e, p) / 800, 0, 1));
        }
        if (settings.effects && !reduced && (speed > 8 || phase === 'push')) {
            const boost = phase === 'push' && e.dozerTimer < config.accelerationTime;
            e.dustTimer = changed ? 0 : (e.dustTimer ?? 0) - dt;
            if (e.dustTimer <= 0) {
                for (const side of [-1, 1]) {
                    if (game.particles.length >= 650) break;
                    const offset = side * e.movingVehicle.trackOffset, life = .55 + Math.random() * .4;
                    const force = e.tracksLocked ? .6 + e.skidTime / config.brakeTime : speed / config.chargeSpeed;
                    game.particles.push({ x: e.x - cos * 53 - sin * offset, y: e.y - sin * 53 + cos * offset,
                        vx: -cos * 24 - sin * side * 42 * force, vy: -sin * 24 + cos * side * 42 * force,
                        life, maxLife: life, smoke: true, propDust: 'sandDust', size: 5 + 14 * force });
                    if (boost && game.particles.length < 650) {
                        const rear = config.boosterX * e.movingVehicle.scale, port = side * config.boosterY * e.movingVehicle.scale;
                        const x = e.x + rear * cos - port * sin, y = e.y + rear * sin + port * cos;
                        game.particles.push({ x, y, vx: -cos * 205 - sin * side * 28, vy: -sin * 205 + cos * side * 28,
                            life, maxLife: life, smoke: true, exhaust: true, size: 18 + Math.random() * 9 });
                        if (changed) burst(x, y, '#ffbb61', 10, .75);
                    }
                }
                e.dustTimer = boost ? .03 : e.tracksLocked || phase === 'push' ? .045 : .16;
            }
        }
        if (phase === 'overheat') {
            e.ventTimer = changed ? 0 : (e.ventTimer ?? 0) - dt;
            if (settings.effects && !reduced && e.ventTimer <= 0) {
                for (const side of [-1, 1]) {
                    const offset = side * 19;
                    burst(e.x - cos * 47 - sin * offset, e.y - sin * 47 + cos * offset,
                        '#dae6e5', 3, .24, true);
                }
                e.ventTimer = .22;
            }
        }
        if ((phase === 'push' || e.tracksLocked) && !e.ramHit && distance(e, p) < e.radius + 22) {
            e.ramHit = true;
            damagePlayer(ENEMIES.quarryDozer.contactDamage);
        }
        if (phase !== 'discharge') return;
        const radius = e.waveRange * (1 - e.dozerTimer / config.discharge);
        const previous = radius - e.waveRange * dt / config.discharge;
        const edge = Math.cos(config.waveAngle);
        function waveHits(target, padding) {
            const d = distance(e, target), forward = (target.x - e.x) * cos + (target.y - e.y) * sin;
            return forward >= d * edge && d <= radius + padding && d >= previous - padding;
        }
        if (!e.waveHit && waveHits(p, 17)) {
            e.waveHit = true;
            damagePlayer(config.waveDamage + config.bonusDamage * e.dozerCharge);
            if (game.state !== 'playing') return;
        }
        for (const prop of game.props) {
            if (prop.destroyed || !(PROP_TYPES[prop.type].explosive || prop.type === 'crate')) continue;
            if (!waveHits(prop, prop.radius)) continue;
            damageProp(prop, prop.health);
            if (game.state !== 'playing') return;
        }
    }

    function updateMuskieMotion(e, previousPhase, previousStep, previousLift) {
        const options = { position: e };
        if (e.crawlerPhase !== previousPhase) {
            if (e.crawlerPhase === 'opening') sound.play('muskieOpen', options);
            else if (e.crawlerPhase === 'closing') sound.play('muskieClose', options);
        }
        const { plantPhase, gait } = QUARRY_CRAWLER;
        const walking = e.crawlerStepping;
        const bellyDown = walking && e.crawlerStep < previousStep;
        if (walking) {
            if (!e.crawlerWasWalking || previousStep === 0 || (bellyDown && e.crawlerStep > 0)) sound.play('muskiePump', options);
            if (previousStep < plantPhase && e.crawlerStep >= plantPhase) {
                stampMuskie('muskieShoes', e, e.shoeX, e.shoeAngle);
                sound.play('muskieStep', { ...options, gain: .55 });
                sound.play('muskiePull', options);
            }
        }
        const settled = !walking && previousLift > 0 && e.crawlerLift === 0;
        if (settled) sound.play('muskieBrake', options);
        if (bellyDown || (settled && previousStep > 0)) {
            stampMuskie('muskieBelly', e);
            sound.play('muskieStep', options);
            const reach = Math.hypot(game.viewport.width, game.viewport.height) / game.camera.zoom;
            game.shake = Math.max(game.shake, gait.bellyShake * clamp(1.35 - distance(e, game.player) / reach, 0, 1));
        }
        e.crawlerWasWalking = walking;
    }

    function stampMuskie(kind, e, forward = 0, rotation = 0) {
        const scale = e.movingVehicle.scale, angle = e.angle + rotation, life = 38;
        game.treadMarks.push({ kind, x: e.x + Math.cos(angle) * forward * scale,
            y: e.y + Math.sin(angle) * forward * scale, angle, scale, life, maxLife: life });
        if (game.treadMarks.length > TREAD_MARK_LIMIT) game.treadMarks.shift();
    }

    function crushMuskieExplosives(e) {
        if (e.x === e.previousX && e.y === e.previousY) return;
        const { rear, front, shoeOffset, shoeHalfWidth } = QUARRY_CRAWLER.gait;
        const scale = e.movingVehicle.scale, cos = Math.cos(e.angle), sin = Math.sin(e.angle);
        const mx = e.x - e.previousX, my = e.y - e.previousY;
        const advance = mx * cos + my * sin, slide = my * cos - mx * sin;
        const back = rear * scale + Math.min(0, advance), nose = front * scale + Math.max(0, advance);
        const side = (shoeOffset + shoeHalfWidth) * scale;
        for (const prop of game.props) {
            if (prop.destroyed || !PROP_TYPES[prop.type].explosive) continue;
            const dx = prop.x - e.previousX, dy = prop.y - e.previousY;
            const x = dx * cos + dy * sin, y = dy * cos - dx * sin;
            if (x + prop.radius < back || x - prop.radius > nose ||
                y + prop.radius < -side + Math.min(0, slide) || y - prop.radius > side + Math.max(0, slide)) continue;
            damageProp(prop, prop.health);
            if (game.state !== 'playing') return;
        }
    }

    function updateMuskieDrones(e) {
        if (!e.coreExposed) return;
        const { rechargeTime, drones } = QUARRY_CRAWLER;
        const elapsed = rechargeTime - e.crawlerTimer, scale = e.movingVehicle.scale;
        const cos = Math.cos(e.angle), sin = Math.sin(e.angle);
        while (e.crawlerDroneIndex < drones.count && elapsed >= drones.firstLaunch + e.crawlerDroneIndex * drones.interval) {
            const side = e.crawlerDroneIndex++ % 2 ? 1 : -1;
            const x = e.x + (drones.bayX * cos - side * drones.bayY * sin) * scale;
            const y = e.y + (drones.bayX * sin + side * drones.bayY * cos) * scale;
            runtime.spawnMuskieDrone(x, y);
            burst(x, y, '#ffe1a3', 9, .45);
            sound.play('rocket', positionalAudio({ x, y }));
        }
    }

    function updateMuskieWeapon(e, dt) {
        const p = game.player, mount = QUARRY_CRAWLER.weaponMount, scale = e.movingVehicle.scale;
        const mountX = e.x + Math.cos(e.angle) * mount.x * scale;
        const mountY = e.y + Math.sin(e.angle) * mount.x * scale;
        const aim = Math.atan2(p.y - mountY, p.x - mountX);
        if (e.crawlerAttack?.weapon.kind !== 'arcCutter')
            e.turret = turn(e.turret, aim, dt * ENEMIES.quarryCrawler.turretRate);
        if (e.crawlerPhase !== 'walking' || !e.crawlerEntered) return;
        if (!e.crawlerAttack) {
            const weapon = QUARRY_CRAWLER.weapons[e.crawlerWeapon];
            const duration = weapon.windup + weapon.active + (weapon.boltLife ?? 0) +
                (weapon.kind === 'capacitorRockets' ? Math.max(weapon.minFlightTime, distance(e, p) / weapon.speed) : 0);
            if (e.crawlerAttackUsed || e.crawlerTimer > duration || distance(e, p) > weapon.range) return;
            const dx = Math.cos(aim), dy = Math.sin(aim);
            const offset = weapon.kind === 'arcCutter' ? mount.muzzle * scale : 0;
            if (weapon.kind === 'arcCutter') e.turret = aim;
            e.crawlerAttack = { weapon, x: mountX + dx * offset, y: mountY + dy * offset, endX: mountX + dx * weapon.range,
                endY: mountY + dy * weapon.range, elapsed: 0, shots: 0 };
            e.crawlerAttackUsed = true;
            sound.play('alert', { position: e, gain: .65 });
            return;
        }
        const attack = e.crawlerAttack, { weapon } = attack;
        attack.elapsed += dt;
        let active = attack.elapsed - weapon.windup;
        if (active < 0) return;
        if (weapon.kind === 'laserBolts') {
            const cos = Math.cos(e.turret), sin = Math.sin(e.turret);
            while (attack.shots * weapon.interval < weapon.active && active >= attack.shots * weapon.interval) {
                const barrel = mount.barrels[attack.shots++ % mount.barrels.length];
                const x = mountX + (mount.muzzle * cos - barrel * sin) * scale;
                const y = mountY + (mount.muzzle * sin + barrel * cos) * scale;
                game.bullets.push({ x, y, vx: cos * weapon.speed, vy: sin * weapon.speed, damage: weapon.damage,
                    life: weapon.boltLife, friendly: false, kind: 'muskieLaser' });
                sound.play('muskieLaser', { position: { x, y } });
            }
        } else if (weapon.kind === 'capacitorRockets') {
            updateMuskieCapacitorRockets(attack, mountX, mountY, e.turret, scale, active);
            active -= attack.flyTime;
            if (active < 0) return;
        }
        if (weapon.kind !== 'laserBolts' && active < weapon.active) {
            if (!attack.fired) {
                attack.fired = true;
                sound.play('aa', { position: e, gain: .75 });
            }
            if (!attack.hitPlayer && p.invulnerable <= 0 && p.shieldTime <= 0 &&
                segmentHitsCircle(attack.x, attack.y, attack.endX, attack.endY, p.x, p.y, weapon.width + 17)) {
                attack.hitPlayer = true;
                damagePlayer(weapon.damage);
                if (game.state !== 'playing') return;
            }
            attack.enemyHits ??= new WeakSet();
            for (const target of game.enemies) {
                if (!muskieTarget(target) || attack.enemyHits.has(target)) continue;
                if (!segmentHitsCircle(attack.x, attack.y, attack.endX, attack.endY,
                    target.x, target.y, weapon.width + target.radius)) continue;
                attack.enemyHits.add(target);
                hitEnemy(target, weapon.damage, 'muskie', attack);
                if (game.state !== 'playing') return;
            }
        }
        if (active >= weapon.active + (weapon.boltLife ?? 0)) {
            delete e.crawlerAttack;
            e.crawlerTimer = 0;
        }
    }

    function updateMuskieCapacitorRockets(attack, mountX, mountY, turret, scale, flight) {
        const { weapon } = attack;
        if (!attack.rockets) {
            const p = game.player, mount = QUARRY_CRAWLER.weaponMount;
            const cos = Math.cos(turret), sin = Math.sin(turret);
            attack.flyTime = Math.max(weapon.minFlightTime, Math.hypot(p.x - mountX, p.y - mountY) / weapon.speed);
            const lead = Math.min(attack.flyTime * .4, .45);
            const targetX = clamp(p.x + p.vx * lead, 34, game.world.width - 34);
            const targetY = clamp(p.y + p.vy * lead, 104, game.world.height - 42);
            attack.flightAngle = Math.atan2(targetY - mountY, targetX - mountX);
            attack.rockets = [-1, 1].map(side => {
                const offset = side * mount.barrels[2] * scale;
                return {
                    startX: mountX + mount.muzzle * scale * cos - offset * sin,
                    startY: mountY + mount.muzzle * scale * sin + offset * cos,
                    passX: targetX - Math.sin(attack.flightAngle) * side * weapon.halfSpan,
                    passY: targetY + Math.cos(attack.flightAngle) * side * weapon.halfSpan
                };
            });
            sound.play('rocket', positionalAudio({ x: mountX, y: mountY }));
        }
        const progress = clamp(flight / attack.flyTime, 0, 1);
        const passed = Math.max(0, flight - attack.flyTime);
        const advance = passed * weapon.speed * .65;
        const cos = Math.cos(attack.flightAngle), sin = Math.sin(attack.flightAngle);
        for (const rocket of attack.rockets) {
            const dx = rocket.passX - rocket.startX, dy = rocket.passY - rocket.startY;
            const forward = dx * cos + dy * sin, lateral = dy * cos - dx * sin;
            const spread = progress * progress * (3 - 2 * progress);
            rocket.x = rocket.startX + (forward * progress + advance) * cos - lateral * spread * sin;
            rocket.y = rocket.startY + (forward * progress + advance) * sin + lateral * spread * cos;
            rocket.angle = attack.flightAngle + Math.atan2(lateral * 6 * progress * (1 - progress), Math.max(1, forward));
        }
        const [left, right] = attack.rockets;
        attack.x = left.x; attack.y = left.y; attack.endX = right.x; attack.endY = right.y;
        attack.charge = progress;
    }

    function rocketTrail(b, ox, oy, oldAngle) {
        const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
        const enemy = !b.friendly;
        const spacing = settings.effects && !reduced ? ROCKET_TRAIL_SPACING : ROCKET_TRAIL_LOW_SPACING;
        const angle = Math.atan2(b.vy, b.vx), x0 = ox - Math.cos(oldAngle) * ROCKET_NOZZLE_OFFSET, y0 = oy - Math.sin(oldAngle) * ROCKET_NOZZLE_OFFSET;
        const x1 = b.x - Math.cos(angle) * ROCKET_NOZZLE_OFFSET, y1 = b.y - Math.sin(angle) * ROCKET_NOZZLE_OFFSET;
        const length = Math.hypot(x1 - x0, y1 - y0), previous = (b.trailDistance || 0) % spacing, limit = settings.effects ? 650 : 180;
        let emitted = 0;
        for (let at = spacing - previous; at <= length && emitted < ROCKET_TRAIL_STEP_LIMIT && game.particles.length < limit; at += spacing) {
            const fraction = at / length, life = (enemy ? 1.2 : .8) + Math.random() * .4;
            game.particles.push({ x: x0 + (x1 - x0) * fraction, y: y0 + (y1 - y0) * fraction, vx: (Math.random() - .5) * 8, vy: (Math.random() - .5) * 8, life, maxLife: life, smoke: true, exhaust: true, enemyExhaust: enemy, color: '#c1b89b', size: (enemy ? 7 : 5) + Math.random() * 3 });
            emitted++;
        }
        b.trailDistance = (previous + length) % spacing;
    }

    // A shell lands: dirt and a scorched hole that fades away, or a splash over water. Visual only.
    function shellGroundHit(x, y, size) {
        if (x < 0 || x > game.world.width || y < 0 || y > game.world.height) return;
        if (game.geometry?.inWater(x, y)) { burst(x, y, '#d5e8ec', 8, .35); return; }
        burst(x, y, '#5d5142', 7, .4); burst(x, y, '#ffb566', 4, .3);
        if (game.particles.length < (settings.effects ? 600 : 160)) game.particles.push({ x, y, vx: 0, vy: -8, life: .7, maxLife: .7, smoke: true, size: size * .9 });
        if (game.geometry?.inBuilding(x, y, 0)) return;
        game.shellMarks.push({ x, y, size, angle: Math.random() * TAU, seed: Math.random(), life: SHELL_MARK_LIFETIME, maxLife: SHELL_MARK_LIFETIME });
        if (game.shellMarks.length > SHELL_MARK_LIMIT) game.shellMarks.shift();
    }

    // Faint white smoke hanging behind a tank shell.
    function shellSmoke(shell, x0, y0, x1, y1, scale) {
        const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
        const spacing = (settings.effects && !reduced ? 4.5 : 16) * scale, limit = settings.effects ? 600 : 160;
        const length = Math.hypot(x1 - x0, y1 - y0), travel = shell.shellTravel || 0;
        for (let at = spacing - travel % spacing; at <= length && game.particles.length < limit; at += spacing) {
            const life = .16 + Math.random() * .05;
            game.particles.push({ x: x0 + (x1 - x0) * at / length, y: y0 + (y1 - y0) * at / length, vx: (Math.random() - .5) * 6, vy: (Math.random() - .5) * 6, life, maxLife: life, smoke: true, shellSmoke: true, smokeVariant: Math.floor(Math.random() * 4), size: (4.4 + Math.random() * 1.2) * scale });
        }
        shell.shellTravel = travel + length;
    }

    function enemyShotCover(ox, oy, b, coverProps) {
        let prop = null, time = Infinity;
        for (const candidate of coverProps) {
            if (candidate.destroyed) continue;
            const hit = segmentCircleHitTime(ox, oy, b.x, b.y, candidate.x, candidate.y, candidate.radius + 2);
            if (hit !== null && hit < time) { prop = candidate; time = hit; }
        }
        return { prop, time };
    }

    function interceptEnemyMissiles(steps, dt, coverProps) {
        const events = [];
        const missiles = steps.filter(({ b }) => !b.friendly && (b.kind === 'enemyRocket' || b.kind === 'enemyUnguidedRocket'));
        if (!missiles.length) return;
        for (const missile of missiles) {
            const { ox, oy, b } = missile;
            missile.blockedAt = Math.min(segmentCircleHitTime(ox, oy, b.x, b.y, game.player.x, game.player.y, 17) ?? Infinity,
                enemyShotCover(ox, oy, b, coverProps).time);
        }

        for (const round of steps) {
            const { b, ox, oy, stepDt } = round;
            if (!b.friendly || b.kind !== 'gun') continue;
            const candidates = [];
            for (const missile of missiles) {
                const time = segmentCircleHitTime(ox - missile.ox, oy - missile.oy, b.x - missile.b.x, b.y - missile.b.y, 0, 0, MISSILE_INTERCEPT_RADIUS);
                if (time === null || time * stepDt > b.life || time * missile.stepDt > missile.b.life) continue;
                if (time >= missile.blockedAt) continue;
                candidates.push({ round, missile, time });
            }
            if (!candidates.length) continue;
            let blockedAt = Infinity;
            for (const enemy of game.enemies) {
                if (enemy.health <= 0 || enemy.escaped) continue;
                const fraction = dt > 0 ? stepDt / dt : 0;
                const dx = enemy.movingVehicle.jet ? (enemy.x - enemy.previousX) * fraction : 0;
                const dy = enemy.movingVehicle.jet ? (enemy.y - enemy.previousY) * fraction : 0;
                const time = segmentCircleHitTime(ox + dx, oy + dy, b.x, b.y, enemy.x, enemy.y, enemy.radius + 2);
                if (time !== null) blockedAt = Math.min(blockedAt, time);
                if (enemy.turbines) blockedAt = Math.min(blockedAt, turbineHit(enemy, ox, oy, b, 2)?.time ?? Infinity);
            }
            for (const prop of game.props) {
                if (prop.destroyed) continue;
                const time = segmentCircleHitTime(ox, oy, b.x, b.y, prop.x, prop.y, prop.radius + 2);
                if (time !== null) blockedAt = Math.min(blockedAt, time);
            }
            for (const event of candidates) if (event.time < blockedAt) events.push(event);
        }
        // Resolve moving-projectile contacts before player hits, independent of bullet array order.
        events.sort((a, b) => a.time - b.time);
        for (const { round, missile, time } of events) {
            if (round.b.life <= 0 || missile.b.life <= 0) continue;
            const x = missile.ox + (missile.b.x - missile.ox) * time, y = missile.oy + (missile.b.y - missile.oy) * time;
            missile.b.x = x; missile.b.y = y;
            rocketTrail(missile.b, missile.ox, missile.oy, missile.oldAngle);
            round.b.life = 0; missile.b.life = 0;
            runtime.recordStatistics('cannonHits');
            runtime.missileContact(x, y);
            sound.play('hit', { position: { x, y }, gain: .7 });
        }
    }

    function resolveInterceptors(steps) {
        const interceptors = steps.filter(({ b }) => b.kind === 'interceptor');
        if (!interceptors.length) return;
        const byBullet = new Map(steps.map(step => [step.b, step]));
        const hits = [];
        for (const { b, ox, oy, stepDt } of interceptors) {
            const target = byBullet.get(b.target);
            if (!target || !interceptorTarget(target.b, b.friendly)) continue;
            const missile = target.b;
            const time = segmentCircleHitTime(ox - target.ox, oy - target.oy, b.x - missile.x, b.y - missile.y, 0, 0, MISSILE_INTERCEPTOR.radius);
            if (time !== null && time * stepDt <= b.life && time * target.stepDt <= missile.life)
                hits.push({ b, target, time });
        }
        hits.sort((a, b) => a.time - b.time);
        for (const { b, target, time } of hits) {
            const missile = target.b;
            if (b.life <= 0 || missile.life <= 0) continue;
            b.life = 0; missile.life = 0;
            runtime.interceptBlast(target.ox + (missile.x - target.ox) * time, target.oy + (missile.y - target.oy) * time,
                soundTimeAfter(INTERCEPTOR_BLAST_SOUND_DELAY));
        }
    }

    // Dark fume is left in the world at both engine outlets, so it trails the helicopter like missile smoke.
    function emitHelicopterFume(dt) {
        const p = game.player, reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!settings.effects || reduced) return;
        p.fumeTimer = (p.fumeTimer || 0) - dt;
        if (p.fumeTimer > 0) return;
        p.fumeTimer = HELICOPTER_FUME_INTERVAL;
        const cos = Math.cos(p.angle), sin = Math.sin(p.angle), speed = Math.hypot(p.vx, p.vy) / 270;
        for (const side of [-1, 1]) {
            if (game.particles.length >= 650) return;
            // Deterministic jitter keeps cosmetic smoke from consuming gameplay random numbers.
            const n = p.fumeCount = (p.fumeCount || 0) + 1, jx = Math.sin(n * 12.9898) * 4, jy = Math.sin(n * 78.233) * 4, life = .3 + (Math.sin(n * 4.1) + 1) * .08, lx = HELICOPTER_FUME_OFFSET, ly = side * 8;
            game.particles.push({
                x: p.x + lx * cos - ly * sin, y: p.y + lx * sin + ly * cos, vx: -cos * (10 + speed * 10) + jx, vy: -sin * (10 + speed * 10) + jy,
                life, maxLife: life, smoke: true, fume: true, smokeVariant: n % 3, size: 3.6 + speed * 1.4 + (Math.sin(n * 2.3) + 1) * .6
            });
        }
    }

    function update(dt) {
        const p = game.player, W = game.world.width, H = game.world.height;
        sustainUnlimitedPowerup(game);
        game.time += dt; game.shake = Math.max(0, game.shake - dt * 35);
        runtime.updateStatistics(dt);
        p.empTime = Math.max(0, p.empTime - dt); p.empImmunity = Math.max(0, p.empImmunity - dt); updateRadio(dt);
        p.shieldTime = Math.max(0, p.shieldTime - dt); p.rapidFireTime = Math.max(0, p.rapidFireTime - dt);
        p.doubleCannonTime = Math.max(0, p.doubleCannonTime - dt);
        p.incendiaryTime = Math.max(0, p.incendiaryTime - dt);
        const minigunDt = Math.min(dt, p.minigunTime || 0);
        p.cooldown -= dt; p.invulnerable -= dt; p.dashTime -= dt; p.dashCooldown = Math.max(0, p.dashCooldown - dt); p.flareCooldown = Math.max(0, p.flareCooldown - dt); p.missileAlarm -= dt; p.rocketCooldown -= dt; p.muzzle -= dt; p.muzzleSmoke = Math.max(0, (p.muzzleSmoke || 0) - dt);
        const move = movement(), speed = 270 * Math.pow(1.12, runtime.upgrades.engine || 0), response = 1 - Math.exp(-(Math.hypot(move.x, move.y) > .01 ? PLAYER_ACCELERATION : PLAYER_DECELERATION) * dt);
        if (p.dashTime <= 0) { p.vx += (move.x * speed - p.vx) * response; p.vy += (move.y * speed - p.vy) * response; }
        const drag = 1 - (p.suction || 0);
        p.x = clamp(p.x + (p.vx * drag + (p.windX || 0)) * dt, 34, W - 34); p.y = clamp(p.y + (p.vy * drag + (p.windY || 0)) * dt, 104, H - 42);
        p.windX = p.windY = p.suction = 0; p.whiteout = Math.max(0, (p.whiteout || 0) - dt * .9);
        updateMuskieMeltdown();
        if (game.state !== 'playing') return;
        if ((p.x === 34 && p.vx < 0) || (p.x === W - 34 && p.vx > 0)) p.vx = 0;
        if ((p.y === 104 && p.vy < 0) || (p.y === H - 42 && p.vy > 0)) p.vy = 0;
        updateCamera(dt);
        let aimAngle;
        if (game.touch) {
            const enemy = selectRocketTarget(game.enemies, p);
            const nearest = selectTurbine(enemy, p, true)?.lock ?? enemy;
            aimAngle = nearest ? Math.atan2(nearest.y - p.y, nearest.x - p.x) : Math.hypot(move.x, move.y) > .2 ? Math.atan2(move.y, move.x) : p.angle;
        }
        else aimAngle = Math.atan2(pointer.y - p.y, pointer.x - p.x);
        p.angle = turn(p.angle, aimAngle, dt * (game.touch ? PLAYER_TOUCH_TURN_RATE : PLAYER_TURN_RATE));
        p.cannonAngle = turn(p.cannonAngle, aimAngle, dt * PLAYER_CANNON_TURN_RATE);
        const forward = p.vx * Math.cos(p.angle) + p.vy * Math.sin(p.angle);
        const lateral = -p.vx * Math.sin(p.angle) + p.vy * Math.cos(p.angle);
        const tiltResponse = 1 - Math.exp(-PLAYER_BANK_RESPONSE * dt);
        p.bank += (clamp(lateral / 270, -1, 1) * .3 - p.bank) * tiltResponse;
        p.pitch += (clamp(forward / 270, -1, 1) * .2 - p.pitch) * tiltResponse;
        emitHelicopterFume(dt);
        const firing = pointer.down || keys.has('Space');
        if (p.overheated || !firing || p.minigunTime > 0) { p.heat = Math.max(0, p.heat - dt / WEAPONS.gun.coolTime); if (p.overheated && p.heat === 0) p.overheated = false; }
        p.minigunFiring = false;
        if (p.minigunTime > 0) {
            const definition = POWERUPS.minigun, spin = p.minigunSpin;
            p.minigunSpin = clamp(spin + (firing ? minigunDt / definition.spinUp : -minigunDt / definition.spinDown), 0, 1);
            if (p.minigunSpin > 1 - 1e-9) p.minigunSpin = 1;
            const firingDt = firing ? Math.max(0, minigunDt - (1 - spin) * definition.spinUp) : 0;
            p.minigunFiring = firing && p.minigunSpin >= 1;
            if (p.minigunFiring) {
                p.minigunCooldown -= firingDt;
                while (p.minigunCooldown <= 1e-9) {
                    gun();
                    p.minigunCooldown += 1 / definition.fireRate;
                }
            } else p.minigunCooldown = 0;
            p.minigunTime = Math.max(0, p.minigunTime - dt);
            if (p.minigunTime === 0) {
                p.minigunSpin = 0; p.minigunCooldown = 0; p.minigunFiring = false;
                p.cooldown = WEAPONS.gun.cooldown;
            }
        } else {
            p.minigunSpin = 0; p.minigunCooldown = 0;
            if (firing && !p.overheated && p.cooldown <= 0) gun();
        }
        sound.updateMinigun?.(p.minigunSpin, p.minigunFiring);
        if (p.rockets < p.maxRockets) { p.rocketTimer += dt; const delay = rocketRecharge(); if (p.rocketTimer >= delay) { p.rockets++; p.rocketTimer = 0; } } else p.rocketTimer = 0;
        if (game.testRange) {
            if (game.enemies.filter(e => (e.health > 0 || (e.turbines && e.jetCrash)) && !e.escaped && !(e.muskieDrone || e.kariDrone)).length < game.testRange.maxActive) { game.spawnTimer -= dt; if (game.spawnTimer <= 0) { runtime.spawnEnemy(game.testRange.enemy); game.spawnTimer = game.testRange.interval; } }
        } else if (game.mode === 'operation') runtime.updateWaveSpawns(dt);
        else if (game.spawnRemaining > 0) { game.spawnTimer -= dt; if (game.spawnTimer <= 0) { if (runtime.spawnEnemy()) game.spawnRemaining--; game.spawnTimer = game.plan.interval; } }
        const field = { left: game.camera.x, top: game.camera.y + 60, right: game.camera.x + game.viewport.width / game.camera.zoom, bottom: game.camera.y + game.viewport.height / game.camera.zoom };
        const firingField = {
            left: Math.max(0, field.left - ENEMY_FIRE_MARGIN), top: Math.max(0, field.top - ENEMY_FIRE_MARGIN),
            right: Math.min(W, field.right + ENEMY_FIRE_MARGIN), bottom: Math.min(H, field.bottom + ENEMY_FIRE_MARGIN)
        };
        const rocketFiringField = {
            left: Math.max(0, field.left - ENEMY_ROCKET_FIRE_MARGIN), top: Math.max(0, field.top - ENEMY_ROCKET_FIRE_MARGIN),
            right: Math.min(W, field.right + ENEMY_ROCKET_FIRE_MARGIN), bottom: Math.min(H, field.bottom + ENEMY_ROCKET_FIRE_MARGIN)
        };
        const jetFiringField = {
            left: field.left - ENEMY_FIRE_MARGIN, top: field.top - ENEMY_FIRE_MARGIN,
            right: field.right + ENEMY_FIRE_MARGIN, bottom: field.bottom + ENEMY_FIRE_MARGIN
        };
        const jetTraffic = game.jetTraffic;
        if (jetTraffic.attacker && (jetTraffic.attacker.health <= 0 || jetTraffic.attacker.escaped || !game.enemies.includes(jetTraffic.attacker))) {
            jetTraffic.attacker = null; jetTraffic.readyAt = game.time + JET_ATTACK_REST;
        }
        const shooters = [];
        const coverProps = game.props.filter(prop => !prop.destroyed && PROP_TYPES[prop.type].cover);
        const resolveMove = (e, vx, vy, dt) => {
            // Hovercraft steer by the player alone, so guide them out of a corridor here.
            const entry = e.movingVehicle.hover && !(e.kariFans && kariStage(e) === 2) ? corridorGoal(e, game.world) : null;
            if (entry) { const d = Math.max(1, distance(e, entry)); vx = (entry.x - e.x) / d * e.speed; vy = (entry.y - e.y) / d * e.speed; }
            return groundMove(e, vx, vy, dt, coverProps);
        };
        updateAirWingmen(game.enemies, p, game.time);
        updateJetFlights(game.enemies, p, game.time, jetTraffic, flight => radioCall(`flight${flight.tactic[0].toUpperCase()}${flight.tactic.slice(1)}`));
        for (const e of game.enemies) {
            if (e.health <= 0) continue; e.hit = Math.max(0, e.hit - dt);
            if (e.incendiaryBurnTime > 0) {
                const burnDt = Math.min(dt, e.incendiaryBurnTime);
                e.incendiaryBurnTime = Math.max(0, e.incendiaryBurnTime - burnDt);
                e.incendiaryBurnTick += burnDt;
                while (e.incendiaryBurnTick >= 1 - 1e-9 && e.health > 0) {
                    e.incendiaryBurnTick = Math.max(0, e.incendiaryBurnTick - 1);
                    hitEnemy(e, POWERUPS.incendiary.burnDamage, 'burn', undefined, e.incendiaryShot);
                    if (game.state !== 'playing') return;
                }
                if (e.incendiaryBurnTime === 0) delete e.incendiaryShot;
                if (e.health <= 0) continue;
            }
            if (e.type === 'otrera' && e.repairAt !== undefined) {
                const repairDt = Math.min(dt, game.time - e.repairAt);
                if (repairDt > 0) {
                    const cap = OTRERA.phases[otreraPhase(e)].healthCap;
                    // Phase thresholds are exclusive; stop just short so healing cannot undo a phase.
                    const ceiling = e.maxHealth * (cap === 1 ? cap : cap - .000001);
                    if (e.health < ceiling) e.health = Math.min(ceiling, e.health + e.maxHealth * OTRERA.repairRate * repairDt);
                }
            }
            const stats = ENEMIES[e.type], a = Math.atan2(p.y - e.y, p.x - e.x), goal = groundGoal(e, p);
            const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
            const previousCrawlerPhase = e.crawlerPhase, previousCrawlerStep = e.crawlerStep, previousCrawlerLift = e.crawlerLift;
            const previousDozerPhase = e.dozerPhase;
            e.previousX = e.x; e.previousY = e.y;
            e.movingVehicle.move(e, { target: p, goal, enemies: game.enemies, bullets: game.bullets, time: game.time, dt, resolveMove, world: game.world, geometry: game.geometry, field, firingField, treadMarks: game.treadMarks, reduced, jetTraffic });
            if (e.escaped) continue;
            if (e.type === 'quarryDozer') {
                updateBastion(e, previousDozerPhase, dt, reduced);
                if (game.state !== 'playing') return;
                if (e.health <= 0) continue;
            }
            if (e.kariFans) updateKari(e, dt, reduced);
            if (e.shipParts) ship.updateBorealis(e, dt, reduced);
            updateEnemyFlares(e, dt);
            if (e.turbines || e.kariFans) updateBossInterceptor(e, dt);
            if (e.type === 'quarryCrawler') {
                crushMuskieExplosives(e);
                if (game.state !== 'playing') return;
                updateBossInterceptor(e, dt);
                updateMuskieMotion(e, previousCrawlerPhase, previousCrawlerStep, previousCrawlerLift);
                updateMuskieWeapon(e, dt);
                if (game.state !== 'playing') return;
                updateMuskieDrones(e);
                if (game.state !== 'playing') return;
            }
            if (e.gun) e.gun.update(e, a, dt, p);
            else if (e.type !== 'quarryCrawler' && !e.shipParts) {
                e.turret = turn(e.turret, a, dt * stats.turretRate);
                e.cooldown -= dt; e.charge = clamp(1 - e.cooldown / .7, 0, 1);
            }
            const weaponField = e.movingVehicle.jet ? jetFiringField : e.type === 'rocketSemi' ? rocketFiringField : firingField;
            const inFiringRange = e.gun?.firingRange
                ? distance(e, p) <= e.gun.firingRange
                : e.x > weaponField.left && e.x < weaponField.right && e.y > weaponField.top && e.y < weaponField.bottom;
            if (e.gun && e.movingVehicle.canFire(e) && inFiringRange) shooters.push(e);
            const inFiringField = point => point.x > firingField.left && point.x < firingField.right && point.y > firingField.top && point.y < firingField.bottom;
            tundraRadio(e, e.shipParts ? e.shipParts.some(part => inFiringField(part.lock)) : inFiringField(e));
            if (!e.jetScout && e.type !== 'quarryDozer' && !e.shipParts && distance(e, p) < e.radius + 22) { if (e.movingVehicle.contactDetonation) hitEnemy(e, e.health); else damagePlayer(stats.contactDamage); }
            if (game.state !== 'playing') return;
        }
        shooters.sort((a, b) => distance(a, p) - distance(b, p));
        for (const e of shooters.slice(0, game.testRange ? shooters.length : MAX_ENEMY_SHOOTERS)) {
            if (e.health > 0 && e.cooldown <= 0) fireEnemy(e);
        }
        sound.updateEnemyAircraft?.(game.enemies, p, game.viewport.width);
        if (p.health <= p.maxHealth * .25) {
            if (!p.lowHealthAlarm) { sound.play('lowHealth'); p.lowHealthAlarm = true; }
        } else p.lowHealthAlarm = false;
        const missileThreat = incomingMissile();
        if (missileThreat) {
            if (p.missileAlarm <= 0) { sound.play('missileAlert'); p.missileAlarm = MISSILE_ALARM_INTERVAL; }
            if (settings.difficulty !== 'hard' && p.flareCooldown <= 0) deployFlares();
        } else p.missileAlarm = 0;
        for (const b of game.bullets) {
            if (b.kind !== 'interceptor' || b.life <= 0) continue;
            if (interceptorTarget(b.target, b.friendly)) aimInterceptor(b);
            else b.life = 0;
        }
        const projectileSteps = [];
        for (const b of game.bullets) {
            if (b.life <= 0) continue;
            let stepDt = dt;
            if (b.kind === 'rocket' && b.launchDelay > 0) {
                const ejectionDt = Math.min(dt, b.launchDelay);
                b.launchDelay -= ejectionDt;
                b.x += b.vx * ejectionDt; b.y += b.vy * ejectionDt; b.life -= ejectionDt;
                if (b.launchDelay > 0) continue;
                stepDt -= ejectionDt;
                if (stepDt <= 0) continue;
            }
            if (b.decoyed) {
                b.decoyTimer -= stepDt;
                if (b.decoyTimer <= 0) { expireMissile(b); continue; }
            }
            const ox = b.x, oy = b.y, oldAngle = Math.atan2(b.vy, b.vx);
            const decoy = b.decoyed ? { x: b.decoyX, y: b.decoyY } : null;
            if (b.kind === 'rocket' && !b.unguided) {
                if (!decoy && (b.target?.health <= 0 || b.target?.escaped)) {
                    b.target = game.enemies.find(e => e.health > 0 && !e.escaped) || null;
                    b.turbine = null;
                }
                if (b.turbine?.disabled) b.turbine = null;
                if (b.target?.shipParts && (!b.turbine || b.turbine.shielded)) b.turbine = selectTurbine(b.target, b);
                const target = decoy ?? b.turbine?.lock ?? b.target;
                const speed = Math.min(WEAPONS.rocket.maxSpeed, Math.hypot(b.vx, b.vy) + WEAPONS.rocket.acceleration * stepDt);
                const a = target ? turn(Math.atan2(b.vy, b.vx), Math.atan2(target.y - b.y, target.x - b.x), stepDt * WEAPONS.rocket.turnRate) : Math.atan2(b.vy, b.vx);
                b.vx = Math.cos(a) * speed; b.vy = Math.sin(a) * speed;
            } else if (b.kind === 'enemyRocket') {
                const speed = Math.min(b.maxSpeed, Math.hypot(b.vx, b.vy) + b.acceleration * stepDt);
                const predictive = b.jetProjectile && !decoy;
                const leadTime = predictive ? b.life : !decoy ? Math.min(b.leadTime ?? 0, b.life) : 0;
                const point = leadTime > 0 ? predictIntercept(b, p, speed, leadTime) : decoy ?? p;
                const heading = Math.atan2(b.vy, b.vx), aim = Math.atan2(point.y - b.y, point.x - b.x);
                const delta = Math.atan2(Math.sin(aim - heading), Math.cos(aim - heading)), maxTurn = stepDt * b.turn;
                const a = predictive ? heading + clamp(delta, -maxTurn, maxTurn) : turn(heading, aim, maxTurn);
                b.vx = Math.cos(a) * speed; b.vy = Math.sin(a) * speed;
            }
            b.x += b.vx * stepDt; b.y += b.vy * stepDt;
            projectileSteps.push({ b, ox, oy, stepDt, oldAngle, life: b.life - stepDt });
        }
        interceptEnemyMissiles(projectileSteps, dt, coverProps);
        resolveInterceptors(projectileSteps);
        for (const { b, ox, oy, stepDt, oldAngle, life } of projectileSteps) {
            if (b.life <= 0) continue;
            b.life = life;
            if (b.kind === 'interceptor') continue;
            const playerHit = b.friendly ? null : segmentCircleHitTime(ox, oy, b.x, b.y, p.x, p.y, 17);
            const cover = b.friendly ? null : enemyShotCover(ox, oy, b, coverProps);
            if (b.kind === 'muskieLaser') {
                let nearest = Math.min(cover.time, playerHit ?? Infinity), target = null;
                const fraction = dt > 0 ? stepDt / dt : 0;
                for (const enemy of game.enemies) {
                    if (!muskieTarget(enemy)) continue;
                    const dx = (enemy.x - (enemy.previousX ?? enemy.x)) * fraction;
                    const dy = (enemy.y - (enemy.previousY ?? enemy.y)) * fraction;
                    const time = segmentCircleHitTime(ox + dx, oy + dy, b.x, b.y, enemy.x, enemy.y, enemy.radius + 2);
                    if (time !== null && time < nearest) { nearest = time; target = enemy; }
                }
                if (target) {
                    b.life = 0;
                    hitEnemy(target, b.damage, 'muskie', { x: ox, y: oy });
                    if (game.state !== 'playing') return;
                    continue;
                }
            }
            const blocked = cover?.prop && cover.time <= (playerHit ?? Infinity);
            if (blocked) {
                b.x = ox + (b.x - ox) * cover.time;
                b.y = oy + (b.y - oy) * cover.time;
            }
            if (b.kind === 'rocket' || b.kind === 'enemyRocket' || b.kind === 'enemyUnguidedRocket') rocketTrail(b, ox, oy, oldAngle);
            else if (!b.friendly && (b.kind === 'shell' || b.kind === 'heavyShell')) shellSmoke(b, ox, oy, b.x, b.y, b.kind === 'heavyShell' ? 1.6 : b.shellScale ?? 1);
            if (b.friendly) {
                if (b.decoyed && b.flareChecked) {
                    if (b.life <= 0 || distance(b, b.flareChecked) < 160) expireMissile(b);
                    continue;
                }
                let target = null, nearest = Infinity, coreHit = false, engineHit = null, shipHit = null;
                const padding = b.kind === 'rocket' ? 8 : 2;
                // Sweep against jet motion too, so fast passes cannot skip through cannon rounds.
                for (const e of game.enemies) {
                    if (e.health <= 0 || e.escaped) continue;
                    if (e.shipParts) {
                        const hit = ship.bulletHit(e, ox, oy, b, padding), d = hit && Math.hypot(b.x - ox, b.y - oy) * hit.time;
                        if (hit && d < nearest) { target = e; nearest = d; shipHit = hit; engineHit = null; }
                        continue;
                    }
                    const fraction = dt > 0 ? stepDt / dt : 0;
                    const dx = e.movingVehicle.jet ? (e.x - e.previousX) * fraction : 0;
                    const dy = e.movingVehicle.jet ? (e.y - e.previousY) * fraction : 0;
                    const turbine = (e.turbines || e.kariFans) && turbineHit(e, ox, oy, b, padding);
                    const hull = segmentCircleHitTime(ox + dx, oy + dy, b.x, b.y, e.x, e.y, e.radius + padding);
                    if (turbine || hull !== null) {
                        const openCore = e.type === 'quarryCrawler' && e.coreExposed;
                        const hitsCore = openCore && segmentHitsCircle(ox, oy, b.x, b.y, e.x, e.y, QUARRY_CRAWLER.coreRadius);
                        if (openCore && !hitsCore) {
                            // Shots lined up with the open hatch can travel through the outer hull hitbox.
                            const speed = Math.hypot(b.vx, b.vy) || 1, reach = distance(b, e) + QUARRY_CRAWLER.coreRadius;
                            if (segmentHitsCircle(b.x, b.y, b.x + b.vx / speed * reach, b.y + b.vy / speed * reach,
                                e.x, e.y, QUARRY_CRAWLER.coreRadius)) continue;
                        }
                        const d = Math.hypot(e.x - ox, e.y - oy);
                        if (d < nearest) {
                            shipHit = null; target = e; nearest = d; coreHit = hitsCore;
                            engineHit = turbine && (hull === null || turbine.time < hull || (e.kariFans && kariRearShot(e, ox, oy))) ? turbine : null;
                        }
                    }
                }
                const prop = target ? null : game.props.find(q => !q.destroyed && segmentHitsCircle(ox, oy, b.x, b.y, q.x, q.y, q.radius + 2));
                if (target) {
                    b.life = 0;
                    if (target.shipParts) {
                        b.x = ox + (b.x - ox) * shipHit.time; b.y = oy + (b.y - oy) * shipHit.time;
                        if (b.kind === 'rocket') detonate(b);
                        else {
                            if (b.kind === 'gun') runtime.recordStatistics('cannonHits');
                            if (shipHit.part) ship.damagePart(target, shipHit.part, b.damage * (b.incendiary ? 1.5 : 1), b.shot);
                            else burst(b.x, b.y, '#dfe9ee', 4, .25);
                        }
                        if (game.state !== 'playing') return;
                        continue;
                    }
                    if (engineHit?.turbine.shielded) {
                        const { turbine, point } = engineHit;
                        if (!turbine.flash) sound.play('bastionShieldHit', positionalAudio(point));
                        turbine.flash = .14;
                        const x = ox + (b.x - ox) * engineHit.time, y = oy + (b.y - oy) * engineHit.time;
                        turbine.hitAngle = Math.atan2(y - point.y, x - point.x) - target.angle;
                        burst(x, y, '#93efff', 6, .3);
                        if (b.kind === 'gun') runtime.recordStatistics('cannonHits');
                        continue;
                    }
                    if (engineHit && target.kariFans) { coreHit = true; if (b.kind !== 'rocket') damageKariFan(target, engineHit.turbine, b.damage); }
                    else if (engineHit) damageTurbine(target, engineHit, b);
                    if (b.kind === 'rocket') {
                        if (target.type === 'quarryDozer' || target.unrestricted) detonate(b, undefined, target, { x: target.x - b.vx, y: target.y - b.vy });
                        else detonate(b, coreHit ? target : undefined);
                    }
                    else {
                        if (b.kind === 'gun') runtime.recordStatistics('cannonHits');
                        if (target.type === 'quarryCrawler' && !coreHit) burst(b.x, b.y, '#c7bcc1', 4, .25);
                        const origin = { x: target.x - b.vx, y: target.y - b.vy };
                        const healthBefore = target.health;
                        hitEnemy(target, b.damage, b.kind === 'gun' ? 'cannon' : 'other', origin, b.shot, coreHit);
                        if (b.incendiary && target.type !== 'quarryCrawler' && target.health > 0 && target.health < healthBefore) {
                            if (!(target.incendiaryBurnTime > 0)) target.incendiaryBurnTick = 0;
                            target.incendiaryBurnTime = POWERUPS.incendiary.burnDuration;
                            target.incendiaryShot = b.shot;
                        }
                    }
                }
                else if (prop) { b.life = 0; if (b.kind === 'rocket') detonate(b); else damageProp(prop, 1, b.shot); }
                else if (b.kind === 'rocket' && b.life <= 0) {
                    if (b.decoyed) expireMissile(b);
                    else detonate(b);
                }
                if (game.state !== 'playing') return;
            } else if (blocked) {
                const missile = b.kind === 'enemyRocket' || b.kind === 'enemyUnguidedRocket';
                if (missile) runtime.missileContact(b.x, b.y);
                else if (b.kind === 'heavyShell') explosion(b.x, b.y, 55, .45);
                b.life = 0;
                damageProp(cover.prop, missile || b.kind === 'heavyShell' ? 2 : 1);
            } else if (playerHit !== null) {
                if (b.kind === 'enemyRocket' || b.kind === 'enemyUnguidedRocket' || b.kind === 'heavyShell') {
                    const x = ox + (b.x - ox) * playerHit, y = oy + (b.y - oy) * playerHit;
                    if (b.kind === 'heavyShell') explosion(x, y, 55, .45);
                    else runtime.missileContact(x, y);
                    if (b.emp) applyEmp(x, y);
                }
                b.life = 0; damagePlayer(b.damage, b.kind); if (game.state !== 'playing') return;
            } else if (b.life <= 0 && (b.kind === 'enemyRocket' || b.kind === 'enemyUnguidedRocket') &&
                b.x >= 0 && b.x <= W && b.y >= 0 && b.y <= H) {
                expireMissile(b);
            } else if (b.life <= 0 && (b.kind === 'shell' || b.kind === 'heavyShell')) shellGroundHit(b.x, b.y, b.kind === 'heavyShell' ? 14 : 9 * (b.shellScale ?? 1));
            if (!b.jetProjectile && !b.target?.movingVehicle.jet && (b.x < -90 || b.x > W + 90 || b.y < -90 || b.y > H + 90)) b.life = 0;
        }
        game.bullets = game.bullets.filter(b => b.life > 0);
        // Let the last aircraft finish falling before the wave can clear.
        game.enemies = game.enemies.filter(e => !e.escaped && (e.health > 0 || e.jetCrash));
        for (const mark of game.treadMarks) mark.life -= dt; game.treadMarks = game.treadMarks.filter(mark => mark.life > 0);
        for (const mark of game.shellMarks) mark.life -= dt; game.shellMarks = game.shellMarks.filter(mark => mark.life > 0);
        for (const warning of game.warnings) {
            const from = warning.shell && lobbedShellAt(warning);
            warning.life -= dt;
            if (from) { const to = lobbedShellAt(warning); shellSmoke(warning.shell, from.x, from.y, to.x, to.y, 1.7 + to.height * .6); }
            if (warning.life <= 0) { if (warning.shell) { ship.shellImpact(warning); shellGroundHit(warning.x, warning.y, warning.radius * .35); } else runtime.flakBurst(warning.x, warning.y); if (distance(warning, p) < warning.radius + 17) damagePlayer(warning.damage); if (game.state !== 'playing') return; }
        }
        game.warnings = game.warnings.filter(warning => warning.life > 0);
        runtime.updatePowerups(dt, move);
        const areaCleared = !game.spawnRemaining && !game.enemies.length && !game.warnings.length;
        if (game.mission) runtime.updateMission(dt, areaCleared);
        const otreraArriving = !game.testRange && !game.mission && game.plan.otreraArrival !== undefined && runtime.updateOtreraArrival(areaCleared);
        if (!game.testRange && !otreraArriving && (!game.mission || game.mission.stage === 'complete') && areaCleared) {
            if (game.specialBossPending) {
                game.specialBossPending = false; game.bullets = game.bullets.filter(b => b.friendly);
                runtime.spawnEnemy('commander'); sound.play('alert'); sound.setMusicScene('boss');
                runtime.announce(t('wave.bossTag'), t('wave.commanderTitle'), t('wave.commanderNote'), 4);
            } else if (game.waveWait < 0) { game.waveWait = bossClearDelay(); game.bullets = game.bullets.filter(b => b.friendly); const points = awardScore(game.wave * 100); float(t(game.mission ? 'sortie.cleared' : 'wave.cleared', { score: points }), p.x, p.y - 65, '#e5f1ac', true); }
            else { game.waveWait -= dt; if (game.waveWait <= 0) { runtime.completeWave(); return; } }
        }
        game.comboTimer -= dt; if (game.comboTimer <= 0) game.combo = 0;
        if (game.bannerTime > 0) { game.bannerTime -= dt; if (game.bannerTime <= 0) $('announcement').classList.remove('visible'); }
        game.hudTimer -= dt; if (game.hudTimer <= 0) { runtime.updateHud(); game.hudTimer = .08; }
    }
    return { buildProps, refreshGeometry, damageProp, gun, rocketRecharge, launchRocket, launchInterceptor, dash, movement, updateCamera, hitEnemy, damagePlayer, detonate, fireEnemy, incomingMissile, deployFlares, radioCall, update };
}
