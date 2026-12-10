import * as THREE from 'three';
import { PLAYER } from './utils/Constants.js';

/**
 * DrivingController — Chapter 1 first-person driving, dashboard feedback,
 * engine breakdown sequence, and exit-car transition.
 */
export class DrivingController {
    constructor() {
        this.car = null;
        this.carParts = {};
        this.headlights = [];
        this.camera = null;

        this.speed = 0;
        this.maxSpeed = 16.0;
        this.steerAngle = 0;

        // Seated look offsets relative to forward (+Z, yaw = Math.PI)
        this.lookYawOffset = 0;
        this.lookPitch = -0.04;

        // Breakdown state: 'driving' | 'sputtering' | 'stopped' | 'exited'
        this.phase = 'driving';
        this.sputterTimer = 0;
        this.knockTimer = 0;
        this.flickerTimer = 0;

        // Audio handles
        this._engineSound = null;
        this._tireSound = null;

        this._euler = new THREE.Euler(0, 0, 0, 'YXZ');
        this._onExitCallback = null;
    }

    init({ car, carParts, headlights, camera, audio, ui, onExit }) {
        this.car = car;
        this.carParts = carParts || {};
        this.headlights = headlights || [];
        this.camera = camera;
        this.audio = audio;
        this.ui = ui;
        this._onExitCallback = onExit;

        this.speed = 0;
        this.steerAngle = 0;
        this.lookYawOffset = 0;
        this.lookPitch = -0.04;
        this.phase = 'driving';
        this.sputterTimer = 0;
        this.knockTimer = 0;
        this.flickerTimer = 0;
    }

    startAudio() {
        if (!this.audio) return;
        this._engineSound = this.audio.playSound('engine_loop', { volume: 0.22, loop: true });
        this._tireSound = this.audio.playSound('tire_road', { volume: 0.0, loop: true });
    }

    stopAudio() {
        if (this._engineSound) {
            try { this._engineSound.stop(); } catch (_) {}
            this._engineSound = null;
        }
        if (this._tireSound) {
            try { this._tireSound.stop(); } catch (_) {}
            this._tireSound = null;
        }
    }

    update(dt, input, envManager) {
        if (this.phase === 'exited' || !this.car) return;

        // ── Mouse look inside cabin ──────────────────────
        if (input.isPointerLocked) {
            this.lookYawOffset -= input.mouseMovement.x * PLAYER.MOUSE_SENSITIVITY;
            this.lookPitch     -= input.mouseMovement.y * PLAYER.MOUSE_SENSITIVITY;
            this.lookYawOffset  = Math.max(-1.25, Math.min(1.25, this.lookYawOffset));
            this.lookPitch      = Math.max(-0.55, Math.min(0.65, this.lookPitch));
        }
        input.resetMouseMovement();

        // ── Driving Controls ─────────────────────────────
        if (this.phase === 'driving') {
            const throttle = input.isKeyDown('w') ? 1 : (input.isKeyDown('s') ? -1 : 0);
            const steerInput = (input.isKeyDown('a') ? 1 : 0) - (input.isKeyDown('d') ? 1 : 0);

            if (throttle > 0) {
                this.speed = Math.min(this.maxSpeed, this.speed + 7.5 * dt);
            } else if (throttle < 0) {
                this.speed = Math.max(-4.0, this.speed - 11.0 * dt);
            } else {
                // Coasting drag
                this.speed *= Math.exp(-1.1 * dt);
                if (Math.abs(this.speed) < 0.05) this.speed = 0;
            }

            // Smooth steering wheel & heading
            const targetSteer = steerInput * 0.45;
            this.steerAngle += (targetSteer - this.steerAngle) * 7.0 * dt;

            if (Math.abs(this.speed) > 0.2) {
                const turnFactor = (this.speed / this.maxSpeed) * 0.65;
                this.car.rotation.y += this.steerAngle * turnFactor * dt;
                this.car.rotation.y = Math.max(-0.35, Math.min(0.35, this.car.rotation.y));
            }

            // Trigger breakdown once we approach the village trail stretch
            if (this.car.position.z >= -32) {
                this._beginBreakdown();
            }
        } else if (this.phase === 'sputtering') {
            this.sputterTimer += dt;
            this.knockTimer += dt;
            this.flickerTimer += dt;

            // Decelerate unevenly as engine fails
            const drag = 0.65 + Math.sin(this.sputterTimer * 9) * 0.25;
            this.speed = Math.max(0, this.speed - 4.2 * drag * dt);

            // Periodic metallic engine knock
            if (this.knockTimer > 0.55) {
                this.knockTimer = 0;
                this.audio?.playSound('engine_knock', { volume: 0.45, playbackRate: 0.85 + Math.random() * 0.3 });
            }

            // Blink check-engine warning light
            if (this.carParts.warningLight) {
                const blink = Math.sin(this.sputterTimer * 14) > 0;
                this.carParts.warningLight.material.color.setHex(blink ? 0xff3300 : 0x330800);
            }

            // Brief headlight flicker
            if (this.flickerTimer > 0.12) {
                this.flickerTimer = 0;
                const dim = Math.random() < 0.22 ? 8 : 52;
                for (const l of this.headlights) l.intensity = dim;
            }

            // Finish breakdown when stopped or reached z >= -2
            if (this.speed <= 0.15 || this.car.position.z >= -2) {
                this._finishBreakdown();
            }
        } else if (this.phase === 'stopped') {
            this.speed = 0;

            // Keep warning light steady amber/red
            if (this.carParts.warningLight) {
                this.carParts.warningLight.material.color.setHex(0xff2200);
            }

            // Wait for E to exit
            if (input.isKeyJustPressed('e')) {
                this._exitCar();
                return;
            }
        }

        // ── Move Car Along Road ──────────────────────────
        if (Math.abs(this.speed) > 0.01) {
            const forwardX = Math.sin(this.car.rotation.y);
            const forwardZ = Math.cos(this.car.rotation.y);
            this.car.position.x += forwardX * this.speed * dt;
            this.car.position.z += forwardZ * this.speed * dt;

            // Keep car on road & shoulder
            if (this.car.position.x > 2.5) {
                this.car.position.x = 2.5;
                this.car.rotation.y *= 0.85;
            } else if (this.car.position.x < -2.5) {
                this.car.position.x = -2.5;
                this.car.rotation.y *= 0.85;
            }

            // Clamp max forward position
            if (this.car.position.z > 0) {
                this.car.position.z = 0;
                if (this.phase === 'sputtering') this._finishBreakdown();
            }

            envManager?.syncCarCollider();
        }

        // ── Steering Wheel Visual ────────────────────────
        if (this.carParts.steeringWheel) {
            this.carParts.steeringWheel.rotation.z = this.steerAngle * 1.8;
        }

        // ── Modulate Engine & Tire Audio ─────────────────
        if (this._engineSound) {
            const speedRatio = Math.min(1, Math.abs(this.speed) / this.maxSpeed);
            if (this.phase === 'sputtering') {
                this._engineSound.setPlaybackRate(0.55 + Math.sin(this.sputterTimer * 18) * 0.2);
                this._engineSound.setVolume(0.25);
            } else {
                this._engineSound.setPlaybackRate(0.75 + speedRatio * 1.1);
                this._engineSound.setVolume(0.18 + speedRatio * 0.14);
            }
        }
        if (this._tireSound) {
            const speedRatio = Math.min(1, Math.abs(this.speed) / this.maxSpeed);
            this._tireSound.setVolume(speedRatio * 0.22);
        }

        // ── Update Seated Camera ─────────────────────────
        this._updateSeatedCamera();
    }

