# Storyboard

Work in progress. Items marked (proposed) are not confirmed.

## Structure

Story missions on hand-authored maps alternate with wave chapters.

1. Mission 1: FIRST LIGHT (desert airfield, dawn, tutorial)
2. Desert wave chapter (Goliath waves 5 and 10, Goliath Commander wave 15 at night)
3. Mission 2: STANDBY (appliance distribution warehouse)
4. Forest waves (Otrera on waves 20 and 25, Penthesilea on wave 30)
5. Mission 3: engineers' lab
6. Tundra waves (Kari on waves 50 and 55, Borealis on wave 60)
7. Ocean biome (approach to the platform, not yet in levels.csv)
8. Oil-platform finale against OFFPEAK (not yet in levels.csv)

Canyon placement is unresolved.

Boss pattern per biome: small recurring bosses on the 5th and 10th level, a finale on the 15th.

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
- The main Tundra boss is Borealis, an armored icebreaker warship at the frozen shore on wave 60.
- Otrera is also an AI. Celine does not know this and only realizes it after Penthesilea falls on wave 30.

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

## Forest wave chapter (draft)

Theme: the daughter protects the mother, kept as subtext. Celine never mentions the myth. Source concept: storyline_helper.md.

Bosses (levels from levels.csv):

- Otrera (waves 20 FOREST SHADOWS and 25 SILENT GROVE): attack helicopter.
- Penthesilea (wave 30 LAST CROSSING, night and rain): six-turbine flying fortress. At the false victory it separates and Otrera climbs out of it (see storyline_helper.md). Celine says nothing during the separation.

Core idea: Otrera is an AI with no pilot. Celine assumes a human pilot until wave 30. The player can notice earlier than she does.

Clues before wave 30 (proposed):

- The wave 20 wreck has an empty cockpit; Celine assumes the pilot ejected, and nobody is ever found.
- Otrera never speaks on the net.
- At wave 25 she repeats the exact dodge timing from wave 20, and her self-repair looks mechanical. Celine reads it as a good pilot with good habits.
- Her canopy is dark and reflective, with no silhouette.

After STANDBY Celine no longer says "they're all machines". She says "units" and "contacts".

Beats and lines (proposed):

Wave 16, intro:

- "Forest sector. Canopy's thick and radar's noisy. Trust your eyes, Nighthawk."

Wave 19, MISTY CROSSING (memory hint, the player cannot answer):

- "You grew up near water, didn't you?" A pause. "Forget it. Eyes on the sky."

Wave 20, Otrera:

- Spawn: "Gunship. Our intel calls her Otrera."
- When she dodges: "She doesn't fire while she dodges. Use it."
- Debrief: "Pilot ejected. Probably in the treeline."

Wave 25, Otrera:

- Spawn: "Same bird, same pilot. She's patched it up."
- Debrief: "That's two wrecks. Neither one had a body. Not good."

Wave 28:

- "Big signature to the north. Six engines. That's not a helicopter."

Wave 30, Penthesilea:

- Briefing: "Penthesilea. Flying fortress. Six turbines. Take out the engines." Otrera's name is not mentioned.
- During the shield switching: "The shields move. Wait for the flicker."
- Separation and the OTRERA / UNRESTRICTED boss bar: Celine is silent.
- Debrief, slowly: "There's no one in that cockpit." Then: "There was never anyone in it." Then: "Otrera isn't a pilot. She's one of them."
- The chapter's one pain hint: "It built a fortress around her. Why would a machine protect-" She stops and moves on.
- Closing: "Lab tag on the docking frame. That's where we go next." This leads to Mission 3, the engineers' lab.

Open:

- Whether the player should get an extra reaction when the cockpit is seen empty.
- Whether Celine gets one optional line about Penthesilea being Otrera's daughter in the old stories, or the subtext stays silent.
- Whether the wave 19 memory hint is too early.

## Tundra wave chapter (draft)

