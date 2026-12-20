import { SoundEffect } from '../core/effect.js';
import { Tone, Noise } from '../core/primitives.js';
import { GunShot } from './gun-shot.js';

function bastionSweep(ctx, voice, at, duration, from, to, level, type = 'triangle') {
    const motor = ctx.createOscillator(), gain = ctx.createGain();
    voice.track(motor, [motor, gain]);
    motor.type = type;
    motor.frequency.setValueAtTime(from, at);
    motor.frequency.exponentialRampToValueAtTime(to, at + duration);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + duration * .58);
    gain.gain.linearRampToValueAtTime(0, at + duration);
    motor.connect(gain); gain.connect(voice.output);
    motor.start(at); motor.stop(at + duration);
}

export class BastionCharge extends SoundEffect {
    static key = 'bastionCharge';
    render({ at, voice, gain }) {
        const duration = this.n('duration'), level = gain * this.n('motorGain');
        bastionSweep(this.engine.ctx, voice, at, duration, 48, 126, level * .75);
        bastionSweep(this.engine.ctx, voice, at, duration, 225, 970, gain * this.n('coilGain'), 'sine');
        new Noise(this.engine, { voice, time: at, duration, frequency: 460, gain: level });
        for (const offset of [0, .36, .62, .8]) {
            new Tone(this.engine, { voice, time: at + duration * offset, duration: duration * .34,
                freq: 96 + offset * 120, end: 62, gain: level, type: 'triangle' });
            new Tone(this.engine, { voice, time: at + duration * offset, duration: duration * .24,
                freq: 380 + offset * 290, end: 490 + offset * 310, gain: level * .38 });
        }
    }
}

export class BastionLaunch extends SoundEffect {
    static key = 'bastionLaunch';
    render({ at, voice, gain }) {
        const duration = this.n('duration'), level = gain * this.n('driveGain');
        new Tone(this.engine, { voice, time: at, duration: duration * .38, freq: 144, end: 41, gain: level });
        bastionSweep(this.engine.ctx, voice, at, duration, 58, 112, level * .72);
        for (const offset of [0, .15, .28, .39, .49, .58, .66, .74, .82, .9]) {
            new Noise(this.engine, { voice, time: at + offset * duration, duration: duration * .14,
                frequency: 460 + 730 * offset, gain: level * (.74 - offset * .46) });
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
        const ctx = this.engine.ctx, grit = ctx.createBufferSource(), steel = ctx.createBiquadFilter(), volume = ctx.createGain();
        voice.track(grit, [grit, steel, volume]);
        grit.buffer = this.engine.noiseBuffer;
        grit.loop = true;
        steel.type = 'bandpass';
        steel.Q.value = 1.6;
        steel.frequency.setValueAtTime(1850, at);
        steel.frequency.exponentialRampToValueAtTime(340, at + duration);
        volume.gain.setValueAtTime(0, at);
        volume.gain.linearRampToValueAtTime(level, at + duration * .05);
        volume.gain.linearRampToValueAtTime(level * .75, at + duration * .62);
        volume.gain.linearRampToValueAtTime(0, at + duration);
        grit.connect(steel); steel.connect(volume); volume.connect(voice.output);
        grit.start(at); grit.stop(at + duration);
        const scrape = gain * this.n('scrapeGain');
        bastionSweep(ctx, voice, at, duration * .84, 940, 515, scrape);
        bastionSweep(ctx, voice, at + duration * .18, duration * .7, 720, 392, scrape * .55);
        for (const offset of [0, .09, .21, .36, .55, .78]) {
            new Tone(this.engine, { voice, time: at + offset * duration, duration: duration * .21,
                freq: 184 - offset * 86, end: 52, gain: level * .46 * (1 - offset), type: 'triangle' });
        }
    }
}

export class BastionPulse extends SoundEffect {
    static key = 'bastionPulse';
    render({ at, voice, gain }) {
        const duration = this.n('duration'), level = gain * this.n('pulseGain');
        new Tone(this.engine, { voice, time: at, duration, freq: 160, end: 33, gain: level });
        new Tone(this.engine, { voice, time: at, duration: duration * .65, freq: 820, end: 105,
            gain: level * .46, type: 'triangle' });
        new Noise(this.engine, { voice, time: at + .025, duration, frequency: 2850, gain: level * .65 });
        const echo = gain * this.n('echoGain');
        for (const offset of [.16, .33]) {
            new Noise(this.engine, { voice, time: at + duration * offset, duration: duration * .66,
                frequency: 860 - offset * 1300, gain: echo * (1 - offset) });
        }
    }
}

export class BastionImpact extends SoundEffect {
    static key = 'bastionImpact';
    render({ at, voice, gain }) {
        const duration = this.n('duration'), level = gain * this.n('crashGain');
        new Tone(this.engine, { voice, time: at, duration, freq: 118, end: 32, gain: level });
        new Noise(this.engine, { voice, time: at, duration, frequency: 720, gain: level });
        for (const offset of [0, .08, .22, .42]) {
            const time = at + duration * offset;
            new Noise(this.engine, { voice, time, duration: duration * .17, frequency: 3200, gain: level * (.6 - offset) });
            new Tone(this.engine, { voice, time, duration: duration * .5, freq: 390 - offset * 500,
                end: 126, type: 'triangle', gain: level * .31 });
        }
    }
}

export class BastionVent extends SoundEffect {
    static key = 'bastionVent';
    render({ at, voice, gain }) {
        const duration = this.n('duration'), level = gain * this.n('steamGain');
        bastionSweep(this.engine.ctx, voice, at, duration, 320, 63, level * .32);
        for (const offset of [0, .14]) {
            const time = at + offset * duration;
            new Tone(this.engine, { voice, time, duration: .12, freq: 245, end: 85, gain: level * .65, type: 'triangle' });
            new Noise(this.engine, { voice, time: time + .045, duration: duration * .82,
                frequency: 3700 - offset * 8000, gain: level });
        }
    }
}
