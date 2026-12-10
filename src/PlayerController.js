import * as THREE from 'three';
import { PLAYER } from './utils/Constants.js';

/**
 * PlayerController — WASD movement, sprint, crouch, jump, gravity,
 * collision resolution against cylindrical and box colliders.
 */
export class PlayerController {
    constructor() {
        this.position = new THREE.Vector3(0, PLAYER.HEIGHT, 0);
        this.velocity = new THREE.Vector3();

        this.height = PLAYER.HEIGHT;
        this.currentHeight = PLAYER.HEIGHT;
        this.radius = PLAYER.COLLISION_RADIUS;

        this.isSprinting = false;
        this.isCrouching = false;
        this.isGrounded = true;
        this.isMoving = false;
        this.noclip = false;
        this.speedMultiplier = 1.0;

        this.health = PLAYER.MAX_HEALTH;
        this.maxHealth = PLAYER.MAX_HEALTH;

        this.colliders = [];

        // Reusable vectors (avoid allocation per frame)
        this._moveDir = new THREE.Vector3();
        this._forward = new THREE.Vector3();
        this._right = new THREE.Vector3();
        this._yAxis = new THREE.Vector3(0, 1, 0);
    }

    init(startPosition) {
        if (startPosition) this.position.copy(startPosition);
        this.position.y = this.height;
    }

    setColliders(colliders) {
        this.colliders = colliders;
    }

    /**
     * @param {number} delta — frame dt (seconds)
     * @param {InputManager} input
     * @param {number} yaw — camera yaw in radians
     */
    update(delta, input, yaw, pitch = 0) {
        if (this.noclip) {
            const flySpeed = (input.isKeyDown('shift') ? 22 : 10) * this.speedMultiplier;
            const fwd = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
            const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(this._yAxis, yaw);
            const dir = new THREE.Vector3();
            if (input.isKeyDown('w')) dir.add(fwd);
            if (input.isKeyDown('s')) dir.sub(fwd);
            if (input.isKeyDown('d')) dir.add(right);
            if (input.isKeyDown('a')) dir.sub(right);
            if (input.isKeyDown(' ')) dir.y += 1;
            if (input.isKeyDown('c') || input.isKeyDown('control')) dir.y -= 1;
            if (dir.lengthSq() > 0.001) {
                dir.normalize();
                this.position.addScaledVector(dir, flySpeed * delta);
                this.isMoving = true;
            } else {
                this.isMoving = false;
            }
            this.velocity.set(0, 0, 0);
            return;
        }

        // ── Sprint / Crouch ───────────────────────────────
        this.isSprinting = input.isKeyDown('shift') && !this.isCrouching;

        if (input.isKeyDown('c') || input.isKeyDown('control')) {
            this.isCrouching = true;
            this.isSprinting = false;
        } else {
            this.isCrouching = false;
        }

        // Smooth height transition
        const targetH = this.isCrouching ? PLAYER.CROUCH_HEIGHT : PLAYER.HEIGHT;
        this.currentHeight += (targetH - this.currentHeight) * 10 * delta;

        // ── Speed ─────────────────────────────────────────
        let speed = PLAYER.WALK_SPEED * this.speedMultiplier;
        if (this.isSprinting) speed = PLAYER.SPRINT_SPEED * this.speedMultiplier;
        if (this.isCrouching) speed = PLAYER.CROUCH_SPEED * this.speedMultiplier;

        // ── Direction from camera yaw ─────────────────────
        this._forward.set(0, 0, -1).applyAxisAngle(this._yAxis, yaw);
        this._right.set(1, 0, 0).applyAxisAngle(this._yAxis, yaw);

        this._moveDir.set(0, 0, 0);
        if (input.isKeyDown('w')) this._moveDir.add(this._forward);
        if (input.isKeyDown('s')) this._moveDir.sub(this._forward);
        if (input.isKeyDown('d')) this._moveDir.add(this._right);
        if (input.isKeyDown('a')) this._moveDir.sub(this._right);

        this._moveDir.y = 0;
        this.isMoving = this._moveDir.lengthSq() > 0.001;
        if (this.isMoving) this._moveDir.normalize();

        // ── Acceleration ──────────────────────────────────
        const accel = this.isGrounded ? 16.0 : 5.0;
        const targetVX = this._moveDir.x * speed;
        const targetVZ = this._moveDir.z * speed;

        this.velocity.x += (targetVX - this.velocity.x) * accel * delta;
        this.velocity.z += (targetVZ - this.velocity.z) * accel * delta;

        // ── Gravity ───────────────────────────────────────
        if (!this.isGrounded) {
            this.velocity.y += PLAYER.GRAVITY * delta;
        }

        // ── Jump ──────────────────────────────────────────
        if (input.isKeyDown(' ') && this.isGrounded) {
            this.velocity.y = PLAYER.JUMP_FORCE;
            this.isGrounded = false;
        }

        // ── Integrate position ────────────────────────────
        const nx = this.position.x + this.velocity.x * delta;
        const ny = this.position.y + this.velocity.y * delta;
        const nz = this.position.z + this.velocity.z * delta;

        const newPos = { x: nx, y: ny, z: nz };

        // Ground check
        if (newPos.y <= this.currentHeight) {
            newPos.y = this.currentHeight;
            this.velocity.y = 0;
            this.isGrounded = true;
        }

        // Collision
        this._resolveCollisions(newPos);

        this.position.set(newPos.x, newPos.y, newPos.z);
    }

