import { bastionShield, clamp, isBossEnemy, UPGRADES, DIFFICULTY_SCORE_MULTIPLIERS } from '../core.js';
import { GAME_VERSION, GAME_REVISION } from '../version-data.js';
import { POWERUPS, canUsePowerup } from './powerups.js';
import { FLARE_COOLDOWN } from './constants.js';
export function createUpgrades(runtime) {
  const { g, settings, sound, $, dialog, canvas, t, pad, clock, write, saveSettings } = runtime;
  function updatePilotLabel() {
    $('pilot-link').hidden = !g.playerName;
    const label = $('pilot-label');
    label.textContent = t('pilot.label', { name: g.playerName || t('pilot.anonymous') });
    label.title = label.textContent;
    const heading = $('intro-title'), message = document.createElement('em');
    heading.hidden = !g.playerName;
    $('intro-signin').hidden = Boolean(g.playerName);
    $('intro-signin').title = t('intro.signIn');
    message.textContent = t('intro.personalized');
    if (g.playerName) {
      heading.replaceChildren(document.createTextNode(`${g.playerName},`), message);
    } else {
      heading.replaceChildren();
    }
  }
  function updateHud() {
    const p = g.player, percent = Math.ceil(p.health / p.maxHealth * 100), multiplier = Math.min(5, 1 + Math.floor(g.combo / 3));
    $('wave').innerHTML = `${t(g.mode === 'missions' ? 'sortie.label' : 'hud.wave')} <b>${pad(g.wave, 2)}</b>`;
    $('mission-objective').hidden = !g.mission || g.state !== 'playing';
    if (g.mission) {
      const objective = runtime.missionObjective();
      if ($('mission-objective-text').textContent !== objective) $('mission-objective-text').textContent = objective;
      $('mission-seed').textContent = t('sortie.seed', { seed: g.mission.seed });
      if (g.state === 'playing') $('mission-status').textContent = objective;
    }
    $('health').textContent = percent; $('health-fill').style.width = `${percent}%`; $('health-fill').style.background = percent <= 25 ? '#ff3b3b' : '#dbea9b';
    $('hull').classList.toggle('critical', percent <= 25);
    $('hull-status').textContent = t(percent <= 25 ? 'hud.critical' : percent <= 60 ? 'hud.damaged' : 'hud.healthy'); $('hull-status').style.color = percent <= 25 ? '#ff3b3b' : '';
    $('score').textContent = pad(g.score); $('best').textContent = pad(Math.max(g.best, g.score));
    $('hostiles').textContent = g.state === 'ready' ? t('hud.scanning') : `${g.enemies.filter(e => e.health > 0 && !e.escaped).length + g.spawnRemaining} ${t('hud.hostiles')}`;
    $('flight-time').textContent = `${t('flight.label')} ${clock(g.time)}`;
    $('dash-status').textContent = p.dashCooldown > 0 ? `${p.dashCooldown.toFixed(1)} s` : t('dash.ready');
    $('dash-fill').style.width = `${(1 - p.dashCooldown / (3.5 * Math.pow(.87, runtime.upgrades.engine || 0))) * 100}%`;
    $('dash-ability').classList.toggle('cooldown', p.dashCooldown > 0);
    $('flare-status').textContent = p.flareCooldown > 0 ? `${p.flareCooldown.toFixed(1)} s` : t('dash.ready');
    $('flare-fill').style.width = `${clamp(1 - p.flareCooldown / FLARE_COOLDOWN, 0, 1) * 100}%`;
    $('flare-ability').classList.toggle('cooldown', p.flareCooldown > 0);
    const basic = p.basicRockets > 0, rockets = basic ? p.basicRockets : p.rockets, maxRockets = basic ? POWERUPS.basicRockets.ammo : p.maxRockets;
    $('rocket-label').textContent = t(basic ? 'powerup.basicRockets' : 'hud.rocket');
    $('rocket-status').textContent = `${rockets} / ${maxRockets}`;
    $('rocket-fill').style.width = `${basic ? rockets / maxRockets * 100 : p.rockets === p.maxRockets ? 100 : p.rocketTimer / runtime.rocketRecharge() * 100}%`;
    $('rocket-ability').classList.toggle('cooldown', rockets === 0);
    $('heat-status').textContent = p.overheated ? t('heat.cooling') : `${Math.round(p.heat * 100)}%`;
    $('heat-fill').style.width = `${p.heat * 100}%`;
    $('heat-ability').classList.toggle('overheated', p.overheated);
    $('heat-meter').setAttribute('aria-valuenow', String(Math.round(p.heat * 100)));
    $('heat-meter').setAttribute('aria-valuetext', p.overheated ? t('heat.cooling') : `${Math.round(p.heat * 100)}%`);
    $('touch-dash').disabled = p.dashCooldown > 0; $('touch-rocket').disabled = rockets === 0;
    $('touch-rocket').setAttribute('aria-label', t(basic ? 'powerup.basicRockets' : 'touch.rocket'));
    $('touch-flare').hidden = settings.difficulty !== 'hard'; $('touch-flare').disabled = p.flareCooldown > 0;
    const hooked = p.pickupTargets.filter(item => g.pickups.includes(item));
    $('pickup-status').hidden = hooked.length === 0;
    if (hooked.length) $('pickup-status').textContent = hooked.map(item => t('powerup.hook', {
      name: t(`powerup.${item.type}`),
      status: !canUsePowerup(item, p) ? t('powerup.waiting') : item.pickupProgress > 0 ? `${Math.round(item.pickupProgress * 100)}%` : t('powerup.holdStill')
    })).join(' | ');
    $('pickup-hud').hidden = hooked.length === 0;
    const effects = [['shield', 'shield', p.shieldTime], ['rapid-fire', 'rapidFire', p.rapidFireTime], ['double-cannon', 'doubleCannon', p.doubleCannonTime], ['incendiary', 'incendiary', p.incendiaryTime], ['minigun', 'minigun', p.minigunTime]];
    const unlimited = g.testRange?.unlimited ? g.testRange.powerup : null;
    for (const [id, type, time] of effects) {
      $(`${id}-status`).hidden = time <= 0 || p.health <= 0;
      $(`${id}-timer`).textContent = unlimited === type ? '∞' : `${time.toFixed(1)} s`;
      $(`${id}-duration-fill`).style.width = `${clamp(time / POWERUPS[type].duration, 0, 1) * 100}%`;
    }
    $('basic-rockets-status').hidden = !basic || p.health <= 0;
    $('basic-rockets-count').textContent = unlimited === 'basicRockets' ? '∞' : `${p.basicRockets} / ${POWERUPS.basicRockets.ammo}`;
    $('basic-rockets-ammo-fill').style.width = `${p.basicRockets / POWERUPS.basicRockets.ammo * 100}%`;
    $('powerup-empty').hidden = p.health > 0 && (basic || effects.some(([, , time]) => time > 0));
    $('combo').hidden = multiplier < 2; $('combo-value').textContent = `×${multiplier}`;
    const boss = g.enemies.find(isBossEnemy), failure = boss?.jetCrash?.airframe;
    $('boss-hud').hidden = !boss || g.state === 'over' || Boolean(failure && boss.jetCrash.age > 1.15);
    $('boss-hud').classList.toggle('shockwave-warning', Boolean(failure) || boss?.dozerPhase === 'warning');
    if (boss) {
      $('boss-fill').style.width = `${clamp(boss.health / boss.maxHealth * 100, 0, 100)}%`;
      const label = boss.specialBoss ? 'hud.commander'
        : failure ? 'hud.fortressFailure'
        : boss.unrestricted ? 'hud.unrestricted'
        : boss.type === 'otrera' ? 'hud.otrera'
        : boss.type === 'penthesilea' ? 'hud.penthesilea'
        : boss.type === 'quarryCrawler' ? (boss.coreExposed ? 'hud.quarryCore' : 'hud.quarryCrawler')
        : boss.type === 'quarryDozer' ? (bastionShield(boss) ? 'hud.quarryDozer' : 'hud.quarryShieldDown')
        : boss.shipParts ? `hud.borealis${boss.shipPhase}`
        : boss.kariFans ? (boss.kariFans.every(fan => fan.disabled) ? 'hud.kariGrounded' : 'hud.kari')
        : 'hud.boss';
      $('boss-label').textContent = boss.turbines ? t(label, { engines: boss.turbines.length - boss.lostEngines })
        : boss.shipParts ? t(label, { weapons: boss.shipParts.filter(part => part.kind !== 'engine' && !part.disabled).length })
        : boss.kariFans ? t(label, { fans: boss.kariFans.filter(fan => !fan.disabled).length }) : t(label);
    }
  }
  function completeWave() {
    runtime.completeStatisticsWave();
    const debrief = g.mode === 'operation' && !g.practice;
    if (debrief) {
      g.bullets = [];
      runtime.renderRunStatistics();
      $('boss-debrief-values').scrollTop = 0;
      runtime.setState('debrief', 'boss-debrief-panel');
      runtime.focusPanel('boss-debrief-continue');
      runtime.updateHud();
    } else showUpgrades();
  }
  function showUpgrades() {
    runtime.hideBadgeZoom();
    g.bossDefeated = false;
    g.bullets = []; g.bannerTime = 0; $('announcement').classList.remove('visible');
    const available = UPGRADES.filter(u => (runtime.upgrades[u.id] || 0) < u.max && (u.id !== 'repair' || g.player.health < g.player.maxHealth * .8));
    runtime.choices = available.map(value => ({ value, sort: Math.random() })).sort((a, b) => a.sort - b.sort).slice(0, 3).map(item => item.value);
    if (!runtime.choices.length) runtime.choices = [UPGRADES.find(u => u.id === 'repair')];
    $('upgrade-note').textContent = t(g.mission ? 'sortie.upgrade' : 'upgrade.note', { wave: g.wave });
    $('upgrade-cards').replaceChildren();
    runtime.choices.forEach((u, i) => {
      const button = document.createElement('button'); button.className = 'upgrade-card'; button.type = 'button';
      button.innerHTML = `<span>${u.icon}</span><kbd>${i + 1}</kbd><strong>${t(`upgrade.${u.id}.title`)}</strong><p>${t(`upgrade.${u.id}.description`)}</p><small>${t(`upgrade.${u.id}.detail`)} &nbsp; ↗</small>`;
      button.addEventListener('click', () => runtime.selectUpgrade(u.id)); $('upgrade-cards').append(button);
    });
    runtime.setState('upgrade', 'upgrade-panel'); sound.play('upgrade'); requestAnimationFrame(() => $('upgrade-cards').firstElementChild?.focus({ preventScroll: true })); runtime.updateHud();
  }
  function selectUpgrade(id) {
    if (g.state !== 'upgrade' || dialog.open || !runtime.choices.some(c => c.id === id)) return;
    runtime.upgrades[id] = (runtime.upgrades[id] || 0) + 1; const p = g.player;
    if (id === 'armor') { p.maxHealth += 25; p.health = Math.min(p.maxHealth, p.health + 35); }
    if (id === 'repair') p.health = p.maxHealth;
    if (id === 'rockets') { p.maxRockets++; p.rockets = p.maxRockets; p.rocketTimer = 0; }
    p.invulnerable = 1; p.dashCooldown = 0; runtime.setState('playing'); sound.play('ui'); runtime.nextWave(); canvas.focus({ preventScroll: true }); runtime.updateHud();
  }
  function pause() { if (g.state !== 'playing') return; runtime.setState('paused', 'pause-panel'); runtime.focusPanel('resume'); }
  async function resume() { if (g.state !== 'paused' || dialog.open) return; await sound.init(); runtime.setState('playing'); canvas.focus({ preventScroll: true }); }
  function endGame() {
    if (g.mode === 'operation' && g.waveCheckpoint) {
      g.score = g.waveCheckpoint.score;
      g.kills = g.waveCheckpoint.kills;
      runtime.rollbackStatisticsWave();
    } else runtime.endStatisticsRun(true);
    const previous = g.best;
    if (!g.practice) { g.best = Math.max(g.best, g.score); write(g.mode === 'missions' ? 'blackout.missions.best' : 'blackout.best', g.best); }
    runtime.explosion(g.player.x, g.player.y, 140); g.bannerTime = 0; $('announcement').classList.remove('visible'); $('boss-hud').hidden = true;
    $('record-label').textContent = t(!g.practice && g.score > previous ? 'record.new' : 'record.again');
    $('result-score').textContent = g.score.toLocaleString(settings.language); $('result-wave').textContent = pad(g.wave, 2); $('result-kills').textContent = g.kills; $('result-time').textContent = clock(g.time);
    $('result-wave-label').dataset.i18n = g.mission ? 'sortie.label' : 'panel.wave';
    $('result-wave-label').textContent = t($('result-wave-label').dataset.i18n);
    runtime.setState('over', 'over-panel'); runtime.focusPanel('retry');
    runtime.showScores();
  }
  function updateSettingsUI() {
    runtime.updateCheckpointMenu();
    const intro = $('intro-description'), note = $('intro-panel').querySelector('.intro-note');
    intro.dataset.i18n = runtime.selectedMode === 'missions' ? (runtime.editorBlueprint ? 'sortie.editorIntro' : 'sortie.intro') : 'intro.text';
    note.dataset.i18n = runtime.selectedMode === 'missions' ? 'sortie.preview' : 'intro.objective';
    intro.textContent = t(intro.dataset.i18n, { seconds: runtime.editorBlueprint?.objectives[1].seconds }); note.textContent = t(note.dataset.i18n);
    const editorSelected = runtime.selectedMode === 'missions' && (runtime.editorBlueprint || runtime.editorLoadError);
    $('editor-mission').hidden = !editorSelected;
    $('editor-mission-name').textContent = runtime.editorBlueprint ? t('sortie.editorReady', { name: runtime.editorBlueprint.name }) : t('sortie.editorError');
    $('start').disabled = Boolean(runtime.selectedMode === 'missions' && runtime.editorLoadError);
    $('test-range-open').hidden = runtime.selectedMode !== 'missions' || !$('test-range').hidden;
    $('help-open').title = t('help.label');
    const versionLabel = t('help.version', { version: GAME_VERSION });
    $('help-version').textContent = GAME_REVISION ? `${versionLabel} · ${GAME_REVISION}` : versionLabel;
    updatePilotLabel();
    runtime.renderBadges?.();
    runtime.localizeWaveBadges();
    runtime.renderHallScores?.();
    if (g.state === 'debrief') runtime.renderRunStatistics();
    for (const [id, key] of [['volume', 'volume'], ['music-volume', 'musicVolume']]) {
      $(id).value = settings[key] * 100; $(`${id}-value`).textContent = `${Math.round(settings[key] * 100)}%`;
    }
    ['music', 'shake', 'effects'].forEach(id => $(id).checked = settings[id]);
    $('ability-hud').value = settings.abilityHud;
    $('abilities').hidden = settings.abilityHud !== 'classic';
    $('sound-toggle').setAttribute('aria-pressed', String(settings.muted)); $('sound-toggle').setAttribute('aria-label', t(settings.muted ? 'nav.soundOn' : 'nav.soundOff')); $('sound-toggle').title = `${t(settings.muted ? 'nav.soundOn' : 'nav.soundOff')} (M)`;
    document.querySelectorAll('[data-difficulty]').forEach(button => {
      const selected = button.dataset.difficulty === settings.difficulty;
      button.classList.toggle('selected', selected); button.setAttribute('aria-pressed', String(selected));
      button.title = t('difficulty.scoreMultiplier', { multiplier: DIFFICULTY_SCORE_MULTIPLIERS[button.dataset.difficulty].toLocaleString(settings.language) });
    });
  }
  function toggleMute() { settings.muted = !settings.muted; sound.init(); sound.configure(); saveSettings(); updateSettingsUI(); }
  function openSettings(view = 'settings') {
    if (dialog.open && view !== 'account' && !(view === 'test-access' && !$('account-content').hidden)) return;
    runtime.hideBadgeZoom?.();
    const help = view === 'help';
    const account = view === 'account';
    const hall = view === 'hall';
    const statistics = view === 'statistics';
    const testAccess = view === 'test-access';
    dialog.classList.toggle('large-dialog', hall || statistics);
    $('settings-content').hidden = help || account || hall || statistics || testAccess; $('help-content').hidden = !help; $('account-content').hidden = !account; $('hall-content').hidden = !hall; $('statistics-content').hidden = !statistics; $('test-access-content').hidden = !testAccess;
    const kicker = testAccess ? 'testAccess.title' : account ? 'account.title' : statistics ? 'statistics.title' : hall ? 'scores.hall' : help ? 'manual.title' : 'settings.kicker', close = hall ? 'scores.close' : help ? 'help.close' : 'settings.close';
    $('dialog-kicker').dataset.i18n = kicker;
    $('dialog-kicker').textContent = t(kicker);
    $('settings-close').dataset.i18nAria = close;
    $('settings-close').setAttribute('aria-label', t(close));
    if (!dialog.open) { runtime.settingsPaused = g.state === 'playing'; if (runtime.settingsPaused) runtime.pause(); dialog.showModal(); }
    if (account) $('statistics-username').focus();
    if (testAccess) $('test-access-name').focus();
    sound.init();
  }
  function closeSettings() { dialog.close(); if (runtime.settingsPaused) { runtime.settingsPaused = false; runtime.resume(); } }
  return { updateHud, completeWave, showUpgrades, selectUpgrade, pause, resume, endGame, updateSettingsUI, updatePilotLabel, toggleMute, openSettings, closeSettings };
}
