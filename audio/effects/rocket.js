import { LoopingSound, SoundEffect } from '../core/effect.js';
import { Tone, Noise, mechanicalNoise } from '../core/primitives.js';
import { ROCKET_IGNITION_DELAY } from '../../core.js';

export class Rocket extends SoundEffect {
    static key = 'rocket';
    render({ pan, gain, at, voice }) {
        const whooshAt = at + ROCKET_IGNITION_DELAY;
        const pitch = this.n('pitch'), duration = this.n('decay');
        new Noise(this.engine, { voice, duration: 0.06, gain: gain * this.n('snapGain'), frequency: 4200 * pitch, pan, time: at });
        new Tone(this.engine, { voice, freq: 125 * pitch, end: 45 * pitch, duration: 0.08, gain: gain * this.n('snapSubGain'), type: 'sine', time: at });
        new Noise(this.engine, { voice, duration: 1.05 * duration, gain: gain * this.n('whooshGain'), frequency: 1700 * pitch, pan, time: whooshAt });
        new Noise(this.engine, { voice, duration: 0.9 * duration, gain: gain * this.n('whooshTailGain'), frequency: 650 * pitch, pan, time: whooshAt });
    }
}

export class Missile extends SoundEffect {
    static key = 'missile';
    render({ pan, gain, at, voice }) {
        const whooshAt = at + ROCKET_IGNITION_DELAY;
        const pitch = this.n('pitch'), duration = this.n('decay');
        new Noise(this.engine, { voice, duration: 0.05, gain: gain * this.n('snapGain'), frequency: 4000 * pitch, pan, time: at });
        new Tone(this.engine, { voice, freq: 115 * pitch, end: 40 * pitch, duration: 0.07, gain: gain * this.n('snapSubGain'), type: 'sine', time: at });
        new Noise(this.engine, { voice, duration: 1.15 * duration, gain: gain * this.n('whooshGain'), frequency: 1500 * pitch, pan, time: whooshAt });
        new Noise(this.engine, { voice, duration: 0.95 * duration, gain: gain * this.n('whooshTailGain'), frequency: 650 * pitch, pan, time: whooshAt });
    }
}

// Hypersonic interceptor: a hard supersonic crack, then a very short tearing whoosh that falls away.
export class Interceptor extends SoundEffect {
    static key = 'interceptor';
    render({ at, voice, gain, pitch }) {
        const duration = this.n('duration'), crack = gain * this.n('crackGain'), tear = this.n('tearHz') * pitch;
        new Noise(this.engine, { voice, time: at, duration: .05, frequency: 7000, gain: crack });
        new Noise(this.engine, { voice, time: at + .035, duration: .07, frequency: 3200, gain: crack * .6 });
        new Tone(this.engine, { voice, time: at, duration: .16, freq: this.n('thumpHz') * pitch, end: 38, gain: gain * this.n('thumpGain') });
        mechanicalNoise(voice, at + .01, duration, tear, tear * .16, gain * this.n('tearGain'), .04, .9);
    }
}

export class MissileExhaust extends LoopingSound {
    render({ voice, at }) {
        const ctx = this.engine.ctx;
        const source = ctx.createBufferSource(), body = ctx.createBiquadFilter(), hiss = ctx.createBiquadFilter();
        const bodyGain = ctx.createGain(), hissGain = ctx.createGain();
        source.buffer = this.engine.noiseBuffer; source.loop = true;
        body.type = 'lowpass'; body.frequency.value = 480; bodyGain.gain.value = .7;
        hiss.type = 'bandpass'; hiss.frequency.value = 1350; hiss.Q.value = .65; hissGain.gain.value = .45;
        voice.track(source, [source, body, hiss, bodyGain, hissGain]);
        source.connect(body); body.connect(bodyGain); bodyGain.connect(voice.output);
        source.connect(hiss); hiss.connect(hissGain); hissGain.connect(voice.output);
        voice.output.gain.value = 0;
        this.source = source; this.body = body; this.hiss = hiss;
        source.start(at, this.engine.random());
    }

    update({ gain, pan, pitch }) {
        const voice = this.start();
        if (!voice) return;
        const at = this.engine.ctx.currentTime;
        voice.output.gain.setTargetAtTime(gain, at, .035);
        voice.panner?.pan.setTargetAtTime(pan, at, .025);
        this.source.playbackRate.setTargetAtTime(pitch, at, .04);
        this.body.frequency.setTargetAtTime(480 * pitch, at, .04);
        this.hiss.frequency.setTargetAtTime(1350 * pitch, at, .04);
    }
}
