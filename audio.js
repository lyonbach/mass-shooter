import { createAudioEngine, Minigun, WarpigEngine, FrmFighterEngine, Rotor } from './audio/index.js';
import { MusicPlayer } from './audio/music/player.js';
import { MissileExhaust } from './audio/effects/rocket.js';
import { HULL_WARNING_LEVELS, HULL_ENGINE_LEVEL } from './game/constants.js';

// fireHz follows each gun's burst interval; gain 1 matches the player's own minigun.
const HOVERCRAFT_MINIGUNS = {
    kari: { gain: 2, motor: .9, motorPitch: .8, fireHz: 18 },
    hovercraft: { gain: .9, motor: .6, motorPitch: 1.1, fireHz: 18 }
};

const WARPIG_MINIGUN_MOTOR = .5;

// Compatibility facade: the game can keep sound.play(name, pan, gain).
export class SoundEngine {
    constructor(settings, options = {}) {
        this.settings = settings;
        Object.assign(this, createAudioEngine(options));
        this.musicPlayer = new MusicPlayer(this.engine, options);
        this.active = false;
        this.musicScene = 'menu';
        this.musicBiome = null;
        this.musicWave = 1;
        this.enemyAircraft = new Map();
        this.enemyMiniguns = new Map();
        this.missileExhaust = new Map();
    }
    get ctx() { return this.engine.ctx; }
    get musicTrack() { return this.musicPlayer.current; }

    async init() {
        try {
            this.engine.init();
            if (!this.ctx) return;
            await this.engine.resume();
            this.configure();
            this.musicPlayer.play();
            if (this.active && !this.settings.muted) this.rotor.start();
        } catch (error) {
            // Audio must not prevent a sortie starting.
            console.warn('Audio unavailable; continuing without sound.', error);
        }
    }

