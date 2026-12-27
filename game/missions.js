import { wavePlan, seededRandom, earlyJetEncounter, regionalBoss, OTRERA } from '../core.js';
import { generateMissionMap, MissionMapError, MISSION_WORLD } from './mission-map.js';
import { createMissionBlueprint, MissionBlueprintError, MISSION_ENEMY_TYPES } from './mission-blueprint.js';

export function createMissions(runtime) {
  const { g, settings, renderer, sound, $, t, pad } = runtime;
  const position = point => ({ x: point[0] * g.world.width, y: point[1] * g.world.height });

  function beginMission() {
    const number = g.wave + 1, custom = number === 1 ? runtime.editorBlueprint : null;
    const seed = custom?.seed ?? (g.missionSeed + Math.imul(number, 0x9e3779b9)) >>> 0;
    const blueprint = custom ?? createMissionBlueprint(seed, number);
    let map;
    try { map = generateMissionMap(seed, number, custom); }
    catch (error) {
      if (!(error instanceof MissionMapError) && !(error instanceof MissionBlueprintError)) throw error;
      console.error('Unable to generate mission map', error);
      g.mission = null; g.spawnRemaining = 0; g.enemies = []; g.bullets = []; g.warnings = [];
      runtime.setState('ready', 'intro-panel');
      $('mission-generation-error').textContent = custom ? t('sortie.editorError') : t('sortie.generationError', { seed });
      $('mission-generation-error').hidden = false;
      runtime.updateHud(); runtime.focusPanel('start');
      return;
    }
    const spawnTypes = blueprint.enemyCounts ? MISSION_ENEMY_TYPES.flatMap(type => Array(blueprint.enemyCounts[type]).fill(type)) : null;
    if (spawnTypes) {
      const random = seededRandom(seed ^ 0xa54ff53a);
      for (let i = spawnTypes.length - 1; i > 0; i--) {
        const next = Math.floor(random() * (i + 1));
        [spawnTypes[i], spawnTypes[next]] = [spawnTypes[next], spawnTypes[i]];
      }
    }
    g.wave = number;
    g.plan = { ...wavePlan(number, settings.difficulty), boss: false, specialBoss: false };
    if ((map.tiles?.biome ?? map.layout) === 'forest') g.plan.count = Math.round(g.plan.count * .75);
    g.plan.count = spawnTypes?.length ?? blueprint.defenders ?? g.plan.count;
    if (spawnTypes) g.jetWave = null;
    else runtime.prepareJetWave(seededRandom(seed ^ 0xbb67ae85));
    if (!spawnTypes) {
      g.plan.surpriseJet = earlyJetEncounter(number, g.plan.count, seededRandom(seed ^ 0x3c6ef372), map.tiles?.biome ?? map.layout);
      if (g.plan.surpriseJet) g.plan.count++;
    }
    g.spawnRemaining = g.plan.count; g.spawnIndex = 0; g.spawnTimer = 2.4; g.waveWait = -1; g.specialBossPending = false;
    const objectives = blueprint.objectives.map(objective => !custom && objective.type === 'boss' && objective.enemy === 'boss'
      ? { ...objective, enemy: regionalBoss(map) } : objective);
    g.mission = { seed, name: custom ? blueprint.name : null, objectives, objectiveIndex: -1, spawnTypes, random: seededRandom(seed ^ 0x51ed270b) };
    if (objectives.at(-1).enemy === 'otrera') g.mission.otreraArrival = g.kills + Math.ceil(g.plan.count * OTRERA.arrivalFraction);
    g.map = map; g.decals = []; g.treadMarks = []; g.shellMarks = []; g.wreckSmoke = []; g.pickups = [];
    advanceObjective();
    g.particles = g.particles.filter(particle => !particle.smoke);
    renderer.mapLabel = g.mission.name ?? t('sortie.bridge');
    if (g.world.width !== MISSION_WORLD.width || g.world.height !== MISSION_WORLD.height) runtime.resize();
    else renderer.setMap(map);
    runtime.buildProps();
    Object.assign(g.player, position(map.landmarks.insertion), { vx: 0, vy: 0, invulnerable: 2 });
    g.pointer.x = g.player.x + 150; g.pointer.y = g.player.y;
    g.pointer.screenX = g.pointer.screenY = null;
    runtime.updateCamera(0, true);
    $('sector-name').textContent = renderer.mapLabel;
    runtime.startStatisticsWave();
    runtime.announce(t('sortie.label'), g.mission.name ?? t('sortie.title', { number: pad(number, 2) }), t('sortie.brief', { seconds: blueprint.objectives[1].seconds }), 4);
    sound.play('wave'); sound.setMusicScene('waves',map.tiles?.biome??map.layout,g.wave);
  }

  function missionSpawnPoint(radius, airborne = false, helicopter = false) {
    const p = g.player, { width: W, height: H } = g.world;
    const riverX = g.map.landmarks.bridge[0] * W, bounds = runtime.enemySpawnBounds(radius);
    const candidates = g.map.spawnPoints.map(position);
    for (let i = 0; i < 8; i++) {
      const x = bounds.left + (bounds.right - bounds.left) * (i + g.mission.random()) / 8;
      const y = bounds.top + (bounds.bottom - bounds.top) * (i + g.mission.random()) / 8;
      candidates.push({ x, y: bounds.top }, { x, y: bounds.bottom }, { x: bounds.left, y }, { x: bounds.right, y });
    }
    const points = candidates.filter(point =>
      point.x > radius + 24 && point.x < W - radius - 24 && point.y > radius + 24 && point.y < H - radius - 24 &&
      (point.x <= bounds.left || point.x >= bounds.right || point.y <= bounds.top || point.y >= bounds.bottom) &&
      Math.hypot(point.x - p.x, point.y - p.y) >= 360 &&
      (helicopter || (!g.geometry.inWater(point.x, point.y, radius) && !g.geometry.inBuilding(point.x, point.y, radius + 22))) &&
      (airborne || !g.geometry.treeAt(point.x, point.y, radius * .5)) &&
      !g.enemies.some(enemy => enemy.health > 0 && Math.hypot(point.x - enemy.x, point.y - enemy.y) < radius + enemy.radius + 24));
    if (!points.length) return null;
    // Prefer the player's bank; this avoids sending an entire force through one crossing.
    const cost = point => Math.abs(Math.hypot(point.x - p.x, point.y - p.y) - 650) +
      ((point.x - riverX) * (p.x - riverX) < 0 ? 1200 : 0);
    points.sort((a, b) => cost(a) - cost(b));
    return points[Math.floor(g.mission.random() * Math.min(3, points.length))];
  }

  function advanceObjective() {
    const mission = g.mission, objective = mission.objectives[++mission.objectiveIndex];
    mission.stage = objective?.type ?? 'complete';
    mission.target = objective?.target ? g.map.landmarks[objective.target] : null;
    mission.radius = objective?.radius ?? 185;
    mission.hold = 0; mission.holdDuration = objective?.seconds ?? 0; mission.bossSpawned = false;
    if (mission.stage === 'hold')
      runtime.announce(t('sortie.label'), t('sortie.cross'), t('sortie.secure', { seconds: mission.holdDuration }), 3.5);
  }

  function updateMission(dt, areaCleared) {
    const mission = g.mission;
    let objective = mission.objectives[mission.objectiveIndex];
    if (!objective) return;
    if (objective.type === 'clear') {
      const otreraDue = mission.otreraArrival !== undefined && g.kills >= mission.otreraArrival;
      if (!areaCleared && !otreraDue) return;
      advanceObjective();
      if (mission.otreraArrival === undefined) return;
      objective = mission.objectives[mission.objectiveIndex];
    }
    if (objective.type === 'boss') {
      if (!mission.bossSpawned) {
        const boss = runtime.spawnEnemy(objective.enemy);
        if (!boss) return;
        mission.bossSpawned = true;
        if (objective.enemy !== 'otrera') g.bullets = g.bullets.filter(bullet => bullet.friendly);
        sound.play('alert'); sound.setMusicScene('boss');
        const otrera = objective.enemy === 'otrera';
        runtime.announce(t(otrera ? 'wave.otreraTag' : 'wave.bossTag'),
          t(otrera ? 'wave.otreraTitle' : objective.enemy === 'commander' ? 'wave.commanderTitle' : 'wave.bossTitle'), missionObjective(), 4);
      } else if (areaCleared) advanceObjective();
      return;
    }
    const target = position(mission.target), inZone = Math.hypot(g.player.x - target.x, g.player.y - target.y) <= objective.radius;
    if (objective.type === 'reach') {
      if (inZone) advanceObjective();
    } else {
      if (inZone) mission.hold = Math.min(objective.seconds, mission.hold + dt);
      if (mission.hold >= objective.seconds) advanceObjective();
    }
  }

  function missionObjective() {
    const mission = g.mission;
    if (mission.stage === 'reach') return t('sortie.reach');
    if (mission.stage === 'hold') return t('sortie.secure', { seconds: Math.max(0, Math.ceil(mission.holdDuration - mission.hold)) });
    if (mission.stage === 'clear') return t('sortie.clear');
    if (mission.stage === 'boss') return t(mission.objectives[mission.objectiveIndex].enemy === 'otrera' ? 'sortie.otrera' : 'sortie.boss');
    return t('sortie.complete');
  }

  return { beginMission, missionSpawnPoint, updateMission, missionObjective };
}
