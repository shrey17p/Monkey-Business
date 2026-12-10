import * as THREE from 'three';

/**
 * AudioManager — Procedural sound generation & playback using Web Audio API.
 */
export class AudioManager {
    constructor() {
        this.listener = null;
        this.sounds = {};
        this.ambientSounds = {};
        this.masterVolume = 1.0;
        this.initialized = false;
    }

    init(camera) {
        this.listener = new THREE.AudioListener();
        camera.add(this.listener);
        this.initialized = true;
    }

    /** Resume AudioContext on user gesture so audio never stays muted. */
    resume() {
        if (this.initialized && this.listener.context.state === 'suspended') {
            this.listener.context.resume().catch(() => {});
        }
    }

    createProceduralSound(name, generator, duration = 1.0) {
        if (!this.initialized) return;
        const ctx = this.listener.context;
        const rate = ctx.sampleRate;
        const len = Math.floor(rate * duration);
        const buffer = ctx.createBuffer(1, len, rate);
        const data = buffer.getChannelData(0);
        generator(data, rate, len);
        this.sounds[name] = buffer;
    }

    generateBasicSounds() {
        // Footsteps — layered heel thump + gravel/dirt crunch
        this.createProceduralSound('footstep', (d, r, n) => {
            let lp = 0;
            for (let i = 0; i < n; i++) {
                const t = i / r;
                const white = Math.random() * 2 - 1;
                lp = lp * 0.72 + white * 0.28;
                const thump = Math.exp(-t * 36) * Math.sin(t * 115 * Math.PI * 2) * 0.35;
                const crunch = Math.exp(-t * 24) * lp * 0.42;
                const grit = (t > 0.03 && t < 0.14) ? Math.exp(-(t - 0.03) * 30) * white * 0.16 : 0;
                d[i] = Math.max(-1, Math.min(1, thump + crunch + grit));
            }
        }, 0.28);

        this.createProceduralSound('footstep2', (d, r, n) => {
            let lp = 0;
            for (let i = 0; i < n; i++) {
                const t = i / r;
                const white = Math.random() * 2 - 1;
                lp = lp * 0.68 + white * 0.32;
                const thump = Math.exp(-t * 40) * Math.sin(t * 130 * Math.PI * 2) * 0.32;
                const crunch = Math.exp(-t * 26) * lp * 0.38;
                const grit = (t > 0.02 && t < 0.12) ? Math.exp(-(t - 0.02) * 32) * white * 0.14 : 0;
                d[i] = Math.max(-1, Math.min(1, thump + crunch + grit));
            }
        }, 0.26);

        // Wind & Forest ambience (filtered gusts + crickets + subtle distant owl)
        this.createProceduralSound('wind', (d, r, n) => {
            let lp = 0;
            for (let i = 0; i < n; i++) {
                const t = i / r;
                lp = lp * 0.985 + (Math.random() * 2 - 1) * 0.015;
                const gust = 0.45 + 0.55 * Math.sin(t * 0.65) * Math.sin(t * 0.23);
                d[i] = lp * 2.4 * gust;
            }
        }, 12.0);

        this.createProceduralSound('forest', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                const chirp = Math.sin(t * 4100) * Math.max(0, Math.sin(t * 9)) * 0.022;
                const rust = (Math.random() - 0.5) * 0.018 * (0.4 + 0.6 * Math.sin(t * 0.3));
                // Occasional distant owl hoot around t = 4s and 9s
                let owl = 0;
                if (t > 3.8 && t < 4.5) owl = Math.sin(t * 360 * Math.PI * 2) * Math.sin(((t - 3.8) / 0.7) * Math.PI) * 0.04;
                if (t > 9.0 && t < 9.9) owl = Math.sin(t * 330 * Math.PI * 2) * Math.sin(((t - 9.0) / 0.9) * Math.PI) * 0.035;
                d[i] = chirp + rust + owl;
            }
        }, 12.0);

        // Fire crackle
        this.createProceduralSound('fire', (d, r, n) => {
            let lp = 0;
            for (let i = 0; i < n; i++) {
                const white = Math.random() * 2 - 1;
                lp = lp * 0.92 + white * 0.08;
                const pop = Math.random() < 0.002 ? (Math.random() * 2 - 1) * 0.5 : 0;
                d[i] = lp * 0.45 + pop;
            }
        }, 5.0);

        // Interact / Pickup
        this.createProceduralSound('interact', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                d[i] = Math.exp(-t * 18) * Math.sin(t * 900 * Math.PI) * 0.18 +
                       Math.exp(-t * 25) * Math.sin(t * 1400 * Math.PI) * 0.08;
            }
        }, 0.25);

        this.createProceduralSound('pickup', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                const f = t < 0.08 ? 520 : 780;
                d[i] = Math.exp(-t * 14) * Math.sin(t * f * Math.PI * 2) * 0.2;
            }
        }, 0.28);

        // Door creak
        this.createProceduralSound('door_creak', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                const env = Math.sin(Math.min(1, t / 0.6) * Math.PI);
                d[i] = Math.sin(t * (220 + Math.sin(t * 18) * 35) * Math.PI * 2) * env * 0.18;
            }
        }, 0.65);

        // Driving sounds
        this.createProceduralSound('engine_loop', (d, r, n) => {
            const baseFreq = 48;
            for (let i = 0; i < n; i++) {
                const t = i / r;
                d[i] = (Math.sin(t * baseFreq * Math.PI * 2) * 0.22 +
                        Math.sin(t * baseFreq * 2 * Math.PI * 2) * 0.10 +
                        Math.sin(t * baseFreq * 3 * Math.PI * 2) * 0.05 +
                        (Math.random() * 2 - 1) * 0.025) * 0.7;
            }
        }, 2.0);

        this.createProceduralSound('engine_start', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                const crank = t < 0.7 ? Math.sin(t * 32 * Math.PI) * 0.25 : 0;
                const roar = t >= 0.6 ? Math.sin(t * (50 + t * 40) * Math.PI * 2) * Math.exp(-(t - 0.6) * 0.7) * 0.35 : 0;
                d[i] = crank + roar;
            }
        }, 2.2);

        this.createProceduralSound('tire_road', (d, r, n) => {
            let last = 0;
            for (let i = 0; i < n; i++) {
                last = (last + 0.06 * (Math.random() * 2 - 1)) / 1.06;
                d[i] = last * 0.35;
            }
        }, 3.0);

        this.createProceduralSound('engine_fail', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                d[i] = Math.sin(t * 60 * Math.PI) * Math.exp(-t * 1.5) * 0.3 +
                       Math.sin(t * 220 * Math.PI) * Math.exp(-(t % 0.4) * 15) * 0.15;
            }
        }, 3.0);

        this.createProceduralSound('engine_knock', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                d[i] = Math.sin(t * 340 * Math.PI * 2) * Math.exp(-t * 28) * 0.35 +
                       Math.sin(t * 95 * Math.PI * 2) * Math.exp(-t * 18) * 0.3;
            }
        }, 0.35);

        this.createProceduralSound('car_door', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                d[i] = Math.sin(t * 620 * Math.PI * 2) * Math.exp(-t * 45) * 0.25 +
                       Math.sin(t * 75 * Math.PI * 2) * Math.exp(-t * 22) * 0.4;
            }
        }, 0.35);

        // Forest scares
        this.createProceduralSound('branch_snap', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 32) * 0.55 +
                       Math.sin(t * 900 * Math.PI) * Math.exp(-t * 40) * 0.25;
            }
        }, 0.35);

        this.createProceduralSound('bird_burst', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                const flap = Math.abs(Math.sin(t * 28)) * (Math.random() * 2 - 1) * 0.22;
                const caw = Math.sin(t * (1400 - t * 300) * Math.PI) * Math.exp(-t * 2.2) * 0.15;
                d[i] = (flap + caw) * Math.exp(-t * 1.1);
            }
        }, 1.5);

        // Combat & Weapons
        this.createProceduralSound('swing', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                d[i] = (Math.random() * 2 - 1) * Math.sin((t / 0.22) * Math.PI) * 0.25;
            }
        }, 0.22);

        this.createProceduralSound('hit', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                d[i] = Math.sin(t * 110 * Math.PI * 2) * Math.exp(-t * 25) * 0.5 +
                       (Math.random() * 2 - 1) * Math.exp(-t * 35) * 0.3;
            }
        }, 0.25);

        this.createProceduralSound('gunshot', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                const crack = (Math.random() * 2 - 1) * Math.exp(-t * 18) * 0.85;
                const boom = Math.sin(t * 85 * Math.PI * 2) * Math.exp(-t * 10) * 0.5;
                d[i] = Math.max(-1, Math.min(1, crack + boom));
            }
        }, 0.6);

        this.createProceduralSound('reload', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                const c1 = Math.exp(-t * 50) * Math.sin(t * 1600 * Math.PI) * 0.25;
                const c2 = t > 0.22 ? Math.exp(-(t - 0.22) * 50) * Math.sin(t * 1900 * Math.PI) * 0.3 : 0;
                d[i] = c1 + c2;
            }
        }, 0.45);

        // Villager alert / shout
        this.createProceduralSound('villager_alert', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                const f = 180 + Math.sin(t * 16) * 28;
                d[i] = Math.sin(t * f * Math.PI * 2) * Math.exp(-t * 2.0) * 0.25 +
                       (Math.random() * 2 - 1) * Math.exp(-t * 2.5) * 0.08;
            }
        }, 0.8);

        // Lockpick fail / wrench
        this.createProceduralSound('lock_fail', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                d[i] = Math.sin(t * 420 * Math.PI * 2) * Math.exp(-t * 35) * 0.3;
            }
        }, 0.2);

        this.createProceduralSound('repair_tick', (d, r, n) => {
            for (let i = 0; i < n; i++) {
                const t = i / r;
                d[i] = Math.sin(t * 740 * Math.PI * 2) * Math.exp(-t * 40) * 0.2;
            }
        }, 0.15);
    }

    playSound(name, opts = {}) {
        if (!this.initialized || !this.sounds[name]) return null;
        this.resume();
        const snd = new THREE.Audio(this.listener);
        snd.setBuffer(this.sounds[name]);
        snd.setVolume((opts.volume ?? 1.0) * this.masterVolume);
        snd.setLoop(!!opts.loop);
        if (opts.playbackRate) snd.setPlaybackRate(opts.playbackRate);
        snd.play();
        return snd;
    }

    playPositionalSound(name, position, opts = {}) {
        if (!this.initialized || !this.sounds[name]) return null;
        this.resume();
        const snd = new THREE.PositionalAudio(this.listener);
        snd.setBuffer(this.sounds[name]);
        snd.setVolume((opts.volume ?? 1.0) * this.masterVolume);
        snd.setLoop(!!opts.loop);
        snd.setRefDistance(opts.refDistance || 5);
        snd.setMaxDistance(opts.maxDistance || 45);

        const holder = new THREE.Object3D();
        holder.position.copy(position);
        holder.add(snd);
        snd.play();
        return { sound: snd, object: holder };
    }

    playAmbient(name, volume = 0.3) {
        if (!this.initialized || !this.sounds[name] || this.ambientSounds[name]) return;
        this.resume();
        const snd = new THREE.Audio(this.listener);
        snd.setBuffer(this.sounds[name]);
        snd.setVolume(volume * this.masterVolume);
        snd.setLoop(true);
        snd.play();
        this.ambientSounds[name] = snd;
    }

    stopAmbient(name) {
        const snd = this.ambientSounds[name];
        if (snd) { snd.stop(); delete this.ambientSounds[name]; }
    }

    stopAllAmbient() {
        for (const name in this.ambientSounds) this.ambientSounds[name].stop();
        this.ambientSounds = {};
    }

    setMasterVolume(v) { this.masterVolume = v; }
    dispose() { this.stopAllAmbient(); }
}