    // ── Collision Resolution ──────────────────────────────

    _resolveCollisions(pos) {
        for (let i = 0, len = this.colliders.length; i < len; i++) {
            const c = this.colliders[i];

            if (c.type === 'cylinder') {
                const dx = pos.x - c.position.x;
                const dz = pos.z - c.position.z;
                const distSq = dx * dx + dz * dz;

                if (distSq > 4) continue;              // skip if > 2 m away
                if (distSq < 0.0001) { pos.x += 0.1; continue; }

                const dist = Math.sqrt(distSq);
                const minDist = this.radius + c.radius;

                if (dist < minDist) {
                    const push = (minDist - dist) / dist;
                    pos.x += dx * push;
                    pos.z += dz * push;
                }
            } else if (c.type === 'box') {
                const b = c.box;
                // Quick centre-distance cull
                const cx = (b.min.x + b.max.x) * 0.5;
                const cz = (b.min.z + b.max.z) * 0.5;
                const halfW = (b.max.x - b.min.x) * 0.5 + 3;
                const halfD = (b.max.z - b.min.z) * 0.5 + 3;
                if (Math.abs(pos.x - cx) > halfW || Math.abs(pos.z - cz) > halfD) continue;

                // Closest point on AABB
                const closestX = Math.max(b.min.x, Math.min(pos.x, b.max.x));
                const closestZ = Math.max(b.min.z, Math.min(pos.z, b.max.z));

                const dx = pos.x - closestX;
                const dz = pos.z - closestZ;
                const dist = Math.sqrt(dx * dx + dz * dz);

                if (dist < this.radius) {
                    if (dist > 0.001) {
                        const push = (this.radius - dist) / dist;
                        pos.x += dx * push;
                        pos.z += dz * push;
                    } else {
                        // Inside the box — push out along shortest axis
                        const toRight = b.max.x - pos.x;
                        const toLeft  = pos.x - b.min.x;
                        const toFront = b.max.z - pos.z;
                        const toBack  = pos.z - b.min.z;
                        const minPush = Math.min(toRight, toLeft, toFront, toBack);
                        if      (minPush === toRight) pos.x = b.max.x + this.radius;
                        else if (minPush === toLeft)  pos.x = b.min.x - this.radius;
                        else if (minPush === toFront) pos.z = b.max.z + this.radius;
                        else                          pos.z = b.min.z - this.radius;
                    }
                }
            }
        }
    }

    // ── Health ────────────────────────────────────────────

    takeDamage(amount) {
        this.health = Math.max(0, this.health - amount);
    }

    heal(amount) {
        this.health = Math.min(this.maxHealth, this.health + amount);
    }

    // ── Accessors ────────────────────────────────────────

    getPosition() {
        return this.position;
    }

    getEyePosition() {
        return this.position; // y is already at eye-height
    }

    /** Noise level for enemy AI: 0 = silent, 1 = loud */
    getNoise() {
        if (this.isSprinting && this.isMoving) return 1.0;
        if (this.isMoving) return 0.5;
        if (this.isCrouching) return 0.1;
        return 0.0;
    }
}
