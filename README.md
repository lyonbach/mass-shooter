# Mass Shooter - Blackout Protocol

A polished, top-down helicopter survival shooter. Fly the AH-07 Nighthawk through increasingly difficult enemy waves, choose upgrades between sorties, and face the Goliath command vehicle every fifth wave.

Wave maps use a fixed 4800×4800 world, equivalent to 12×12 tiles at 400 world units each. Window resizing changes the visible area, not the battlefield size. Existing Wave layouts are retained; Test Range uses its own forest map of 2×2 screens: a one-screen clearing surrounded by trees, with four corridors through which ground enemies enter from offscreen. Tune it in `game/test-range.js`.

## Play locally

Double-click `index.html` to play. The included `blackout.js` bundle works without a server or internet connection.

For development, serve this folder with any static HTTP server. For example:

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open http://localhost:8080.

No dependency installation or API keys are needed. All visuals are rendered in Canvas. Music and effects use Web Audio; the game has synthesized music scores when custom tracks are not present. The Turkish interface scales to desktop, tablet, and phone screens.

### Mission testing

Missions and Test Range are hidden from the normal menu while development continues. For testing, open http://localhost:8080/index.html?mode=missions and press **Start operation**, or choose **Open test range** from that testing menu. Opening the normal URL defaults to Wave mode with no Test Range button. See [Testing](#testing) for local/AWS URL combinations and debugging options.

Reach the marked bridge, hold its far bank for 12 seconds and clear all defenders, then defeat the Goliath to unlock your next upgrade and mission. Every third mission ends with a Goliath Commander instead.

`game/mission-map.js` builds a seeded 64×64 tile map using weighted minimum-entropy collapse, bitset edge-constraint propagation, an entropy priority queue and bounded retries. Each tile remains 400 world units wide: the fixed world is 25,600×25,600, independent of window size. The river, bridge and insertion-to-exit route are reserved before collapse. The generator checks road connectivity and ground clearance along the main route; compounds stay outside its corridor. Default objectives sit near the middle of the larger battlefield. The HUD displays the map seed for reporting problematic layouts.

Mission tiles retain their connection masks and carry seeded surface materials, variants and detail orientations. The preview uses a forest surface family: grass, dry grass, soil, gravel and mud. `terrain.js` blends these in world space and adds riverbank transitions and decorative bridge approaches. Mission rendering uses a bounded cache of 1024-unit terrain chunks plus a small overview for distant zoom; it never creates a full-world canvas. Shared world coordinates keep adjacent chunks deterministic. Geometry queries use spatial buckets rather than scanning the entire map. These surfaces and markings do not change collision, spawn geometry or mission objectives; Wave mode keeps its existing ground materials and rendering. Terrain is free of survey grids, coordinates and sector-name overlays.

Mission roads form continuous paths with rounded bends; disconnected road fragments are removed. Main roads use worn asphalt and faded centerlines; service roads are unmarked dirt tracks. Both have softened gravel verges, wheel wear and seeded surface detail. Main roads are 120 world units wide and service roads 84, with markings interrupted at junctions. Only the bridge and its tapered approaches widen for Commander clearance.

`game/missions.js` handles objective stages and safe spawn candidates. Enemies enter beyond the camera with body-size clearance, including bosses. Missions sample safe offscreen perimeter positions and map spawn points, retrying rather than spawning visibly when no suitable point is available. Mission scores and best scores stay local and separate from Wave mode; this preview does not contribute to account statistics, badges or the leaderboard. Wave mode and Test Range remain available.

### Mission editor

The editor is a development tool, not currently linked from the game. Its source is retained for future map authoring. Run `npm start` and open http://localhost:8080/editor.html to access it directly. It uses source modules and needs a web server; unlike the bundled game, it cannot be opened directly with `file://`.

The editor builds bridge-assault blueprints on a 64×64 forest map. It initially focuses on the objectives; **Fit map** shows the entire battlefield, while **Focus objectives** returns to the mission area. Zoom reaches 64× the fit view for detailed placement. Drag the bridge to move the river column and main road row together. Insertion and far-bank markers slide along that road, on opposite riverbanks; numeric fields offer the same placement controls. Configure capture radii, hold duration, enemy composition, lighting and Goliath variant. Commander missions require night lighting. Surrounding compounds and terrain remain procedural.

**Apply / Generate** validates settings and rebuilds the preview using the game's renderer, prop placement and geometry. **Reroll surroundings** changes only the seed, preserving layout pins, objectives and enemy settings. Placement grid, building-collision and spawn-candidate overlays are editor-only. Validation checks the blueprint and the connected main approach with Commander clearance; safe enemy entry is checked during play.

Choose **Automatic mix** to retain normal enemy-type progression, with a blank defender total for difficulty-based counts or an explicit total. Choose **Exact counts by type** to specify tanks, drones, artillery, kamikazes, AA guns, rocket launchers, HM-AJ Warpig jets and FRM Fighters independently. The editor displays the combined total, capped at 2,000 regular enemies per mission. Zero excludes a type; all zeros skip regular defenders. Exact rosters bypass normal type-unlock waves and spawn gradually in a seed-shuffled order. A failed offscreen spawn retries the same roster entry without consuming its count. The separately selected final boss is not part of this budget. Automatic default mission counts and spawn intervals are unchanged.

Applied changes autosave locally. **Export JSON** saves a portable, versioned blueprint; **Import JSON** validates one before replacing the draft. `game/mission-blueprint.js` defines the version 3 format: `kind: "bridge-assault"`, name, seed, pinned layout, lighting, nullable defender count, nullable `enemyCounts` and four ordered objectives (reach, hold, clear, boss). For exact rosters, `defenders` is `null` and new exports contain eight `enemyCounts` keys (`tank`, `drone`, `artillery`, `kamikaze`, `aa`, `rocketSemi`, `warpig`, `frmFighter`) with non-negative integer counts. Older version 3 blueprints without the two jet counts load with zero jets; legacy jet keys are converted on import. Blueprints containing both an old and new key for the same aircraft are rejected. Totals above 2,000, unknown types and conflicting automatic/per-type budgets are rejected.

Version 1 drafts and imports are upgraded by centering their original 11×9 layout within the new grid, preserving distances between landmarks and the existing encounter settings. Version 2 blueprints retain their 64×64 layout and automatic composition. New exports use version 3; per-type budgets require version 3 so older game builds reject them rather than silently substituting automatic enemies.

**Play mission** transfers the applied blueprint to the game in the same tab using session storage. Press **Start operation** to play; no account is required for editor missions. The edited mission is played first, then upgrades lead to normal generated missions. Retry starts with the edited mission again. **Use generated missions** clears the override. Editor runs remain local and never submit account statistics or rankings.

