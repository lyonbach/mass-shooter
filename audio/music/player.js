import { MUSIC_TRACKS } from './track-data.js';

// Local MP3 playback, separate from effects and procedural fallback.
export class MusicPlayer {
    constructor(engine, { AudioClass = globalThis.Audio } = {}) {
        this.engine = engine; this.AudioClass = AudioClass;
        this.scene = 'menu'; this.biome = null; this.current = null; this.tracks = new Map();
        this.timers = new Set(); this.disposed = false;
    }
    fadeOut(track) {
        if (!track) return;
        track.gain.gain.setTargetAtTime(0, this.engine.ctx.currentTime, 0.08);
        const timer = setTimeout(() => {
            this.timers.delete(timer);
            if (this.current !== track) track.audio.pause();
        }, 350);
        this.timers.add(timer);
    }
    get path() {
        return this.scene === 'waves' ? MUSIC_TRACKS.biomes[this.biome] ?? MUSIC_TRACKS.waves : MUSIC_TRACKS[this.scene];
    }
    setScene(scene, biome = this.biome) {
        const previousPath = this.path;
        this.scene = scene; this.biome = biome;
        if (this.path === previousPath) {
            if (this.current) this.current.scene = scene;
            return;
        }
        this.fadeOut(this.current);
        this.current = null;
        this.play();
    }
    play() {
        const ctx = this.engine.ctx, path = this.path;
        if (!ctx || this.disposed || !this.AudioClass || !path) return;
        if (this.current?.path === path) return;
        let track = this.tracks.get(path);
        if (track?.status === 'failed') return;
        try {
            if (!track) {
                const audio = new this.AudioClass(path);
                // HTTP preview assets may redirect across origins; file:// tracks
                // must retain the game's original non-CORS media loading.
                if (globalThis.location?.protocol !== 'file:') audio.crossOrigin = 'anonymous';
                audio.loop = true; audio.preload = 'auto';
                const source = ctx.createMediaElementSource(audio), gain = ctx.createGain();
                gain.gain.value = 0; source.connect(gain); gain.connect(this.engine.bus('music'));
                track = { audio, source, gain, path, scene: this.scene, status: 'loading', attempt: 0 };
                this.tracks.set(path, track);
            }
            track.scene = this.scene;
            this.current = track;
            const attempt = ++track.attempt;
            try { track.audio.currentTime = 0; } catch { /* Metadata may be pending. */ }
            Promise.resolve(track.audio.play()).then(() => {
                if (this.disposed || attempt !== track.attempt) return;
                track.status = 'ready';
                if (this.current !== track) { track.audio.pause(); return; }
                track.gain.gain.setTargetAtTime(1, ctx.currentTime, 0.35);
            }).catch(error => {
                if (this.disposed || attempt !== track.attempt) return;
                track.status = error?.name === 'AbortError' ? 'ready' : 'failed';
                if (this.current === track) this.current = null;
                track.audio.pause();
                if (track.status === 'failed') console.warn(`Could not play music ${track.path}; using synthesized music.`, error);
            });
        } catch (error) {
            if (track) { track.status = 'failed'; track.audio.pause(); }
            this.current = null;
            console.warn(`Could not load music ${path}; using synthesized music.`, error);
        }
    }
    dispose() {
        this.disposed = true;
        for (const timer of this.timers) clearTimeout(timer);
        this.timers.clear();
        for (const track of this.tracks.values()) {
            track.audio.pause(); track.source.disconnect(); track.gain.disconnect();
        }
        this.tracks.clear(); this.current = null;
    }
}
