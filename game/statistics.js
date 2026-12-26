import { validBadgeAwards } from './badges.js';
import { JETS, LEGACY_JET_TYPES } from '../core.js';
import { BADGE_RULES } from '../badge-data.js';

const STATISTICS_KEY = 'blackout.statistics';
const STATISTICS_SESSION_KEY = 'blackout.session';
const STATISTICS_METRICS = ['flightTime', 'barrelsDestroyed', 'cratesDestroyed', 'powerupsCollected', 'cannonShots', 'cannonHits', 'rocketsFired', 'missilesAvoided', 'damageTaken', 'completedWaves', 'damageFreeWaves', 'lowHealthWaves', 'cannonOnlyWaves', 'rocketOnlyWaves'];
const STATISTICS_MAXIMA = ['score', 'highestWave', 'bestCannonStreak', 'bestRocketStreak', 'mostKillsWithOneShot'];
const STATISTICS_ENEMIES = ['tank', 'drone', 'artillery', 'kamikaze', 'aa', 'rocketSemi', 'rocketCarrier', 'rocketCarrierHeavy', 'warpig', 'frmFighter', 'boss', 'commander', 'otrera', 'penthesilea', 'quarryCrawler', 'quarryDozer', 'skiTank', 'empDrone', 'hovercraft', 'kari', 'borealis'];
const STATISTICS_ENEMY_NAMES = { rocketCarrier: 'ARM1', rocketCarrierHeavy: 'ARM2', quarryCrawler: 'MUSKIE', quarryDozer: 'BASTION', skiTank: 'LYNX SKT-2', empDrone: 'STATIC', hovercraft: 'BANSHEE HVR', kari: 'KÁRI', borealis: 'BOREALIS' };

class StatisticsApiError extends Error {
    constructor(status) {
        super(`Statistics API: HTTP ${status}`);
        this.status = status;
    }
}

function validStatisticsUser(user) {
    return user && typeof user.id === 'string' && /^[a-f0-9-]{36}$/.test(user.id)
        && typeof user.username === 'string' && /^[A-Za-z0-9_-]{3,32}$/.test(user.username);
}

function validStatisticsRun(run) {
    return run && typeof run.id === 'string' && /^[a-f0-9-]{36}$/.test(run.id) && Number.isSafeInteger(run.sequence) && run.sequence >= 0
        && ['easy', 'normal', 'hard'].includes(run.difficulty) && typeof run.finished === 'boolean' && [0, 1].includes(run.deaths)
        && [...STATISTICS_METRICS, ...STATISTICS_MAXIMA].every(key => Number.isFinite(run[key]) && run[key] >= 0)
        && (run.clearedWaveScore === undefined || (Number.isSafeInteger(run.clearedWaveScore)
            && run.clearedWaveScore >= 0 && run.clearedWaveScore <= run.score
            && (run.clearedWaveScore === 0 || run.completedWaves > 0)))
        && Number.isSafeInteger(run.cannonHits) && run.cannonHits <= run.cannonShots
        && Number.isSafeInteger(run.mostKillsWithOneShot)
        && Number.isFinite(run.lowestHealthPercent) && run.lowestHealthPercent >= 0 && run.lowestHealthPercent <= 100
        && run.kills && Object.entries(run.kills).every(([key, value]) => STATISTICS_ENEMIES.includes(key) && Number.isSafeInteger(value) && value >= 0)
        && run.mostKillsWithOneShot <= Object.values(run.kills).reduce((sum, value) => sum + value, 0);
}

function normalizeStatisticsRun(run) {
    if (!run?.kills || typeof run.kills !== 'object' || Array.isArray(run.kills)) return run;
    if (!Object.keys(LEGACY_JET_TYPES).some(type => Object.hasOwn(run.kills, type))) return run;
    if (!Object.values(run.kills).every(value => Number.isSafeInteger(value) && value >= 0)) return run;
    const kills = { ...run.kills };
    for (const [legacyType, type] of Object.entries(LEGACY_JET_TYPES)) {
        if (!Object.hasOwn(kills, legacyType)) continue;
        const total = (kills[type] ?? 0) + kills[legacyType];
        if (!Number.isSafeInteger(total)) return run;
        kills[type] = total;
        delete kills[legacyType];
    }
    return { ...run, kills };
}

