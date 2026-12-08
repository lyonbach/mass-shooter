import { LoopingSound } from '../core/effect.js';

export class Minigun extends LoopingSound {
    static key = 'minigun';

    render({ voice, at, gain }) {
        const ctx = this.engine.ctx;
        const motor = ctx.createOscillator(), motorFilter = ctx.createBiquadFilter(), motorGain = ctx.createGain();
        const fire = ctx.createOscillator(), filter = ctx.createBiquadFilter(), fireGain = ctx.createGain();
        const fireSaw = ctx.createOscillator();
        const snap = ctx.createBufferSource(), snapGain = ctx.createGain();
        const punch = ctx.createBufferSource(), punchGain = ctx.createGain();
        const motorHz = this.n('motorHz'), motorLevel = this.n('motorGain');
        motor.type = 'sawtooth'; motor.frequency.value = motorHz * .18;
        motorFilter.type = 'lowpass'; motorFilter.frequency.value = motorHz * .65;
        motorGain.gain.value = 0;
        const fireHz = this.n('fireHz');
        fire.type = 'square'; fire.frequency.value = fireHz;
        fireSaw.type = 'sawtooth'; fireSaw.frequency.value = fireHz;
        filter.type = 'lowpass'; filter.frequency.value = this.n('fireCutoff');
        fireGain.gain.value = 0;
        const snapBuffer = ctx.createBuffer(1, Math.max(1, Math.round(ctx.sampleRate / fireHz)), ctx.sampleRate);
        const samples = snapBuffer.getChannelData(0), duration = Math.min(this.n('snapDuration'), samples.length / ctx.sampleRate);
        const snapHz = this.n('snapHz');
        // Loop the shot transients rather than scheduling a new voice for each round.
        for (let i = 0; i < samples.length && i / ctx.sampleRate < duration; i++) {
            const time = i / ctx.sampleRate, progress = time / duration;
            samples[i] = Math.sin(2 * Math.PI * snapHz * (time - .375 * time * progress))
                * Math.min(1, time / .0002) * Math.exp(-7 * progress);
        }
        snap.buffer = snapBuffer; snap.loop = true; snapGain.gain.value = 0;
        const punchBuffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
        const punchSamples = punchBuffer.getChannelData(0);
        const punchDuration = Math.min(.012, samples.length / ctx.sampleRate), punchHz = this.n('punchHz');
        for (let i = 0; i < punchSamples.length && i / ctx.sampleRate < punchDuration; i++) {
            const time = i / ctx.sampleRate, progress = time / punchDuration;
            const envelope = Math.min(1, time / .001) * (1 - progress) ** 2;
            punchSamples[i] = Math.sin(2 * Math.PI * punchHz * time * (1 - .25 * progress)) * envelope;
        }
        punch.buffer = punchBuffer; punch.loop = true; punchGain.gain.value = 0;
        voice.track(motor, [motor, motorFilter, motorGain]);
        voice.track(fire, [fire, filter, fireGain]);
        voice.track(fireSaw, [fireSaw]);
        voice.track(snap, [snap, snapGain]);
        voice.track(punch, [punch, punchGain]);
        motor.connect(motorFilter); motorFilter.connect(motorGain); motorGain.connect(voice.output);
        fire.connect(filter); filter.connect(fireGain); fireGain.connect(voice.output);
        fireSaw.connect(filter);
        snap.connect(snapGain); snapGain.connect(voice.output);
        punch.connect(punchGain); punchGain.connect(voice.output);
        this.outputGain = voice.output.gain.value * gain;
        voice.output.gain.value = 0;
        motor.start(at); fire.start(at); fireSaw.start(at); snap.start(at); punch.start(at);
        this.motor = motor; this.motorFilter = motorFilter; this.motorGain = motorGain;
        this.motorHz = motorHz; this.motorLevel = motorLevel;
        this.motorRelease = this.s('motorRelease');
        this.motorSpin = 0; this.motorUpdatedAt = at;
        this.fireRampDuration = this.s('fireRampDuration');
        this.fireRateParams = [[fire.frequency, fireHz], [fireSaw.frequency, fireHz],
            [snap.playbackRate, 1], [punch.playbackRate, 1]];
        this.shotsActive = false;
        this.fireGain = fireGain; this.snapGain = snapGain; this.output = voice.output;
        this.punchGain = punchGain; this.punchLevel = this.n('punchGain');
    }

    update({ spin = 0, firing = false, pan = 0, gain = 1 } = {}) {
        if (spin <= 0 && !this.running) return;
        const voice = this.start();
        if (!voice) return;
        const at = this.engine.ctx.currentTime;
        const shotsActive = spin > 0 && firing;
        if (shotsActive && !this.shotsActive) {
            for (const [param, rate] of this.fireRateParams) {
                param.cancelScheduledValues(at);
                param.setValueAtTime(rate * .6, at);
                param.linearRampToValueAtTime(rate, at + this.fireRampDuration);
            }
        }
        this.shotsActive = shotsActive;
        // The motor can coast after gameplay spin reaches zero; firing still follows gameplay.
        const coast = this.motorSpin - Math.max(0, at - this.motorUpdatedAt) / this.motorRelease;
        const motorSpin = this.motorSpin = Math.max(0, spin, coast);
        this.motorUpdatedAt = at;
        if (motorSpin === 0) { this.stop(); return; }
        this.motor.frequency.setTargetAtTime(this.motorHz * (.18 + .82 * motorSpin), at, .025);
        this.motorFilter.frequency.setTargetAtTime(this.motorHz * (.65 + 4.35 * motorSpin), at, .025);
        this.motorGain.gain.setTargetAtTime(this.motorLevel * Math.sqrt(motorSpin) * (shotsActive ? .6 : 1), at, .015);
        this.output.gain.setTargetAtTime(this.outputGain * gain, at, .02);
        voice.panner?.pan.setTargetAtTime(pan, at, .02);
        this.fireGain.gain.setTargetAtTime(shotsActive ? this.n('fireGain') : 0, at, .008);
        this.snapGain.gain.setTargetAtTime(shotsActive ? this.n('snapGain') : 0, at, .008);
        this.punchGain.gain.setTargetAtTime(shotsActive ? this.punchLevel : 0, at, .008);
    }
}
