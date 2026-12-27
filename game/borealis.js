import { BOREALIS, borealisHalfWidth, clamp, distance, turn, predictIntercept, segmentCircleHitTime } from '../core.js';
import { WEAPON_MUZZLE_TIME } from './constants.js';

// Weapons, damage and phases of the icebreaker BOREALIS. Sailing lives in BorealisVehicle.
export function createBorealis(runtime, { burst, explosion, positionalAudio, radioCall, hitEnemy, markHit, launchInterceptor, interceptorTarget }) {
    const { g: game, settings, sound } = runtime;
    const reach = (part, target) => distance(part.lock, target);
    const alive = (e, kind) => e.shipParts.filter(part => part.kind === kind && !part.disabled);
    const partHealth = (e, part) => e.maxHealth * BOREALIS.partHealth[part.kind];
    const lostWeapons = e => e.shipParts.filter(part => part.kind !== 'engine' && part.disabled).length;
    const aimAt = (part, point) => Math.atan2(point.y - part.lock.y, point.x - part.lock.x);
    const enemyRound = (x, y, aim, speed, rest) => game.bullets.push({ x, y, vx: Math.cos(aim) * speed, vy: Math.sin(aim) * speed, friendly: false, trail: 0, ...rest });

    function updateLights(e, dt, p) {
        const spec = BOREALIS.light;
        e.spotted = Math.max(0, e.spotted - dt);
        for (const light of alive(e, 'light')) {
            const near = reach(light, p) < spec.range, holding = near && Math.hypot(light.spotX - p.x, light.spotY - p.y) < (light.tracking ? spec.loseRadius : spec.catchRadius);
            // A sweep wanders around the pilot; once it touches the helicopter it follows more slowly than the helicopter can fly.
            const phase = game.time * .7 + light.x;
            const goal = holding ? p : near ? { x: p.x + Math.cos(phase) * 300, y: p.y + Math.sin(phase * 1.6) * 190 } : { x: light.lock.x + Math.cos(phase * .6) * 330, y: light.lock.y + 330 + Math.sin(phase) * 110 };
            const dx = goal.x - light.spotX, dy = goal.y - light.spotY, gap = Math.max(1, Math.hypot(dx, dy)), step = Math.min(gap, (holding ? spec.trackSpeed : spec.speed) * dt);
            light.spotX += dx / gap * step; light.spotY += dy / gap * step;
            light.tracking = holding; light.aim = aimAt(light, { x: light.spotX, y: light.spotY });
            if (holding) {
                if (e.spotted <= 0) { radioCall('borealisLight'); sound.play('alert'); }
                e.spotted = spec.alertTime;
            }
        }
        if (!alive(e, 'light').length) e.spotted = 0;
    }

    function updateGuns(e, dt, p) {
        const spec = BOREALIS.gun;
        for (const gun of alive(e, 'gun')) {
            gun.cooldown -= dt;
            const near = reach(gun, p) < spec.range;
            const lead = e.spotted > 0 ? { x: p.x + p.vx * spec.flight * .8, y: p.y + p.vy * spec.flight * .8 } : p;
            if (near) gun.aim = turn(gun.aim, aimAt(gun, lead), dt * spec.turn);
            if (!near || gun.cooldown > 0 || Math.abs(Math.sin((gun.aim - aimAt(gun, lead)) / 2)) > .12) continue;
            gun.cooldown = (e.spotted > 0 ? spec.alertReload : spec.reload) * (.9 + Math.random() * .2);
            gun.muzzle = WEAPON_MUZZLE_TIME; gun.recoil = 1;
            const cos = Math.cos(gun.aim), sin = Math.sin(gun.aim), scatter = e.spotted > 0 ? 45 : spec.scatter;
            for (const side of [-1, 1]) {
                const x0 = gun.lock.x + cos * spec.barrel - sin * side * spec.spacing, y0 = gun.lock.y + sin * spec.barrel + cos * side * spec.spacing;
                game.warnings.push({ x: clamp(lead.x + side * 48 * -sin + (Math.random() - .5) * scatter, 20, game.world.width - 20), y: clamp(lead.y + side * 48 * cos + (Math.random() - .5) * scatter, 20, game.world.height - 20),
                    life: spec.flight, total: spec.flight, radius: spec.blast, damage: spec.damage, shell: { x0, y0 } });
                game.explosions.push({ x: x0 + cos * 26, y: y0 + sin * 26, size: spec.fireball, life: .6, maxLife: .6, style: 'fuel' });
                runtime.fireSplinters(x0, y0, spec.fireball); burst(x0, y0, '#ffd08a', 14, .7);
            }
            gunBlast(gun, spec, cos, sin);
            sound.play('shipGun', positionalAudio(gun.lock));
        }
    }

    // Purely visual: the shells do their damage at the warning circles.
    function gunBlast(gun, spec, cos, sin) {
        const x = gun.lock.x + cos * (spec.barrel + 34), y = gun.lock.y + sin * (spec.barrel + 34);
        game.explosions.push({ x, y, size: spec.muzzleBlast, life: .45, maxLife: .45 });
        for (let i = 0; i < 9; i++) {
            const fan = (i / 8 - .5) * 1.9, speed = 60 + Math.random() * 90, a = gun.aim + fan;
            smoke(x, y, Math.cos(a) * speed, Math.sin(a) * speed, 15 + Math.random() * 10, 1.2 + Math.random() * .8);
        }
        game.shake = Math.max(game.shake, 11);
    }

    // The ring still shows the real blast radius; the fireball billows past it.
    function shellImpact({ x, y, radius }) {
        const shake = Math.max(game.shake, 15);
        explosion(x, y, radius * BOREALIS.gun.impactFireball, 1, .6, 'fuel');
        game.explosions.push({ x, y, size: radius, life: .55, maxLife: .55 });
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + Math.random(); smoke(x, y, Math.cos(a) * 45, Math.sin(a) * 45 - 14, 17 + Math.random() * 10, 1.6 + Math.random()); }
        game.shake = shake;
    }

    function updateFlak(e, dt, p) {
        const spec = BOREALIS.flak;
        for (const flak of alive(e, 'flak')) {
            flak.cooldown -= dt; flak.intercept -= dt;
            if (flak.intercept <= 0) {
                const rocket = game.bullets.find(b => interceptorTarget(b, false) && distance(b, flak.lock) < spec.interceptRange
                    && !game.bullets.some(other => other.kind === 'interceptor' && other.life > 0 && other.target === b));
                if (rocket) {
                    const aim = aimAt(flak, rocket);
                    flak.aim = aim; flak.muzzle = WEAPON_MUZZLE_TIME; flak.intercept = spec.interceptTime;
                    launchInterceptor({ x: flak.lock.x + Math.cos(aim) * 38, y: flak.lock.y + Math.sin(aim) * 38 }, rocket, false, true);
                }
            }
            if (reach(flak, p) > spec.range) continue;
            const aim = aimAt(flak, predictIntercept(flak.lock, p, spec.speed, .5));
            flak.aim = turn(flak.aim, aim, dt * spec.turn);
            if (flak.cooldown > 0) continue;
            flak.cooldown += spec.interval; if (flak.cooldown < 0) flak.cooldown = spec.interval;
            const shot = flak.aim + (Math.random() - .5) * spec.spread, side = (flak.rounds % 2 ? 1 : -1) * 6, cos = Math.cos(flak.aim), sin = Math.sin(flak.aim);
            enemyRound(flak.lock.x + cos * 38 - sin * side, flak.lock.y + sin * 38 + cos * side, shot, spec.speed, { kind: 'enemyGun', life: spec.range * 1.15 / spec.speed, damage: spec.damage, minigunRound: true });
            flak.muzzle = WEAPON_MUZZLE_TIME;
            if (flak.rounds % 2) sound.play('enemyShot', positionalAudio(flak.lock));
            if (++flak.rounds >= spec.rounds) { flak.rounds = 0; flak.cooldown = e.spotted > 0 ? spec.alertPause : spec.pause; }
        }
    }

    // Hatches take turns: opening, glowing tubes, a salvo, closing. Only an open hatch can be damaged.
    function updateHatches(e, dt, p) {
        const spec = BOREALIS.hatch, hatches = alive(e, 'hatch');
        for (const hatch of hatches) {
            hatch.timer -= dt;
            hatch.aim = turn(hatch.aim, aimAt(hatch, p), dt * spec.swing);
            if (hatch.state === 'closed') {
                const busy = hatches.some(other => other !== hatch && other.state !== 'closed');
                if (hatch.timer <= 0 && !busy && reach(hatch, p) < spec.range) { hatch.state = 'opening'; hatch.timer = spec.opening; hatch.salvo = 0; }
            } else if (hatch.state === 'opening') {
                hatch.door = 1 - Math.max(0, hatch.timer) / spec.opening;
                if (hatch.timer <= 0) { hatch.state = 'open'; hatch.timer = spec.open; hatch.salvo = 0; hatch.nextMissile = .5; }
            } else if (hatch.state === 'open') {
                hatch.nextMissile -= dt;
                if (hatch.salvo < spec.missiles && hatch.nextMissile <= 0) {
                    const aim = aimAt(hatch, p) + (hatch.salvo - 1) * .45, tip = 30 * spec.rackScale, row = (hatch.salvo - 1) * 6 * spec.rackScale, x = hatch.lock.x + Math.cos(hatch.aim) * tip - Math.sin(hatch.aim) * row, y = hatch.lock.y + Math.sin(hatch.aim) * tip + Math.cos(hatch.aim) * row;
                    enemyRound(x, y, aim, spec.speed, { kind: 'enemyRocket', maxSpeed: spec.maxSpeed, acceleration: spec.acceleration, turn: spec.turn, life: spec.life, damage: spec.damage });
                    runtime.interceptorLaunch(x, y, aim); sound.play('missile', positionalAudio(hatch.lock));
                    hatch.salvo++; hatch.nextMissile = spec.interval; hatch.muzzle = LAUNCHER_IGNITION_TIME;
                }
                if (hatch.timer <= 0) { hatch.state = 'closing'; hatch.timer = spec.closing; }
            } else {
                hatch.door = Math.max(0, hatch.timer) / spec.closing;
                if (hatch.timer <= 0) { hatch.state = 'closed'; hatch.timer = spec.rest * (hatches.length > 1 ? .5 : .75); }
            }
            hatch.shielded = hatch.door < .5;
        }
    }

    function updateDeck(e, dt, p) {
        const spec = BOREALIS.deck, [deck] = alive(e, 'deck');
        if (!deck || reach(deck, p) > spec.range) return;
        deck.cooldown -= dt;
        if (deck.cooldown > 0 || game.enemies.filter(other => other.kariDrone && other.health > 0).length >= spec.cap) return;
        deck.cooldown = spec.interval;
        runtime.spawnKariDrone(deck.lock.x, deck.lock.y);
        burst(deck.lock.x, deck.lock.y, '#8fd8ff', 12, .5); sound.play('missile', positionalAudio(deck.lock));
    }

    // Under way the gun ports light up, then fire one after another from the bow or the stern.
    function updateBroadside(e, dt, p) {
        const spec = BOREALIS.broadside, dx = p.x - e.x, dy = p.y - e.y;
        e.broadsideTimer -= dt;
        if (e.broadsideState === 'idle') {
            if (e.broadsideTimer > 0 || Math.abs(dx) > BOREALIS.halfLength + 100 || Math.abs(dy) > spec.range || Math.abs(dy) < BOREALIS.halfBeam) return;
            e.broadsideState = 'warning'; e.broadsideTimer = spec.warning; e.broadsideSide = Math.sign(dy); e.broadsideShot = 0; e.broadsideReverse = dx > 0;
        } else if (e.broadsideTimer <= 0) {
            e.broadsideState = 'firing';
            const index = e.broadsideReverse ? spec.ports.length - 1 - e.broadsideShot : e.broadsideShot;
            const x = e.x + spec.ports[index], y = e.y + e.broadsideSide * (borealisHalfWidth(spec.ports[index]) + 12);
            enemyRound(x, y, e.broadsideSide * Math.PI / 2, spec.speed, { kind: 'heavyShell', life: spec.life, damage: spec.damage });
            burst(x, y, '#ffd08a', 5, .3); smoke(x, y, 0, e.broadsideSide * 60, 12, 1.1);
            e.portFlash = { index, side: e.broadsideSide, life: WEAPON_MUZZLE_TIME };
            if (e.broadsideShot % 2 === 0) sound.play('shipGun', { ...positionalAudio({ x, y }), pitch: 1.5 });
            e.broadsideTimer = spec.step;
            if (++e.broadsideShot >= spec.ports.length) { e.broadsideState = 'idle'; e.broadsideTimer = spec.interval; }
        }
    }

    function updateLastStand(e, dt, p) {
        const spec = BOREALIS.lastStand, engine = e.shipParts.find(part => part.kind === 'engine');
        e.lastStandTimer -= dt;
        if (e.lastStandTimer > 0 || reach(engine, p) > spec.range) return;
        e.lastStandTimer = spec.interval;
        const aim = aimAt(engine, p);
        for (let i = 0; i < spec.rockets; i++) {
            const a = aim + (i - (spec.rockets - 1) / 2) * spec.spread, x = engine.lock.x + Math.cos(a) * 62, y = engine.lock.y + Math.sin(a) * 62;
            enemyRound(x, y, a, spec.speed, { kind: 'enemyUnguidedRocket', life: spec.life, damage: spec.damage });
        }
        runtime.interceptorLaunch(engine.lock.x + Math.cos(aim) * 62, engine.lock.y + Math.sin(aim) * 62, aim); sound.play('missile', positionalAudio(engine.lock));
    }

    function smoke(x, y, vx, vy, size, life) {
        if (settings.effects && game.particles.length < 600) game.particles.push({ x, y, vx, vy, life, maxLife: life, smoke: true, size, smokeVariant: Math.floor(Math.random() * 4), color: '#4b5054' });
    }

    function updateSmoke(e, dt, reduced) {
        e.smokeTimer -= dt;
        if (e.smokeTimer > 0) return;
        e.smokeTimer = reduced ? .5 : .16;
        const sources = [{ x: e.x - 90, y: e.y - 45 }, { x: e.x - 90, y: e.y + 45 }, ...e.shipParts.filter(part => part.disabled).map(part => part.lock)], view = game.camera, zoom = view.zoom || 1;
        const { x, y } = sources[e.smokeSource = ((e.smokeSource ?? -1) + 1) % sources.length];
        if (x < view.x - 150 || x > view.x + game.viewport.width / zoom + 150 || y < view.y - 150 || y > view.y + game.viewport.height / zoom + 150) return;
        smoke(x, y, 22 + Math.random() * 16, -16 - Math.random() * 14, 11 + Math.random() * 7, 2.2 + Math.random());
    }

    function updateBorealis(e, dt, reduced) {
        const p = game.player;
        for (const part of e.shipParts) { part.muzzle = Math.max(0, (part.muzzle || 0) - dt); part.recoil = Math.max(0, (part.recoil || 0) - dt * 1.8); }
        if (e.portFlash && (e.portFlash.life -= dt) <= 0) e.portFlash = null;
        updateSmoke(e, dt, reduced);
        if (p.health <= 0) return;
        updateLights(e, dt, p); updateGuns(e, dt, p); updateFlak(e, dt, p); updateHatches(e, dt, p); updateDeck(e, dt, p);
        if (e.shipPhase >= 2 && e.breakTimer <= 0) updateBroadside(e, dt, p);
        if (e.shipPhase === 3) updateLastStand(e, dt, p);
    }

    function breakLoose(e) {
        e.shipPhase = 2; e.breakTimer = BOREALIS.sail.delay;
        sound.play('shipHorn', positionalAudio(e)); sound.play('iceBreak', positionalAudio(e));
        game.shake = Math.max(game.shake, 16); game.player.radioQueue.push('borealisLoose');
        for (let i = 0; i < 12; i++) {
            const x = -820 + i * 146, side = i % 2 ? 1 : -1;
            burst(e.x + x, e.y + side * (borealisHalfWidth(x) + 8), '#e6f3f8', 9, .8);
        }
    }

    function breach(e) {
        const engine = e.shipParts.find(part => part.kind === 'engine');
        e.shipPhase = 3; engine.shielded = false;
        e.health = e.maxHealth * BOREALIS.partHealth.engine;
        for (const [i, [x, y]] of [[-28, -26], [30, 22], [0, 0]].entries()) game.deathBursts.push({ x: engine.lock.x + x, y: engine.lock.y + y, size: 70 + i * 22, life: .8, delay: .25 + i * .2, gain: .6 });
        sound.play('shipHorn', positionalAudio(e)); game.shake = Math.max(game.shake, 16);
        game.player.radioQueue.push('borealisEngine');
    }

    function damagePart(e, part, damage, shot) {
        if (e.health <= 0 || part.disabled || part.shielded) return;
        const total = partHealth(e, part);
        part.damage += damage; part.flash = .12;
        if (shot) markHit(part.damage >= total);
        burst(part.lock.x + (Math.random() - .5) * part.radius, part.lock.y + (Math.random() - .5) * part.radius, '#ffb664', 4, .35);
        if (part.kind === 'engine') {
            const finished = part.damage >= total;
            if (finished) part.disabled = true;
            hitEnemy(e, finished ? e.health + 1 : damage, 'other', undefined, shot, true);
            e.hit = 0; return;
        }
        sound.play('hit', { position: { x: part.lock.x, y: part.lock.y } });
        if (part.damage >= total) {
            part.disabled = true; part.damage = total;
            explosion(part.lock.x, part.lock.y, 92, .8, .7);
            game.deathBursts.push({ x: part.lock.x + 24, y: part.lock.y - 14, size: 54, life: .6, delay: .22, gain: .4 });
            game.shake = Math.max(game.shake, 12);
        }
        const share = e.shipParts.reduce((sum, other) => other.kind === 'engine' ? sum : sum + other.damage / partHealth(e, other), 0);
        if (e.shipPhase < 3) e.health = e.maxHealth * Math.max(BOREALIS.partHealth.engine, 1 - (1 - BOREALIS.partHealth.engine) * share / BOREALIS.breach);
        const lost = lostWeapons(e);
        if (e.shipPhase === 1 && lost >= BOREALIS.breakaway) breakLoose(e);
        if (e.shipPhase === 2 && lost >= BOREALIS.breach) breach(e);
    }

    const exposed = part => !part.disabled && !part.shielded;
    const insideHull = (e, x, y) => Math.abs(y - e.y) < borealisHalfWidth(x - e.x);

    // First thing a friendly shot meets: an exposed part, the armored side, or nothing when it passes over the deck.
    function bulletHit(e, ox, oy, b, padding) {
        let hit = null;
        for (const part of e.shipParts) {
            if (!exposed(part)) continue;
            const time = segmentCircleHitTime(ox, oy, b.x, b.y, part.lock.x, part.lock.y, part.radius + padding);
            if (time !== null && (!hit || time < hit.time)) hit = { part, time };
        }
        b.deckShot ??= insideHull(e, ox, oy);
        if (hit || b.deckShot || b.turbine || Math.abs(b.x - e.x) > BOREALIS.halfLength + 40) return hit;
        for (let i = 1; i <= 4; i++) {
            const x = ox + (b.x - ox) * i / 4, y = oy + (b.y - oy) * i / 4;
            if (!insideHull(e, x, y)) continue;
            // Shots lined up with an exposed part clear the bulwark.
            const speed = Math.hypot(b.vx, b.vy) || 1, ahead = 400 / speed;
            if (e.shipParts.some(part => exposed(part) && segmentCircleHitTime(ox, oy, b.x + b.vx * ahead, b.y + b.vy * ahead, part.lock.x, part.lock.y, part.radius + padding) !== null)) return null;
            return { part: null, time: i / 4, x, y };
        }
        return null;
    }

    function blast(e, b) {
        for (const part of e.shipParts) {
            if (!exposed(part)) continue;
            const gap = distance(part.lock, b);
            if (gap < 60 + part.radius) damagePart(e, part, b.damage * (1 - clamp((gap - part.radius) / 90, 0, .6)), b.shot);
        }
    }

    // Chain of explosions from the engine to both ends while the hull breaks in two.
    function sink(e) {
        const add = (x, y, size, delay, gain) => game.deathBursts.push({ x: e.x + x, y: e.y + y, size, life: 1.1, delay, gain });
        for (let i = 0; i < 26; i++) {
            const offset = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 62, x = clamp(-190 + offset, -840, 800);
            add(x, (Math.random() - .5) * borealisHalfWidth(x) * 1.5, i % 5 === 0 ? 130 : 62 + Math.random() * 40, .15 + i * .12, i % 3 ? .3 : .7);
        }
        add(-190, 0, 240, .7, 1); add(-190, 20, 200, 3.4, .9);
        game.shake = 24;
        sound.play('shipHorn', { ...positionalAudio(e), pitch: .7 }); sound.play('iceBreak', positionalAudio(e));
        game.player.radioQueue.push('borealisSunk');
        for (const b of game.bullets) if (!b.friendly) b.life = Math.min(b.life, .2);
        game.warnings = game.warnings.filter(warning => !warning.shell);
    }

    return { updateBorealis, damagePart, bulletHit, blast, shellImpact, sink };
}
