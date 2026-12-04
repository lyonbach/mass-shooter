import { LoopingSound } from '../core/effect.js';

export class JetEngine extends LoopingSound {
    render({ voice, at, gain }) {
        const ctx = this.engine.ctx;
        const noise = ctx.createBufferSource(), body = ctx.createBiquadFilter(), bodyGain = ctx.createGain();
        const air = ctx.createBiquadFilter(), airGain = ctx.createGain();
        const rumble = ctx.createOscillator(), rumbleGain = ctx.createGain();
        const turbine = ctx.createOscillator(), turbineGain = ctx.createGain();
        noise.buffer = this.engine.noiseBuffer; noise.loop = true;
        body.type = 'lowpass'; body.frequency.value = this.n('bodyCutoff');
        bodyGain.gain.value = this.n('bodyGain');
        air.type = 'bandpass'; air.frequency.value = this.n('airHz'); air.Q.value = this.n('airQ');
        airGain.gain.value = this.n('airGain');
        rumble.type = 'triangle'; rumble.frequency.value = this.n('rumbleHz');
        rumbleGain.gain.value = this.n('rumbleGain');
        turbine.type = 'sine'; turbine.frequency.value = this.n('turbineHz');
        turbineGain.gain.value = this.n('turbineGain');
        voice.track(noise, [noise, body, bodyGain, air, airGain]);
        voice.track(rumble, [rumble, rumbleGain]);
        voice.track(turbine, [turbine, turbineGain]);
        noise.connect(body); body.connect(bodyGain); bodyGain.connect(voice.output);
        noise.connect(air); air.connect(airGain); airGain.connect(voice.output);
        rumble.connect(rumbleGain); rumbleGain.connect(voice.output);
        turbine.connect(turbineGain); turbineGain.connect(voice.output);
        this.outputGain = voice.output.gain.value * gain; voice.output.gain.value = 0;
        this.baseBody = body.frequency.value; this.baseAir = air.frequency.value;
        this.baseRumble = rumble.frequency.value; this.baseTurbine = turbine.frequency.value;
        this.noise = noise; this.body = body; this.air = air; this.rumble = rumble; this.turbine = turbine;
        noise.start(at, voice.randomize ? this.engine.random() : 0); rumble.start(at); turbine.start(at);
    }

    update({ gain = 1, pan = 0, pitch = 1 } = {}) {
        const voice = this.start();
        if (!voice) return;
        const at = this.engine.ctx.currentTime;
        voice.output.gain.setTargetAtTime(this.outputGain * gain, at, .08);
        voice.panner?.pan.setTargetAtTime(pan, at, .04);
        this.noise.playbackRate.setTargetAtTime(pitch, at, .08);
        this.body.frequency.setTargetAtTime(this.baseBody * pitch, at, .08);
        this.air.frequency.setTargetAtTime(this.baseAir * pitch, at, .08);
        this.rumble.frequency.setTargetAtTime(this.baseRumble * pitch, at, .08);
        this.turbine.frequency.setTargetAtTime(this.baseTurbine * pitch, at, .08);
    }
}

export class WarpigEngine extends JetEngine {
    static key = 'warpigEngine';
}

export class FrmFighterEngine extends JetEngine {
    static key = 'frmFighterEngine';
}
