import { wavePlan } from '../core.js';

export const MISSION_ZERO_KEY = 'blackout.missionZero';
const COLUMNS = 12, ROWS = 72, TILE = 400;
const INTRO_DELAY = 2.4, SETTLE_TIME = 3.6, PROMISE_HOLD = 1.6, EXIT_DELAY = 2.6;

export function createTutorialMap() {
  const seed = 67;
  const cells = Array.from({ length: COLUMNS * ROWS }, (_, index) => {
    const column = index % COLUMNS, row = Math.floor(index / COLUMNS);
    const gap = row >= 27 && row <= 33;
    const edge = column <= 1 || column >= COLUMNS - 2 || (gap && (column <= 3 || column >= COLUMNS - 4));
    const bed = column >= 5 && column <= 6;
    const cellSeed = (seed ^ Math.imul(index + 1, 0x85ebca6b)) >>> 0;
    return {
      kind: edge ? 'scrub' : 'road', mask: 0,
      material: edge ? 'gravel' : bed ? 'mud' : row % 5 === 0 ? 'soil' : 'dryGrass',
      variant: column % 4, surfaceRotation: row % 4, seed: cellSeed
    };
  });
  return {
    layout: 'desert', seed, colors: ['#d3b77d', '#a88f62', '#756648'], accent: '#f2d59a',
    world: { width: COLUMNS * TILE, height: ROWS * TILE },
    tiles: { biome: 'desert', columns: COLUMNS, rows: ROWS, cells },
    environment: {
      time: 'dawn', weather: { type: 'dust', intensity: .18, wind: [18, -6] },
      density: { rocks: .55, vegetation: .28, craters: .3, props: .45 },
      landing: [.5, .955],
      compounds: [[.78, .07, .62]],
      rivers: [], lakes: [],
      roads: [{
        pts: [[.5, 1.04], [.5, .86], [.48, .7], [.52, .54], [.47, .4], [.53, .26], [.5, .12], [.5, -.04]],
        curve: false, width: 168, shoulder: 230, surface: '#6d5b42', edge: '#8d7352', centre: false, surfaceType: 'dirt'
      }]
    }
  };
}