### Renderer visual review

With the static server running, open http://localhost:8080/visual-review.html.
This developer-only fixture renders two independent, frozen states with the actual
`Renderer`. Adjust heading, cannon aim, bank, pitch, velocity, heat, visual time,
muzzle, multiple flares, dash, hit, explosion, gun round/tracer, effects quality
and reduced motion per panel.
Copy A to B for a baseline, then change one control; Reset both restores the
initial views. The default canvas displays one CSS pixel per world unit where
space permits; select Enlarge 2× for detail. Heat, velocity and reduced-motion
responses depend on the renderer version being reviewed; main may not visualize
heat or distinguish tracers. Reduced motion emulates the renderer's media
query independently for each draw, not a full gameplay simulation. The fixed
time slider lets you compare rotor and other time-dependent phases without an
animation loop. No settings are saved or applied to the game.

## Environment

`environment.js` describes a battlefield independently of the game mode. `environmentFor(map)` merges base defaults, the layout defaults (`desert`, `forest`, `canyon`, `tundra`, `ocean`) and an optional `map.environment` override, so waves, missions and generators can all supply their own spec:

```js
{ time: 'day|dawn|dusk|night', weather: { type: 'none|dust|fog|rain|overcast|blizzard', intensity: 0..1, wind: [x, y] },
  density: { rocks, vegetation, craters, props }, vegetation: ['scrub', 'tree', 'pine', 'deadtree', 'cactus'],
  landing: [x, y], compounds: [[x, y, scale]], roads: [{ pts, curve, width, shoulder, surface, edge, centre }],
  rivers: [{ pts, width }], lakes: [[x, y, rx, ry, rotation]] }
```

Coordinates are fractions of the world size. Roads that cross rivers get bridges automatically; ground enemies cannot enter water and route to a bridge, while drones and kamikazes fly over. `generateProps` places seeded destructible props (crates, barrels, sandbags). Explosive barrels and petrol pumps damage nearby enemies, chain-damage other props, and hurt the helicopter within blast range. Player blast damage uses normal difficulty scaling and brief hit protection, preventing instant damage stacking from a chain reaction. Wave mode still takes its levels from `levels.csv`, whose optional `time` (`day|dawn|dusk|night`) and `weather` (`none|dust|fog|rain|overcast|blizzard`) columns override the layout defaults when filled in (e.g. `NIGHT WATCH` is a rainy night).

Shared weather appearance is tuned in `environment.js` through `WEATHER_VISUALS` and `TIME_OF_DAY`. Fog uses map-seeded, world-anchored banks and a continuous haze. The banks form a cached seamless field that drifts with both wind axes, independent of camera movement, zoom and viewport size; zero wind leaves them stationary. Rain has three times the previous streak density, with longer, faster and brighter drops. Night lighting darkens both terrain and dynamic world objects, while HUD text, warnings and aiming indicators remain undimmed. Night fog uses a darker blue-gray palette instead of whitening the battlefield. Weather types, configured intensity and scheduling are unchanged. Weather overlays still respect the effects setting and freeze their motion with reduced motion; night darkness remains active independently of effects quality. These settings apply to all biomes in both Wave and Mission modes.

### Biome content

Each biome has its own folder under `biomes/`: `desert/`, `forest/`, `canyon/`, `tundra/` and `ocean/`. Its `config.js` owns the default environment and main-road route; `props.js` owns custom prop definitions and placement settings. `biomes/shared/props.js` provides reusable crates, barrels, sandbags and the default placement mix. Rendering, collision checks, damage, lighting and weather stay shared. `levels.csv` still selects the layout and supplies per-level colors, lighting, weather and Wave pacing.

Tundra uses dense seeded pine groves rather than uniform coverage, so heavy forest pockets alternate with open valleys and blizzard visibility. Frozen channels cut through snow banks, while collidable ridges create raised-looking barriers with wind-packed caps. The tundra atmosphere uses hundreds of fast diagonal snowflakes plus a pale veil; effects off disables this moving layer but keeps the snow-covered terrain.

Vehicle palettes live in `vehicle-paint.csv`. A `default` type sets a biome's shared palette; an enemy type such as `kamikaze` overrides it, with blank cells inheriting that biome's defaults. `armor`, `dark` and `light` control the main paint tones; `patch1` and `patch2` color the camouflage shapes kept in `biomes/<biome>/vehicles.js`. Set `camouflage=false` for solid paint and `hazard=true` for dark kamikaze hull bands. Kamikazes retain their biome camouflage (olive paint in Canyon) with amber warning lights configured through `beacon`, `beaconCore` and `beaconGlow`. They shine steadily at a distance and flash twice per second within 400 world units of the helicopter; tune `beaconFlashRange` (zero disables flashing) and `beaconFlashRate` (flashes per second). Reduced-motion mode keeps the lights steady; disabling effects removes the soft glow but keeps the warning lights and proximity flashing. Colors accept `#RRGGBB` or `#RRGGBBAA`; flags accept `true` or `false`. Biomes without a default row retain the renderer's original colors for unlisted enemies. Overrides affect living enemies, not wrecks, and apply to both Wave and Mission maps. Run `npm run build` after edits to regenerate `vehicle-paint-data.js` and the offline bundle; invalid colors, flags, types, duplicate rows and incomplete palettes fail the build.

To add a desert prop, edit only `biomes/desert/props.js`, then rebuild:

1. Add a uniquely named entry to `DESERT_PROPS.types` with positive `health` and `radius`, non-negative `points`, and a `draw(context, prop, { flash, damaged, ellipse, path, shadow, time })` function. Drawing uses local coordinates centered on the prop, already rotated by `prop.rot`. Shared code handles shadows and default rubble and supplies flash/damage state; optional `roundShadow`, `hitColor` and `debrisColor` customize those details. `customShadow: true` disables the automatic box shadow; the supplied local-coordinate `shadow` vector follows the scene's time-of-day lighting regardless of the prop's rotation. `drawDestroyed(context, prop, { ellipse, path, time })` can draw biome-specific remains instead of the default rubble.
2. Add `{ type: 'yourPropName', weight: 2 }` to `placement.compoundPool` or `placement.roadPool`, copying the shared pool with array spread when retaining existing entries. Weights are relative. `compoundCount: { min, extra }` and `roadCount` control placement attempts before the environment's prop-density multiplier.
3. Optionally add `cluster: [{ offset: [17, 3], chance: 0.5 }]` for nearby companions at world-space offsets; omit `type` to repeat the original prop. An explosive prop also sets `explosive: true`, positive `explosionRadius`, `explosionDamage` and `chainDamage`. Only actual barrel/crate variants should opt into `statistic: 'barrelsDestroyed'` or `'cratesDestroyed'`.

