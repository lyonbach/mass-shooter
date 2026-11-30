import { Renderer } from './renderer.js';
import { clamp } from './core.js';
import { environmentFor, generateProps } from './environment.js';
import { generateMissionMap, MISSION_WORLD } from './game/mission-map.js';
import { createMissionBlueprint, validateMissionBlueprint, MissionBlueprintError, MISSION_GRID, MISSION_ENEMY_TYPES, MISSION_MAX_DEFENDERS, MISSION_EDITOR_DRAFT_KEY, MISSION_EDITOR_PLAY_KEY } from './game/mission-blueprint.js';

const $ = id => document.getElementById(id);
const canvas = $('mission-map'), board = $('map-board'), form = $('mission-properties');
const renderer = new Renderer(canvas, { effects: true, shake: false }), c = renderer.ctx;
const { width: W, height: H } = MISSION_WORLD;
const markerNames = { insertion: 'Insertion', bridge: 'Bridge', crossing: 'Far bank' };
const camera = { zoom: 1, panX: 0, panY: 0 };
const newSeed = () => Math.floor(Math.random() * 0x100000000);
let blueprint = createMissionBlueprint(newSeed()), map = null, props = [];
let selected = 'bridge', pending = false, drag = null, pixelRatio = 1, scheduledDraw = 0;

function status(message, error = false) {
  $('editor-status').textContent = message;
  $('editor-status').classList.toggle('error', error);
}

function report(error) {
  console.error('Mission editor action failed', error);
  status(error.message, true);
}

function attempt(action) {
  try { action(); return true; }
  catch (error) { report(error); return false; }
}

function saveDraft() {
  try {
    localStorage.setItem(MISSION_EDITOR_DRAFT_KEY, JSON.stringify(blueprint));
    $('storage-status').textContent = 'Applied draft saved in this browser. Export JSON for a portable backup.';
    $('storage-status').classList.remove('error');
  } catch (error) {
    console.error('Unable to autosave mission draft', error);
    $('storage-status').textContent = 'Autosave failed. Export JSON before leaving to preserve your mission.';
    $('storage-status').classList.add('error');
  }
}

function view() {
  const rect = board.getBoundingClientRect();
  const scale = Math.max(.001, Math.min((rect.width - 36) / W, (rect.height - 36) / H) * camera.zoom);
  return { rect, scale, left: (rect.width - W * scale) / 2 + camera.panX, top: (rect.height - H * scale) / 2 + camera.panY };
}

function worldPoint(event) {
  const { rect, scale, left, top } = view();
  return { x: (event.clientX - rect.left - left) / scale, y: (event.clientY - rect.top - top) / scale };
}

