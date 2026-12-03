import { LoopingSound } from '../core/effect.js';

export class Minigun extends LoopingSound {
    static key = 'minigun';

    render({ voice, at, gain }) {
        const ctx = this.engine.ctx;
        const motor = ctx.createOscillator(), motorGain = ctx.createGain();
        const fire = ctx.createOscillator(), filter = ctx.createBiquadFilter(), fireGain = ctx.createGain();
        const fireSaw = ctx.createOscillator();
        const snap = ctx.createBufferSource(), snapGain = ctx.createGain();
        motor.type = 'sawtooth'; motor.frequency.value = this.n('motorHz');
        motorGain.gain.value = this.n('motorGain');
        const fireHz = this.n('fireHz');
        fire.type = 'square'; fire.frequency.value = fireHz;
        fireSaw.type = 'sawtooth'; fireSaw.frequency.value = fireHz;
        filter.type = 'lowpass'; filter.frequency.value = this.n('fireCutoff');
        fireGain.gain.value = 0;
        const snapBuffer = ctx.createBuffer(1, Math.max(1, Math.round(ctx.sampleRate / fireHz)), ctx.sampleRate);
        const samples = snapBuffer.getChannelData(0), duration = Math.min(this.n('snapDuration'), samples.length / ctx.sampleRate);
        const snapHz = this.n('snapHz');
        // One pitched transient per loop avoids creating 75 separate voices each second.
        for (let i = 0; i < samples.length && i / ctx.sampleRate < duration; i++) {
            const time = i / ctx.sampleRate, progress = time / duration;
            samples[i] = Math.sin(2 * Math.PI * snapHz * (time - .375 * time * progress))
                * Math.min(1, time / .0002) * Math.exp(-7 * progress);
        }
        snap.buffer = snapBuffer; snap.loop = true; snapGain.gain.value = 0;
        voice.track(motor, [motor, motorGain]);
        voice.track(fire, [fire, filter, fireGain]);
        voice.track(fireSaw, [fireSaw]);
        voice.track(snap, [snap, snapGain]);
        motor.connect(motorGain); motorGain.connect(voice.output);
        fire.connect(filter); filter.connect(fireGain); fireGain.connect(voice.output);
        fireSaw.connect(filter);
        snap.connect(snapGain); snapGain.connect(voice.output);
        this.outputGain = voice.output.gain.value * gain;
        voice.output.gain.value = 0;
        motor.start(at); fire.start(at); fireSaw.start(at); snap.start(at);
        this.motor = motor; this.fireGain = fireGain; this.snapGain = snapGain; this.output = voice.output;
    }

    update({ spin = 0, firing = false, pan = 0, gain = 1 } = {}) {
        if (spin <= 0) { this.stop(); return; }
        const voice = this.start();
        if (!voice) return;
        const at = this.engine.ctx.currentTime;
        this.motor.frequency.setTargetAtTime(this.n('motorHz') * (.3 + spin * .7), at, .025);
        this.output.gain.setTargetAtTime(this.outputGain * spin * gain, at, .02);
        voice.panner?.pan.setTargetAtTime(pan, at, .02);
        this.fireGain.gain.setTargetAtTime(firing ? this.n('fireGain') : 0, at, .008);
        this.snapGain.gain.setTargetAtTime(firing ? this.n('snapGain') : 0, at, .008);
    }
}
