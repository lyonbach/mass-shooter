import { createAudioEngine, EFFECT_CLASSES, LoopingSound } from './audio/index.js';
import { SOUND_DATA } from './audio/sound-data.js';
import { serializeSounds, validateParameter } from './audio/sound-csv.js';

// Labels only: synthesis and defaults come directly from the production library.
const catalog = {
    shot: ['Gun shot', 'Weapons', 'Short cannon report with a sharp attack.'],
    minigun: ['Minigun', 'Weapons', 'Motor spin-up for 0.6 seconds, then continuous 75-round-per-second fire. Stop manually or press Escape.'],
    enemy: ['Enemy shot', 'Weapons', 'Enemy gunfire, isolated from the battlefield.'],
    aa: ['Anti-aircraft shot', 'Weapons', 'The anti-aircraft firing sound.'],
    interceptor: ['Hypersonic interceptor', 'Weapons', 'Supersonic crack and a short tearing whoosh. The game plays it slightly after the launch.'],
    rocket: ['Rocket launch', 'Weapons', 'Launch snap followed by delayed engine ignition.'],
    missile: ['Missile launch', 'Weapons', 'Missile launch with a delayed propulsion layer.'],
    hit: ['Impact', 'Combat', 'A projectile striking its target.'],
    explode: ['Explosion', 'Combat', 'Layered blast, low-end body, and randomized debris.'],
    flare: ['Flare', 'Combat', 'Countermeasure deployment.'],
    dash: ['Dash', 'Combat', 'A short burst of acceleration.'],
    damage: ['Player damage', 'Combat', 'The cockpit damage cue.'],
    lowHealth: ['Low health', 'Signals', 'Three cockpit buzzes with equal-length pauses; speed controls the timing.'],
    hullBeep: ['Hull warning beep', 'Signals', 'One short beep per flash of the cockpit warning lights, below 30% hull.'],
    hullTone: ['Hull warning tone', 'Signals', 'Continuous tone below 10% hull. Stop manually or press Escape.'],
    missileAlert: ['Missile warning', 'Signals', 'Three cockpit buzzes like the low-health signal, with independently adjustable pitch, speed and layer gains.'],
    pickup: ['Pickup', 'Signals', 'Collectible arpeggio.'],
    wave: ['New wave', 'Signals', 'The next enemy wave announcement.'],
    upgrade: ['Upgrade', 'Signals', 'Upgrade selection chime.'],
    alert: ['Goliath alarm', 'Signals', 'Three sustained buzzer pulses; speed controls the timing.'],
    ui: ['UI blip', 'Signals', 'A short interface confirmation.'],
    rotor: ['Helicopter rotor', 'Engine', 'Continuous rotor loop. Stop manually or press Escape.'],
    warpigEngine: ['HM-AJ Warpig engine', 'Engine', 'Heavy twin-engine roar, low rumble and turbine whine. In-game aircraft add distance, panning and Doppler.'],
    frmFighterEngine: ['FRM Fighter engine', 'Engine', 'Brighter single-engine turbine with sharper air rush. Independently adjustable from the Warpig engine.'],
    bastionCharge: ['Bastion ram', 'Bastion', 'Rising coil whine and accelerating locks before the ram.'],
    bastionLaunch: ['Bastion launch', 'Bastion', 'Drive surge and quickening track clatter during the ram.'],
    bastionShieldHit: ['Bastion shield hit', 'Bastion', 'Helicopter gun shot layers tuned independently for shield impacts.'],
    bastionSkid: ['Bastion skid', 'Bastion', 'Locked tracks grind over the ground as the hull slides to a stop.'],
    bastionPulse: ['Bastion discharge', 'Bastion', 'Capacitor crack and low pressure wave from the forward shield.'],
    bastionImpact: ['Bastion impact', 'Bastion', 'Heavy armor slams into terrain and the suspension rattles.'],
    bastionVent: ['Bastion vents', 'Bastion', 'Paired pressure valves open as the capacitor cools.'],
    muskieGenerator: ['Muskie core generator', 'Muskie', 'Steady diesel engine powering the core, even when parked.'],
    muskiePump: ['Muskie hydraulic load', 'Muskie', 'Pistons pressurize as the shoes swing forward.'],
    muskiePull: ['Muskie hull pull', 'Muskie', 'Metal strain as the shoes take the load, then a pressure hiss and locking clunk.'],
    muskieBrake: ['Muskie parking brake', 'Muskie', 'A rising air discharge cuts off as the stationary hull locks in place.'],
    muskieStep: ['Muskie ground contact', 'Muskie', 'A muted shoe plant or a heavier thud when the belly settles.'],
    muskieOpen: ['Muskie shutters open', 'Muskie', 'The latch releases and the core shutters slide open.'],
    muskieClose: ['Muskie shutters close', 'Muskie', 'The shutters slide shut and lock with a clunk.'],
    muskieLaser: ['Muskie laser pulse', 'Muskie', 'A sharp, descending plasma snap for each pulse in the burst.']
};
const $ = id => document.getElementById(id);
const { engine, rotor } = createAudioEngine();
let selected = 'shot', epoch = 0, burstTimer = null, analyser = null, samples = null;
let readiness = null, frame = null, peak = 0, minigunStartedAt = null;
const pans = new Map();
// Invalid text is retained per effect, but never sent to the audio engine/exporter.
const invalidDrafts = new Map();
let lastDownloaded = null;
const canvas = $('waveform'), pen = canvas.getContext('2d');
engine.configure({ volume: 0.35, music: false });
const current = () => engine.effect(selected);
const label = key => catalog[key]?.[0] || key;
const groups = new Map();
for (const [key, [, group]] of Object.entries(catalog)) {
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(key);
}
for (const keys of groups.values()) keys.sort((a, b) => label(a).localeCompare(label(b), 'en'));