Existing definitions can be reused with object spread from `SHARED_PROP_TYPES`. New prop types register automatically; no renderer or combat switch needs updating. Invalid definitions, duplicate names and invalid biome placement pools report explicit errors during the build and module initialization.

Destroyed explosive props burn automatically; set `flammable: true` for other props, as used by desert fuel canopies and watchtowers. They reuse vehicle-wreck flames, sparks and lingering smoke: fire fades over 14 seconds, with smoke emitted for 18 seconds before the remaining puffs disperse. Flames scale to the prop's size, freeze while paused, and leave the existing ruins behind. Lingering fire is visual only; blast damage is unchanged.

Fuel pumps and canopies use `destructionEffect: 'fuel'` for layered orange fireballs, pressure rings, heavy black smoke, debris and staggered secondary bursts. These effects use cached sprites and the shared particle budget, simplify with low effects or reduced motion, and never add blast damage or chain-reaction range. Secondary bursts freeze while paused and are discarded when their prop is removed.

Desert maps also place roadside fuel stops (a canopy, three explosive petrol pumps and barrels) and compound watchtowers with sandbags. Towers are destructible scenery, not enemy weapons. `placement.landmarks` selects a root prop, `road` or `compound` anchor, and attempt count (per compound for compound anchors). `placementRadius` reserves ground clearance for a larger group; `rotateCluster: true` rotates companion offsets and headings with the root. Placement retries skip unsafe sites without forcing objects into roads, water, compounds or the landing area.

Additional desert landmarks include abandoned two-bay garages with fuel drums and spare cargo, wrecked two-truck convoys with spilled crates, and ruined outposts with broken wall sections, a watchtower, sandbags and supplies. At normal prop density, placement attempts three garages and three convoys along the main road, plus one outpost near each compound; unsafe sites may be skipped. Each structure, wall, truck and supply prop can be destroyed separately. Fuel drums retain their normal blast damage, while garages, trucks and outpost buildings burn down into custom remains. These groups are defined entirely in `biomes/desert/props.js`.

`biomes/desert/terrain.js` draws seeded dune fields with soft ridge shading and fine wind ripples, baked into the Wave terrain before roads and lighting. Tune their density and wind direction in the desert config's `environment.dunes`; density zero disables them. Dunes are decorative and never change collision or movement. Other biomes retain their existing content, and tiled missions select content using `tiles.biome` rather than the rotating Wave layout.

`biomes/desert/effects.js` adds rare drifting dust devils in dry desert weather: the first may appear after 45-90 seconds of play, with 90-180 seconds between subsequent appearances after each 16-20-second lifetime. The timer survives Wave changes. Whirlwinds stay anchored in world space, freeze while paused, and have no collision or damage. They are disabled with effects off, reduced motion, or rain.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD / arrows | Left virtual joystick |
| Aim | Mouse | Automatically tracks nearest enemy |
| Fire | Hold left click / Space | Hold ATEŞ |
| Homing rocket | E / right click | Small rocket button |
| Evasive dash | Shift | Small arrow button |
| Pause / resume | Escape / P | Pause button |
| Mute | M | Speaker button |
| Choose an upgrade | Click / 1, 2, 3 | Tap a card |

Rockets accelerate after launch and recharge individually. The machine gun heats with each shot; release fire to cool it, or wait three seconds for a fully overheated gun to cool before it can fire again. Faster firing upgrades build heat faster. The helicopter coasts briefly when movement is released, while dash briefly prevents damage. Battlefield supplies require hook retrieval (below). Consecutive kills raise the score multiplier up to ×5. Each cleared wave awards bonus points and a choice of upgrades. The battlefield rotates through desert, forest, and red-zone sectors each wave; every fifth wave includes a boss.

Choose Çaylak, Pilot, or As before a new run. Sound volume, music, screen shake, effects quality, difficulty, and your best score are saved locally when browser storage is available. Switching tabs automatically pauses the action. Reduced-motion preferences disable the tracking camera and screen shake by default.

Smoke uses cached 64×64 gradient puffs (four palettes, three stable shapes). Missile exhaust is emitted from the nozzle every 12 world units, or 24 with low effects or reduced motion; player missiles leave no exhaust before ignition. Emission is capped at 24 puffs per missile update and shares the 650-particle (180 with low effects) budget, so exceptionally long steps or a full budget can leave gaps.

## Crosshair gauges

With a mouse, every gauge sits on the crosshair. Its color is chosen in Settings: Green (default, the interface green), Neon green, White, Cyan or Red.

- Left: hull gauge and percentage, red at 25% or less. Right: cannon heat. The two swap sides near the left screen edge.
- Below: rocket pips, the next one filling as it recharges, with dash (blue) on their left and, on Ace, flares (pink) on their right. Each is a ring that closes while recharging and a solid dot when ready. The row moves above near the bottom edge.
- Above: active power-ups with their remaining time as a ring. Exact times stay in the top bar.
- Small red ticks inside the gauges point from the cursor toward each enemy within radar range of the helicopter, brighter when nearer and wider for bosses. EMP hides them, like the radar.
- Below 30% hull, random cockpit warning lights flash under the pips: OIL (red), CK TGT, LOW NP and LOW NG (amber). Two at first, three below 20%; below 10% red ENG1 and ENG2 join them. All lights flash together, with one short beep per flash; below 10% the beep becomes a continuous tone. They do not affect flight and clear once the hull is repaired. Touch screens show them under the helicopter.
- White diagonal ticks mark damage from the player's own shots; larger yellow ones a destroyed enemy or boss part. Burn damage and deflected shots show no mark.

Touch screens have no crosshair. They keep the hull panel, power-up icons beside the helicopter, and quarter-circle arcs around it: cannon heat below (appears above 75% and remains until fully cool), missile reload on the right, dash cooldown on the left, and flare cooldown above. The desktop radar stays hidden when mobile movement controls are shown.

## Boss debrief

After each regular Wave-mode wave, the debrief shows that wave's score, flight time, kills, damage, and weapon usage. Boss waves retain the full current-run report. For signed-in players, badges pop up at the top right as their thresholds are reached, shrink to small icons for the rest of the wave, and appear in that wave's debrief. The game still syncs permanent account awards with the server. Gameplay stays paused until **Continue to upgrades**; practice runs, Missions, and Test Range are excluded.

## Battlefield power-ups

