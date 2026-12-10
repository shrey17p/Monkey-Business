/**
 * AudioSFX — Loads real .wav/.mp3 assets from /public/sounds/
 * including slower-paced, low-volume Tropical Game Loop BGM.
 */
export class AudioSFX {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.buffers = {};
        this._lastHitTime = 0;

        this.bgm = new Audio('/sounds/Tropical%20Game%20Loop.mp3');
        this.bgm.loop = true;
        this.bgm.volume = 0.16;
        this.bgm.preload = 'auto';
        this.bgm.addEventListener('playing', () => {
            this.bgm.playbackRate = 0.88; // slower chill pace
        });
    }

    init() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AC();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        this.loadSoundAsset('hit', '/sounds/punch_1.wav');
        this.loadSoundAsset('animal', '/sounds/some%20animal%20noise.wav');
    }

    startMusic() {
        if (this.muted) return;
        this.bgm.volume = 0.16;
        this.bgm.playbackRate = 0.88;
        this.bgm.currentTime = 0;
        this.bgm.play().catch((err) => console.warn('[AudioSFX] BGM play failed:', err));
    }

    setMuted(muted) {
        this.muted = muted;
        if (muted) this.bgm.pause();
        else this.bgm.play().catch(() => {});
    }

    async loadSoundAsset(name, url) {
        if (!this.ctx) return;
        try {
            const res = await fetch(url);
            if (!res.ok) return;
            const arr = await res.arrayBuffer();
            this.buffers[name] = await this.ctx.decodeAudioData(arr);
        } catch (_) {}
    }

    _playBuffer(name, vol = 0.25, rate = 1.0) {
        if (this.muted || !this.ctx || !this.buffers[name]) return false;
        const src = this.ctx.createBufferSource();
        src.buffer = this.buffers[name];
        src.playbackRate.value = rate;
        const g = this.ctx.createGain();
        g.gain.value = vol;
        src.connect(g);
        g.connect(this.ctx.destination);
        src.start();
        return true;
    }

    _tone(freq, endFreq, dur, type = 'sine', vol = 0.11) {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + dur);

        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + dur);
    }

    playGem()       { this._tone(740 + Math.random() * 160, 1280, 0.08, 'sine', 0.06); }
    playPhone()     {
        this._tone(987, 1318, 0.09, 'sine', 0.09);
        setTimeout(() => this._tone(1318, 1567, 0.12, 'sine', 0.09), 70);
    }
    playThrow()     { this._tone(420, 220, 0.09, 'sine', 0.07); }
    playDash()      { this._tone(320, 760, 0.12, 'sine', 0.09); }
    playFever()     {
        [587, 740, 880, 1175].forEach((f, i) => {
            setTimeout(() => this._tone(f, f * 1.08, 0.16, 'triangle', 0.1), i * 60);
        });
    }
    playHit()       {
        const now = performance.now();
        if (now - this._lastHitTime < 65) return;
        this._lastHitTime = now;
        if (!this._playBuffer('hit', 0.22, 0.9 + Math.random() * 0.25)) {
            this._tone(210, 80, 0.07, 'triangle', 0.07);
        }
    }
    playMonkey()    { this._playBuffer('animal', 0.35, 0.95 + Math.random() * 0.15); }
    playBoing()     { this._tone(280, 560, 0.14, 'sine', 0.09); }
    playSplash()    { this._tone(320, 95, 0.22, 'triangle', 0.10); }
    playCoconut()   { this._tone(165, 42, 0.24, 'sawtooth', 0.11); }
    playPlayerHit() {
        this._playBuffer('animal', 0.28, 1.15);
        this._tone(130, 50, 0.18, 'sawtooth', 0.12);
    }

    playLevelUp() {
        if (this.muted || !this.ctx) return;
        [523, 659, 784, 1046].forEach((f, i) => {
            setTimeout(() => this._tone(f, f * 1.04, 0.18, 'triangle', 0.1), i * 75);
        });
    }
}
