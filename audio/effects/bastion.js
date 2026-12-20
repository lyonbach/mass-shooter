import { SoundEffect } from '../core/effect.js';
import { Tone, Noise, mechanicalNoise } from '../core/primitives.js';
import { GunShot } from './gun-shot.js';

export class BastionCharge extends SoundEffect {
    static key = 'bastionCharge';
    render({ at, voice, gain }) {
        const duration = this.n('duration'), level = gain * this.n('motorGain');
        mechanicalNoise(voice, at, duration, 105, 235, level * 1.7, .65);
        mechanicalNoise(voice, at, duration, 620, 1450, gain * this.n('coilGain'), .68, 1.6);
        for (const offset of [0, .29, .51, .68, .81, .91]) {
            new Noise(this.engine, { voice, time: at + duration * offset, duration: duration * .19,
                frequency: 420, gain: level * (.55 + offset) });
        }
    }
}

export class BastionLaunch extends SoundEffect {
    static key = 'bastionLaunch';
    render({ at, voice, gain }) {
        const duration = this.n('duration'), level = gain * this.n('driveGain');
        new Noise(this.engine, { voice, time: at, duration: .065, frequency: 4200, gain: level * .65 });
        new Tone(this.engine, { voice, time: at, duration: .11, freq: 125, end: 45, gain: level * .48 });
        mechanicalNoise(voice, at, duration, 380, 105, level * 1.8, .025);
        mechanicalNoise(voice, at + .025, duration * .78, 1700, 650, level * .65, .09);
        for (const offset of [.09, .23, .34, .43, .51, .58, .65, .72, .79, .86]) {
            const time = at + duration * offset;
            new Noise(this.engine, { voice, time, duration: .085, frequency: 520, gain: level * .7 });
            mechanicalNoise(voice, time + .013, .045, 1600, 1050, level * .25, .03, 2);
        }
    }
}

export class BastionShieldHit extends GunShot {
    static key = 'bastionShieldHit';
}

export class BastionSkid extends SoundEffect {
    static key = 'bastionSkid';
    render({ at, voice, gain }) {
        const duration = this.n('duration'), level = gain * this.n('grindGain');
        new Noise(this.engine, { voice, time: at, duration: .095, frequency: 1550, gain: level * .5 });
        mechanicalNoise(voice, at, duration, 850, 230, level);
        mechanicalNoise(voice, at, duration * .84, 2650, 1400, gain * this.n('scrapeGain') * 2, .12, 1.6);
        for (const offset of [0, .09, .21, .36, .55, .78]) {
            new Noise(this.engine, { voice, time: at + offset * duration, duration: duration * .21,
                frequency: 475, gain: level * (1 - offset) });
        }
    }
}

export class BastionPulse extends SoundEffect {
    static key = 'bastionPulse';
    render({ at, voice, gain }) {
        const duration = this.n('duration'), level = gain * this.n('pulseGain');
        new Noise(this.engine, { voice, time: at, duration: .055, frequency: 5300, gain: level * .55 });
        new Noise(this.engine, { voice, time: at, duration, frequency: 510, gain: level * 1.8 });
        new Tone(this.engine, { voice, time: at + .012, duration: duration * .32, freq: 95, end: 36, gain: level * .55 });
        mechanicalNoise(voice, at + .02, duration * .85, 280, 85, level, .12);
        const echo = gain * this.n('echoGain');
        mechanicalNoise(voice, at + duration * .16, duration * .56, 780, 380, echo * .72, .13);
        mechanicalNoise(voice, at + duration * .38, duration * .62, 420, 140, echo * .55, .18);
    }
}

export class BastionImpact extends SoundEffect {
    static key = 'bastionImpact';
    render({ at, voice, gain }) {
        const duration = this.n('duration'), level = gain * this.n('crashGain');
        new Tone(this.engine, { voice, time: at, duration: .14, freq: 105, end: 42, gain: level * .5 });
        new Noise(this.engine, { voice, time: at, duration, frequency: 720, gain: level });
        for (const offset of [0, .08, .22, .42]) {
            const time = at + duration * offset;
            new Noise(this.engine, { voice, time, duration: duration * .17, frequency: 3200, gain: level * (.6 - offset) });
            mechanicalNoise(voice, time, duration * .24, 680 - offset * 700, 370, level * .75, .02, 2);
        }
    }
}

export class BastionVent extends SoundEffect {
    static key = 'bastionVent';
    render({ at, voice, gain }) {
        const duration = this.n('duration'), level = gain * this.n('steamGain');
        mechanicalNoise(voice, at, duration, 2100, 680, level * .62);
        for (const offset of [0, .14]) {
            const time = at + offset * duration;
            new Noise(this.engine, { voice, time, duration: .08, frequency: 820, gain: level });
            new Noise(this.engine, { voice, time: time + .045, duration: duration * .82,
                frequency: 3700 - offset * 8000, gain: level });
        }
    }
}