export function createTutorial(runtime) {
  const { g, renderer, sound, $, t, read, write } = runtime;
  const point = (x, y) => ({ x: x * g.world.width, y: y * g.world.height });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const completed = () => read(MISSION_ZERO_KEY, false) === true;

  function fresh(restart = false) {
    return {
      stage: 'liftoff', objectiveKey: 'tutorial.objective.liftoff', lineKey: restart ? 'tutorial.selin.restart' : null,
      introAt: restart ? 0 : INTRO_DELAY, settlingUntil: restart ? 0 : INTRO_DELAY + SETTLE_TIME,
      moved: false, drifted: false, spawned: false, dashed: false,
      hold: 0, pointerHold: false, exitAt: 0, restarting: false
    };
  }

  function paintRadio() {
    const tutorial = g.tutorial;
    if (!tutorial || g.mode !== 'tutorial') return;
    $('selin-tag').textContent = t('tutorial.selin.tag');
    const line = tutorial.lineKey ? t(tutorial.lineKey) : '';
    if ($('selin-line').textContent !== line) $('selin-line').textContent = line;
    $('selin-radio').classList.toggle('settling', tutorial.lineKey ? g.time < tutorial.settlingUntil : g.time < tutorial.introAt);
    const promise = tutorial.stage === 'promise';
    $('selin-answer').hidden = !promise;
    if (promise) $('selin-answer').textContent = t('tutorial.answer');
  }

  function setLine(key, settle = false) {
    const tutorial = g.tutorial;
    tutorial.lineKey = key;
    if (settle) tutorial.settlingUntil = g.time + SETTLE_TIME;
    paintRadio();
  }

  function showObjective(key) {
    g.tutorial.objectiveKey = key;
    runtime.updateHud();
  }

  function placeEnemy(type, x, y, extra = {}) {
    const enemy = runtime.spawnEnemy(type);
    if (!enemy) return null;
    Object.assign(enemy, { x, y, vx: 0, vy: 0, angle: Math.PI / 2, turret: Math.PI / 2, smokeScreen: false, ...extra });
    if (extra.health) enemy.maxHealth = extra.health;
    return enemy;
  }

  function enter(stage, objective, line) {
    const tutorial = g.tutorial;
    tutorial.stage = stage;
    tutorial.spawned = false;
    tutorial.dashed = false;
    showObjective(objective);
    setLine(line);
  }

  function resetStrip(restart = false) {
    for (const key of ['enemies', 'bullets', 'pickups', 'explosions', 'deathBursts', 'warnings', 'floaters', 'decals', 'wreckSmoke']) g[key] = [];
    g.particles = g.particles.filter(particle => !particle.smoke);
    g.spawnRemaining = 0; g.waveWait = -1; g.shake = 0;
    const pad = point(.5, .955);
    Object.assign(g.player, pad, {
      vx: 0, vy: 0, angle: -Math.PI / 2, cannonAngle: -Math.PI / 2, bank: 0, pitch: 0,
      health: g.player.maxHealth, heat: 0, overheated: false, invulnerable: 1.4,
      rockets: 3, rocketTimer: 0, rocketCooldown: 0, dashTime: 0, dashCooldown: 0,
      basicRockets: 0, pickupTargets: []
    });
    g.pointer.x = pad.x; g.pointer.y = pad.y - 180; g.pointer.screenX = g.pointer.screenY = null;
    g.tutorial = fresh(restart);
    runtime.updateCamera(0, true);
    paintRadio();
    runtime.updateHud();
  }

  function beginTutorial() {
    g.map = createTutorialMap();
    g.plan = { ...wavePlan(1, 'easy'), boss: false, specialBoss: false, count: 0, damage: .55, scoreMultiplier: 1 };
    g.spawnRemaining = 0; g.spawnTimer = 0; g.waveWait = -1; g.wave = 0; g.kills = 0; g.score = 0;
    runtime.resize();
    resetStrip(false);
    renderer.setMap(g.map);
    runtime.buildProps();
    renderer.mapLabel = t('tutorial.sector');
    $('sector-name').textContent = renderer.mapLabel;
    runtime.setState('playing');
    sound.play('wave');
    sound.setMusicScene('waves', 'desert', 1);
  }

  function restartTutorial() {
    if (g.mode !== 'tutorial' || !g.tutorial || g.tutorial.restarting || g.tutorial.stage === 'done') return;
    g.tutorial.restarting = true;
    resetStrip(true);
    g.tutorial.restarting = false;
  }

  function finishTutorial() {
    write(MISSION_ZERO_KEY, true);
    g.tutorial = null;
    g.mode = runtime.selectedMode === 'missions' ? 'missions' : 'operation';
    runtime.setState('ready', 'intro-panel');
    runtime.updateTutorialMenu();
    runtime.applyLanguage();
  }

  function spawnGroup(flag, spawns) {
    const enemies = spawns.map(spawn => placeEnemy(...spawn));
    if (enemies.every(Boolean)) return true;
    g.enemies = g.enemies.filter(enemy => !enemy[flag] && !enemies.includes(enemy));
    return false;
  }

  function spawnTargets() {
    const origin = point(.5, .74);
    return spawnGroup('tutorialDummy', [-210, -70, 70, 210].map(offset => ['tank', origin.x + offset, origin.y, { health: 8, tutorialDummy: true }]));
  }

  function spawnWrecks() {
    const origin = point(.5, .58);
    g.player.rockets = 1; g.player.rocketTimer = 0;
    return spawnGroup('tutorialWreck', [-120, 120].map(offset => ['tank', origin.x + offset, origin.y, { health: 12, tutorialWreck: true }]));
  }

  function spawnRelay() {
    const tank = point(.42, .11), drone = point(.58, .07);
    return spawnGroup('tutorialRelay', [
      ['tank', tank.x, tank.y, { health: 28, tutorialRelay: true }],
      ['drone', drone.x, drone.y, { health: 16, tutorialRelay: true }]
    ]);
  }

  function alive(flag) {
    return g.enemies.some(enemy => enemy[flag] && enemy.health > 0);
  }

  function updateTutorial(dt) {
    const tutorial = g.tutorial;
    if (g.mode !== 'tutorial' || !tutorial || g.state !== 'playing' || tutorial.restarting) return;
    if (!tutorial.lineKey && g.time >= tutorial.introAt) setLine('tutorial.selin.intro', true);
    if (tutorial.stage === 'done') {
      if (g.time >= tutorial.exitAt) finishTutorial();
      return;
    }
    const pad = point(.5, .955), speed = Math.hypot(g.player.vx, g.player.vy);
    if (tutorial.stage === 'liftoff') {
      const stick = inputMoving();
      if (stick) tutorial.moved = true;
      if (tutorial.moved && !stick && speed > 36) tutorial.drifted = true;
      if (tutorial.moved && tutorial.lineKey === 'tutorial.selin.intro') setLine('tutorial.selin.liftoff');
      if (tutorial.drifted && g.player.y < pad.y - 900) enter('targets', 'tutorial.objective.targets', 'tutorial.selin.targets');
    } else if (tutorial.stage === 'targets') {
      if (!tutorial.spawned) tutorial.spawned = spawnTargets();
      else if (!alive('tutorialDummy')) enter('rockets', 'tutorial.objective.rockets', 'tutorial.selin.rockets');
    } else if (tutorial.stage === 'rockets') {
      if (!tutorial.spawned) tutorial.spawned = spawnWrecks();
      else if (!alive('tutorialWreck')) enter('dash', 'tutorial.objective.dash', 'tutorial.selin.dash');
    } else if (tutorial.stage === 'dash') {
      const gap = point(.5, .42);
      if (g.player.dashTime > 0 && distance(g.player, gap) < 760) tutorial.dashed = true;
      if (tutorial.dashed) enter('supply', 'tutorial.objective.supply', 'tutorial.selin.supply');
    } else if (tutorial.stage === 'supply') {
      if (!tutorial.spawned) {
        g.player.health = Math.min(g.player.health, g.player.maxHealth - 30);
        const drop = point(.5, .26);
        g.pickups.push({ type: 'repair', x: drop.x, y: drop.y, life: 1e6, tutorialSupply: true });
        tutorial.spawned = true;
        runtime.updateHud();
      } else if (!g.pickups.some(item => item.tutorialSupply)) enter('relay', 'tutorial.objective.relay', 'tutorial.selin.relay');
    } else if (tutorial.stage === 'relay') {
      const relay = point(.5, .1);
      if (!tutorial.spawned && distance(g.player, relay) < 1200) tutorial.spawned = spawnRelay();
      else if (tutorial.spawned && !alive('tutorialRelay')) {
        tutorial.stage = 'promise';
        tutorial.hold = 0;
        showObjective('tutorial.objective.promise');
        setLine('tutorial.selin.promise');
      }
    } else if (tutorial.stage === 'promise') {
      const holding = tutorial.pointerHold || runtime.keys.has('Enter');
      tutorial.hold = holding ? tutorial.hold + dt : 0;
      if (tutorial.hold >= PROMISE_HOLD) {
        tutorial.stage = 'done';
        tutorial.exitAt = g.time + EXIT_DELAY;
        tutorial.pointerHold = false;
        showObjective('tutorial.objective.done');
        setLine('tutorial.selin.done');
      }
    }
    paintRadio();
  }

  function inputMoving() {
    const keys = runtime.keys, stick = runtime.joystick;
    return keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyS') || keys.has('KeyD') ||
      keys.has('ArrowUp') || keys.has('ArrowLeft') || keys.has('ArrowDown') || keys.has('ArrowRight') ||
      Math.hypot(stick?.x || 0, stick?.y || 0) > .05;
  }

  function updateTutorialMenu() {
    const done = completed(), start = $('cold-start'), skip = $('tutorial-skip');
    if (!start || !skip) return;
    start.hidden = false;
    start.className = done ? 'text-button' : 'primary-button';
    start.textContent = t(done ? 'tutorial.replay' : 'tutorial.start');
    skip.hidden = done;
  }

  function skipTutorial() {
    write(MISSION_ZERO_KEY, true);
    updateTutorialMenu();
  }

  const answer = $('selin-answer');
  const hold = down => { if (g.tutorial) g.tutorial.pointerHold = down; };
  answer?.addEventListener('pointerdown', event => { event.preventDefault(); hold(true); });
  window.addEventListener('pointerup', () => hold(false));
  window.addEventListener('pointercancel', () => hold(false));
  $('cold-start')?.addEventListener('click', () => runtime.start('tutorial'));
  $('tutorial-skip')?.addEventListener('click', skipTutorial);

  return { beginTutorial, restartTutorial, updateTutorial, updateTutorialMenu, paintRadio, createTutorialMap };
}