Defeated enemies have a 30% drop chance, destroyed crates 50%, and bosses always drop one pickup. At half health or above, each of the eight types is equally likely. Below half health, the repair share increases linearly from 12.5% to 50% at quarter health, staying at 50% below that; the other seven types share the remaining chance equally. The bias uses current health as a fraction of maximum health when the pickup drops, including at jet impact. Tune `POWERUP_DROPS` and `POWERUP_REPAIR_BIAS` in `game/powerups.js`. Drops last 25 seconds; Test Range drops remain disabled.

Test Range has a **Power-up** selector listing all pickup types. The selected pickup spawns beside the helicopter on launch or restart; hover still to hook and activate it normally. Repair and rocket refills wait until needed. Turn on **Unlimited power-up** to have the selected power-up active from the start and never run out. Choose **None** for no supplied pickup; random drops remain disabled.

| Pickup | Effect |
| --- | --- |
| Green cross | Repairs up to 30 hull points. |
| Orange rocket | Refills the current rocket capacity without changing permanent upgrades. |
| Blue shield | Blocks all damage for 5 seconds. |
| Purple ammunition | Fires 50% faster with half the heat per shot for 10 seconds, multiplying permanent fire-rate upgrades. |
| Gold twin cannons | Replaces the center cannon with two front left/right cannons for 10 seconds: two bullets per volley at the normal cadence and heat cost. Stacks with Rapid Fire and permanent upgrades. |
| Coral twin rockets | Adds two racks with five unguided rockets each. E, right click and the mobile rocket button use these ten rockets before returning to homing missiles. They fly straight along the cannon aim at 1,100 units/s, faster than the homing missile top speed of 820, with the same damage and explosion behavior. |
| Orange flame | Gives incendiary cannon ammunition for 10 seconds. Each hit ignites a surviving enemy (including aircraft and bosses) for 3 seconds, dealing 1 damage each second. Repeat hits refresh the burn duration without resetting its damage cadence or stacking damage. Works with Double Cannon and Rapid Fire; rockets are unchanged. |
| Mint rotary gun | Replaces the cannon for 10 seconds. A 0.6-second motor spin-up precedes 75 rounds/s, half the upgraded cannon damage per round, triple spread and no heat. Releasing fire stops bullets immediately; the motor coasts down over 0.4 seconds, so quick bursts resume faster. |

Minigun fire uses a fractional shot clock rather than one shot per animation frame. Its continuous motor and firing loops share one audio voice instead of playing 75 separate reports each second; pausing, leaving combat, muting or expiration stops the loop. It overrides Double Cannon and fire-rate buffs while their timers keep counting down, but retains incendiary ammunition and damage upgrades. The ordinary cannon cools while the minigun is equipped and returns when it expires. Repeat minigun pickups refresh the 10-second timer without resetting spin. It uses the normal hook, timer HUD, hit/accuracy and single-shot kill statistics. Tune its gameplay values in `game/powerups.js` and audio in `sounds.csv`; the audio preview page includes its spin-up and firing loop.

Incendiary rounds retain their ignition effect in flight after the pickup timer expires. Burns already applied also finish normally after that timer expires. Burning enemies use the shared flame renderer; burn kills use normal score, drop, boss-phase and destruction handling. Burns and the pickup timer pause with gameplay.

Double Cannon refreshes to 10 seconds when collected again, without adding more barrels. Basic Rockets persist until spent; another pickup refills the extra racks to ten rather than stacking ammunition. A full extra rack cannot consume another pickup. Homing missile ammunition is not consumed by basic rockets and continues its normal recharge in the background. The normal rocket-refill pickup still refills homing missiles only. Side-mounted power-up indicators show the new cannon timer and basic-rocket ammunition; the classic rocket panel and brief ammo feedback show the currently selected rack. Attachments disappear when their timer or ammunition expires.

Within 120 world units, automatic harpoons hook the nearest usable pickups, up to three at once. Each travels with the helicopter as a separate swinging underslung load; flying away or dashing does not release them, and their expiry timers pause while carried. After each hook extends, release movement and hover nearly still for one continuous second to activate its pickup; firing and aiming are allowed. Each load has independent hook and activation progress, so usable cargo can activate together. Movement or dashing resets activation progress without dropping the cargo. Full-health repairs and full-rack rocket refills are not acquired; if a carried pickup becomes unnecessary, it stays attached until needed. The cables, progress rings and lower HUD show each hook's activation state. Indicators beside the helicopter show active effects with remaining seconds or ammunition and shrinking rings; equivalent text remains in the accessible toolbar. Repairs and rocket refills apply instantly. Repeat temporary pickups refresh their duration rather than stacking; different effects can coexist. Buffs, cargo motion and activation freeze during pauses and upgrade selection, survive Wave changes, and reset on a new run. Tune values in `game/powerups.js`, then rebuild.

## Wave tuning

Edit the pacing columns in `levels.csv` and run `npm run build`. Each data row configures its corresponding Wave, starting at wave 1. Waves 1–15 use Desert, waves 16–30 use Forest with varied seeds, lighting and weather, Canyon covers waves 31–45, Tundra covers waves 46–60, and Ocean covers waves 61–75. The optional `site` column picks one of the biome's `sites` (Ocean: `coast`, `platforms`, `open`), and `weatherIntensity` (0 to 1, default 0.7) sets the weather strength; at sea, a `blizzard`'s strength also drives the waves, sleet and lightning.

Each Wave receives a fresh random terrain seed, including on a new run or retry. This varies trees, props and terrain detail without modifying the CSV templates; biome order, roads, pond locations, lighting and enemy pacing still follow their configured layouts. The CSV seed remains available for fixed previews; Test Range has its own fixed seed. Mission generation keeps its separate seed handling.

| Column | Meaning |
| --- | --- |
| `enemyCount` | Regular enemy budget on Normal; Easy multiplies it by 0.8 and Hard by 1.2, rounded to the nearest integer. Bosses are additional. |
| `spawnInterval` | Seconds between reinforcement groups, after the initial 2.4-second delay. |
| `spawnBatch` | Maximum enemies per group, entering from different offscreen directions where safe positions are available. |
| `maxActive` | Maximum living enemies at once, including bosses. Groups wait for free slots. |

Forest's reduced budgets are stored directly in `enemyCount`: 48 for most Forest waves and 54 for NIGHT WATCH. Wave mode applies no additional biome-specific count multiplier.

Forest's automatic enemy mix introduces both Warpig and FRM planes at wave 22. Their slots use ordinary drones during waves 16–21.

Desert's automatic spawns and early scout flybys use Warpig only; FRM Fighters are excluded. Explicit mission rosters and Test Range selections remain available.

Fill all four pacing fields or leave all four blank. Counts support 0-2,000, intervals must be positive, and group sizes and active limits must be integers from 1-64, with group size no larger than the active limit. Failed placements retry without consuming the enemy budget. Wave reinforcements check battlefield boundaries, water, buildings and clearance from living enemies.

