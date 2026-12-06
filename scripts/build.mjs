import { readFile, writeFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { buildSounds } from './build-sounds.mjs';
import { BIOMES } from '../biomes/index.js';

// Small, dependency-free packager for the ordered source modules.
// The checked-in output also works over file:// and on GitHub Pages.
const root = new URL('../', import.meta.url);
const { version } = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const gitRevision = spawnSync('git', ['rev-parse', '--short=7', 'HEAD'], { cwd: fileURLToPath(root), encoding: 'utf8' });
const revision = gitRevision.status === 0 ? gitRevision.stdout.trim() : 'unversioned';
if (gitRevision.status !== 0) console.warn('Git revision unavailable; marking this build as unversioned.', gitRevision.error?.message ?? gitRevision.stderr.trim());
await writeFile(new URL('version-data.js', root), `// Generated from package.json and Git by scripts/build.mjs. Do not edit.\nexport const GAME_VERSION = ${JSON.stringify(version)};\nexport const GAME_REVISION = ${JSON.stringify(revision)};\n`);
// Check here if we have a tag in the repo with the current version
const gitTag = spawnSync('git', ['describe', '--tags', '--exact-match'], { cwd: fileURLToPath(root), encoding: 'utf8' });
const isTagged = gitTag.status === 0 && gitTag.stdout.trim() === `v${version}`;
if (!isTagged) console.warn('Current commit is not tagged with the current version.');

// Create the tag if it doesn't exist
if (!isTagged) {
  const createTag = spawnSync('git', ['tag', `v${version}`], { cwd: fileURLToPath(root), encoding: 'utf8' });
  if (createTag.status !== 0) console.warn('Failed to create git tag for the current version.', createTag.error?.message ?? createTag.stderr.trim());
}


await buildSounds(root);
const musicTracks = JSON.parse(await readFile(new URL('audio/music/tracks.json', root), 'utf8'));
if (!musicTracks || typeof musicTracks !== 'object' || Array.isArray(musicTracks) ||
  !musicTracks.biomes || typeof musicTracks.biomes !== 'object' || Array.isArray(musicTracks.biomes) ||
  Object.keys(musicTracks).some(key => !['menu', 'waves', 'boss', 'biomes'].includes(key)) ||
  Object.keys(musicTracks.biomes).some(biome => !Object.hasOwn(BIOMES, biome)))
  throw new Error('Invalid music track configuration');
async function musicPathAvailable(name, path, optional = false) {
  if (typeof path !== 'string' || !path.trim() || path !== path.trim() || /[\\:?#]/.test(path) ||
    path.split('/').some(part => !part || part === '.' || part === '..'))
    throw new Error(`Invalid music path for ${name}`);
  try {
    if (!(await stat(new URL(path, root))).isFile()) throw new Error(`Music path is not a file: ${path}`);
  } catch (error) {
    if (!optional || error.code !== 'ENOENT') throw error;
    console.warn(`Skipping missing biome music: ${path}`);
    return false;
  }
  return true;
}
for (const scene of ['menu', 'waves', 'boss']) await musicPathAvailable(scene, musicTracks[scene]);
const availableMusicTracks = { ...musicTracks, biomes: {} };
for (const biome of Object.keys(BIOMES)) {
  if (!Object.hasOwn(musicTracks.biomes, biome)) throw new Error(`Missing music configuration for biome: ${biome}`);
  const configured = musicTracks.biomes[biome];
  if (configured === null) { availableMusicTracks.biomes[biome] = []; continue; }
  const paths = Array.isArray(configured) ? configured : [configured];
  if (!paths.length || paths.length > 3) throw new Error(`Expected one to three music tracks for ${biome}`);
  availableMusicTracks.biomes[biome] = [];
  for (const path of paths) {
    if (await musicPathAvailable(biome, path, true)) availableMusicTracks.biomes[biome].push(path);
  }
}
await writeFile(new URL('audio/music/track-data.js', root), `// Generated from audio/music/tracks.json by scripts/build.mjs. Do not edit.\nexport const MUSIC_TRACKS = ${JSON.stringify(availableMusicTracks, null, 2)};\n`);
const badgeMapping = JSON.parse(await readFile(new URL('assets/badges/badge_mapping.json', root), 'utf8'));
const badgeRules = JSON.parse(await readFile(new URL('server/badge-rules.json', root), 'utf8'));
const lambdaSource = await readFile(new URL('server/lambda.py', root), 'utf8');
const embeddedBadgeRules = lambdaSource.match(/^BADGE_RULES = (\[[\s\S]*?^\])/m)?.[1];
if (!embeddedBadgeRules || JSON.stringify(JSON.parse(embeddedBadgeRules)) !== JSON.stringify(badgeRules))
  throw new Error('Lambda BADGE_RULES must match server/badge-rules.json');
const badgeIds = new Set();
for (const rule of badgeRules) {
  if (!Object.hasOwn(badgeMapping, rule.id) || badgeIds.has(rule.id) ||
    !['barrelsDestroyed', 'cratesDestroyed', 'lowHealthWaves', 'damageFreeWaves', 'bestCannonStreak', 'bestRocketStreak'].includes(rule.metric) ||
    !Number.isSafeInteger(rule.threshold) || rule.threshold < 1) throw new Error(`Invalid badge rule: ${rule.id}`);
  badgeIds.add(rule.id);
}
await writeFile(new URL('badge-data.js', root), `// Generated from badge mapping and server rules by scripts/build.mjs. Do not edit.\nexport const BADGE_MAPPING = ${JSON.stringify(badgeMapping, null, 2)};\nexport const BADGE_RULES = ${JSON.stringify(badgeRules, null, 2)};\n`);
const csv = (await readFile(new URL('enemies.csv', root), 'utf8')).trim().split(/\r?\n/);
const columns = csv.shift().split(',');
const expected = 'type,health,healthPerWave,speed,speedMultiplier,points,radius,scale,stopDistance,contactDamage,spawnWave,spawnModulo,spawnRemainder,projectileDamage,projectileSpeed,projectileSpeedPerWave,projectileSpeedCap,projectileLife,fireInterval,fireWaveReduction,fireWaveReductionCap,fireRandom,initialCooldown,initialRandom,spread,shotCount,explosionRadius,warningDelay,warningSpread,burstInterval,rocketTurn,rocketAcceleration,rocketMaxSpeed,easyInterval,normalInterval,hardInterval,speedPerWave,speedWaveCap,strafeSpeed,turnRate,turretRate,deathExplosion';
if (columns.join(',') !== expected) throw new Error('Invalid enemies.csv header');
const required = ['tank', 'drone', 'artillery', 'kamikaze', 'aa', 'rocketCarrier', 'rocketCarrierHeavy', 'rocketSemi', 'boss', 'warpig', 'frmFighter'];
const enemies = {};
for (const line of csv) {
  const cells = line.split(',');
  if (cells.length !== columns.length) throw new Error(`Invalid enemy row: ${line}`);
  const [type, ...values] = cells;
  if (!required.includes(type) || enemies[type]) throw new Error(`Invalid or duplicate enemy type: ${type}`);
  const stats = {};
  for (let i = 1; i < columns.length; i++) {
    const value = Number(values[i - 1]);
    if (values[i - 1].trim() === '' || !Number.isFinite(value) || value < 0) throw new Error(`Invalid ${columns[i]} for ${type}`);
    stats[columns[i]] = value;
  }
  if (!stats.health || !stats.radius || !stats.scale || !stats.speedMultiplier || !Number.isInteger(stats.shotCount) || stats.shotCount < 1 ||
    !Number.isInteger(stats.spawnWave) || !Number.isInteger(stats.spawnModulo) || !Number.isInteger(stats.spawnRemainder) ||
    (stats.spawnModulo && stats.spawnRemainder >= stats.spawnModulo)) throw new Error(`Invalid enemy configuration for ${type}`);
  enemies[type] = stats;
}
if (required.some(type => !enemies[type])) throw new Error('Missing enemy type in enemies.csv');
if (!enemies.aa.warningDelay || !enemies.aa.explosionRadius || !enemies.aa.burstInterval ||
  !enemies.kamikaze.explosionRadius ||
  !enemies.rocketSemi.projectileLife || !enemies.rocketSemi.rocketMaxSpeed ||
  !enemies.rocketSemi.easyInterval || !enemies.rocketSemi.normalInterval || !enemies.rocketSemi.hardInterval)
  throw new Error('Invalid special enemy configuration');
for (const [type, rackCount] of [['rocketCarrier', 1], ['rocketCarrierHeavy', 2]]) {
  const stats = enemies[type];
  if (!stats.projectileSpeed || !stats.projectileLife || !stats.burstInterval || stats.shotCount !== 5 * rackCount)
    throw new Error(`Invalid rocket carrier configuration for ${type}`);
}
for (const type of ['warpig', 'frmFighter']) {
  const stats = enemies[type];
  if (!stats.speed || !stats.turnRate || !stats.fireInterval || !stats.projectileSpeed ||
    !stats.projectileLife || !stats.rocketTurn || !stats.rocketAcceleration || !stats.rocketMaxSpeed ||
    (type === 'frmFighter' && !stats.burstInterval)) throw new Error(`Invalid jet configuration for ${type}`);
}
const levelCsv = (await readFile(new URL('levels.csv', root), 'utf8')).trim().split(/\r?\n/);
const levelColumns = levelCsv.shift().split(',');
const expectedLevelColumns = 'name,layout,seed,color1,color2,color3,accent,time,weather,enemyCount,spawnInterval,spawnBatch,maxActive';
if (levelColumns.join(',') !== expectedLevelColumns) throw new Error('Invalid levels.csv header');
const layouts = new Set(['desert', 'valley', 'canyon']), times = new Set(['day', 'dawn', 'dusk', 'night']), weathers = new Set(['none', 'dust', 'fog', 'rain']), levels = [];
for (const line of levelCsv) {
  const cells = line.split(',');
  if (cells.length !== levelColumns.length) throw new Error(`Invalid level row: ${line}`);
  const [name, layout, seed, c1, c2, c3, accent, time, weather, ...pacing] = cells;
  const colors = [c1, c2, c3, accent];
  if (!name || !layouts.has(layout) || !colors.every(color => /^#[\da-f]{6}$/i.test(color)) || !Number.isInteger(Number(seed)) || Number(seed) < 0 || (time && !times.has(time)) || (weather && !weathers.has(weather)))
    throw new Error(`Invalid level row: ${line}`);
  const environment = {};
  if (time) environment.time = time;
  if (weather) environment.weather = { type: weather, intensity: weather === 'none' ? 0 : .7 };
  let reinforcements;
  if (pacing.some(value => value.trim() !== '')) {
    const [count, interval, batchSize, maxActive] = pacing.map(Number);
    if (pacing.some(value => value.trim() === '') || !Number.isInteger(count) || count < 0 || count > 2000 ||
      !Number.isFinite(interval) || interval <= 0 || !Number.isInteger(batchSize) || batchSize < 1 ||
      !Number.isInteger(maxActive) || maxActive < 1 || maxActive > 64 || batchSize > maxActive)
      throw new Error(`Invalid Wave pacing: ${line}`);
    reinforcements = { count, interval, batchSize, maxActive };
  }
  levels.push({ name, layout, seed: Number(seed), colors: colors.slice(0, 3), accent, ...(Object.keys(environment).length ? { environment } : {}), ...(reinforcements ? { reinforcements } : {}) });
}

// Assert required level properties
if (!levels.length) throw new Error('Missing levels');
await writeFile(new URL('level-data.js', root), `// Generated from levels.csv by scripts/build.mjs. Do not edit.\nexport const LEVEL_DATA = ${JSON.stringify(levels, null, 2)};\n`);
const wcsv = (await readFile(new URL('weapons.csv', root), 'utf8')).trim().split(/\r?\n/);
const wcolumns = wcsv.shift().split(',');
const wexpected = 'weapon,damage,damagePerUpgrade,speed,life,cooldown,cooldownUpgradeFactor,spread,muzzleTime,heatPerShot,coolTime,launchSpeed,maxSpeed,acceleration,turnRate,launchCooldown,rechargeTime,rechargeUpgradeFactor';
if (wcolumns.join(',') !== wexpected) throw new Error('Invalid weapons.csv header');
const weapons = {};
for (const line of wcsv) {
  const cells = line.split(',');
  if (cells.length !== wcolumns.length) throw new Error(`Invalid weapon row: ${line}`);
  const [name, ...values] = cells;
  if (!['gun', 'rocket'].includes(name) || weapons[name]) throw new Error(`Invalid or duplicate weapon: ${name}`);
  const stats = {};
  for (let i = 1; i < wcolumns.length; i++) {
    const value = Number(values[i - 1]);
    if (values[i - 1].trim() === '' || !Number.isFinite(value) || value < 0) throw new Error(`Invalid ${wcolumns[i]} for ${name}`);
    stats[wcolumns[i]] = value;
  }
  weapons[name] = stats;
}

// Assert required weapon properties
if (!weapons.gun || !weapons.rocket) throw new Error('Missing weapon in weapons.csv');
if (!weapons.gun.speed || !weapons.gun.life || !weapons.gun.cooldown || !weapons.gun.heatPerShot || !weapons.gun.coolTime ||
  !weapons.rocket.life || !weapons.rocket.maxSpeed || !weapons.rocket.rechargeTime || !weapons.rocket.rechargeUpgradeFactor || !weapons.gun.cooldownUpgradeFactor)
  throw new Error('Invalid weapon configuration');
await writeFile(new URL('weapon-data.js', root), `// Generated from weapons.csv by scripts/build.mjs. Do not edit.\nexport const WEAPON_DATA = ${JSON.stringify(weapons, null, 2)};\n`);

const data = `// Generated from enemies.csv by scripts/build.mjs. Do not edit.\nexport const ENEMY_DATA = ${JSON.stringify(enemies, null, 2)};\n`;
await writeFile(new URL('enemy-data.js', root), data);

const paintCsv = (await readFile(new URL('vehicle-paint.csv', root), 'utf8')).trim().split(/\r?\n/);
const paintColumns = paintCsv.shift().split(',');
if (paintColumns.join(',') !== 'biome,type,armor,dark,light,patch1,patch2,camouflage,hazard,beacon,beaconCore,beaconGlow,beaconFlashRange,beaconFlashRate')
  throw new Error('Invalid vehicle-paint.csv header');
const vehiclePaint = {};
for (const line of paintCsv) {
  const cells = line.split(',').map(cell => cell.trim()), [biome, type] = cells;
  if (cells.length !== paintColumns.length || !Object.hasOwn(BIOMES, biome) ||
    (type !== 'default' && !Object.hasOwn(enemies, type)) || vehiclePaint[biome]?.[type])
    throw new Error(`Invalid or duplicate vehicle paint row: ${line}`);
  const paint = {};
  for (let i = 2; i < cells.length; i++) {
    const key = paintColumns[i], value = cells[i];
    if (!value) continue;
    if (key === 'camouflage' || key === 'hazard') {
      if (!['true', 'false'].includes(value)) throw new Error(`Invalid ${key} for ${biome}/${type}`);
      paint[key] = value === 'true';
    } else if (key === 'beaconFlashRange' || key === 'beaconFlashRate') {
      const number = Number(value);
      if (!Number.isFinite(number) || number < 0) throw new Error(`Invalid ${key} for ${biome}/${type}`);
      paint[key] = number;
    } else {
      if (!/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(value)) throw new Error(`Invalid ${key} color for ${biome}/${type}`);
      paint[key] = value;
    }
  }
  vehiclePaint[biome] ??= {};
  vehiclePaint[biome][type] = paint;
}
for (const [biome, rows] of Object.entries(vehiclePaint)) {
  for (const [type, row] of Object.entries(rows)) {
    const paint = { ...rows.default, ...row };
    if (!paint.armor || !paint.dark || !paint.light || typeof paint.camouflage !== 'boolean' ||
      (paint.camouflage && (!BIOMES[biome].environment.vehiclePaint?.patches || !paint.patch1 || !paint.patch2)) ||
      ([paint.beacon, paint.beaconCore, paint.beaconGlow].some(Boolean) && ![paint.beacon, paint.beaconCore, paint.beaconGlow].every(Boolean)) ||
      (paint.beaconFlashRange > 0 && (!paint.beacon || !(paint.beaconFlashRate > 0))))
      throw new Error(`Incomplete vehicle paint for ${biome}/${type}`);
  }
}
for (const [biome, config] of Object.entries(BIOMES)) {
  if (config.environment.vehiclePaint && !vehiclePaint[biome]?.default)
    throw new Error(`Missing default vehicle paint for ${biome}`);
}
await writeFile(new URL('vehicle-paint-data.js', root), `// Generated from vehicle-paint.csv by scripts/build.mjs. Do not edit.\nexport const VEHICLE_PAINT_DATA = ${JSON.stringify(vehiclePaint, null, 2)};\n`);
const audioFiles = ['audio/sound-data.js', 'audio/core/engine.js', 'audio/core/primitives.js', 'audio/core/effect.js',
  'audio/effects/gun-shot.js', 'audio/effects/enemy-shots.js', 'audio/effects/impacts.js', 'audio/effects/explosion.js',
  'audio/effects/rocket.js', 'audio/effects/ui.js', 'audio/effects/rotor.js', 'audio/effects/minigun.js', 'audio/effects/jet-engine.js', 'audio/music/index.js', 'audio/music/track-data.js', 'audio/music/player.js', 'audio/index.js'];
const biomeFiles = ['biomes/shared/props.js', 'biomes/desert/props.js', 'biomes/desert/terrain.js', 'biomes/desert/effects.js', 'biomes/desert/vehicles.js', 'biomes/desert/config.js', 'biomes/valley/props.js', 'biomes/valley/vehicles.js', 'biomes/valley/terrain.js', 'biomes/valley/effects.js', 'biomes/valley/config.js', 'biomes/canyon/props.js', 'biomes/canyon/config.js', 'biomes/index.js'];
const files = ['version-data.js', 'enemy-data.js', 'level-data.js', 'weapon-data.js', 'vehicle-paint-data.js', 'badge-data.js', 'i18n.js', 'core.js', ...biomeFiles, 'environment.js', 'terrain.js', ...audioFiles, 'audio.js', 'game/powerups.js', 'renderer.js', 'game/constants.js', 'game/vehicles.js', 'game/guns.js', 'game/mission-blueprint.js', 'game/mission-map.js', 'game/state.js', 'game/entities.js', 'game/waves.js', 'game/missions.js', 'game/loop.js', 'game/combat.js', 'game/upgrades.js', 'game/input.js', 'game/badges.js', 'game/scores.js', 'game/statistics.js', 'game.js'];
const modules = [];
for (const file of files) {
  const source = (await readFile(new URL(file, root), 'utf8'))
    .replace(/^import .*;\n/gm, '')
    .replace(/^export \{[^}]*\}(?: from '[^']+')?;\n/gm, '')
    .replace(/^export (?=(?:const|function|class)\b)/gm, '');
  if (/^\s*(?:import|export)\s/m.test(source)) throw new Error(`Unsupported module syntax in ${file}`);
  modules.push(`// ${file}\n${source}`);
}
const output = `// Generated by scripts/build.mjs. Edit the source modules, then rebuild.\n(()=>{\n'use strict';\n${modules.join('\n')}\n})();\n`;
await writeFile(new URL('blackout.js', root), output);
console.log(`Built ${fileURLToPath(new URL('blackout.js', root))} (${Buffer.byteLength(output)} bytes)`);
