import * as THREE from 'three';
import { PLAYER } from './utils/Constants.js';

/**
 * CameraController — Mouse-look, head-bob, FOV shifts,
 * idle breathing sway, camera shake.
 */
export class CameraController {
    constructor() {
        this.camera = null;
        this.pitch = 0;
        this.yaw = 0;

        // Head bob
        this.headBobTimer = 0;
        this.currentBobY = 0;
        this.currentBobX = 0;

        // Shake
        this.shakeAmount = 0;
        this.shakeDecay = 5.0;

        // FOV
        this.baseFov = 75;
        this.sprintFov = 83;

        this._euler = new THREE.Euler(0, 0, 0, 'YXZ');
    }

    init(camera, initialYaw = 0) {
        this.camera = camera;
        this.yaw = initialYaw;
        this.camera.fov = this.baseFov;
        this.camera.updateProjectionMatrix();
    }

    update(delta, inputManager, playerController) {
        // ── Mouse look ────────────────────────────────────
        if (inputManager.isPointerLocked) {
            this.yaw  -= inputManager.mouseMovement.x * PLAYER.MOUSE_SENSITIVITY;
            this.pitch -= inputManager.mouseMovement.y * PLAYER.MOUSE_SENSITIVITY;
            this.pitch  = Math.max(-1.5, Math.min(1.5, this.pitch));
        }

        // ── Head bob ──────────────────────────────────────
        if (playerController.isMoving && playerController.isGrounded) {
            const bobSpd = playerController.isSprinting
                ? PLAYER.HEAD_BOB_SPEED * 1.4
                : PLAYER.HEAD_BOB_SPEED;
            const bobAmt = playerController.isSprinting
                ? PLAYER.HEAD_BOB_AMOUNT * 1.6
                : PLAYER.HEAD_BOB_AMOUNT;

            this.headBobTimer += delta * bobSpd;
            const targetY = Math.sin(this.headBobTimer) * bobAmt;
            const targetX = Math.cos(this.headBobTimer * 0.5) * bobAmt * 0.5;

            this.currentBobY += (targetY - this.currentBobY) * 12 * delta;
            this.currentBobX += (targetX - this.currentBobX) * 12 * delta;
        } else {
            // Idle breathing sway
            const t = performance.now() * 0.001;
            const idleY = Math.sin(t * 0.6) * 0.003;
            const idleX = Math.sin(t * 0.4) * 0.002;

            this.currentBobY += (idleY - this.currentBobY) * 4 * delta;
            this.currentBobX += (idleX - this.currentBobX) * 4 * delta;
            this.headBobTimer = 0;
        }

        // ── Sprint FOV ────────────────────────────────────
        const targetFov = (playerController.isSprinting && playerController.isMoving)
            ? this.sprintFov
            : this.baseFov;
        const fovDiff = targetFov - this.camera.fov;
        if (Math.abs(fovDiff) > 0.05) {
            this.camera.fov += fovDiff * 5 * delta;
            this.camera.updateProjectionMatrix();
        }

        // ── Camera shake ──────────────────────────────────
        let shakeX = 0, shakeY = 0;
        if (this.shakeAmount > 0.0005) {
            shakeX = (Math.random() - 0.5) * this.shakeAmount;
            shakeY = (Math.random() - 0.5) * this.shakeAmount;
            this.shakeAmount *= Math.exp(-this.shakeDecay * delta);
        } else {
            this.shakeAmount = 0;
        }

        // ── Apply to camera ──────────────────────────────
        const eye = playerController.getEyePosition();

        this.camera.position.set(
            eye.x + this.currentBobX + shakeX,
            eye.y + this.currentBobY + shakeY,
            eye.z
        );

        this._euler.set(this.pitch, this.yaw, 0);
        this.camera.quaternion.setFromEuler(this._euler);

        // Consume mouse input
        inputManager.resetMouseMovement();
    }

    // ── Public helpers ───────────────────────────────────

    shake(amount) {
        this.shakeAmount = Math.max(this.shakeAmount, amount);
    }

    getYaw() {
        return this.yaw;
    }

    getForwardDirection() {
        const dir = new THREE.Vector3(0, 0, -1);
        dir.applyQuaternion(this.camera.quaternion);
        return dir;
    }
}