Normal budgets rise from 12 on wave 1 to 60 on wave 14. Waves 5 and 10 add 14 and 22 escorts alongside the Goliath; wave 15 sends 60 regular enemies before the Commander. Active limits rise from 12 to 20 to 28, with groups of 3, 4 and 5 respectively. At most two AA guns and two artillery units are active together; further scheduled spawns of either type become tanks.

Enemies can fire from up to 300 world units beyond the camera's combat bounds, clipped to the map edges; rocket semis use a longer 450-unit margin. Jets use the 300-unit margin without map-edge clipping, including in Test Range, so their attack runs can begin over the edge of the battlefield; their projectiles persist for their normal lifetime outside the map. Artillery can deploy in the extended area while retaining its normal 800-unit stopping distance. The Commander's entry phase still requires entering the visible combat area. Test Range uses the same margins. Tune the offscreen margins with `ENEMY_FIRE_MARGIN` and `ENEMY_ROCKET_FIRE_MARGIN` in `game/constants.js`, then rebuild.

Map layouts repeat after the final CSV row, but early-wave pacing does not repeat. Blank pacing rows and waves beyond the sheet use a Normal budget of `4 + wave * 4`, or `4 + wave * 2` for ordinary Goliath waves, with groups of five every two seconds and an active limit of 28. Existing enemy unlocks, health, damage and Mission/Test Range pacing are unchanged.

## Enemy tuning

Edit `enemies.csv` in a spreadsheet or text editor, save it as comma-separated UTF-8, and run `npm run build`. The build validates the sheet and generates `enemy-data.js` and `blackout.js`; commit both generated files with the sheet. The game reads the built-in sheet data, so it also works when opening `index.html` directly offline. Editing the CSV alone does not change the game until it is rebuilt. Keep the header, row names, and column order unchanged; use non-negative numbers and `.` for decimals.

Each row configures one enemy. Distances and speeds use game world units and world units per second; times are seconds, and angles are radians.

Ground enemies and drones have a 12% pursuit-speed increase across all difficulties (including drone strafing); the Commander advances at 18 world units per second. Jets use fixed speeds without wave increases: 760 for the HM-AJ Warpig and 920 for the FRM Fighter. Enemy damage uses the Easy/Normal/Hard factors of 0.7/1/1.3 without the former extra 1.21 multiplier (about 17% less damage). Outside Test Range, only the four closest weapon-ready enemies inside their firing bounds may shoot; other enemies continue moving and aiming. This limits firing enemies, not already-airborne projectiles or pending AA impacts. Tune the limit with `MAX_ENEMY_SHOOTERS` in `game/constants.js`.

| Columns | Meaning |
| --- | --- |
| `health`, `healthPerWave` | Base health and extra health per wave, before the shared wave health multiplier. |
| `speed`, `speedPerWave`, `speedWaveCap`, `speedMultiplier` | Movement speed: `(speed + min(wave * speedPerWave, speedWaveCap)) * speedMultiplier`. |
| `points`, `radius`, `scale`, `deathExplosion` | Score, collision radius, visual scale, and death explosion size. Set radius and scale separately. |
| `stopDistance`, `strafeSpeed`, `turnRate`, `turretRate`, `contactDamage` | Movement, aiming and collision damage. |
| `spawnWave`, `spawnModulo`, `spawnRemainder` | Earliest wave and zero-based spawn-index pattern; a zero modulo disables ordinary spawning. When patterns overlap, priority is FRM Fighter, HM-AJ Warpig, rocket semi, AA, kamikaze, artillery, then drone; otherwise a tank spawns. Bosses are spawned separately on boss waves. |
| `projectileDamage`, `projectileSpeed`, `projectileSpeedPerWave`, `projectileSpeedCap`, `projectileLife` | Weapon damage, initial speed, wave speed bonus and cap, and lifetime. For kamikazes, damage is applied once to a player in the blast radius. For AA, damage is per explosion. All damage is also multiplied by the selected difficulty. |
| `fireInterval`, `fireWaveReduction`, `fireWaveReductionCap`, `fireRandom`, `initialCooldown`, `initialRandom` | Time between attacks, wave reduction and cap, random extra delay, and initial delay plus random extra delay. AA uses the base interval and random delay between bursts. |
| `spread`, `shotCount` | Angular separation and number of projectiles or AA explosions per burst. |
| `explosionRadius`, `warningDelay`, `warningSpread`, `burstInterval` | Kamikaze blast radius or AA explosion radius; AA warning duration, placement spread around the player, and delay between the nine shots. Warnings persist if the gun is destroyed. |
| `rocketTurn`, `rocketAcceleration`, `rocketMaxSpeed`, `easyInterval`, `normalInterval`, `hardInterval` | Rocket semi homing and speed parameters, and difficulty multipliers for its firing interval. Lower multipliers fire faster. |

Kamikazes pursue the player and explode on contact or destruction. AA guns mark each delayed impact with a flashing crosshair and circle. Rocket semis fire homing rockets with 25 base damage and a nine-second lifetime.

Enemy rockets have brighter, visually enlarged bodies, longer pale exhaust trails, and launch flashes at the active launcher or aircraft rack. Hits produce a compact fireball, expanding ring, sparks and smoke without adding splash damage. A localized incoming-missile warning highlights up to three approaching threats within 900 world units, with direction arcs around the helicopter and offscreen arrows; unguided rockets warn only when their projected path passes near the player. The visual warning does not change flare or audio-alarm range. Reduced motion removes warning pulsing and expanding impact rings and uses smaller launch/impact glows.

Player cannon rounds can shoot down enemy homing missiles and unguided rockets with one hit, including Double Cannon and Minigun fire. An interception consumes the round and missile, produces a small cosmetic burst and counts as a cannon hit, but gives no enemy kill, score or pickup. Moving collision sweeps catch fast head-on crossings; missiles cannot be intercepted through an enemy or prop, or after they have reached the helicopter. Player missiles and ordinary enemy shells are unaffected.

Player homing missiles show a dashed amber **TARGET** preview using the same selection as firing (nearest to the pointer, or nearest to the helicopter on touch). Launched missiles mark their actual targets with solid green **LOCKED** brackets, following retargeting and clearing when missiles expire, are diverted or lose their target. Offscreen targets use directional markers. Unguided rockets do not acquire locks. All missile silhouettes are drawn 25% thinner without changing collision sizes.

### Attack-pass jets

