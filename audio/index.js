import { AudioEngine } from './core/engine.js';
import { SOUND_DATA } from './sound-data.js';
import { GunShot } from './effects/gun-shot.js';
import { Explosion, Damage } from './effects/explosion.js';
import { EnemyShot, AAShot, Flare } from './effects/enemy-shots.js';
import { Hit, Dash } from './effects/impacts.js';
import { Rocket, Missile, Interceptor } from './effects/rocket.js';
import { Arpeggio, WaveFanfare, UpgradeChime, LowHealthAlarm, HullBeep, HullTone, MissileWarning, Alert, UiBlip } from './effects/ui.js';
import { Rotor } from './effects/rotor.js';
import { Minigun } from './effects/minigun.js';
import { WarpigEngine, FrmFighterEngine } from './effects/jet-engine.js';
import { MuskieGenerator, MuskiePump, MuskiePull, MuskieBrake, MuskieStep, MuskieOpen, MuskieClose, MuskieLaser } from './effects/muskie.js';
import { EmpCrackle, StaticLock, KariGale, ShipHorn, ShipGun, IceBreak } from './effects/tundra.js';
import { ProceduralScore } from './music/index.js';
import { BastionCharge, BastionLaunch, BastionShieldHit, BastionSkid, BastionPulse, BastionImpact, BastionVent } from './effects/bastion.js';

export { AudioEngine } from './core/engine.js';
export { SoundEffect, LoopingSound } from './core/effect.js';
export { Tone, Noise, AudioVoice } from './core/primitives.js';
export { GunShot, Explosion, EnemyShot, AAShot, Flare, Hit, Damage, Dash, Rocket, Missile, Rotor, Minigun, WarpigEngine, FrmFighterEngine, Arpeggio, WaveFanfare, UpgradeChime, LowHealthAlarm, HullBeep, HullTone, MissileWarning, Alert, UiBlip };

export const EFFECT_CLASSES = [GunShot, EnemyShot, AAShot, Hit, Explosion, Rocket, Missile, Flare, Dash,
    Damage, LowHealthAlarm, HullBeep, HullTone, MissileWarning, Arpeggio, WaveFanfare, UpgradeChime, Alert, UiBlip, Rotor, Minigun, WarpigEngine, FrmFighterEngine,
    MuskieGenerator, MuskiePump, MuskiePull, MuskieBrake, MuskieStep, MuskieOpen, MuskieClose, MuskieLaser,
    BastionCharge, BastionLaunch, BastionShieldHit, BastionSkid, BastionPulse, BastionImpact, BastionVent, EmpCrackle, StaticLock, KariGale, ShipHorn, ShipGun, IceBreak, Interceptor];

export function createAudioEngine({ data = SOUND_DATA, random = Math.random } = {}) {
    const engine = new AudioEngine({ random });
    for (const Ctor of EFFECT_CLASSES) engine.register(Ctor.key, new Ctor(engine, data[Ctor.key]));
    return { engine, rotor: engine.effect('rotor'), score: new ProceduralScore(engine) };
}
