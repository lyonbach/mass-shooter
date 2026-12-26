import { clamp, mapForWave, wavePlan, ENEMIES } from '../core.js';
import { SoundEngine } from '../audio.js';
import { Renderer } from '../renderer.js';
import { languages, setLocale, t } from '../i18n.js';
import { WAVE_WORLD } from './constants.js';
import { POWERUPS } from './powerups.js';
import { testRangeMap, TEST_RANGE_SCREENS, sustainUnlimitedPowerup } from './test-range.js';
import { MISSION_WORLD } from './mission-map.js';
import { validateMissionBlueprint, MissionBlueprintError, MISSION_EDITOR_PLAY_KEY } from './mission-blueprint.js';

export function createState() {
    const $ = id => document.getElementById(id);
    const canvas = $('game'), arena = $('arena'), overlay = $('overlay'), dialog = $('settings-dialog');
    const panels = ['intro-panel', 'pause-panel', 'over-panel', 'boss-debrief-panel', 'upgrade-panel'];
    const defaults = { volume: .6, musicVolume: .35, abilityHud: 'helicopter', muted: false, music: true, shake: !matchMedia('(prefers-reduced-motion: reduce)').matches, effects: true, difficulty: 'normal', language: 'en' };
    const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
    const stored = read('blackout.settings', {}), settings = { ...defaults };
    for (const key of ['muted', 'music', 'shake', 'effects']) if (typeof stored?.[key] === 'boolean') settings[key] = stored[key];
    if (typeof stored?.volume === 'number') settings.volume = clamp(stored.volume, 0, 1);
    if (Number.isFinite(stored?.musicVolume)) settings.musicVolume = clamp(stored.musicVolume, 0, 1);
    if (['helicopter', 'classic'].includes(stored?.abilityHud)) settings.abilityHud = stored.abilityHud;
    if (['easy', 'normal', 'hard'].includes(stored?.difficulty)) settings.difficulty = stored.difficulty;
    if (languages[stored?.language]) settings.language = stored.language;
    setLocale(settings.language);
    const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
    const sound = new SoundEngine(settings), renderer = new Renderer(canvas, settings), keys = new Set();
    const pointer = { x: 600, y: 230, screenX: null, screenY: null, down: false };
    const bestValue = read('blackout.best', 0);
    const game = { world: { width: 1600, height: 900 }, viewport: { width: 1600, height: 900 }, state: 'ready', mode: 'operation', mission: null, pointer, touch: matchMedia('(pointer:coarse)').matches, enemies: [], bullets: [], particles: [], pickups: [], explosions: [], deathBursts: [], warnings: [], floaters: [], decals: [], props: [], treadMarks: [], shellMarks: [], wreckSmoke: [], cannonTracersEnabled: true, time: 0, visualTime: 0, shake: 0, wave: 1, score: 0, kills: 0, best: typeof bestValue === 'number' && Number.isFinite(bestValue) ? Math.max(0, bestValue) : 0, combo: 0, comboTimer: 0, spawnRemaining: 0, spawnTimer: 0, waveWait: -1, bannerTime: 0, hudTimer: 0, testRange: null, camera: { x: 0, y: 0, zoom: 1 }, map: mapForWave(1) };
    game.practice = false;
    const runtime = { $, canvas, arena, overlay, dialog, panels, settings, read, write, saveSettings: () => write('blackout.settings', settings), sound, renderer, keys, pointer, g: game, selectedMode: 'operation', startWave: null, pad: (n, length = 6) => String(Math.floor(n)).padStart(length, '0'), clock: value => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(Math.floor(value % 60)).padStart(2, '0')}`, t, upgrades: {}, choices: [], joystick: { x: 0, y: 0, id: null }, firePointer: null, gamePointer: null, lastTime: 0, settingsPaused: false, starting: false };
    function newPlayer() { return { x: game.world.width * .43, y: game.world.height * .52, vx: 0, vy: 0, angle: -Math.PI / 2, cannonAngle: -Math.PI / 2, bank: 0, pitch: 0, health: 100, maxHealth: 100, cooldown: 0, heat: 0, overheated: false, invulnerable: 0, shieldTime: 0, empTime: 0, empImmunity: 0, radioSeen: {}, radioQueue: [], radioCooldown: {}, rapidFireTime: 0, doubleCannonTime: 0, incendiaryTime: 0, minigunTime: 0, minigunSpin: 0, minigunCooldown: 0, minigunFiring: false, basicRockets: 0, basicRocketSide: -1, pickupTargets: [], dashTime: 0, dashCooldown: 0, flareCooldown: 0, lowHealthAlarm: false, missileAlarm: 0, rockets: 3, maxRockets: 3, rocketTimer: 0, rocketCooldown: 0, rocketSide: -1, muzzle: 0, cannonShotIndex: 0 }; }
    function readTestRange() { const enemy = $('test-enemy').value, validEnemy = Object.hasOwn(ENEMIES, enemy) || enemy === 'commander' ? enemy : 'tank', powerup = $('test-powerup').value; const number = (id, fallback, min, max) => clamp(Number($(`test-${id}`).value) || fallback, min, max); return { enemy: validEnemy, powerup: Object.hasOwn(POWERUPS, powerup) ? powerup : null, unlimited: Object.hasOwn(POWERUPS, powerup) && $('test-unlimited').checked, interval: number('interval', 1, .2, 5), maxActive: number('max-active', 3, 1, 20), health: number('health', 1, .25, 5), distance: number('distance', 350, 120, 700), upgrades: { damage: number('damage', 0, 0, 4), fireRate: number('fire-rate', 0, 0, 4), armor: number('armor', 0, 0, 4), engine: number('engine', 0, 0, 3), rockets: number('rockets', 0, 0, 3) } }; }
    function applyStartingUpgrades() { const p = game.player; p.maxHealth += 25 * (runtime.upgrades.armor || 0); p.health = p.maxHealth; p.maxRockets += runtime.upgrades.rockets || 0; p.rockets = p.maxRockets; }
    game.player = newPlayer();
    function resize() {
        const rect = arena.getBoundingClientRect(), old = { ...game.world }, oldViewport = { ...game.viewport };
        if (rect.width <= 0 || rect.height <= 0) return;
        game.touch = matchMedia('(pointer:coarse), (max-width:600px)').matches;
        game.viewport.width = clamp(rect.width * 1.3, 680, 1700);
        game.viewport.height = game.viewport.width * rect.height / rect.width;
        const missionWorld = game.mode === 'missions' && game.map.tiles;
        game.world.width = missionWorld ? MISSION_WORLD.width : game.testRange ? game.viewport.width * TEST_RANGE_SCREENS : WAVE_WORLD.width;
        game.world.height = missionWorld ? MISSION_WORLD.height : game.testRange ? game.viewport.height * TEST_RANGE_SCREENS : WAVE_WORLD.height;
        if (old.width && old.height) {
            for (const obj of [game.player, ...game.enemies, ...game.pickups, ...game.decals, ...game.props, ...game.treadMarks, ...game.shellMarks, ...game.bullets, ...game.particles, ...game.floaters, ...game.explosions, ...game.deathBursts, ...game.warnings, ...game.wreckSmoke]) {
                obj.x = obj.x / old.width * game.world.width; obj.y = obj.y / old.height * game.world.height;
            }
            pointer.x = pointer.x / old.width * game.world.width; pointer.y = pointer.y / old.height * game.world.height;
            if (pointer.screenX !== null) {
                pointer.screenX = pointer.screenX / oldViewport.width * game.viewport.width;
                pointer.screenY = pointer.screenY / oldViewport.height * game.viewport.height;
            }
        }
        renderer.resize(game.world, rect, game.map, game.viewport); runtime.refreshGeometry?.(); runtime.updateCamera(0, true);
    }
    function clearInput() { keys.clear(); pointer.down = false; runtime.gamePointer = null; runtime.firePointer = null; runtime.joystick = { x: 0, y: 0, id: null }; $('joystick-knob').style.transform = ''; }
    function updateStateText() { $('feed-status').textContent = t(`status.${game.state}`); $('mission-status').textContent = t(`mission.${game.state}`); }
    function setState(state, panel) { game.state = state; canvas.classList.toggle('game-over', state === 'over'); if (state === 'over') game.shake = 0; clearInput(); overlay.hidden = !panel; panels.forEach(id => $(id).hidden = id !== panel); $('pause').hidden = state !== 'playing'; $('touch-controls').hidden = state !== 'playing'; $('mission-objective').hidden = !game.mission || state !== 'playing'; $('bottom-hud').hidden = !['playing', 'ready'].includes(state); arena.classList.toggle('playing', state === 'playing'); sound.setActive(state === 'playing'); updateStateText(); if (state === 'ready' || state === 'over') sound.setMusicScene('menu'); }
    function focusPanel(id) { requestAnimationFrame(() => $(id).focus({ preventScroll: true })); }
    function announce(tag, title, note = '', duration = 2.5) { $('announcement-tag').textContent = tag; $('announcement-title').textContent = title; $('announcement-note').textContent = note; game.bannerTime = duration; $('announcement').classList.add('visible'); }
    function activateMenuMusic() { if (game.state === 'ready' || game.state === 'over') void sound.init(); }
    const checkpointKey = () => `blackout.wave-checkpoint.v1.${runtime.statisticsProfileId()}`;
    function readWaveCheckpoint() {
        const saved = read(checkpointKey(), null), snapshot = saved?.snapshot;
        return Number.isSafeInteger(saved?.wave) && saved.wave > 0 && ['easy', 'normal', 'hard'].includes(saved.difficulty) &&
            snapshot?.map && snapshot.plan && snapshot.player?.health > 0 && Array.isArray(snapshot.player.pickupTargets) && Array.isArray(snapshot.pickups) && snapshot.upgrades &&
            Number.isFinite(snapshot.score) && Number.isSafeInteger(snapshot.kills) && Number.isFinite(snapshot.time) && saved.statistics ? saved : null;
    }
    function saveWaveCheckpoint() {
        const snapshot = game.waveCheckpoint;
        const saved = {
            wave: game.wave, difficulty: settings.difficulty,
            snapshot: { ...snapshot, player: { ...snapshot.player, pickupTargets: snapshot.player.pickupTargets.map(item => snapshot.pickups.indexOf(item)) } },
            statistics: runtime.saveWaveStatistics()
        };
        if (!write(checkpointKey(), saved)) console.warn('Unable to save the Wave checkpoint');
    }
    function updateCheckpointMenu() {
        const waves = runtime.selectedMode === 'operation' && runtime.startWave === null;
        const saved = waves && runtime.statisticsProfileId() !== 'anonymous' ? readWaveCheckpoint() : null;
        $('start').textContent = t(saved ? 'intro.startBeginning' : 'intro.start');
        const button = $('start-checkpoint');
        button.hidden = button.disabled = !saved;
        button.textContent = saved
            ? `${t('intro.startCheckpoint')}\n${t('hud.wave')} ${runtime.pad(saved.wave, 2)}`
            : t('intro.startCheckpoint');
    }
    async function startCheckpoint() {
        if (game.state !== 'ready' || dialog.open || runtime.starting) return;
        runtime.starting = true;
        try {
            if (!await runtime.ensurePlayerIdentity()) return;
            const saved = readWaveCheckpoint();
            if (!saved) { updateCheckpointMenu(); return; }
            await sound.init();
            const { snapshot } = saved;
            snapshot.player.pickupTargets = snapshot.player.pickupTargets.map(index => snapshot.pickups[index]).filter(Boolean);
            if (!runtime.restoreWaveStatistics(saved.statistics)) {
                console.warn('Unable to resume statistics for the saved Wave checkpoint');
                write(checkpointKey(), null); updateCheckpointMenu(); return;
            }
            const previousMode = game.mode;
            Object.assign(game, { mode: 'operation', mission: null, testRange: null, practice: false, wave: saved.wave, waveCheckpoint: snapshot });
            settings.difficulty = saved.difficulty;
            const best = read('blackout.best', 0);
            game.best = Number.isFinite(best) ? Math.max(0, best) : 0;
            if (previousMode !== 'operation') resize();
            runtime.retryWave();
            setState('playing'); runtime.updateSettingsUI(); runtime.updateHud(); canvas.focus({ preventScroll: true });
        } finally { runtime.starting = false; }
    }
    async function retry() {
        if (game.state !== 'over' || dialog.open || runtime.starting) return;
        if (game.mode !== 'operation' || !game.waveCheckpoint) return start(game.mode);
        runtime.starting = true;
        try {
            await sound.init();
            runtime.retryWave();
            setState('playing'); runtime.updateHud(); canvas.focus({ preventScroll: true });
        } finally { runtime.starting = false; }
    }
    function confirmStartOver(wave) {
        const confirmation = $('start-over-dialog');
        $('start-over-message').textContent = t('intro.confirmStartBeginning', { wave });
        confirmation.returnValue = 'cancel';
        confirmation.showModal();
        return new Promise(resolve => confirmation.addEventListener('close', () => resolve(confirmation.returnValue === 'restart'), { once: true }));
    }
    async function start(mode = 'operation') {
        if (dialog.open || runtime.starting) return;
        if (mode === 'missions' && runtime.editorLoadError) return;
        const practice = mode === 'operation' && runtime.startWave !== null;
        runtime.starting = true;
        try {
            if (!await runtime.ensurePlayerIdentity()) return;
            if (mode === 'operation' && !practice) {
                const saved = readWaveCheckpoint();
                if (saved?.wave > 1 && !await confirmStartOver(saved.wave)) return;
            }
            $('mission-generation-error').hidden = true;
            await sound.init();
            const difficulty = settings.difficulty;
            const rankedMode = mode === 'operation' && !practice && !runtime.waveSkipEnabled;
            const runId = rankedMode ? await runtime.prepareStatisticsRun(difficulty) : undefined;
            if (rankedMode && settings.difficulty !== difficulty) {
                settings.difficulty = difficulty;
                runtime.saveSettings();
                runtime.updateSettingsUI();
            }
            runtime.endStatisticsRun();
            game.waveCheckpoint = null;
            const previousMode = game.mode; game.mode = mode; game.practice = practice; game.testRange = mode === 'test' ? readTestRange() : null; game.mission = null;
            if (game.testRange) game.map = testRangeMap(game.testRange.enemy);
            if (previousMode !== mode && mode !== 'missions') resize();
            const best = read(mode === 'missions' ? 'blackout.missions.best' : 'blackout.best', 0);
            game.best = typeof best === 'number' && Number.isFinite(best) ? Math.max(0, best) : 0;
            if (mode === 'missions') game.missionSeed = Math.floor(Math.random() * 4294967296);
            game.jetTraffic = { attacker: null, readyAt: 0 };
            game.jetWave = null;
            game.player = newPlayer(); if (game.testRange && game.map.environment.sea) { game.player.x = game.world.width * game.map.environment.landing[0]; game.player.y = game.world.height * game.map.environment.landing[1]; } runtime.upgrades = game.testRange ? { ...game.testRange.upgrades } : {}; applyStartingUpgrades(); for (const key of ['enemies', 'bullets', 'particles', 'pickups', 'explosions', 'deathBursts', 'warnings', 'floaters', 'decals', 'props', 'treadMarks', 'shellMarks', 'wreckSmoke']) game[key] = []; game.time = 0; game.wave = practice ? runtime.startWave - 1 : 0; game.score = 0; game.kills = 0; game.combo = 0; game.comboTimer = 0; game.shake = 0; game.waveWait = -1; game.specialBossPending = false; game.bossDefeated = false; pointer.x = game.player.x; pointer.y = game.player.y - 150; pointer.screenX = null; pointer.screenY = null; runtime.updateCamera(0, true); runtime.startStatisticsRun(runId); setState('playing'); if (game.testRange) { game.wave = 1; game.plan = wavePlan(1, settings.difficulty); game.spawnRemaining = 0; game.spawnTimer = 0; sustainUnlimitedPowerup(game); renderer.setMap(game.map); runtime.buildProps(); renderer.mapLabel = t(`map.${game.map.layout}`); $('sector-name').textContent = renderer.mapLabel; $('wave').innerHTML = 'TEST RANGE'; sound.setMusicScene('waves', game.map.tiles?.biome ?? game.map.layout, game.wave); } else runtime.nextWave(); runtime.updateHud(); canvas.focus({ preventScroll: true });
            if (runId === null) runtime.announce(t('statistics.title'), t('statistics.unranked'), '', 6);
            if (game.testRange?.powerup && !game.testRange.unlimited) game.pickups.push({ type: game.testRange.powerup, x: clamp(game.player.x + 60, 40, game.world.width - 40), y: game.player.y, life: 25 });
        } finally { runtime.starting = false; }
    }
    function applyLanguage() { setLocale(settings.language); document.documentElement.lang = settings.language; document.querySelectorAll('[data-i18n]').forEach(element => { element.innerHTML = t(element.dataset.i18n); }); document.querySelectorAll('[data-i18n-aria]').forEach(element => element.setAttribute('aria-label', t(element.dataset.i18nAria))); document.querySelectorAll('[data-difficulty]').forEach(button => { button.textContent = t(`difficulty.${button.dataset.difficulty}`); }); $('language').value = settings.language; $('language').setAttribute('aria-label', t('nav.language')); $('settings-open').setAttribute('aria-label', t('settings.label')); $('settings-open').title = t('settings.label'); $('fullscreen').setAttribute('aria-label', t('settings.fullscreen')); $('fullscreen').title = t('settings.fullscreen'); $('fullscreen-exit').textContent = t('frame.exit'); $('sound-toggle').title = `${t(settings.muted ? 'nav.soundOn' : 'nav.soundOff')} (M)`; renderer.mapLabel = game.mission?.name ?? t(game.mode === 'missions' ? 'sortie.bridge' : `map.${game.map.layout}`); $('sector-name').textContent = renderer.mapLabel; updateStateText(); runtime.updateSettingsUI(); runtime.updateHud(); }
    function initialize() {
        for (const type of Object.keys(POWERUPS)) {
            const option = document.createElement('option');
            option.value = type; option.dataset.i18n = `powerup.${type}`; option.textContent = t(`powerup.${type}`);
            $('test-powerup').append(option);
        }
        const params = new URLSearchParams(location.search);
        if (params.has('wave')) {
            const value = params.get('wave'), wave = Number(value);
            if (/^[1-9]\d*$/.test(value) && Number.isSafeInteger(wave)) runtime.startWave = wave;
            else console.warn('Invalid wave URL parameter: use a positive safe integer.', value);
        }
        if (params.get('mode') === 'missions') runtime.selectedMode = 'missions';
        if (params.get('mission') === 'editor') {
            runtime.selectedMode = 'missions';
            try {
                const blueprint = sessionStorage.getItem(MISSION_EDITOR_PLAY_KEY);
                if (!blueprint) throw new MissionBlueprintError('No editor mission was supplied.');
                runtime.editorBlueprint = validateMissionBlueprint(JSON.parse(blueprint));
            } catch (error) { console.error('Unable to load editor mission', error); runtime.editorLoadError = true; }
        }
        new ResizeObserver(resize).observe(arena); resize(); applyLanguage(); requestAnimationFrame(runtime.frame);
    }
    return Object.assign(runtime, { newPlayer, readTestRange, applyStartingUpgrades, resize, clearInput, updateStateText, setState, focusPanel, announce, activateMenuMusic, start, retry, readWaveCheckpoint, saveWaveCheckpoint, updateCheckpointMenu, startCheckpoint, applyLanguage, initialize });
}