The straight-wing, twin-engine **HM-AJ Warpig** unlocks on wave 6. It flies at 760 units/s, just below the player's homing missile maximum of 820. Each sortie consists of three separate passes: an unarmed target-acquisition flyby, a forward 75-round/s minigun attack after a 0.6-second spin-up, then a missile-only pass launching one homing missile within 750 units. Its missile deals 18 base damage and lasts 4.5 seconds. Its minigun reuses the motor and square/sawtooth/snap sound layers with independent positional audio, stopping on pause, mute, destruction or leaving combat.

Warpig and FRM guided missiles predict an interception point from the helicopter's current velocity, capped by the missile's remaining lifetime. Their `rocketTurn` values in `enemies.csv` limit steering in radians per second. Guidance updates throughout flight; unreachable targets use direct pursuit. Ground-launched missiles, unguided rockets and flare-decoy steering retain their existing behavior.

The swept-wing, single-engine **FRM Fighter** has a base unlock of wave 9, is excluded from Desert's automatic spawns, and enters Forest's mix at wave 22. It flies at 920 units/s. Each sortie consists of an unarmed target-acquisition flyby, a rocket/missile attack pass, then an unarmed distraction flyby. The attack pass fires two three-rocket unguided bursts, followed by two sequential homing missiles within 825 units. Unguided rockets deal 15 base damage and last 3.75 seconds; homing missiles deal 20 base damage and last 4.5 seconds. It outruns homing-missile pursuit, but is not immune: intercepted rockets, faster Basic Rockets and cannon rounds still damage it normally. Incoming targeted homing missiles within 420 units trigger two defensive flares 0.2 seconds apart; each flare has a 70% chance to divert one missile, with an eight-second salvo cooldown. Flares do not affect unguided rockets or cannon rounds.

Each combat aircraft gets a finite sortie budget based on its spawn wave: one complete three-pass cycle before wave 10, two cycles on waves 10-14, three on waves 15-19, and one additional cycle every five waves without a cap. Between all passes it flies clear of the camera to turn; surviving jets repeat their full stage sequence for each cycle. Acquisition/distraction passes do not occupy a firing slot. After its final pass, a survivor departs until its engine has faded beyond audible range, then is removed without score, kill credit or pickups; escaped aircraft do not block wave completion. They ignore terrain and may fly outside the map while turning or departing. Wave reinforcements allow at most two Warpigs and one FRM Fighter at once, substituting tanks above those limits. Test Range and exact Mission rosters can select either type directly; Test Range uses its wave-1 budget of one three-pass cycle. Jet kills use the existing score, pickup and per-type statistics paths; deploy the updated Lambda before syncing runs containing the renamed kill types. Their internal IDs are `warpig` (HM-AJ Warpig) and `frmFighter` (FRM Fighter). Legacy mission blueprints and local/server run snapshots convert the old IDs; kill counters are retained and merged under the new names.

All jets share a single armed-approach slot and a 12-second rest after an armed pass ends or its aircraft is destroyed. Waiting jets circle outside the combat area before turning in; they never stop in midair. Acquisition/distraction flybys may continue during the rest and aim for a fixed point 450 units to either side of the player's position when the approach is planned, rather than directly at the helicopter. Early scouts use the same wide, straight flyby. The shared rest pauses with gameplay, persists between waves/missions and resets with a new run. Tune `JET_ATTACK_REST` and `JET_FLYBY_OFFSET` in `game/constants.js`.

Inbound jets show a small aircraft silhouette and heading arrow at the screen edge, with two fine dashed lines projecting their current flight corridor across the terrain. The preview appears up to two seconds before entry (shorter for nearby initial spawns), in muted blue-gray for peaceful passes/scouts and amber for armed passes. It briefly brightens just before entry, then the corridor fades over 0.45 seconds after entry. Reduced motion disables the brightening. Holding, outbound, departing and destroyed jets do not show approach markers; the radar still tracks aircraft. This is a visual heading forecast, not an impact zone or a change to flight, firing or audio.

Regular combat jets in survival and automatic mission mixes share one appearance roll per wave/mission. Normal spawning starts at 100%; after a wave that actually spawned a combat jet, the next chance halves to 50%, then 25% after another jet wave. A further halving would fall below 25%, so the chance resets to 100%. Any wave without an actual combat-jet spawn also resets the next chance to 100%. A failed roll replaces scheduled jets with tanks, preserving the enemy budget; a successful roll still respects normal unlocks, spawn patterns and active caps. This rule does not affect early scouts, exact mission rosters, forced spawns or Test Range. Mission rolls use their own seeded random stream; a new run resets the cycle.

Before the first normal jet unlock, survival waves and automatic mission mixes 3-5 each have a single 5% chance to add one scout jet. Desert scouts are always Warpig; elsewhere Warpig and FRM Fighter are equally likely. The jet enters at a random point in the normal spawn queue, flies straight across once, then leaves if it survives. Scouts carry no active weapons, deploy no defensive flares and cause no contact damage, but remain shootable with the normal destruction rewards. Mission encounters are seed-deterministic. Waves/missions 1-2, exact mission rosters, zero-defender missions and Test Range receive no surprise scouts. Other normal enemy counts and progression are preserved.

Both aircraft have panel seams, rivets, fictional insignia and identification numbers, cockpit reflections, engine detailing and subtle weathering. Turning produces short-lived white wingtip condensation trails, stronger in tighter turns and absent during straight flight or a crash. Healthy jets leave a faint, short-lived exhaust trail; damaged jets trail gray engine smoke below 50% health and heavier black smoke below 15%. A fatal hit stops their weapons and engine audio, awards kill/score credit once, and starts a 1.5-second burning, smoking fall that preserves their last velocity and heading. Engine/fuselage flames shrink with the aircraft, with occasional small secondary explosions and sparks using the artillery cook-off logic. Aircraft shrink uniformly to no less than 50% size before a ground explosion leaves a scorched, broken aircraft wreck: separated wings, fuselage sections, engines and scattered metal fragments. Crash sites burn for 14 seconds and emit persistent black smoke for 18 seconds, matching tank wrecks; individual smoke puffs linger after emission ends. Ground wrecks also have artillery-style sparks and small secondary blasts, with no additional combat damage. The normal pickup chance is applied at impact rather than in midair. Falling aircraft cannot be targeted, shoot or deal collision damage, and do not count as living hostiles; wave completion waits for the impact. Smoke and the fall pause with gameplay; wrecks and their smoke sources share the tank cleanup on wave/reset or decal eviction. Low effects/reduced motion emit fewer smoke puffs and suppress the falling secondary flashes/sparks.

