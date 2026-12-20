import { LoopingSound, SoundEffect } from '../core/effect.js';
import { Tone, Noise, mechanicalNoise } from '../core/primitives.js';

export class MuskieGenerator extends LoopingSound {
    static key = 'muskieGenerator';
    render({ gain, at, voice }) {
        const load = this.n('loadHz'), motorLevel = gain * this.n('motorGain') * .22;
        const ctx = this.engine.ctx;
        const motor = ctx.createOscillator(), filter = ctx.createBiquadFilter(), level = ctx.createGain();
        const pulse = ctx.createOscillator(), pulseDepth = ctx.createGain();
        motor.type = 'sawtooth';
        motor.frequency.value = load * .46;
        filter.type = 'lowpass';
        filter.frequency.value = load * 2;
        level.gain.setValueAtTime(0, at);
        level.gain.linearRampToValueAtTime(motorLevel, at + .18);
        pulse.frequency.value = load * .1;
        pulseDepth.gain.setValueAtTime(0, at);
        pulseDepth.gain.linearRampToValueAtTime(motorLevel * .18, at + .18);
        voice.track(motor, [motor, filter, level]);
        voice.track(pulse, [pulse, pulseDepth]);
        pulse.connect(pulseDepth); pulseDepth.connect(level.gain);
        motor.connect(filter); filter.connect(level); level.connect(voice.output);
        // Run the exhaust through the same firing rhythm without changing RPM.
        const exhaust = ctx.createBufferSource(), manifold = ctx.createBiquadFilter();
        voice.track(exhaust, [exhaust, manifold]);
        exhaust.buffer = this.engine.noiseBuffer;
        exhaust.loop = true;
        manifold.type = 'bandpass';
        manifold.frequency.value = load * 1.8;
        manifold.Q.value = .55;
        exhaust.connect(manifold); manifold.connect(level);
        exhaust.start(at, voice.randomize ? this.engine.random() : 0);
        motor.start(at);
        pulse.start(at);
    }

    update(position) {
        if (!position) { if (this.running) this.stop(); return; }
        const voice = this.start({ position });
        if (!voice) return;
        const { pan, gain } = this.engine.spatialize(position);
        const now = this.engine.ctx.currentTime;
        voice.panner?.pan.setTargetAtTime(pan, now, .06);
        voice.output.gain.setTargetAtTime(gain, now, .06);
    }
}

export class MuskiePump extends SoundEffect {
    static key = 'muskiePump';
    render({ gain, at, voice }) {
        const duration = this.n('duration'), load = this.n('loadHz'), amount = gain * this.n('bodyGain');
        mechanicalNoise(voice, at, duration, load, load * .8, amount * 2, .16);
        const pumpGain = gain * this.n('pumpGain'), cutoff = this.n('pumpCutoff');
        new Noise(this.engine, { voice, time: at, duration: .075, frequency: cutoff * 4, gain: pumpGain * .75 });
        mechanicalNoise(voice, at + .035, duration * .26, cutoff * 5, cutoff * 2, pumpGain * .55, .08);
        mechanicalNoise(voice, at, duration, cutoff, cutoff * 1.4, pumpGain * 1.7, .34);
        mechanicalNoise(voice, at, duration * .81, cutoff * 2, cutoff * 2.6, gain * this.n('whineGain'), .45, 3);
    }
}

export class MuskiePull extends SoundEffect {
    static key = 'muskiePull';
    render({ gain, at, voice }) {
        const duration = this.n('duration'), strain = gain * this.n('strainGain'), pitch = this.n('strainHz');
        mechanicalNoise(voice, at, duration * .82, pitch * 1.4, pitch, strain * 2, .34);
        for (const offset of [0, .24, .42]) {
            const time = at + duration * offset;
            new Noise(this.engine, { voice, duration: duration * .2, gain: strain * (1 - offset), frequency: 870, time });
        }
        const hiss = this.n('hissCutoff');
        mechanicalNoise(voice, at + duration * .69, duration * .24, hiss, hiss * .48, gain * this.n('hissGain'), .08);
        const lock = at + duration * .91, clunk = gain * this.n('clunkGain');
        new Tone(this.engine, { voice, freq: 110, end: 58, duration: .09, gain: clunk * .4, time: lock });
        new Noise(this.engine, { voice, duration: .048, gain: clunk * .7, frequency: 1340, time: lock });
        mechanicalNoise(voice, lock + .028, .105, 490, 365, clunk * .9, .025, 3);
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
        new Noise(this.engine, { voice, frequency: 3200, duration: .04, gain: clunk * .35, time: lock - duration * .055 });
        new Noise(this.engine, { voice, duration: .075, gain: clunk, frequency: 1850, time: lock });
        new Noise(this.engine, { voice, frequency: 360, duration: .18, gain: clunk * 1.8, time: lock });
    }
}

export class MuskieStep extends SoundEffect {
    static key = 'muskieStep';
    render({ gain, at, voice }) {
        const duration = this.n('duration'), sub = this.n('subHz');
        const body = gain * this.n('bodyGain');
        new Tone(this.engine, { voice, freq: sub, end: sub * .52, duration: duration * .6, gain: body * .45, time: at });
        mechanicalNoise(voice, at, duration, sub * 2.8, sub, body * 1.8, .025);
        const crunch = gain * this.n('crunchGain'), cutoff = this.n('crunchCutoff');
        new Noise(this.engine, { voice, duration: duration * .72, gain: crunch, frequency: cutoff, time: at });
        for (const offset of [.08, .21, .46]) {
            const scatter = voice.randomize ? this.engine.random() * .06 : 0;
            new Noise(this.engine, { voice, time: at + duration * (offset + scatter), duration: .055,
                gain: crunch * (.62 - offset), frequency: cutoff * (3.5 - offset * 4) });
        }
    }
}

class MuskieHatch extends SoundEffect {
    render({ gain, at, voice }) {
        const duration = this.n('duration'), motor = this.n('motorHz');
        const latch = this.closing ? at + duration * .83 : at;
        mechanicalNoise(voice, at, duration * .86, motor * 2, motor * (this.closing ? 1.6 : 2.4), gain * this.n('motorGain') * 2);
        const slide = this.n('slideCutoff');
        mechanicalNoise(voice, at, duration, slide, slide * .75, gain * this.n('slideGain'), .18);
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
        new Noise(this.engine, { voice, duration: .045, gain: gain * this.n('sparkGain'), frequency: pitch * 2.5, time: at });
        mechanicalNoise(voice, at, duration * .52, pitch, pitch * .84, level, .02, 1.8);
        new Noise(this.engine, { voice, duration, gain: level * 2, frequency: 640, time: at + .008 });
        new Tone(this.engine, { voice, freq: 155, end: 65, duration: .075, gain: level * .45, time: at });
    }
}
