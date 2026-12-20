import { SoundEffect } from '../core/effect.js';
import { Tone, Noise } from '../core/primitives.js';

export class MuskiePump extends SoundEffect {
    static key = 'muskiePump';
    render({ gain, at, voice }) {
        const duration = this.n('duration'), load = this.n('loadHz'), amount = gain * this.n('bodyGain');
        const motorLevel = gain * this.n('motorGain');
        const ctx = this.engine.ctx;
        const motor = ctx.createOscillator(), filter = ctx.createBiquadFilter(), level = ctx.createGain();
        const pulse = ctx.createOscillator(), pulseDepth = ctx.createGain();
        const underLoad = at + duration * .34, release = at + duration * .81, end = at + duration;
        motor.type = 'sawtooth';
        motor.frequency.setValueAtTime(load * .38, at);
        motor.frequency.exponentialRampToValueAtTime(load * .52, underLoad);
        motor.frequency.exponentialRampToValueAtTime(load * .46, release);
        motor.frequency.exponentialRampToValueAtTime(load * .35, end);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(load * 1.3, at);
        filter.frequency.exponentialRampToValueAtTime(load * 2.8, underLoad);
        filter.frequency.exponentialRampToValueAtTime(load * 2, release);
        filter.frequency.exponentialRampToValueAtTime(load * 1.2, end);
        level.gain.setValueAtTime(0, at);
        level.gain.linearRampToValueAtTime(motorLevel * .55, at + duration * .055);
        level.gain.linearRampToValueAtTime(motorLevel, underLoad);
        level.gain.setValueAtTime(motorLevel, release);
        level.gain.linearRampToValueAtTime(0, end);
        pulse.frequency.setValueAtTime(load * .08, at);
        pulse.frequency.linearRampToValueAtTime(load * .12, underLoad);
        pulse.frequency.linearRampToValueAtTime(load * .098, at + duration * .48);
        pulse.frequency.linearRampToValueAtTime(load * .113, at + duration * .61);
        pulse.frequency.linearRampToValueAtTime(load * .095, release);
        pulseDepth.gain.setValueAtTime(0, at);
        pulseDepth.gain.linearRampToValueAtTime(motorLevel * .36, underLoad);
        pulseDepth.gain.setValueAtTime(motorLevel * .36, release);
        pulseDepth.gain.linearRampToValueAtTime(0, end);
        voice.track(motor, [motor, filter, level]);
        voice.track(pulse, [pulse, pulseDepth]);
        pulse.connect(pulseDepth); pulseDepth.connect(level.gain);
        motor.connect(filter); filter.connect(level); level.connect(voice.output);
        motor.start(at); motor.stop(end);
        pulse.start(at); pulse.stop(end);
        new Tone(this.engine, { voice, freq: load * .68, end: load * .43, duration, gain: amount, type: 'triangle', time: at });
        const pumpGain = gain * this.n('pumpGain'), cutoff = this.n('pumpCutoff');
        new Noise(this.engine, { voice, duration: duration * .48, gain: pumpGain, frequency: cutoff, time: at });
        const whine = ctx.createOscillator(), pressure = ctx.createGain();
        const plant = at + duration * .45, whineGain = gain * this.n('whineGain');
        whine.type = 'triangle';
        whine.frequency.setValueAtTime(cutoff * .54, at);
        whine.frequency.exponentialRampToValueAtTime(cutoff * 1.6, plant);
        whine.frequency.exponentialRampToValueAtTime(cutoff * .85, release);
        pressure.gain.setValueAtTime(0, at);
        pressure.gain.linearRampToValueAtTime(whineGain, plant);
        pressure.gain.linearRampToValueAtTime(0, release);
        voice.track(whine, [whine, pressure]);
        whine.connect(pressure); pressure.connect(voice.output);
        whine.start(at); whine.stop(release);
    }
}

export class MuskiePull extends SoundEffect {
    static key = 'muskiePull';
    render({ gain, at, voice }) {
        const duration = this.n('duration'), strain = gain * this.n('strainGain'), pitch = this.n('strainHz');
        for (const offset of [0, .24, .42]) {
            const time = at + duration * offset;
            new Tone(this.engine, { voice, freq: pitch * (1 + offset), end: pitch * .72,
                duration: duration * .34, gain: strain * (1 - offset), type: 'triangle', time });
            new Noise(this.engine, { voice, duration: duration * .2, gain: strain * .75, frequency: 870, time });
        }
        new Noise(this.engine, { voice, duration: duration * .25, gain: gain * this.n('hissGain'),
            frequency: this.n('hissCutoff'), time: at + duration * .71 });
        const lock = at + duration * .91, clunk = gain * this.n('clunkGain');
        new Tone(this.engine, { voice, freq: 166, end: 58, duration: .1, gain: clunk, time: lock });
        new Noise(this.engine, { voice, duration: .048, gain: clunk * .7, frequency: 1340, time: lock });
    }
}