Jet engines combine filtered roar and air rush with a low rumble and turbine whine. Each aircraft has an independent continuous voice, distance fade, stereo position and Doppler pitch change on approach/departure. The HM-AJ Warpig retains its heavy engine recipe; the FRM Fighter has a separately configurable, brighter turbine with sharper air rush. Engine and minigun voices stop together on pause, mute, destruction, leaving audible range or leaving combat. Tune the `warpigEngine` and `frmFighterEngine` rows in `sounds.csv`; **HM-AJ Warpig engine** and **FRM Fighter engine** in the audio preview play their respective base loops without flyby motion.

Tune base stats, speed, unlocks and gun/rocket burst timing in `enemies.csv`, sortie stages, pass weapon ranges and weapon counts in `JETS` in `core.js`, and countermeasures, smoke thresholds and crash duration in `game/constants.js`, then rebuild. Per-aircraft pass budgets are assigned from the sortie count and stage sequence length in `game/waves.js`.

## Weapon tuning

Edit `weapons.csv` the same way as `enemies.csv` and run `npm run build`; the build generates `weapon-data.js` and `blackout.js`. Keep the header and the `gun` and `rocket` rows unchanged. The machine gun heats by `heatPerShot` per shot (0.03, so about three times slower than before) and cools over `coolTime` seconds. Rockets use `launchSpeed`, `maxSpeed`, `acceleration`, `turnRate`, `launchCooldown`, and `rechargeTime`; `*PerUpgrade` and `*UpgradeFactor` columns scale with upgrades.

## Music tracks

The current soundtrack uses **MP3 (`.mp3`)** files. Edit `audio/music/tracks.json` to change the menu, default wave-combat, boss and biome-specific combat tracks, then run `npm run build`. Paths are relative to the project root. Each biome has three configured slots: `Desert Front.mp3`, `Desert Front 2.mp3`, `Desert Front 3.mp3`, and the equivalent `Forest Front` / `Canyon Front` filenames under `audio/music/`. Save the new files there, or edit the configured paths to match their names; no JavaScript changes are needed.

The build validates the configuration, skips missing biome files with a warning, generates `audio/music/track-data.js` containing only available tracks, and embeds it in `blackout.js` so music selection also works offline over `file://`. Menu, default combat and boss files remain required. Rebuild after adding audio files; `npm run watch` also watches music configuration and MP3 changes. Commit the JSON, new audio assets and both generated files.

Available biome tracks rotate in five-wave blocks: track 1 for waves 1–5, track 2 for 6–10, track 3 for 11–15, then repeat. With two available tracks, they alternate every five waves; with one, it keeps playing. A biome with no available tracks uses the default `waves` track. Menu and boss music take priority; after a boss, biome music uses the current wave's selection. Changing waves without changing the selected audio file does not restart playback. Missing or unsupported files at runtime are skipped in favor of another biome track, then default combat music, then the built-in synthesized score. Music starts after the first user interaction and follows the music setting and master volume.

Settings include separate Master volume and Music volume sliders. Music defaults to 35% (previously a fixed 25%); its slider adjusts recorded tracks and synthesized fallback music without changing effects volume. Both levels are saved locally and apply immediately. The music toggle and global mute still override playback volume.

## Audio library

### Audio test page

See [Audio Lab Usage](USAGE.md) for setup, controls, editing, CSV export,
rebuilding, and troubleshooting.

Run `npm start` and open `http://localhost:8080/audio-test.html` to audition the
18 effects without the game or music. Select an effect, then use Play, Burst ×5,
or the rotor's start/stop control. Escape and Stop all cancel queued bursts as
well as active voices.

Randomization, spatial placement, panning, volume, and per-effect voice limits
can be compared live. The waveform monitors the actual audio output. Edit base
values and variation percentages in the parameter table, then press Play to hear
the changes immediately, without rebuilding. Switching effects retains edits.
Invalid inputs block playback and export until fixed or reset.

**Download sounds.csv** exports all effects, including edited parameters, spatial
settings, and voice limits. Replace the project's `sounds.csv` with that download,
run `npm run build`, and refresh the game or Audio Lab. The browser downloads a
file; it does not overwrite the source CSV automatically. Variation is displayed
as a percentage in the editor and saved as a fraction (20% becomes `0.2`).

Master volume, panning, rotor speed, and the Randomize checkbox are audition-only
and are not exported. Edits are lost on refresh unless downloaded.
Reset effect restores that effect's parameters and metadata to the loaded defaults
without resetting other effects or master volume.
Use an HTTP server for this ES-module page, not a `file://` URL.

### Library API

The project-specific library lives in `audio/`. Every effect has a class; the
helicopter rotor is a `LoopingSound`. The root `audio.js` is the compatibility
facade used by the game. It preserves `sound.play(name, pan, gain)`, `init()`,
`configure()`, `setActive()`, `setMusicScene()` and `update()`.

Edit `sounds.csv`, then run `npm run build` to regenerate both
`audio/sound-data.js` and the offline `blackout.js` bundle. Commit the generated
files together with the CSV. `npm run build:sounds` regenerates data only, not the
game bundle.

Each row is one numeric parameter. Set `spatial` and `maxVoices` on the first row
of each effect, leaving those cells blank on subsequent rows. Repeated metadata
is allowed only when identical. The parser rejects missing effects/parameters,
duplicate rows, conflicting metadata, invalid values and unknown names.

- `value`: base value, using seconds for durations and Hz for frequencies.
- `spread`: fractional symmetric variation. A value of `1` with spread `0.16`
  samples from `0.84` through `1.16`. Valid spreads are at least zero and below one.
- `spatial`: true enables stereo placement for all layers; false centers the
  effect. Positional sounds default to true, cockpit/UI sounds and rotor to false.
- `maxVoices`: concurrent playbacks, not oscillator count. When full, new
  playbacks return `null`; existing voices are not cut off. The cap includes
  scheduled future layers and frees only when all sources end or are stopped.
- `unit`: `duration`, `hertz`, `gain` or `ratio`.

`randomize` defaults to `true`. The existing pitch/decay variation is retained;
parameters that were fixed retain zero spread rather than introducing new
variation everywhere. Set a nonzero spread to vary them. Disabling randomization
uses base values, a fixed noise-buffer offset, and omits chance-based heavy/debris
layers. Reproducible audio across separate engine instances additionally requires
the same injected RNG seed, since each engine generates its shared noise buffer.

```js
// Existing signature still works:
sound.play('enemy', -0.5, 0.7);

// New options form; each call returns a stoppable voice or null.
const voice = sound.play('explode', {
  position: { x: 400, y: 300 },
  randomize: false
});
voice?.stop();

sound.engine.effect('explode').randomize = false; // Persistent instance setting
sound.play('ui', { spatial: true, pan: 0.8 });     // Per-call override
```

