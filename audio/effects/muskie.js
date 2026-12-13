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
        const underLoad = at + duration * .29, release = at + duration * .79, end = at + duration;
        motor.type = 'sawtooth';
        motor.frequency.setValueAtTime(load * .72, at);
        motor.frequency.exponentialRampToValueAtTime(load, underLoad);
        motor.frequency.exponentialRampToValueAtTime(load * .94, release);
        motor.frequency.exponentialRampToValueAtTime(load * .68, end);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(load * 3, at);
        filter.frequency.exponentialRampToValueAtTime(load * 5.5, underLoad);
        filter.frequency.exponentialRampToValueAtTime(load * 4.5, release);
        filter.frequency.exponentialRampToValueAtTime(load * 2.5, end);
        level.gain.setValueAtTime(0, at);
        level.gain.linearRampToValueAtTime(motorLevel * .55, at + duration * .055);
        level.gain.linearRampToValueAtTime(motorLevel, underLoad);
        level.gain.setValueAtTime(motorLevel, release);
        level.gain.linearRampToValueAtTime(0, end);
        pulse.frequency.setValueAtTime(load * .13, at);
        pulse.frequency.linearRampToValueAtTime(load * .21, underLoad);
        pulse.frequency.linearRampToValueAtTime(load * .17, release);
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
        new Tone(this.engine, { voice, freq: load * .5, end: load * .38, duration, gain: amount, type: 'triangle', time: at });
        const pumpGain = gain * this.n('pumpGain'), cutoff = this.n('pumpCutoff');
        new Noise(this.engine, { voice, duration: duration * .14, gain: pumpGain * .35, frequency: cutoff * .65, time: underLoad });
        new Noise(this.engine, { voice, duration: end - release, gain: pumpGain * .8, frequency: cutoff, time: release });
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
