import { SoundEffect } from '../core/effect.js';
import { Tone, Noise, mechanicalNoise } from '../core/primitives.js';

// EMP hit on the player: a hard electrical snap, then broken radio crackle and a sagging hum.
export class EmpCrackle extends SoundEffect {
    static key = 'empCrackle';
    render({ at, voice, gain }) {
        const duration = this.n('duration'), crackle = gain * this.n('crackleGain');
        new Noise(this.engine, { voice, time: at, duration: .06, frequency: 5200, gain: crackle * 1.4 });
        new Tone(this.engine, { voice, time: at, duration: duration * .7, freq: this.n('humHz'), end: this.n('humHz') * .45, gain: gain * this.n('humGain'), type: 'sawtooth' });
        mechanicalNoise(voice, at + .02, duration, 2400, 900, crackle * .5, .01, 2.2);
        for (let i = 0; i < 14; i++) {
            const offset = (i / 14) ** 1.4 * duration;
            new Noise(this.engine, { voice, time: at + offset + Math.random() * .03, duration: .012 + Math.random() * .03,
                frequency: 1800 + Math.random() * 4200, gain: crackle * (1 - offset / duration) });
        }
    }
}

// Static lock-on: two quick rising beeps that read as "target acquired".
export class StaticLock extends SoundEffect {
    static key = 'staticLock';
    render({ at, voice, gain }) {
        const pitch = this.n('pitch'), level = gain * this.n('beepGain');
        new Tone(this.engine, { voice, time: at, duration: .07, freq: pitch, end: pitch * 1.05, gain: level, type: 'square' });
        new Tone(this.engine, { voice, time: at + .11, duration: .12, freq: pitch * 1.5, end: pitch * 1.6, gain: level, type: 'square' });
    }
}

// Kári Gale: the fan whine climbs through the spool, then a long roaring blast of wind.
export class KariGale extends SoundEffect {
    static key = 'kariGale';
    render({ at, voice, gain }) {
        const spool = this.n('spool'), blow = this.n('duration'), whine = this.n('whineHz'), level = gain * this.n('whineGain');
        new Tone(this.engine, { voice, time: at, duration: spool + .4, freq: whine * .35, end: whine, gain: level, type: 'sawtooth' });
        new Tone(this.engine, { voice, time: at, duration: spool + .4, freq: whine * .36, end: whine * 1.02, gain: level * .6, type: 'triangle' });
        mechanicalNoise(voice, at + spool * .6, spool * .4 + blow, 300, 1400, gain * this.n('windGain') * .6, .3, .6);
        mechanicalNoise(voice, at + spool, blow, 900, 380, gain * this.n('windGain'), .08, .5);
    }
}