export function createStatistics(runtime) {
    const { $, g, read, write, t, settings } = runtime;
    const localMock = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
        && new URLSearchParams(location.search).get('api') !== 'aws';
    const api = localMock ? 'http://127.0.0.1:8765' : 'https://a6t64sc26dq24stqchpsw46mqy0mgvhu.lambda-url.eu-central-1.on.aws';
    let profiles = read(STATISTICS_KEY, { version: 3, profiles: {} });
    const migrate = [1, 2].includes(profiles?.version) && profiles.profiles && typeof profiles.profiles === 'object' && !Array.isArray(profiles.profiles);
    if (migrate) {
        for (const profile of Object.values(profiles.profiles)) {
            if (!Array.isArray(profile?.runs)) continue;
            for (const run of profile.runs) {
                if (run && typeof run === 'object' && !Object.hasOwn(run, 'missilesAvoided')) run.missilesAvoided = 0;
                if (run && typeof run === 'object') {
                    if (!Object.hasOwn(run, 'cannonHits')) run.cannonHits = 0;
                    if (!Object.hasOwn(run, 'mostKillsWithOneShot')) run.mostKillsWithOneShot = 0;
                }
            }
        }
        profiles.version = 3;
    }
    let renamedJets = false;
    if (profiles?.profiles && typeof profiles.profiles === 'object') {
        for (const savedProfile of Object.values(profiles.profiles)) {
            if (!Array.isArray(savedProfile?.runs)) continue;
            savedProfile.runs = savedProfile.runs.map(run => {
                const normalized = normalizeStatisticsRun(run);
                if (normalized !== run) renamedJets = true;
                return normalized;
            });
        }
    }
    if (!profiles || profiles.version !== 3 || !profiles.profiles || typeof profiles.profiles !== 'object' || Array.isArray(profiles.profiles)
        || !Object.values(profiles.profiles).every(profile => profile && Array.isArray(profile.runs) && profile.runs.every(validStatisticsRun))) {
        console.warn('Invalid saved statistics');
        profiles = { version: 3, profiles: {} };
        runtime.announce(t('statistics.title'), t('statistics.invalid'), '', 5);
    }
    let account = null, token = null, active = null, wave = null, elapsed = 0, syncing = false, authenticating = false, storageWarning = false;
    let playingAnonymously = false, pendingIdentity = null, syncPending = false, restoringSession = null;
    g.playerName = '';
    let cannonStreak = 0, rocketStreak = 0;
    let earned = new Set(), waveStart = null;
    const status = $('statistics-status');
    const accountStatus = $('account-status');
    const statisticsProfileId = () => account?.id ?? 'anonymous';
    const profile = () => profiles.profiles[statisticsProfileId()] ??= { runs: [] };
    function persist() {
        if (!write(STATISTICS_KEY, profiles) && !storageWarning) {
            storageWarning = true; console.warn('Unable to persist statistics');
            runtime.announce(t('statistics.title'), t('statistics.storage'), '', 5);
        }
    }
    if (migrate || renamedJets) persist();
    function totals() {
        const result = { runs: 0, deaths: 0, kills: 0, lowestHealthPercent: 100 };
        for (const key of [...STATISTICS_METRICS, ...STATISTICS_MAXIMA]) result[key] = 0;
        for (const run of profile().runs) {
            result.runs++; result.deaths += run.deaths;
            result.kills += Object.values(run.kills).reduce((sum, value) => sum + value, 0);
            for (const key of STATISTICS_METRICS) result[key] += run[key];
            for (const key of STATISTICS_MAXIMA) result[key] = Math.max(result[key], run[key]);
            result.lowestHealthPercent = Math.min(result.lowestHealthPercent, run.lowestHealthPercent);
        }
        return result;
    }
    function renderStatisticsValues(list, result, kills, scoreLabel = 'statistics.score') {
        list.replaceChildren();
        const values = { ...result, cannonAccuracy: result.cannonShots ? result.cannonHits / result.cannonShots : 0 };
        for (const [key, value] of Object.entries(values)) {
            const label = document.createElement('dt'), number = document.createElement('dd');
            label.textContent = t(key === 'score' ? scoreLabel : `statistics.${key}`);
            number.textContent = key === 'flightTime' ? runtime.clock(value) : value.toLocaleString(settings.language, { maximumFractionDigits: 1, ...(key === 'cannonAccuracy' ? { style: 'percent' } : {}) });
            list.append(label, number);
        }
        for (const type of STATISTICS_ENEMIES) {
            const label = document.createElement('dt'), number = document.createElement('dd');
            label.textContent = `${t('statistics.kills')} / ${(STATISTICS_ENEMY_NAMES[type] ?? JETS[type]?.name ?? type).toUpperCase()}`;
            number.textContent = (kills[type] ?? 0).toLocaleString(settings.language);
            list.append(label, number);
        }
    }
    function renderRunStatistics() {
        if (!active) throw new Error('No active run for wave debrief');
        const boss = g.bossDefeated;
        const result = boss || !waveStart ? {
            score: active.score, highestWave: active.highestWave,
            kills: Object.values(active.kills).reduce((sum, value) => sum + value, 0),
            lowestHealthPercent: active.lowestHealthPercent
        } : {
            score: active.score - waveStart.score, flightTime: active.flightTime - waveStart.flightTime,
            cannonShots: active.cannonShots - waveStart.cannonShots, cannonHits: active.cannonHits - waveStart.cannonHits,
            rocketsFired: active.rocketsFired - waveStart.rocketsFired, damageTaken: active.damageTaken - waveStart.damageTaken,
            powerupsCollected: active.powerupsCollected - waveStart.powerupsCollected,
            kills: g.kills - waveStart.kills
        };
        if (boss || !waveStart) for (const key of [...STATISTICS_METRICS, ...STATISTICS_MAXIMA]) result[key] = active[key];
        const kills = boss || !waveStart ? active.kills : Object.fromEntries(STATISTICS_ENEMIES.map(type => [
            type, (active.kills[type] ?? 0) - (waveStart.enemyKills[type] ?? 0)
        ]));
        $('wave-debrief-title').innerHTML = boss ? t('bossDebrief.title') : t('waveDebrief.title', { wave: g.wave });
        $('wave-debrief-note').textContent = t(boss ? 'bossDebrief.note' : 'waveDebrief.note');
        $('boss-debrief-values').setAttribute('aria-label', t(boss ? 'bossDebrief.kicker' : 'status.debrief'));
        renderStatisticsValues($('boss-debrief-values'), result, kills, 'panel.score');
    }
    function renderStatistics() {
        runtime.updateBadgeAccount(account?.id ?? null);
        runtime.updateCheckpointMenu();
        runtime.updatePilotLabel();
        $('statistics-profile').textContent = account ? t('statistics.signedIn', { name: account.username }) : t('statistics.anonymous');
        $('statistics-auth').hidden = Boolean(account);
        $('statistics-account-open').hidden = Boolean(account);
        $('statistics-account-open').disabled = Boolean(active) || authenticating;
        $('intro-signin').disabled = Boolean(active) || authenticating;
        $('test-access-open').hidden = Boolean(account);
        $('test-access-open').disabled = authenticating;
        $('statistics-signout').hidden = !account;
        $('statistics-sync').hidden = !account;
        $('statistics-auth-note').textContent = localMock ? t('statistics.mock') : '';
        const locked = Boolean(active) || authenticating;
        $('account-anonymous').hidden = Boolean(account);
        $('account-anonymous').disabled = locked;
        $('test-range-start').disabled = authenticating;
        $('statistics-login').disabled = locked || !api;
        const registerButton = $('statistics-register');
        registerButton.disabled = registerButton.hidden || locked || !api;
        $('statistics-signout').disabled = locked || syncing;
        $('statistics-sync').disabled = syncing;
        $('account-test-access').hidden = Boolean(account);
        $('account-test-access').disabled = authenticating;
        const kills = Object.fromEntries(STATISTICS_ENEMIES.map(type => [
            type, profile().runs.reduce((sum, run) => sum + (run.kills[type] ?? 0), 0)
        ]));
        renderStatisticsValues($('statistics-values'), totals(), kills);
    }
    async function request(path, options = {}) {
        const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 8000);
        try {
            const response = await fetch(`${api}${path}`, {
                ...options, signal: controller.signal, headers: {
                    ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {})
                }, cache: 'no-store'
            });
            if (!response.ok) throw new StatisticsApiError(response.status);
            return await response.json();
        } finally { clearTimeout(timeout); }
    }
    async function syncStatistics() {
        if (!account) return;
        if (syncing) { syncPending = true; return; }
        syncPending = false;
        let succeeded = false, scoreUploaded = false, badgesChanged = false, rankingRejected = false;
        const syncAccount = account, currentProfile = profile();
        syncing = true; status.textContent = t('statistics.syncing'); renderStatistics();
        runtime.setBadgeSyncState('loading');
        try {
            // PUT replaces a run snapshot; retries never add its counters twice.
            for (const run of currentProfile.runs) {
                if (run.syncedSequence === run.sequence) continue;
                const snapshot = JSON.parse(JSON.stringify(run));
                delete snapshot.syncedSequence;
                const result = await request(`/statistics/runs/${run.id}`, { method: 'PUT', body: JSON.stringify(snapshot) });
                if (result.rankingRejected) rankingRejected = true;
                else if (snapshot.clearedWaveScore > 0) scoreUploaded = true;
                run.syncedSequence = snapshot.sequence; persist();
            }
            const data = await request('/statistics');
            if (Array.isArray(data.runs)) data.runs = data.runs.map(normalizeStatisticsRun);
            if (!Array.isArray(data.runs) || !data.runs.every(validStatisticsRun) || !validBadgeAwards(data.badges)) throw new Error('Invalid statistics response');
            if (account !== syncAccount) throw new Error('Account changed during synchronization');
            const runs = currentProfile.runs;
            for (const incoming of data.runs) {
                const index = runs.findIndex(run => run.id === incoming.id);
                if (index < 0) runs.push({ ...incoming, syncedSequence: incoming.sequence });
                else if (runs[index].sequence < incoming.sequence) runs[index] = { ...incoming, syncedSequence: incoming.sequence };
            }
            badgesChanged = runtime.setBadgeAwards(syncAccount.id, data.badges);
            persist(); status.textContent = t(rankingRejected ? 'statistics.rankingRejected' : 'statistics.synced');
            succeeded = true;
        } catch (error) {
            console.warn('Unable to synchronize statistics', error);
            status.textContent = t('statistics.syncError');
            runtime.setBadgeSyncState('error');
        } finally {
            syncing = false; renderStatistics();
            if (scoreUploaded || badgesChanged) runtime.refreshScores();
            if (succeeded && syncPending) void syncStatistics();
        }
    }
    async function authenticate(register) {
        if (active || authenticating || !api || !$('statistics-auth').reportValidity()) return;
        authenticating = true; accountStatus.textContent = t('statistics.syncing'); renderStatistics();
        try {
            const result = await request(register ? '/auth/register' : '/auth/login', {
                method: 'POST', body: JSON.stringify({
                    username: $('statistics-username').value.trim(), password: $('statistics-password').value
                })
            });
            if (typeof result.token !== 'string' || !/^[A-Za-z0-9_-]{32,128}$/.test(result.token) || !validStatisticsUser(result.user)) throw new Error('Invalid authentication response');
            if (active) throw new Error('Cannot change account during a run');
            account = result.user; token = result.token; g.playerName = account.username; $('statistics-password').value = '';
            if (!write(STATISTICS_SESSION_KEY, { token })) {
                console.warn('Unable to save login session');
                runtime.announce(t('account.title'), t('account.sessionOnly'), '', 5);
            }
            await syncStatistics();
            finishIdentity();
        } catch (error) {
            console.warn('Unable to sign in', error); accountStatus.textContent = t('statistics.authError');
        } finally { authenticating = false; renderStatistics(); }
    }
    function finishIdentity() {
        const resolve = pendingIdentity;
        pendingIdentity = null;
        if (runtime.dialog.open && !$('account-content').hidden) runtime.closeSettings();
        resolve?.(true);
    }
    async function restorePlayerSession() {
        const saved = read(STATISTICS_SESSION_KEY, null);
        if (api && typeof saved?.token === 'string') {
            authenticating = true; token = saved.token;
            renderStatistics();
            try {
                const result = await request('/auth/me');
                if (!validStatisticsUser(result.user)) throw new Error('Invalid session response');
                account = result.user; g.playerName = account.username;
                void syncStatistics();
                return true;
            } catch (error) {
                console.warn('Unable to restore login session', error);
                account = token = null; g.playerName = '';
                if (error instanceof StatisticsApiError && error.status === 401 && !write(STATISTICS_SESSION_KEY, null)) {
                    console.warn('Unable to remove expired login session');
                }
                accountStatus.textContent = t('account.restoreError');
            } finally { authenticating = false; renderStatistics(); }
        }
        return false;
    }
    function initializePlayerSession() {
        if (!restoringSession) restoringSession = restorePlayerSession();
        return restoringSession;
    }
    async function ensurePlayerIdentity() {
        if (restoringSession) await restoringSession;
        if (authenticating) return false;
        if (account || playingAnonymously) return true;
        renderStatistics();
        runtime.openSettings('account');
        return await new Promise(resolve => { pendingIdentity = resolve; });
    }
    async function signOut() {
        if (active || syncing || authenticating) return;
        authenticating = true; renderStatistics();
        try {
            if (token) await request('/auth/logout', { method: 'POST' });
            status.textContent = '';
        } catch (error) {
            console.warn('Unable to revoke server session', error);
            status.textContent = t('account.logoutError');
        } finally {
            account = token = null; g.playerName = ''; authenticating = false; playingAnonymously = false;
            if (!write(STATISTICS_SESSION_KEY, null)) {
                console.warn('Unable to remove saved login session');
                status.textContent = t('account.clearError');
            }
            renderStatistics();
        }
    }
    function checkpoint() {
        if (!active) return;
        active.score = g.score; active.highestWave = g.wave; active.sequence++;
        const runs = profile().runs, index = runs.findIndex(run => run.id === active.id);
        const snapshot = { ...active, kills: { ...active.kills }, syncedSequence: runs[index]?.syncedSequence };
        if (index < 0) runs.push(snapshot); else runs[index] = snapshot;
        persist();
        if (account) void syncStatistics();
    }
    let awaitingRetry = false;
    function endStatisticsRun(died = awaitingRetry) {
        if (!active) return;
        active.finished = true; active.deaths = Number(died); checkpoint(); active = null; wave = null;
        awaitingRetry = false;
    }
    function rollbackStatisticsWave() {
        if (!active || !waveStart) return;
        for (const key of [...STATISTICS_METRICS, ...STATISTICS_MAXIMA]) active[key] = waveStart[key];
        active.lowestHealthPercent = waveStart.lowestHealthPercent;
        active.kills = { ...waveStart.enemyKills };
        wave = null; elapsed = 0; awaitingRetry = true; checkpoint();
    }
    async function prepareStatisticsRun(difficulty) {
        if (!account) return undefined;
        const runAccount = account;
        try {
            const result = await request('/statistics/runs', { method: 'POST', body: JSON.stringify({ difficulty }) });
            if (account !== runAccount || typeof result.id !== 'string'
                || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(result.id)) {
                throw new Error('Invalid run registration response');
            }
            return result.id;
        } catch (error) {
            console.warn('Unable to register leaderboard run', error);
            return null;
        }
    }
    function startStatisticsRun(runId) {
        endStatisticsRun();
        cannonStreak = rocketStreak = elapsed = 0;
        runtime.resetWaveBadges();
        if (g.testRange || g.practice || g.mode === 'missions') return;
        earned = new Set(BADGE_RULES.filter(({ id, metric, threshold }) =>
            runtime.hasBadge(id) || profile().runs.some(run => run[metric] >= threshold)).map(rule => rule.id));
        active = { id: runId ?? crypto.randomUUID(), sequence: 0, difficulty: settings.difficulty, finished: false, deaths: 0, kills: {}, lowestHealthPercent: 100 };
        for (const key of [...STATISTICS_METRICS, ...STATISTICS_MAXIMA]) active[key] = 0;
        active.clearedWaveScore = 0;
        checkpoint();
    }
    function startStatisticsWave() {
        if (!active) return;
        awaitingRetry = false;
        runtime.resetWaveBadges();
        wave = { cannon: 0, rocket: 0, damage: 0, lowHealth: false };
        waveStart = { ...active, score: g.score, kills: g.kills, enemyKills: { ...active.kills } };
    }
    function saveWaveStatistics() {
        return active && { run: { ...active, score: g.score, highestWave: g.wave, kills: { ...active.kills } }, cannonStreak, rocketStreak };
    }
    function restoreWaveStatistics(saved) {
        if (!validStatisticsRun(saved?.run) || saved.run.finished) return false;
        const latest = profile().runs.find(run => run.id === saved.run.id);
        if (latest?.finished) return false;
        active = { ...saved.run, kills: { ...saved.run.kills }, sequence: Math.max(saved.run.sequence, latest?.sequence ?? 0) };
        active.clearedWaveScore ??= active.completedWaves ? active.score : 0;
        cannonStreak = saved.cannonStreak; rocketStreak = saved.rocketStreak; elapsed = 0;
        earned = new Set(BADGE_RULES.filter(({ id }) => runtime.hasBadge(id)).map(({ id }) => id));
        return true;
    }
    function showEarnedBadges(metric) {
        if (!account || !active) return false;
        const fresh = BADGE_RULES.filter(rule => (!metric || rule.metric === metric)
            && active[rule.metric] >= rule.threshold && !earned.has(rule.id) && !runtime.hasBadge(rule.id));
        for (const { id } of fresh) { earned.add(id); runtime.showWaveBadge(id); }
        return fresh.length > 0;
    }
    function completeStatisticsWave() {
        if (!active || !wave) return;
        active.completedWaves++;
        active.clearedWaveScore = g.score;
        if (wave.damage === 0) active.damageFreeWaves++;
        if (wave.lowHealth) active.lowHealthWaves++;
        const cannonOnly = wave.cannon > 0 && wave.rocket === 0, rocketOnly = wave.rocket > 0 && wave.cannon === 0;
        if (cannonOnly) active.cannonOnlyWaves++;
        if (rocketOnly) active.rocketOnlyWaves++;
        cannonStreak = cannonOnly ? cannonStreak + 1 : 0; rocketStreak = rocketOnly ? rocketStreak + 1 : 0;
        active.bestCannonStreak = Math.max(active.bestCannonStreak, cannonStreak);
        active.bestRocketStreak = Math.max(active.bestRocketStreak, rocketStreak);
        showEarnedBadges();
        wave = null; checkpoint();
    }
    function recordStatistics(type, value = 1) {
        if (!active || g.testRange) return;
        if (type === 'kill') { active.kills[value] = (active.kills[value] ?? 0) + 1; return; }
        if (type === 'mostKillsWithOneShot') { active.mostKillsWithOneShot = Math.max(active.mostKillsWithOneShot, value); return; }
        if (type === 'cannon' || type === 'rocket') {
            active[type === 'cannon' ? 'cannonShots' : 'rocketsFired']++;
            if (wave) wave[type]++;
        } else if (type === 'damage') {
            active.damageTaken += value;
            if (wave) wave.damage += value;
        } else {
            active[type] += value;
            if ((type === 'barrelsDestroyed' || type === 'cratesDestroyed') && showEarnedBadges(type)) checkpoint();
        }
    }
    function updateStatistics(dt) {
        if (!active) return;
        active.flightTime += dt;
        const percent = g.player.health / g.player.maxHealth * 100;
        active.lowestHealthPercent = Math.min(active.lowestHealthPercent, percent);
        if (wave && percent < 20) wave.lowHealth = true;
        elapsed += dt;
        if (elapsed >= 10) { elapsed = 0; checkpoint(); }
    }
    function recordStatisticsDamage(amount) {
        recordStatistics('damage', amount);
        // Capture fatal and brief low-health hits before healing or the next frame.
        if (active) {
            const percent = g.player.health / g.player.maxHealth * 100;
            active.lowestHealthPercent = Math.min(active.lowestHealthPercent, percent);
            if (wave && percent < 20) wave.lowHealth = true;
        }
    }
    if (migrate) persist();
    $('statistics-open').addEventListener('click', () => { renderStatistics(); runtime.openSettings('statistics'); });
    $('statistics-done').addEventListener('click', () => runtime.closeSettings());
    $('statistics-auth').addEventListener('submit', event => { event.preventDefault(); void authenticate(false); });
    $('statistics-register').addEventListener('click', () => void authenticate(true));
    function openAccount() {
        if (active || authenticating) return;
        accountStatus.textContent = ''; renderStatistics(); runtime.openSettings('account');
    }
    $('statistics-account-open').addEventListener('click', openAccount);
    $('intro-signin').addEventListener('click', openAccount);
    $('account-anonymous').addEventListener('click', () => {
        if (account || active || authenticating) return;
        playingAnonymously = true;
        $('statistics-password').value = '';
        finishIdentity();
    });
    let sendingTestAccess = false;
    function openTestAccess() {
        if (account || authenticating) return;
        $('statistics-password').value = '';
        runtime.openSettings('test-access');
    }
    $('test-access-open').addEventListener('click', openTestAccess);
    $('account-test-access').addEventListener('click', openTestAccess);
    $('test-access-form').addEventListener('submit', async event => {
        event.preventDefault();
        if (account || authenticating || sendingTestAccess) return;
        const form = event.currentTarget;
        const input = $('test-access-name'), email = $('test-access-email'), button = $('test-access-send'), status = $('test-access-status');
        const name = input.value.trim();
        if (!name || /[\u0000-\u001f\u007f]/.test(name)) {
            status.textContent = t('testAccess.invalid');
            input.focus();
            return;
        }
        if (localMock) { status.textContent = t('testAccess.unavailable'); return; }
        sendingTestAccess = input.disabled = email.disabled = button.disabled = true;
        status.textContent = t('testAccess.sending');
        try {
            const result = await request('/test-access', { method: 'POST', body: JSON.stringify({ name, email: email.value.trim() }) });
            if (result?.sent !== true) throw new Error('Invalid test access response');
            form.reset();
            status.textContent = t('testAccess.sent');
        } catch (error) {
            console.warn('Unable to request test access', error);
            status.textContent = t(error.status === 429 ? 'testAccess.limited' : 'testAccess.unavailable');
        } finally {
            sendingTestAccess = input.disabled = email.disabled = button.disabled = false;
        }
    });
    $('statistics-sync').addEventListener('click', () => void syncStatistics());
    $('statistics-signout').addEventListener('click', () => void signOut());
    runtime.dialog.addEventListener('close', () => {
        $('statistics-password').value = '';
        const resolve = pendingIdentity;
        pendingIdentity = null;
        resolve?.(false);
    });
    window.addEventListener('pagehide', event => {
        if (awaitingRetry && !event.persisted && !runtime.readWaveCheckpoint()) endStatisticsRun();
        else checkpoint();
    });
    window.addEventListener('online', () => void syncStatistics());
    return { statisticsApiUrl: api, syncStatistics, statisticsProfileId, saveWaveStatistics, restoreWaveStatistics, prepareStatisticsRun, startStatisticsRun, endStatisticsRun, startStatisticsWave, rollbackStatisticsWave, completeStatisticsWave, recordStatistics, recordStatisticsDamage, updateStatistics, renderStatistics, renderRunStatistics, ensurePlayerIdentity, initializePlayerSession };
}