function drawMarker(key, scale) {
  const point = map.landmarks[key], x = point[0] * W, y = point[1] * H;
  const color = key === selected ? '#efffaa' : key === 'insertion' ? '#a4d8ff' : '#f6d29b';
  c.save(); c.translate(x, y); c.lineWidth = 2 / scale;
  c.fillStyle = '#152115ee'; c.strokeStyle = color;
  c.beginPath(); c.arc(0, 0, 9 / scale, 0, Math.PI * 2); c.fill(); c.stroke();
  c.font = `bold ${11 / scale}px monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = color; c.fillText(key === 'insertion' ? 'I' : key === 'bridge' ? '1' : '2', 0, 0);
  const label = markerNames[key], width = c.measureText(label).width + 12 / scale;
  c.fillStyle = '#152115ee'; c.fillRect(-width / 2, -34 / scale, width, 18 / scale);
  c.fillStyle = color; c.fillText(label, 0, -25 / scale); c.restore();
}

function draw() {
  const { rect, scale, left, top } = view();
  c.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  c.fillStyle = '#0a110c'; c.fillRect(0, 0, rect.width, rect.height);
  if (!map) return;
  c.save(); c.translate(left, top); c.scale(scale, scale);
  c.beginPath(); c.rect(0, 0, W, H); c.clip();
  const bounds = { left: Math.max(0, -left / scale), top: Math.max(0, -top / scale), right: Math.min(W, (rect.width - left) / scale), bottom: Math.min(H, (rect.height - top) / scale) };
  if (renderer.drawTerrain(c, bounds, scale * pixelRatio) && !scheduledDraw)
    scheduledDraw = requestAnimationFrame(() => { scheduledDraw = 0; draw(); });
  for (const prop of props)
    if (prop.x > bounds.left - 40 && prop.x < bounds.right + 40 && prop.y > bounds.top - 40 && prop.y < bounds.bottom + 40) renderer.prop(c, prop, 0);
  if ($('show-collision').checked) {
    for (const building of renderer.geometry.buildings) {
      const radius = building.hw + building.hh;
      if (building.x + radius < bounds.left || building.x - radius > bounds.right || building.y + radius < bounds.top || building.y - radius > bounds.bottom) continue;
      c.save(); c.translate(building.x, building.y); c.rotate(building.angle);
      c.fillStyle = '#ff665b55'; c.strokeStyle = '#ffb29c'; c.lineWidth = 1 / scale;
      c.fillRect(-building.hw, -building.hh, building.hw * 2, building.hh * 2);
      c.strokeRect(-building.hw, -building.hh, building.hw * 2, building.hh * 2); c.restore();
    }
  }
  if ($('show-grid').checked) {
    const { columns, rows } = map.tiles;
    c.beginPath(); c.strokeStyle = '#d6e8aa38'; c.lineWidth = 1 / scale;
    for (let x = 0; x <= columns; x++) { c.moveTo(x * W / columns, 0); c.lineTo(x * W / columns, H); }
    for (let y = 0; y <= rows; y++) { c.moveTo(0, y * H / rows); c.lineTo(W, y * H / rows); }
    c.stroke(); c.font = `${10 / scale}px monospace`; c.fillStyle = '#d6e8aa'; c.textAlign = 'left'; c.textBaseline = 'top';
    const labelStep = Math.max(1, Math.ceil(28 / (W / columns * scale)));
    for (let x = 0; x < columns; x += labelStep) c.fillText(String(x), x * W / columns + 6 / scale, 5 / scale);
    for (let y = labelStep; y < rows; y += labelStep) c.fillText(String(y), 6 / scale, y * H / rows + 5 / scale);
  }
  if ($('show-spawns').checked) {
    c.fillStyle = '#9cf2c3';
    for (const point of map.spawnPoints) {
      c.beginPath(); c.arc(point[0] * W, point[1] * H, 2.5 / scale, 0, Math.PI * 2); c.fill();
    }
  }
  for (const objective of blueprint.objectives.filter(item => item.target)) {
    const point = map.landmarks[objective.target];
    c.beginPath(); c.arc(point[0] * W, point[1] * H, objective.radius, 0, Math.PI * 2);
    c.fillStyle = '#dbea9b12'; c.fill(); c.strokeStyle = '#e9f9a9bb'; c.lineWidth = 1.5 / scale;
    c.setLineDash([5 / scale, 4 / scale]); c.stroke(); c.setLineDash([]);
  }
  if (drag?.mode === 'marker' && drag.moved) {
    c.fillStyle = '#eaff8e38';
    c.fillRect(drag.column * W / map.tiles.columns, drag.row * H / map.tiles.rows, W / map.tiles.columns, H / map.tiles.rows);
  }
  for (const key of Object.keys(markerNames)) drawMarker(key, scale);
  c.restore();
  $('zoom-value').value = `${Math.round(camera.zoom * 100)}%`;
}

function resize() {
  const rect = board.getBoundingClientRect();
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(rect.width * pixelRatio));
  canvas.height = Math.max(1, Math.round(rect.height * pixelRatio));
  draw();
}

function updateLayoutBounds() {
  const river = Number($('river-column').value);
  if (Number.isInteger(river) && river >= 3 && river <= MISSION_GRID.columns - 4) {
    $('insertion-column').max = river - 1; $('crossing-column').min = river + 1;
  }
}

function updateEnemyFields() {
  const custom = $('enemy-composition').value === 'custom';
  $('automatic-enemies').hidden = custom; $('custom-enemies').hidden = !custom;
  $('defenders').disabled = custom; $('defenders').max = MISSION_MAX_DEFENDERS;
  let total = 0, valid = true;
  for (const type of MISSION_ENEMY_TYPES) {
    const input = $(`count-${type}`), count = input.value.trim() === '' ? NaN : Number(input.value);
    input.disabled = !custom; input.max = MISSION_MAX_DEFENDERS;
    valid &&= Number.isInteger(count) && count >= 0 && count <= MISSION_MAX_DEFENDERS;
    total += count;
  }
  const tooMany = custom && total > MISSION_MAX_DEFENDERS;
  $('enemy-composition').setCustomValidity(tooMany ? `Total regular enemies must not exceed ${MISSION_MAX_DEFENDERS}.` : '');
  $('enemy-count-total').textContent = valid ? `${total} regular enemies / maximum ${MISSION_MAX_DEFENDERS}. Final boss not included.` : 'Enter a whole number for each enemy type.';
  $('enemy-count-total').classList.toggle('error', !valid || tooMany);
}

function writeForm() {
  $('river-column').max = MISSION_GRID.columns - 4; $('route-row').max = MISSION_GRID.rows - 2;
  $('crossing-column').max = MISSION_GRID.columns - 2;
  const values = {
    'mission-name': blueprint.name, seed: blueprint.seed, defenders: blueprint.defenders ?? '',
    boss: blueprint.objectives[3].enemy, time: blueprint.time,
    'river-column': blueprint.layout.riverColumn, 'route-row': blueprint.layout.routeRow,
    'insertion-column': blueprint.layout.insertionColumn, 'crossing-column': blueprint.layout.crossingColumn,
    'reach-radius': blueprint.objectives[0].radius, 'hold-radius': blueprint.objectives[1].radius,
    'hold-seconds': blueprint.objectives[1].seconds
  };
  for (const [id, value] of Object.entries(values)) $(id).value = value;
  $('enemy-composition').value = blueprint.enemyCounts ? 'custom' : 'automatic';
  for (const type of MISSION_ENEMY_TYPES) $(`count-${type}`).value = blueprint.enemyCounts?.[type] ?? 0;
  updateEnemyFields();
  $('time').disabled = blueprint.objectives[3].enemy === 'commander';
  updateLayoutBounds();
}

function readForm() {
  const number = id => $(id).value.trim() === '' ? NaN : Number($(id).value);
  const customEnemies = $('enemy-composition').value === 'custom';
  return validateMissionBlueprint({
    ...blueprint, name: $('mission-name').value, seed: number('seed'), time: $('time').value,
    defenders: customEnemies || $('defenders').value.trim() === '' ? null : number('defenders'),
    enemyCounts: customEnemies ? Object.fromEntries(MISSION_ENEMY_TYPES.map(type => [type, number(`count-${type}`)])) : null,
    layout: {
      riverColumn: number('river-column'), routeRow: number('route-row'),
      insertionColumn: number('insertion-column'), crossingColumn: number('crossing-column')
    },
    objectives: [
      { type: 'reach', target: 'bridge', radius: number('reach-radius') },
      { type: 'hold', target: 'crossing', radius: number('hold-radius'), seconds: number('hold-seconds') },
      { type: 'clear' }, { type: 'boss', enemy: $('boss').value }
    ]
  });
}

function commit(candidate, persist = true) {
  const firstPreview = !renderer.world;
  const validated = validateMissionBlueprint(candidate), generated = generateMissionMap(validated.seed, 1, validated);
  if (renderer.world) renderer.setMap(generated);
  else renderer.resize(MISSION_WORLD, board.getBoundingClientRect(), generated);
  const generatedProps = generateProps(environmentFor(generated), W, H, validated.seed, renderer.geometry);
  blueprint = validated; map = generated; props = generatedProps; pending = false;
  writeForm(); resize();
  $('reach-summary').textContent = `${blueprint.objectives[0].radius} unit radius`;
  $('hold-summary').textContent = `${blueprint.objectives[1].seconds}s / ${blueprint.objectives[1].radius} unit radius`;
  $('defender-summary').textContent = blueprint.enemyCounts
    ? `${Object.values(blueprint.enemyCounts).reduce((total, count) => total + count, 0)} enemies / exact per-type roster`
    : blueprint.defenders === null ? 'Count scales with difficulty' : `${blueprint.defenders} regular enemies`;
  $('boss-summary').textContent = blueprint.objectives[3].enemy === 'commander' ? 'Goliath Commander' : 'Goliath';
  $('map-info').textContent = `Seed ${blueprint.seed} / ${map.tiles.columns} x ${map.tiles.rows}`;
  status('Valid mission: connected road and Commander-clear main approach. Settings applied.');
  if (firstPreview) focusObjectives();
  if (persist) saveDraft();
}

function applyForm() {
  if (!form.reportValidity()) return false;
  return attempt(() => commit(readForm()));
}

function selectMarker(key) {
  selected = key;
  document.querySelectorAll('[data-landmark]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.landmark === selected)));
  $('selection').textContent = `Selected: ${markerNames[key]}`; draw();
}

function zoom(factor, clientX, clientY) {
  const before = view(), x = clientX ?? before.rect.left + before.rect.width / 2, y = clientY ?? before.rect.top + before.rect.height / 2;
  const anchor = worldPoint({ clientX: x, clientY: y });
  camera.zoom = clamp(camera.zoom * factor, .65, 64);
  const after = view();
  camera.panX += x - after.rect.left - after.left - anchor.x * after.scale;
  camera.panY += y - after.rect.top - after.top - anchor.y * after.scale;
  draw();
}

function focusObjectives() {
  if (!map) return;
  const points = ['insertion', 'bridge', 'crossing'].map(key => map.landmarks[key]);
  const left = Math.min(...points.map(point => point[0] * W)), right = Math.max(...points.map(point => point[0] * W));
  const y = map.landmarks.bridge[1] * H, { rect } = view();
  const fitScale = Math.max(.001, Math.min((rect.width - 36) / W, (rect.height - 36) / H));
  const scale = Math.min(Math.max(1, rect.width - 100) / Math.max(3600, right - left + 1200), Math.max(1, rect.height - 100) / 2400);
  camera.zoom = clamp(scale / fitScale, 1, 64);
  const actualScale = fitScale * camera.zoom;
  camera.panX = (W / 2 - (left + right) / 2) * actualScale; camera.panY = (H / 2 - y) * actualScale;
  draw();
}

form.addEventListener('submit', event => { event.preventDefault(); applyForm(); });
form.addEventListener('input', event => {
  if (event.target.id === 'boss') {
    const commander = $('boss').value === 'commander';
    if (commander) $('time').value = 'night';
    $('time').disabled = commander;
  }
  updateLayoutBounds(); updateEnemyFields(); pending = true;
  status('Unapplied settings. Apply / Generate to validate and rebuild the preview.');
});
$('reroll').addEventListener('click', () => {
  if (!form.reportValidity()) return;
  attempt(() => { const candidate = readForm(); candidate.seed = newSeed(); commit(candidate); });
});
$('validate').addEventListener('click', () => {
  if ((pending || !map) && !applyForm()) return;
  status('Valid: blueprint version, pinned layout, road connectivity and Commander route clearance. Enemy entry is checked at runtime.');
});
$('play').addEventListener('click', () => {
  if ((pending || !map) && !applyForm()) return;
  try { sessionStorage.setItem(MISSION_EDITOR_PLAY_KEY, JSON.stringify(blueprint)); }
  catch (error) {
    console.error('Unable to transfer editor mission to game', error);
    status('Play could not start because browser session storage is unavailable. Export your blueprint and use a local web server.', true);
    return;
  }
  window.location.assign('index.html?mission=editor');
});
$('export').addEventListener('click', () => {
  if ((pending || !map) && !applyForm()) return;
  attempt(() => {
    const url = URL.createObjectURL(new Blob([`${JSON.stringify(blueprint, null, 2)}\n`], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url; link.download = `${blueprint.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mission'}.json`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status('Mission blueprint exported as JSON.');
  });
});
$('import').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > 65536) throw new MissionBlueprintError('Blueprint files must be 64 KB or smaller.');
    const imported = JSON.parse(await file.text());
    commit(imported); focusObjectives();
    status(imported.version === 1 ? 'Version 1 mission upgraded to 64 x 64. Landmark spacing preserved near the center.' : 'Mission imported, validated and applied.');
  } catch (error) { report(error); }
  finally { event.target.value = ''; }
});
document.querySelectorAll('[data-landmark]').forEach(button => button.addEventListener('click', () => selectMarker(button.dataset.landmark)));
for (const id of ['show-grid', 'show-collision', 'show-spawns']) $(id).addEventListener('change', draw);
$('zoom-in').addEventListener('click', () => zoom(1.3));
$('zoom-out').addEventListener('click', () => zoom(1 / 1.3));
$('fit').addEventListener('click', () => { camera.zoom = 1; camera.panX = camera.panY = 0; draw(); });
$('focus-objectives').addEventListener('click', focusObjectives);
canvas.addEventListener('wheel', event => {
  event.preventDefault(); zoom(Math.exp(-event.deltaY * .0015), event.clientX, event.clientY);
}, { passive: false });
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !map || drag) return;
  const point = worldPoint(event), { scale } = view();
  const nearest = Object.keys(markerNames).map(key => ({
    key, distance: Math.hypot(map.landmarks[key][0] * W - point.x, map.landmarks[key][1] * H - point.y) * scale
  })).sort((a, b) => a.distance - b.distance)[0];
  const marker = nearest.distance <= 18 ? nearest.key : null;
  if (marker) selectMarker(marker);
  if (marker && pending) { status('Apply pending settings before moving landmarks.', true); return; }
  drag = { id: event.pointerId, mode: marker ? 'marker' : 'pan', marker, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, moved: false };
  canvas.setPointerCapture(event.pointerId); canvas.classList.add('dragging'); event.preventDefault();
});
canvas.addEventListener('pointermove', event => {
  if (!drag || drag.id !== event.pointerId) return;
  drag.moved ||= Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 5;
  if (drag.mode === 'pan') { camera.panX += event.clientX - drag.x; camera.panY += event.clientY - drag.y; }
  else {
    const point = worldPoint(event);
    drag.column = Math.floor(point.x / W * map.tiles.columns); drag.row = Math.floor(point.y / H * map.tiles.rows);
  }
  drag.x = event.clientX; drag.y = event.clientY; draw();
});
canvas.addEventListener('pointerup', event => {
  if (!drag || drag.id !== event.pointerId) return;
  const completed = drag; drag = null; canvas.classList.remove('dragging');
  if (completed.mode === 'marker' && completed.moved) {
    attempt(() => {
      const candidate = structuredClone(blueprint);
      if (completed.marker === 'bridge') {
        candidate.layout.riverColumn = completed.column; candidate.layout.routeRow = completed.row;
      } else {
        if (completed.row !== candidate.layout.routeRow) throw new MissionBlueprintError('Insertion and far bank must stay on the main road row.');
        candidate.layout[completed.marker === 'insertion' ? 'insertionColumn' : 'crossingColumn'] = completed.column;
      }
      commit(candidate);
    });
  }
  draw();
});
for (const type of ['pointercancel', 'lostpointercapture']) canvas.addEventListener(type, event => {
  if (drag?.id === event.pointerId) { drag = null; canvas.classList.remove('dragging'); draw(); }
});
window.addEventListener('beforeunload', event => {
  if (pending) { event.preventDefault(); event.returnValue = ''; }
});

let draftReadFailed = false, migratedDraft = false;
try {
  const saved = localStorage.getItem(MISSION_EDITOR_DRAFT_KEY);
  if (saved !== null) {
    const parsed = JSON.parse(saved);
    blueprint = validateMissionBlueprint(parsed); migratedDraft = parsed.version === 1;
  }
} catch (error) {
  console.error('Unable to restore mission draft', error); draftReadFailed = true;
}
writeForm();
document.querySelectorAll('[data-action], [data-landmark], fieldset').forEach(element => element.disabled = false);
$('time').disabled = blueprint.objectives[3].enemy === 'commander';
$('load-warning').hidden = true;
const initialCommitted = attempt(() => commit(blueprint, !draftReadFailed));
if (initialCommitted && migratedDraft) status('Saved version 1 draft upgraded to 64 x 64. Landmark spacing preserved near the center.');
if (draftReadFailed) {
  $('storage-status').textContent = 'Saved draft could not be restored. A new unsaved mission is shown. Import a JSON backup or apply to save a replacement.';
  $('storage-status').classList.add('error');
}
new ResizeObserver(resize).observe(board);