export class MuskieBrake extends SoundEffect {
    static key = 'muskieBrake';
    render({ gain, at, voice }) {
        const ctx = this.engine.ctx, duration = this.n('duration'), peak = at + duration * .78;
        const air = ctx.createBufferSource(), valve = ctx.createBiquadFilter(), level = ctx.createGain();
        voice.track(air, [air, valve, level]);
        air.buffer = this.engine.noiseBuffer;
        air.loop = true;
        valve.type = 'bandpass';
        valve.Q.value = .48;
        valve.frequency.setValueAtTime(800, at);
        valve.frequency.exponentialRampToValueAtTime(this.n('hissHz'), peak);
        const hiss = gain * this.n('hissGain');
        new Noise(this.engine, { voice, duration: duration * .7, gain: hiss * .85, frequency: 540, time: at });
        new Noise(this.engine, { voice, duration: duration * .33, gain: hiss * .65, frequency: 1250,
            time: at + duration * .68 });
        level.gain.setValueAtTime(0, at);
        level.gain.linearRampToValueAtTime(hiss * .28, at + duration * .06);
        level.gain.linearRampToValueAtTime(hiss * .46, at + duration * .56);
        level.gain.linearRampToValueAtTime(hiss, peak);
        level.gain.linearRampToValueAtTime(hiss * .84, at + duration * .9);
        level.gain.linearRampToValueAtTime(0, at + duration);
        air.connect(valve); valve.connect(level); level.connect(voice.output);
        air.start(at, voice.randomize ? this.engine.random() : 0);
        air.stop(at + duration);
        const lock = at + duration * .94, clunk = gain * this.n('clunkGain');
        new Tone(this.engine, { voice, freq: 413, end: 305, duration: .09, gain: clunk * .35,
            type: 'triangle', time: lock - duration * .055 });
        new Noise(this.engine, { voice, duration: .075, gain: clunk, frequency: 1850, time: lock });
        new Tone(this.engine, { voice, freq: 210, end: 76, duration: .15, gain: clunk, type: 'triangle', time: lock });
    }
}

export class MuskieStep extends SoundEffect {
    static key = 'muskieStep';
    render({ gain, at, voice }) {
        const duration = this.n('duration'), sub = this.n('subHz');
        new Tone(this.engine, { voice, freq: sub, end: sub * .42, duration, gain: gain * this.n('bodyGain'), time: at });
        new Noise(this.engine, { voice, duration: duration * .72, gain: gain * this.n('crunchGain'), frequency: this.n('crunchCutoff'), time: at });
        new Noise(this.engine, { voice, duration: .055, gain: gain * this.n('crunchGain') * .55, frequency: 1050, time: at + .028 });
    }
}

class MuskieHatch extends SoundEffect {
    render({ gain, at, voice }) {
        const duration = this.n('duration'), motor = this.n('motorHz'), end = this.closing ? motor * .5 : motor * 1.65;
        const latch = this.closing ? at + duration * .83 : at;
        new Tone(this.engine, { voice, freq: motor, end, duration: duration * .86, gain: gain * this.n('motorGain'), type: 'triangle', time: at });
        new Noise(this.engine, { voice, duration, gain: gain * this.n('slideGain'), frequency: this.n('slideCutoff'), time: at });
        new Noise(this.engine, { voice, duration: .065, gain: gain * this.n('latchGain'), frequency: this.closing ? 580 : 1500, time: latch });
        if (this.closing)
            new Tone(this.engine, { voice, freq: 82, end: 38, duration: .11, gain: gain * this.n('latchGain'), time: latch });
    }
}

export class MuskieOpen extends MuskieHatch {
    static key = 'muskieOpen';
}

export class MuskieClose extends MuskieHatch {
    static key = 'muskieClose';
    closing = true;
}

export class MuskieLaser extends SoundEffect {
    static key = 'muskieLaser';
    render({ gain, at, voice }) {
        const duration = this.n('duration'), pitch = this.n('pitch');
        const level = gain * this.n('pulseGain');
        new Tone(this.engine, { voice, freq: pitch, end: pitch * .32, duration, gain: level, type: 'triangle', time: at });
        new Tone(this.engine, { voice, freq: pitch * .47, end: pitch * .18, duration: duration * .85, gain: level * .45, time: at });
        new Noise(this.engine, { voice, duration: duration * .38, gain: gain * this.n('sparkGain'), frequency: pitch * 1.8, time: at });
    }
}