function status(message, error = false) {
    $('status').textContent = message;
    $('status').dataset.error = String(error);
}
function stopAll(announce = true) {
    epoch++;
    clearTimeout(burstTimer);
    burstTimer = null;
    minigunStartedAt = null;
    for (const effect of engine.effects.values()) effect.stop();
    syncTransport();
    if (announce) status('All sounds stopped.');
}
function syncTransport() {
    const playing = selected === 'minigun' ? minigunStartedAt !== null : current().running;
    $('play').textContent = current() instanceof LoopingSound ? (playing ? 'Stop loop' : 'Start loop') : 'Play sound';
    $('play').disabled = invalidDrafts.size > 0;
    $('burst').disabled = current() instanceof LoopingSound || invalidDrafts.size > 0;
}
function collectData() {
    return Object.fromEntries(Object.keys(SOUND_DATA).map(key => {
        const effect = engine.effect(key);
        return [key, { spatial: effect.spatial, maxVoices: effect.maxVoices, ...effect.params }];
    }));
}
function updateEditorState() {
    const data = collectData();
    const changed = Object.keys(data).filter(key => JSON.stringify(data[key]) !== JSON.stringify(SOUND_DATA[key]));
    $('change-count').textContent = changed.length ? `${changed.length} effect${changed.length === 1 ? '' : 's'} modified` : 'No changes';
    $('download-csv').disabled = invalidDrafts.size > 0;
    syncTransport();
    $('export-status').dataset.error = String(invalidDrafts.size > 0);
    if (invalidDrafts.size) {
        const effects = [...new Set([...invalidDrafts.keys()].map(key => label(key.split('.')[0])))];
        $('export-status').textContent = `Fix invalid fields in ${effects.join(', ')} before playing or downloading.`;
    } else {
        const sameAsDownload = lastDownloaded === serializeSounds(data);
        $('export-status').textContent = sameAsDownload
            ? 'Download requested for these settings. Check your downloads, then replace sounds.csv in your project.'
            : 'Download includes every effect, its parameters, spatial setting, and voice limit.';
    }
}
function renderParameters() {
    $('parameters').replaceChildren();
    const effect = current();
    const units = { duration: 'seconds', hertz: 'Hz', gain: 'gain', ratio: 'ratio' };
    for (const [name, param] of Object.entries(effect.params)) {
        const row = document.createElement('tr');
        const heading = document.createElement('td'), unit = document.createElement('span');
        unit.className = 'parameter-unit'; unit.textContent = units[param.unit];
        heading.append(document.createTextNode(name), unit); row.append(heading);
        for (const field of ['value', 'spread']) {
            const id = `${selected}.${name}.${field}`;
            const cell = document.createElement('td'), input = document.createElement('input'), error = document.createElement('p');
            input.type = 'number'; input.className = 'parameter-input';
            input.dataset.param = name; input.dataset.field = field;
            input.min = 0; input.step = 'any';
            if (field === 'spread') input.max = 99.999999;
            if (name.endsWith('Chance')) {
                input.max = field === 'value' ? 1 : 0;
                if (field === 'spread') input.disabled = true;
            }
            input.setAttribute('aria-label', `${name} ${field === 'value' ? 'base value' : 'variation percent'}`);
            input.value = invalidDrafts.get(id)?.raw ?? (field === 'value' ? param.value : Number((param.spread * 100).toFixed(10)));
            error.id = `error-${id}`; error.className = 'field-error';
            error.textContent = invalidDrafts.get(id)?.message || ''; error.hidden = !error.textContent;
            input.setAttribute('aria-describedby', error.id);
            input.setAttribute('aria-invalid', String(!error.hidden));
            input.addEventListener('input', () => {
                // Cancel pending layers/bursts before applying a new recipe.
                stopAll(false);
                const value = input.value === '' ? NaN : Number(input.value) / (field === 'spread' ? 100 : 1);
                const message = validateParameter(name, { ...param, [field]: value }, selected);
                if (message) invalidDrafts.set(id, { raw: input.value, message });
                else { invalidDrafts.delete(id); param[field] = value; }
                error.textContent = message; error.hidden = !message;
                input.setAttribute('aria-invalid', String(Boolean(message)));
                status(message || `${name} updated. Press Play to hear the change.`, Boolean(message));
                updateEditorState();
            });
            cell.append(input, error); row.append(cell);
        }
        $('parameters').append(row);
    }
    $('parameter-count').textContent = `(${Object.keys(effect.params).length})`;
}
function downloadCsv() {
    if (invalidDrafts.size) return;
    try {
        const csv = serializeSounds(collectData());
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        const anchor = document.createElement('a');
        anchor.href = url; anchor.download = 'sounds.csv';
        document.body.append(anchor); anchor.click(); anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        lastDownloaded = csv;
        updateEditorState();
    } catch (error) { $('export-status').textContent = error.message; $('export-status').dataset.error = 'true'; }
}
async function ready() {
    if (readiness) return readiness;
    readiness = (async () => {
        engine.init();
        if (!engine.ctx) throw new Error('Web Audio is unavailable in this browser.');
        await engine.resume();
        if (engine.ctx.state !== 'running') throw new Error('Audio is suspended. Click Play again to enable it.');
        if (!analyser) {
            analyser = engine.ctx.createAnalyser();
            analyser.fftSize = 2048;
            samples = new Float32Array(analyser.fftSize);
            engine.limiter.disconnect();
            engine.limiter.connect(analyser);
            analyser.connect(engine.ctx.destination);
        }
        $('sample-rate').textContent = `${(engine.ctx.sampleRate / 1000).toFixed(1)} kHz`;
    })();
    try { await readiness; } finally { readiness = null; }
}
function playOne(key = selected) {
    const effect = engine.effect(key);
    const voice = effect.play({ pan: pans.get(key) || 0 });
    if (key === 'minigun' && voice) minigunStartedAt = engine.ctx.currentTime;
    syncTransport();
    return voice;
}
async function play() {
    if (invalidDrafts.size) return;
    const ticket = epoch, key = selected;
    try {
        await ready();
        if (ticket !== epoch) return;
        const effect = engine.effect(key);
        if (key === 'minigun' && minigunStartedAt !== null) {
            minigunStartedAt = null;
            effect.update();
            syncTransport(); status('Minigun spinning down.');
            return;
        }
        if (effect instanceof LoopingSound && effect.running) {
            effect.stop();
            if (key !== 'minigun') { syncTransport(); status(`${label(key)} stopped.`); return; }
        }
        const voice = playOne(key);
        status(voice ? `${label(key)} playing${effect instanceof LoopingSound ? ' continuously' : ''}.` : 'Voice limit reached. Existing sounds are allowed to finish.');
    } catch (error) { status(error.message, true); }
}
async function burst() {
    if (current() instanceof LoopingSound || invalidDrafts.size) return;
    stopAll(false);
    const ticket = epoch, key = selected;
    try {
        await ready();
        if (ticket !== epoch) return;
        let attempted = 0, accepted = 0;
        const next = () => {
            if (ticket !== epoch) return;
            try {
                attempted++;
                if (playOne(key)) accepted++;
                status(`Burst ${attempted}/5 · ${accepted} started · ${attempted - accepted} blocked by voice limit.`);
                if (attempted < 5) burstTimer = setTimeout(next, 120);
            } catch (error) { stopAll(false); status(error.message, true); }
        };
        next();
    } catch (error) { status(error.message, true); }
}
function renderList() {
    const query = $('search').value.trim().toLowerCase();
    $('effect-list').replaceChildren();
    let count = 0;
    for (const [group, keys] of groups) {
        const matches = keys.filter(key => `${group} ${label(key)} ${key} ${engine.effect(key).constructor.name}`.toLowerCase().includes(query));
        if (!matches.length) continue;
        count += matches.length;
        const heading = document.createElement('h3');
        heading.className = 'group-title'; heading.textContent = `${group} (${matches.length})`;
        $('effect-list').append(heading);
        for (const key of matches) {
            const button = document.createElement('button');
            button.className = 'effect-button'; button.dataset.effect = key;
            button.setAttribute('aria-pressed', String(key === selected));
            button.textContent = label(key);
            if (engine.effect(key) instanceof LoopingSound) {
                const tag = document.createElement('span');
                tag.textContent = 'LOOP'; button.append(tag);
            }
            button.addEventListener('click', () => select(key));
            $('effect-list').append(button);
        }
    }
    $('effect-list').scrollTop = 0;
    $('effect-count').textContent = `${count} / ${EFFECT_CLASSES.length}`;
    $('no-results').hidden = count > 0;
}
function select(key) {
    stopAll(false);
    selected = key;
    $('mobile-effect').value = key;
    const effect = current();
    $('effect-name').textContent = label(key);
    $('effect-class').textContent = `${effect.constructor.name} / ${key}`;
    $('effect-kind').textContent = effect instanceof LoopingSound ? 'LOOP' : 'ONE-SHOT';
    $('effect-description').textContent = catalog[key][2];
    $('randomize').checked = effect.randomize;
    $('spatial').checked = effect.spatial;
    const voiceDraft = invalidDrafts.get(`${key}.maxVoices`);
    $('max-voices').value = voiceDraft?.raw ?? effect.maxVoices;
    $('max-voices').setAttribute('aria-invalid', String(Boolean(voiceDraft)));
    $('voices-error').textContent = voiceDraft?.message || '';
    $('voices-error').hidden = !voiceDraft;
    $('pan').value = pans.get(key) || 0;
    $('rotor-controls').hidden = key !== 'rotor';
    syncPan();
    syncTransport();
    for (const button of $('effect-list').querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.effect === key));
    renderParameters();
    updateEditorState();
    status(invalidDrafts.size ? $('export-status').textContent : 'Ready. Press Play to hear this effect.', invalidDrafts.size > 0);
}
function syncPan() {
    const value = Number($('pan').value);
    pans.set(selected, value);
    $('pan').disabled = !current().spatial;
    $('pan-value').textContent = !current().spatial ? 'Centered (spatial off)' : value === 0 ? 'Center' : `${Math.round(Math.abs(value) * 100)}% ${value < 0 ? 'left' : 'right'}`;
}
function draw() {
    const w = canvas.width, h = canvas.height;
    pen.clearRect(0, 0, w, h);
    pen.strokeStyle = '#35402e'; pen.lineWidth = 1;
    pen.beginPath();
    for (let x = 0; x <= w; x += 80) { pen.moveTo(x, 0); pen.lineTo(x, h); }
    for (let y = 0; y <= h; y += 45) { pen.moveTo(0, y); pen.lineTo(w, y); }
    pen.stroke();
    peak = 0;
    if (analyser) analyser.getFloatTimeDomainData(samples);
    pen.strokeStyle = '#d9eb90'; pen.lineWidth = 2; pen.beginPath();
    for (let x = 0; x < w; x++) {
        const sample = samples ? samples[Math.floor(x * samples.length / w)] : 0;
        peak = Math.max(peak, Math.abs(sample));
        const y = h / 2 - sample * h * .45;
        if (x === 0) pen.moveTo(x, y); else pen.lineTo(x, y);
    }
    pen.stroke();
    $('voice-count').textContent = `${current().voiceCount} / ${current().maxVoices} voices`;
    $('context-state').textContent = engine.ctx ? `Audio ${engine.ctx.state}` : 'Audio idle';
    if (rotor.running) rotor.update({ speed: Number($('speed').value) });
    for (const key of ['warpigEngine', 'frmFighterEngine']) {
        const jet = engine.effect(key);
        if (jet.running) jet.update({ pan: jet.spatial ? pans.get(key) || 0 : 0 });
    }
    const minigun = engine.effect('minigun');
    if (minigun.running) {
        const spin = minigunStartedAt === null ? 0 : Math.max(.001, Math.min(1, (engine.ctx.currentTime - minigunStartedAt) / .6));
        minigun.update({ spin, firing: spin >= 1 });
    }
    frame = requestAnimationFrame(draw);
}
$('play').addEventListener('click', play);
$('burst').addEventListener('click', burst);
$('stop-all').addEventListener('click', () => stopAll());
$('search').addEventListener('input', renderList);
$('mobile-effect').addEventListener('change', () => select($('mobile-effect').value));
$('randomize').addEventListener('change', () => { current().randomize = $('randomize').checked; });
$('spatial').addEventListener('change', () => { stopAll(false); current().spatial = $('spatial').checked; syncPan(); updateEditorState(); });
$('pan').addEventListener('input', syncPan);
$('volume').addEventListener('input', () => {
    engine.configure({ volume: Number($('volume').value) / 100, music: false });
    $('volume-value').textContent = `${$('volume').value}%`;
});
$('speed').addEventListener('input', () => { $('speed-value').textContent = `${Math.round(Number($('speed').value) * 100)}%`; });
$('max-voices').addEventListener('input', () => {
    stopAll(false);
    const value = Number($('max-voices').value);
    const message = !Number.isInteger(value) || value < 1 || value > 128 ? 'Max voices must be a whole number from 1 to 128.' : '';
    if (message) invalidDrafts.set(`${selected}.maxVoices`, { raw: $('max-voices').value, message });
    else { invalidDrafts.delete(`${selected}.maxVoices`); current().maxVoices = value; }
    $('max-voices').setAttribute('aria-invalid', String(Boolean(message)));
    $('voices-error').textContent = message; $('voices-error').hidden = !message;
    status(message || `Voice limit set to ${value}. Included in CSV download.`, Boolean(message));
    updateEditorState();
});
$('reset').addEventListener('click', () => {
    stopAll(false);
    const { spatial, maxVoices, ...params } = SOUND_DATA[selected];
    Object.assign(current(), { randomize: true, spatial, maxVoices, params: structuredClone(params) });
    for (const key of invalidDrafts.keys()) if (key.startsWith(`${selected}.`)) invalidDrafts.delete(key);
    pans.set(selected, 0);
    if (selected === 'rotor') { $('speed').value = .5; $('speed-value').textContent = '50%'; }
    select(selected);
    if (!invalidDrafts.size) status('Effect defaults restored. Master volume is unchanged.');
});
$('download-csv').addEventListener('click', downloadCsv);
document.addEventListener('keydown', event => { if (event.key === 'Escape') stopAll(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(false); });
window.addEventListener('pagehide', () => {
    stopAll(false); cancelAnimationFrame(frame);
    // Suspend instead of closing so a back/forward-cache return can resume.
    engine.ctx?.suspend().catch(() => {});
});
window.addEventListener('pageshow', event => { if (event.persisted) draw(); });
// Read-only diagnostics for browser checks; never exposes the engine itself.
window.audioLabSnapshot = () => ({
    selected, context: engine.ctx?.state || 'idle', voices: engine.voices.size,
    randomize: current().randomize, spatial: current().spatial, maxVoices: current().maxVoices,
    pan: pans.get(selected) || 0, volume: engine.volume, rotor: rotor.running, peak,
    voicePans: [...current().voices].map(voice => voice.panner?.pan.value ?? 0),
    parameters: structuredClone(current().params), invalidFields: invalidDrafts.size
});
for (const [group, keys] of groups) {
    const section = document.createElement('optgroup');
    section.label = group;
    for (const key of keys) section.append(new Option(label(key), key));
    $('mobile-effect').append(section);
}
renderList(); select(selected);
draw();