    configure() {
        if (!this.active || this.settings.muted) this.engine.effect('hullTone').stop();
        this.engine.configure(this.separating ? { ...this.settings, music: false } : this.settings);
        if (!this.active || this.settings.muted) this.engine.effect('minigun').stop();
        if (!this.active || this.settings.muted) this.stopEnemyAircraft();
        if (!this.active || this.settings.muted) this.stopMissileExhaust();
        if (!this.active || this.settings.muted) this.engine.effect('muskieGenerator').stop();
        if (!this.active || this.settings.muted) this.rotor.stop();
        else if (this.ctx?.state === 'running') this.rotor.start();
    }
    setActive(active) {
        this.active = Boolean(active);
        if (!this.active) this.engine.effect('hullTone').stop();
        if (!this.active) this.engine.effect('minigun').stop();
        if (!this.active) this.stopEnemyAircraft();
        if (!this.active) this.stopMissileExhaust();
        if (!this.active) this.engine.effect('muskieGenerator').stop();
        if (this.active && !this.settings.muted) this.rotor.start();
        else this.rotor.stop();
    }
    updateMuskieGenerator(enemies) {
        const muskie = this.active && !this.settings.muted && enemies.find(e => e.type === 'quarryCrawler' && e.health > 0);
        this.engine.effect('muskieGenerator').update(muskie);
    }
    // level is the hull fraction; lit follows the flashing warning lights.
    updateHullWarning(level, lit) {
        const tone = this.engine.effect('hullTone'), flashed = lit && !this.hullLit;
        this.hullLit = lit;
        if (!this.active || this.settings.muted || level <= 0 || level >= HULL_ENGINE_LEVEL) tone.stop();
        else tone.start();
        if (this.active && flashed && level >= HULL_ENGINE_LEVEL && level < HULL_WARNING_LEVELS[0]) this.engine.play('hullBeep');
    }
    updateMinigun(spin, firing) {
        const effect = this.engine.effect('minigun');
        if (!this.active || this.settings.muted) { effect.stop(); return; }
        effect.update({ spin, firing });
    }
    stopEnemyAircraft() {
        this.setSeparation(false);
        for (const sounds of this.enemyAircraft.values()) { sounds.jet.stop(); sounds.minigun?.stop(); }
        this.enemyAircraft.clear();
        for (const minigun of this.enemyMiniguns.values()) minigun.stop();
        this.enemyMiniguns.clear();
    }
    stopMissileExhaust() {
        for (const effect of this.missileExhaust.values()) effect.stop();
        this.missileExhaust.clear();
    }
    updateMissileExhaust(projectiles, listener, width) {
        if (!this.active || this.settings.muted || this.ctx?.state !== 'running') {
            this.stopMissileExhaust(); return;
        }
        const range = Math.max(480, Math.min(850, width * .65));
        const nearby = [];
        for (const b of projectiles) {
            if (b.life <= 0 || b.launchDelay > 0 ||
                (b.kind !== 'rocket' && b.kind !== 'enemyRocket' && b.kind !== 'enemyUnguidedRocket')) continue;
            const dx = b.x - listener.x, dy = b.y - listener.y, distance = Math.hypot(dx, dy);
            if (distance < range) nearby.push({ b, dx, dy, distance });
        }
        const audible = nearby.sort((a, b) => a.distance - b.distance).slice(0, 6);
        const selected = new Set(audible.map(({ b }) => b));
        for (const [b, effect] of this.missileExhaust) if (!selected.has(b)) {
            effect.stop(); this.missileExhaust.delete(b);
        }
        for (const { b, dx, dy, distance } of audible) {
            let effect = this.missileExhaust.get(b);
            if (!effect) {
                effect = new MissileExhaust(this.engine, { maxVoices: 1 });
                this.missileExhaust.set(b, effect);
            }
            const radial = ((b.vx - listener.vx) * dx + (b.vy - listener.vy) * dy) / Math.max(1, distance);
            const doppler = Math.max(.75, Math.min(1.3, 3800 / (3800 + radial)));
            const guided = b.kind !== 'enemyUnguidedRocket' && !b.unguided;
            effect.update({
                pan: this.engine.spatialize(b).pan,
                gain: (1 - distance / range) ** 2 * (b.friendly ? .055 : .13) * (guided ? 1 : .7),
                pitch: doppler * (guided ? 1 : 1.15)
            });
        }
    }
    setSeparation(active) {
        if (active === Boolean(this.separating)) return;
        this.separating = active;
        this.engine.configure(active ? { ...this.settings, music: false } : this.settings);
    }
    updateEnemyAircraft(enemies, listener, width) {
        if (!this.active || this.settings.muted) { this.stopEnemyAircraft(); return; }
        this.updateEnemyMiniguns(enemies, listener, width);
        this.setSeparation(enemies.some(e => e.jetCrash?.airframe));
        const range = Math.max(1600, width * 1.5);
        const audible = new Set(enemies.map(e => e.jetCrash?.airframe ?? e).filter(e => e.health > 0 && !e.escaped && (e.movingVehicle.jet || e.turbines || e.type === 'otrera')
            && (e.spool === undefined || e.spool > 0)
            && Math.hypot(e.x - listener.x, e.y - listener.y) < range));
        for (const [enemy, sounds] of this.enemyAircraft) if (!audible.has(enemy)) {
            sounds.jet.stop(); sounds.minigun?.stop(); this.enemyAircraft.delete(enemy);
        }
        for (const enemy of audible) {
            let sounds = this.enemyAircraft.get(enemy);
            if (!sounds) {
                const Engine = enemy.type === 'otrera' ? Rotor : enemy.type === 'warpig' || enemy.turbines ? WarpigEngine : FrmFighterEngine;
                const recipe = this.engine.effect(Engine.key);
                const { motorGain } = this.engine.effect('minigun').params;
                sounds = { jet: new Engine(this.engine, { spatial: Engine === Rotor || recipe.spatial, maxVoices: recipe.maxVoices, ...recipe.params }), minigun: enemy.type === 'warpig' && !enemy.jetScout ? new Minigun(this.engine, { motorGain: { ...motorGain, value: motorGain.value * WARPIG_MINIGUN_MOTOR } }) : null };
                this.enemyAircraft.set(enemy, sounds);
            }
            const dx = enemy.x - listener.x, dy = enemy.y - listener.y, distance = Math.hypot(dx, dy);
            const pan = Math.max(-1, Math.min(1, dx / (width * .35)));
            // Radial speed changes sign at the pass, dropping the turbine pitch as it recedes.
            const radial = (((enemy.vx ?? 0) - listener.vx) * dx + ((enemy.vy ?? 0) - listener.vy) * dy) / Math.max(1, distance);
            const doppler = Math.max(.7, Math.min(1.35, 5000 / (5000 + radial)));
            const attacker = enemy.type === 'warpig', gain = Math.pow(1 - distance / range, 1.3);
            if (enemy.type === 'otrera') {
                const spool = enemy.spool ?? 1;
                sounds.jet.update({ pan, gain: gain * (enemy.spool === undefined ? .24 : .42), pitch: doppler * (.26 + .74 * spool) });
            } else if (enemy.turbines) {
                sounds.jet.update({ pan, gain: gain * (.68 - enemy.lostEngines * .09),
                    pitch: doppler * (.7 + Math.hypot(enemy.vx, enemy.vy) * .0008) });
            } else sounds.jet.update({ pan, gain: gain * (attacker ? .85 : 1.15), pitch: doppler * (attacker ? .82 : 1.12) });
            const gunGain = Math.max(0, 1 - distance / width) * .65;
            sounds.minigun?.update({ spin: gunGain > 0 ? enemy.jetSpin : 0, firing: enemy.jetFiring, pan, gain: gunGain });
        }
    }
    // Hovercraft miniguns: motor and fire loop, separate from the aircraft voices above.
    updateEnemyMiniguns(enemies, listener, width) {
        for (const [enemy, minigun] of this.enemyMiniguns) if (enemy.health <= 0 || !enemies.includes(enemy)) {
            minigun.stop(); this.enemyMiniguns.delete(enemy);
        }
        for (const enemy of enemies) {
            const tuning = HOVERCRAFT_MINIGUNS[enemy.type];
            if (!tuning || enemy.health <= 0) continue;
            let minigun = this.enemyMiniguns.get(enemy);
            if (!minigun) {
                const { params } = this.engine.effect('minigun');
                minigun = new Minigun(this.engine, { motorHz: { ...params.motorHz, value: params.motorHz.value * tuning.motorPitch },
                    motorGain: { ...params.motorGain, value: params.motorGain.value * tuning.motor },
                    fireHz: { ...params.fireHz, value: tuning.fireHz } });
                this.enemyMiniguns.set(enemy, minigun);
            }
            const dx = enemy.x - listener.x, gain = Math.max(0, 1 - Math.hypot(dx, enemy.y - listener.y) / width) * tuning.gain;
            const guns = enemy.kariGuns ?? [{ spin: enemy.minigunSpin ?? 0, clear: true }];
            // A burst stays open while the gun is masked or out of range; the cooldown shows rounds are really leaving.
            const firing = enemy.burstRemaining > 0 && enemy.cooldown > -.05 && guns.some(gun => gun.clear && gun.spin >= .98);
            minigun.update({ spin: gain > 0 ? Math.max(...guns.map(gun => gun.spin)) : 0, firing,
                pan: Math.max(-1, Math.min(1, dx / (width * .35))), gain });
        }
    }
    setMusicScene(scene, biome = this.musicBiome, wave = this.musicWave) {
        if (scene === this.musicScene && biome === this.musicBiome && wave === this.musicWave) return;
        if (scene !== this.musicScene) this.score.setScene(scene);
        this.musicScene = scene; this.musicBiome = biome; this.musicWave = wave;
        this.musicPlayer.setScene(scene, biome, wave);
    }
    play(name, panOrOptions = 0, gain = 1) {
        if (this.settings.muted) return null;
        return this.engine.play(name, typeof panOrOptions === 'object' && panOrOptions !== null
            ? panOrOptions : { pan: panOrOptions, gain });
    }
    setListener(options) { this.engine.setListener(options); }
    update(speed = 0, rotorUpgrade = 0) {
        if (this.ctx?.state !== 'running') return;
        this.rotor.update({ speed, rotorUpgrade });
        this.score.update(this.ctx.currentTime, this.settings.music && !this.settings.muted, this.musicScene, this.musicTrack);
    }
    async dispose() { this.stopEnemyAircraft(); this.stopMissileExhaust(); this.musicPlayer.dispose(); await this.engine.dispose(); }
}