    _updateSeatedCamera() {
        // Driver seat in car local space: (+0.42, 1.36, -0.10)
        const localSeat = new THREE.Vector3(0.42, 1.36, -0.10);

        // Subtle engine/road vibration
        let vibX = 0, vibY = 0;
        if (this.phase === 'sputtering') {
            vibX = (Math.random() - 0.5) * 0.025;
            vibY = (Math.random() - 0.5) * 0.025;
        } else if (Math.abs(this.speed) > 0.5) {
            const t = performance.now() * 0.02;
            vibY = Math.sin(t) * 0.003 * (Math.abs(this.speed) / this.maxSpeed);
        }

        localSeat.x += vibX;
        localSeat.y += vibY;
        localSeat.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.car.rotation.y);
        localSeat.add(this.car.position);

        this.camera.position.copy(localSeat);
        this._euler.set(this.lookPitch, Math.PI + this.car.rotation.y + this.lookYawOffset, 0);
        this.camera.quaternion.setFromEuler(this._euler);
    }

    _beginBreakdown() {
        if (this.phase !== 'driving') return;
        this.phase = 'sputtering';
        this.audio?.playSound('engine_fail', { volume: 0.5 });

        this.ui?.queueSubtitles([
            { text: "Wait... what was that noise?", duration: 2800 },
            { text: "Come on, not out here...", duration: 3000 },
        ]);
    }

    _finishBreakdown() {
        if (this.phase === 'stopped') return;
        this.phase = 'stopped';
        this.speed = 0;
        this.stopAudio();

        // Restore steady headlights
        for (const l of this.headlights) l.intensity = 52;

        this.ui?.showSubtitle("The engine just died.", 3500);
        this.ui?.showPrompt("Press E to exit");
    }

    _exitCar() {
        this.phase = 'exited';
        this.ui?.hidePrompt();
        this.audio?.playSound('car_door', { volume: 0.55 });

        // Place player outside the driver's door (+X side of car)
        const exitPos = new THREE.Vector3(
            this.car.position.x + 1.9,
            PLAYER.HEIGHT,
            this.car.position.z
        );

        if (this._onExitCallback) {
            this._onExitCallback(exitPos);
        }
    }
}
