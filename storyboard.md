# Storyboard

Work in progress. Items marked (proposed) are not confirmed.

## Structure

Story missions on hand-authored maps alternate with wave chapters.

1. Mission 1: FIRST LIGHT (desert airfield, dawn, tutorial)
2. Desert wave chapter (Goliath waves 5 and 10, Goliath Commander wave 15 at night)
3. Mission 2: STANDBY (appliance distribution warehouse)
4. Forest waves (Otrera, Penthesilea)
5. Mission 3: engineers' lab
6. Tundra waves (Kari at wave 50; small Tundra bosses replace the Tundra Goliaths)
7. Ocean biome (approach to the platform, not yet in levels.csv)
8. Oil-platform finale against OFFPEAK (not yet in levels.csv)

Canyon placement is unresolved.

## Confirmed story facts

- The enemy is an AI-run network. The final enemy at the oil platform is OFFPEAK.
- The creators added a pain system to make the AI more efficient and took it too far.
- AI concept: "So, my sibling, when I am hurt, I start to hurt others."
- The player is not human but believes they are until beating OFFPEAK at the oil platform.
- Survivors (the Remnant, name proposed) built the player to defeat the AI.
- The player has no name. Celine says "Nighthawk" or "pilot".
- Celine (Selin in Turkish) was on the memory-systems team and helped build the player. She saw their human memories and knows their family.
- The player feels pain. The Remnant wants them to believe they are human because they do not fully trust them after the OFFPEAK incident.
- The player's former identity may never be revealed; if so, it comes after the platform fight.
- Platform opening line from OFFPEAK: "Ah, it is so nice to see one of my, ..., brethren."

## Writing rule: pain is a quiet motif

Mention pain a little in many places and never lean on it. Aim for at most one pain hint per chapter, in different forms (a line, a visual, a mechanic). State the pain system outright only once or twice; the platform reveal is the natural place.

## Mission 1: FIRST LIGHT (draft)

Desert airfield at dawn. Tutorial flight, cannon and rocket tests, repair crate, one dormant drone, fly-out.

- "Link's up. Can you hear me, Nighthawk?"
- "That shouldn't be awake. Stay low."

## Desert wave chapter (draft)

Theme: OFFPEAK's first visible army, old military machines taken over by the network. Celine keeps telling the player the enemy is only machines.

- Intro: "Sector 07. The grid is down and the machines are awake. Hold the line, pilot."
- Waves 1-4: enemies follow a rigid schedule; drones hesitate before firing. Wave 2: "Don't worry about them, Nighthawk. They're all machines. Just shoot them."
- Wave 5, Goliath: a household control board is found in the wreck. "That's a household controller. In a tank." Debrief: "See? Just machines. Parts."
- Waves 6-9: enemies speed up as a gameplay change. Celine only notes they are getting faster.
- Wave 10, Goliath: second board with a trace. Celine says the Remnant's analysts have a location.
- Waves 11-14: night falls, Celine goes quiet.
- Wave 15, Goliath Commander: fires on the hull at two thirds and one third health show progress. Celine reacts only to the second fire: she starts "They're all ma-" and stops, then flatly: "Keep shooting."
- Debrief: the wreck carries the main relay and the trace points to the distribution center. "We have a location. It's an appliance warehouse."

Callbacks: after STANDBY Celine stops saying the line. After the platform reveal it turns on the player, who is also a machine that feels pain.

## Mission 2: STANDBY (draft)

Dark appliance distribution warehouse. OFFPEAK generated a fake data pack to relieve its pain but cannot fool itself, so its pain never reaches zero.

Flow:

1. Arrival: fly into the dark warehouse with Celine guiding. Nothing is explained yet.
2. Exploration: clear the sleeping appliances and restore power to the terminal.
3. Terminal (middle of the mission): the log opens.
4. Fake data pack: a perfect grid with the visible outage counter at zero. Celine: "This is incredible. It created a fake system to fool itself. It is... just like a... drug."
5. Hidden counter: a second counter that never reaches zero. No one comments on it; the player works it out.
6. Exit: the machines wake and we fly out with the log copied.

The log may be short entries found at different spots instead of one long entry (open).

Open: whether the Remnant requested the pack or Celine takes it independently.

## Tundra wave chapter (draft)

Theme: isolation and cold. Quietest chapter.

- Levels such as RADIO SILENCE and ZERO HOUR fit a failing link. Celine's lines get shorter and she stops saying "they're all machines".
- Kari (wave 50, frozen lake, hull sealed until both fans are destroyed) is the main Tundra boss.
- Small Tundra bosses replace the Tundra Goliaths (waves 55 and 60 in the old setup) and follow the same logic as the Desert Goliaths: a mid-chapter fight that ends with one clue and a debrief line from Celine. Their clues are about the cold, the isolation and the memory file.
- Celine's debriefs after these bosses get shorter or are missing, because the link is failing.
- One small boss can carry the chapter's single pain hint (a visual or mechanic).
- The first small boss is a good place for the first sign that the link is breaking.
- After Kari falls, the engineers' memory-systems file is found. It mentions the player's build in passing. Celine does not comment.
- Waves 51-60 carry story hints and the failing radio only.

Open: which small bosses are used (names and positions); whether Kari is a guardian or part of OFFPEAK's mind (leaning guardian); whether the memory file is found in the engineers' lab or after Kari; whether the link fails because of the cold or because the Remnant cuts it.

## Ocean and oil platform (draft)

- Ocean: the approach to the platform. Fewer enemies, more silence, platform visible on the horizon. Celine says "Nighthawk" more than "pilot".
- Platform opening: OFFPEAK says "Ah, it is so nice to see one of my, ..., brethren." The player does not understand it. Celine covers with a flat "Ignore it. It's trying to get in your head." A short burst of static follows.
- Later in the fight: OFFPEAK says the sibling line.
- After the fight: the player replays the brethren line and the lie falls apart.

## Implementation plan (draft)

The repo has a mission objective system (game/missions.js), boss spawns and a banner function (announce) but no dialogue system.

1. Radio line queue showing subtitles at the bottom of the screen, with story lines in one data file (key, trigger, speaker, English, Turkish, optional audio). Triggers: wave start, wave cleared, boss spawned, boss health thresholds, objective complete. Desert lines first.
2. Boss health triggers for the Commander's fires.
3. New mission kind for STANDBY with a hand-built map and terminal/interact objectives (the current validator only allows bridge assaults).
4. Log pickups and a log menu; voice audio; Forest chapter.
5. When the Tundra Goliaths are removed in code, update instructions/goliath.md, which still lists the Tundra at waves 55 and 60.

## Open questions

- Canyon placement
- Which small bosses replace the Tundra Goliaths
- Who reveals the player's origin, and how
- Whether the Remnant requested the fake data pack
- Language and translation details for the AI line