Theme: isolation and cold. Quietest chapter. Tundra Goliaths are removed.

Bosses:

- Kari (waves 50 and 55, the 5th and 10th Tundra levels): a recurring guardian unit with a sealed hull, destroyed by hitting both fans. It plays the role the Goliath plays in the Desert.
- Borealis (wave 60, the 15th level): the main Tundra boss. An armored icebreaker warship at the frozen shore. The hull cannot be damaged; the player destroys its weapons (searchlights, main guns, defense guns, missile hatches, drone deck). At five destroyed weapons it tears off its anchors and fires broadsides; at seven the engine armor opens and glows as the final weak point.

Story beats (proposed):

- Levels such as RADIO SILENCE and ZERO HOUR fit a failing link. Celine's lines get shorter and she stops saying "they're all machines".
- Wave 50, first Kari: Celine names it and its sealed hull. The link starts to fail.
- Wave 55, second Kari: a clue board from the wreck and a shorter debrief. This is where the chapter's single pain hint can sit (the sealed hull reads as something shut away from being hurt).
- Wave 60, Borealis: the searchlights sweep the shore, so being caught in the light fits the isolation theme. Celine says little. After it falls, the engineers' memory-systems file is recovered; it mentions the player's build in passing. Celine does not comment, and the link goes quiet.
- Waves 51-59 carry story hints and the failing radio only.

### Celine's lines (proposed)

Each boss gets shorter lines than the one before. Celine calls the player "Nighthawk" only at the first Kari and "pilot" afterwards.

Kari, wave 50:

- Spawn: "Kari unit. Sealed hull. The fans are the weak point."
- Link flickers: "Nighthawk, you're breaking up. Keep... keep going."
- Debrief: "Good. That's one."

Kari, wave 55:

- Spawn: "Another one."
- Debrief: "Copy." She does not explain the sealed hull; it is the chapter's single pain hint.

Borealis, wave 60:

- Spawn: "Borealis. Weapons only. The hull won't break."
- Searchlight catches the player (said once): "Stay out of the light."
- Five weapons destroyed: static, then "Pilot... can you..."
- Engine armor opens: Celine is silent.
- After it falls: "Memory file recovered." She says nothing else.

Open: whether the memory file is found in the engineers' lab or after Borealis; whether the link fails because of the cold or because the Remnant cuts it.

## Ocean and oil platform (draft)

- Ocean: the approach to the platform. Fewer enemies, more silence, platform visible on the horizon. Celine says "Nighthawk" more than "pilot".
- Platform opening: OFFPEAK says "Ah, it is so nice to see one of my, ..., brethren." The player does not understand it. Celine covers with a flat "Ignore it. It's trying to get in your head." A short burst of static follows.
- Later in the fight: OFFPEAK says the sibling line.
- After the fight: the player replays the brethren line and the lie falls apart.

## Implementation plan (draft)

The repo has a mission objective system (game/missions.js), boss spawns and a banner function (announce) but no dialogue system.

1. Radio line queue showing subtitles at the bottom of the screen, with story lines in one data file (key, trigger, speaker, English, Turkish, optional audio). Triggers: wave start, wave cleared, boss spawned, boss health thresholds, objective complete. Desert lines first.
2. Boss health triggers for the Commander's fires and for Borealis weapon-count thresholds (five and seven weapons destroyed).
3. New mission kind for STANDBY with a hand-built map and terminal/interact objectives (the current validator only allows bridge assaults).
4. Log pickups and a log menu; voice audio; Forest chapter.
5. When the Tundra Goliaths are removed in code, update instructions/goliath.md, which still lists the Tundra at waves 55 and 60.

## Open questions

- Canyon placement
- Who reveals the player's origin, and how
- Whether the Remnant requested the fake data pack
- Where the engineers' memory file is found
- Language and translation details for the AI line
- Whether the Forest chapter's wave 19 memory hint stays
- Whether the myth about Penthesilea being Otrera's daughter is ever spoken
