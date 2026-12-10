import * as THREE from 'three';

/**
 * CutsceneManager — Smooth camera interpolation, letterbox bars,
 * subtitles, and clean restoration of player control.
 */
export class CutsceneManager {
    constructor() {
        this.camera = null;
        this.ui = null;
        this.isPlaying = false;

        this.keyframes = [];
        this.elapsed = 0;
        this.totalDuration = 0;
        this._onComplete = null;
        this._lookAtVec = new THREE.Vector3();
    }

    init(camera, ui) {
        this.camera = camera;
        this.ui = ui;
    }

    /**
     * Play a sequence of camera keyframes.
     * @param {Array<{fromPos, toPos, fromLook, toLook, duration, subtitle?}>} keyframes
     * @param {Function} onComplete
     */
    play(keyframes, onComplete) {
        if (!keyframes || keyframes.length === 0) {
            onComplete?.();
            return;
        }
        this.keyframes = keyframes;
        this.elapsed = 0;
        this.totalDuration = keyframes.reduce((s, k) => s + k.duration, 0);
        this._onComplete = onComplete;
        this.isPlaying = true;

        document.body.classList.add('cutscene-active');
        this.ui?.hideCrosshair();
        this.ui?.hidePrompt();

        // Trigger subtitles scheduled per keyframe
        let acc = 0;
        for (const kf of keyframes) {
            if (kf.subtitle) {
                const sub = kf.subtitle;
                const delay = acc * 1000;
                const dur = (kf.duration - 0.3) * 1000;
                setTimeout(() => {
                    if (this.isPlaying) this.ui?.showSubtitle(sub, Math.max(1800, dur));
                }, delay);
            }
            acc += kf.duration;
        }
    }

    update(dt) {
        if (!this.isPlaying) return;

        this.elapsed += dt;
        if (this.elapsed >= this.totalDuration) {
            this._finish();
            return;
        }

        // Find active keyframe
        let acc = 0;
        let kf = this.keyframes[this.keyframes.length - 1];
        let localT = 1;
        for (const item of this.keyframes) {
            if (this.elapsed <= acc + item.duration) {
                kf = item;
                localT = (this.elapsed - acc) / item.duration;
                break;
            }
            acc += item.duration;
        }

        // Smoothstep easing
        const t = localT * localT * (3 - 2 * localT);
        this.camera.position.lerpVectors(kf.fromPos, kf.toPos, t);
        this._lookAtVec.lerpVectors(kf.fromLook, kf.toLook, t);
        this.camera.lookAt(this._lookAtVec);
    }

    _finish() {
        this.isPlaying = false;
        document.body.classList.remove('cutscene-active');
        this.ui?.showCrosshair();
        const cb = this._onComplete;
        this._onComplete = null;
        cb?.();
    }
}