For world positions, configure the listener using
`sound.setListener({ x, y, panDistance, maxDistance })`. `panDistance` is the
horizontal distance to full left/right; optional `maxDistance` gives linear
distance attenuation. It defaults to `Infinity` (no attenuation). The game updates
the listener to the player each frame; enemy gunfire keeps its existing externally
computed distance gain. Hits and explosions now pass world positions.

The public module entry also exports `createAudioEngine`, `AudioEngine`,
`SoundEffect`, `LoopingSound`, `Tone`, `Noise`, `AudioVoice`, and effect classes.
Direct class construction reads CSV defaults without sharing mutable settings:

```js
import { createAudioEngine, Explosion } from './audio/index.js';
const { engine, rotor } = createAudioEngine();
// Run these inside a click/tap handler:
engine.init();
await engine.resume();
const explosion = new Explosion(engine, { randomize: true, maxVoices: 4 });
explosion.play({ pan: -0.5 });
rotor.start();
rotor.update({ speed: 0.5, rotorUpgrade: 1 });
rotor.stop();
await engine.dispose();
```

MP3 playback and the procedural fallback remain separate in `audio/music/`.
The library continues to use the game's `ROCKET_IGNITION_DELAY` constant so audio
and projectile ignition cannot drift apart. It is not an npm package.

Open the game with `?debug` for a `window.render_game_to_text()` QA
snapshot. The developer hook `window.setCannonTracersEnabled(false)` disables
cosmetic tracers for future cannon shots; pass `true` to re-enable them. The
five-shot sequence continues while disabled and restarts on a new run.
Browser DSP tests can be run from an HTTP-served game:
`await (await import('./tests/audio-browser.js')).runAudioBrowserChecks()`.
These render every effect in a real `OfflineAudioContext`, compare deterministic
samples within floating-point tolerance, and check panning and live voice release.

## Testing

### Special testing URLs

Run `npm start` to serve the game at http://localhost:8080.

| Local URL | Game menu | Account backend |
| --- | --- | --- |
| http://localhost:8080/index.html | Wave mode; testing buttons hidden | Local mock |
| http://localhost:8080/index.html?api=aws | Wave mode; testing buttons hidden | AWS |
| http://localhost:8080/index.html?wave=15 | Wave practice, starting at wave 15 | Local mock; run tracking disabled |
| http://localhost:8080/index.html?mode=missions | Missions plus the Test Range button | Local mock |
| http://localhost:8080/index.html?mode=missions&api=aws | Missions plus the Test Range button | AWS |

In normal Waves, **Start from the beginning** starts at Wave 1 and replaces the current checkpoint. **Start from last checkpoint** restores the latest wave's starting state for the current player profile in this browser. Checkpoints are saved automatically when a wave begins and are not synced across devices. In the mission-testing menu, use **Start operation** or **Open test range**.

Use `?wave=N` to start Wave mode at any positive safe-integer wave number, or append `&wave=N` to an existing query. Retry restarts the wave you reached. You start with the normal, unupgraded helicopter; skipped waves do not grant upgrades. These practice runs need no account and do not save checkpoints, best scores, statistics, badges or rankings. Remove `wave` to return to ordinary play. Missions, editor missions and Test Range ignore this parameter. Invalid values log a browser-console warning and use the normal starting wave.

On `localhost`, `127.0.0.1` and `[::1]`, account features default to the mock API at `http://127.0.0.1:8765`; it must be running to use those features. Adding `api=aws` selects the existing AWS backend while the game itself still runs locally. **AWS is the live backend:** ordinary Wave runs can update real account statistics, badges and rankings. Missions and Test Range do not submit run statistics or scores; mission scores stay local.

Public scores and badges require an account-bound run permit issued at the start of an ordinary Wave run. Lambda checks flight time, wave progression, kill counts and the score ceiling before publishing. Runs without a permit, including runs from older clients, can still sync private statistics. Deploy the Lambda change before publishing the updated game. This check does not replay gameplay or remove existing leaderboard entries.

Statistics include direct cannon hits, cannon accuracy (enemy hits divided by cannon rounds fired), and the most enemy kills caused by one cannon round or rocket. Each Double Cannon round counts separately. Prop hits do not increase cannon accuracy, but kills from resulting barrel chains count toward that shot's kill record. Incendiary kills belong to the most recent round that applied or refreshed the burn; burn ticks do not add cannon hits. Lifetime accuracy uses total hits divided by total shots, not an average of run percentages. Older runs retain their recorded shots with zero hits and zero single-shot kill records because these were not previously tracked.

Add `&debug` to a URL that already has query parameters to enable the QA snapshot and tracer hooks. For example:

```text
http://localhost:8080/index.html?mode=missions&api=aws&debug
```

In the browser console, call `window.render_game_to_text()` for the current game-state snapshot. For the normal URL without other parameters, use `?debug`.

The `mode=missions` query also works on other hosts and with the offline `index.html` file; account features still need their configured backend. The developer-only `?mission=editor` URL is an editor Play handoff requiring a blueprint in that tab's session storage, not a standalone mission-testing link. Use `?mode=missions` for manual testing.

## Checks

With Node.js 18 or later:

```sh
npm test
npm run check
npm run build
```

Rebuild `blackout.js` after editing `enemies.csv`, `weapons.csv`, `core.js`, `audio.js`, `renderer.js`, or `game.js`. The dependency-free build script combines the sheet and source modules into a browser script.

The tests cover continuous projectile collision, wave scaling, sector rotation, aiming, camera tracking, terrain generation, movement and drift, gun overheating, rocket acceleration and damage, pause, dash protection, upgrade transitions, boss spawning, records, and restart behavior.

## GitHub Pages

For manual playtesting, add `?user=lyonbach` to the game URL (or `&user=lyonbach` alongside existing parameters). Press **N** during active play to skip directly to the next wave or mission, clearing the old enemies, projectiles and transient effects without awarding wave-completion rewards or opening upgrades. The shortcut is disabled in Test Range, dialogs and text fields. This URL flag is a local testing convenience, not authentication.

To publish a build with the commit hash shown in Help, check out the final commit in a fresh checkout and run `npm run build:publish` before uploading the site files. Upload the generated bundle as part of the site artifact; do not commit it back to the source repository. The regular `npm run build` makes the checked-in offline bundle, which shows only the game version. All game assets use relative paths, so repository subpath hosting works without configuration.

Offline play is supported. Account features and statistics sync use the configured backend and require an internet connection when targeting AWS. Audio begins only after a user gesture. Current Chrome, Edge, Firefox, and Safari support the required Canvas, Web Audio, and ES modules APIs. Fullscreen is offered when the browser supports it.
