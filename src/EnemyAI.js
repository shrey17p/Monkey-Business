import * as THREE from 'three';

export const AI_STATES = {
    IDLE: 'idle',
    PATROL: 'patrol',
    SUSPICIOUS: 'suspicious',
    SEARCHING: 'searching',
    CHASING: 'chasing',
    ATTACKING: 'attacking',
    RETURNING: 'returning',
    DEAD: 'dead',
};

/**
 * EnemyAI — Rigged 3D villager/mutant NPC using Mixamo FBX + AnimationMixer
 * (with procedural fallback if FBX failed to load), 7-state stealth/chase AI,
 * line-of-sight & noise detection, melee attack, and hit reactions.
 */
export class EnemyAI {
    constructor({ id, position, patrolPoints = [], role = 'patrol', hasTorch = false, assets = null }) {
        this.id = id;
        this.homePos = position.clone();
        this.patrolPoints = patrolPoints.length > 0 ? patrolPoints : [position.clone()];
        this.patrolIndex = 0;
        this.role = role;
        this.hasTorch = hasTorch;
        this.assets = assets;

        this.state = role === 'sitter' ? AI_STATES.IDLE : AI_STATES.PATROL;
        this.health = 100;
        this.maxHealth = 100;

        this.walkSpeed = 1.9;
        this.chaseSpeed = 4.9;
        this.attackRange = 1.8;
        this.attackCooldown = 0;

        this.lastKnownPlayerPos = new THREE.Vector3();
        this.investigatePos = new THREE.Vector3();
        this.stateTimer = 0;
        this.hitStagger = 0;
        this.animTime = Math.random() * 10;

        this.mixer = null;
        this.actions = {};
        this.currentActionKey = null;
        this.isSkinned = false;

        this.mesh = this._buildMesh();
        this.mesh.position.copy(position);

        this._toPlayer = new THREE.Vector3();
        this._moveDir = new THREE.Vector3();
    }

    _buildMesh() {
        const group = new THREE.Group();

        if (this.assets?.has('enemy_mesh')) {
            const model = this.assets.cloneSkinned('enemy_mesh');
            group.add(model);
            this.isSkinned = true;

            this.mixer = new THREE.AnimationMixer(model);
            const map = {
                idle:   'enemy_idle',
                walk:   'enemy_walk',
                run:    'enemy_run',
                attack: 'enemy_attack',
                roar:   'enemy_roar',
                die:    'enemy_die',
            };

            for (const [key, animName] of Object.entries(map)) {
                const clip = this.assets.getAnimation(animName);
                if (clip) {
                    const action = this.mixer.clipAction(clip);
                    if (key === 'die') {
                        action.setLoop(THREE.LoopOnce);
                        action.clampWhenFinished = true;
                    }
                    this.actions[key] = action;
                }
            }
            this._playAnim('idle');

            // Attach torch directly to RightHand bone using inverse world scale so it moves with his hand!
            this.torchGroup = this._createTorch();
            this.torchGroup.visible = this.hasTorch;
            let handBone = null;
            model.traverse((obj) => {
                if (obj.isBone && /righthand/i.test(obj.name) && !handBone) handBone = obj;
            });
            if (handBone) {
                model.updateMatrixWorld(true);
                const ws = new THREE.Vector3();
                handBone.getWorldScale(ws);
                const invX = ws.x > 0.0001 ? 1 / ws.x : 1;
                const invY = ws.y > 0.0001 ? 1 / ws.y : 1;
                const invZ = ws.z > 0.0001 ? 1 / ws.z : 1;
                this.torchGroup.scale.set(
                    Math.min(200, invX),
                    Math.min(200, invY),
                    Math.min(200, invZ)
                );
                this.torchGroup.rotation.x = Math.PI * 0.4;
                handBone.add(this.torchGroup);
            } else {
                this.torchGroup.position.set(0.32, 1.15, 0.25);
                group.add(this.torchGroup);
            }

            return group;
        }

        // Procedural fallback if FBX wasn't loaded
        const coatMat = new THREE.MeshStandardMaterial({ color: 0x26201c, roughness: 0.92 });
        const skinMat = new THREE.MeshStandardMaterial({ color: 0x8a6d5b, roughness: 0.85 });
        this.torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.72, 10), coatMat);
        this.torso.position.y = 1.15;
        group.add(this.torso);
        this.head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), skinMat);
        this.head.position.y = 1.68;
        group.add(this.head);

        this.torchGroup = this._createTorch();
        this.torchGroup.position.set(0.35, 1.15, 0.22);
        this.torchGroup.visible = this.hasTorch;
        group.add(this.torchGroup);

        return group;
    }

    _createTorch() {
        const tg = new THREE.Group();
        const torchModel = this.assets?.clone('torch');
        if (torchModel) {
            tg.add(torchModel);
        } else {
            const stick = new THREE.Mesh(
                new THREE.CylinderGeometry(0.025, 0.02, 0.55, 6),
                new THREE.MeshStandardMaterial({ color: 0x3b2614, roughness: 0.9 })
            );
            stick.position.y = 0.27;
            tg.add(stick);
        }
        // Soft firelight at the tip of the torch (no ugly orange cone mesh!)
        this.torchLight = new THREE.PointLight(0xff7722, 14, 18, 1.2);
        this.torchLight.position.set(0, 0.55, 0);
        tg.add(this.torchLight);
        return tg;
    }

    _playAnim(key) {
        if (!this.isSkinned || this.currentActionKey === key || !this.actions[key]) return;
        const prev = this.actions[this.currentActionKey];
        const next = this.actions[key];
        next.reset().fadeIn(0.2).play();
        if (prev) prev.fadeOut(0.2);
        this.currentActionKey = key;
    }

    setTorch(on) {
        this.hasTorch = on;
        if (this.torchGroup) this.torchGroup.visible = on;
    }

    isAlive() {
        return this.state !== AI_STATES.DEAD;
    }

    alertToNoise(noisePos, radius) {
        if (!this.isAlive() || this.state === AI_STATES.CHASING || this.state === AI_STATES.ATTACKING) return;
        if (this.mesh.position.distanceTo(noisePos) <= radius) {
            this.investigatePos.copy(noisePos);
            this.state = AI_STATES.SUSPICIOUS;
            this.stateTimer = 0;
        }
    }

    forceChase(playerPos) {
        if (!this.isAlive()) return;
        this.lastKnownPlayerPos.copy(playerPos);
        this.state = AI_STATES.CHASING;
        this.stateTimer = 0;
    }

    takeDamage(amount, attackerPos) {
        if (!this.isAlive()) return;
        this.health -= amount;
        this.hitStagger = 0.3;

        if (this.health <= 0) {
            this.state = AI_STATES.DEAD;
            this.setTorch(false);
            if (this.isSkinned && this.actions.die) {
                this._playAnim('die');
            } else {
                this.mesh.rotation.x = -Math.PI / 2;
                this.mesh.position.y = 0.2;
            }
        } else if (attackerPos) {
            this.lastKnownPlayerPos.copy(attackerPos);
            this.state = AI_STATES.CHASING;
        }
    }

    update(dt, { playerPos, playerNoise, playerCrouching, hostileMode, onAttackPlayer, audio }) {
        if (this.mixer) this.mixer.update(dt);
        if (!this.isAlive()) return;

        if (this.attackCooldown > 0) this.attackCooldown -= dt;
        if (this.hitStagger > 0) {
            this.hitStagger -= dt;
            return;
        }

        this.animTime += dt;
        this._toPlayer.subVectors(playerPos, this.mesh.position);
        this._toPlayer.y = 0;
        const distToPlayer = this._toPlayer.length();

        let seesPlayer = false;
        if (hostileMode) {
            const sightRange = playerCrouching ? 9.5 : 17.5;
            if (distToPlayer < sightRange) {
                const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.mesh.quaternion);
                const dirToP = this._toPlayer.clone().normalize();
                if (forward.dot(dirToP) > 0.25 || distToPlayer < 4.5) {
                    seesPlayer = true;
                }
            }
            const hearRange = playerNoise * 14.0;
            if (!seesPlayer && distToPlayer < hearRange && this.state !== AI_STATES.CHASING) {
                this.investigatePos.copy(playerPos);
                if (this.state === AI_STATES.IDLE || this.state === AI_STATES.PATROL) {
                    this.state = AI_STATES.SUSPICIOUS;
                    this.stateTimer = 0;
                }
            }
        }

        switch (this.state) {
            case AI_STATES.IDLE:
                this._playAnim('idle');
                if (seesPlayer) {
                    this.state = AI_STATES.CHASING;
                    audio?.playSound('villager_alert', { volume: 0.45 });
                }
                break;

            case AI_STATES.PATROL: {
                if (seesPlayer) {
                    this.state = AI_STATES.CHASING;
                    audio?.playSound('villager_alert', { volume: 0.45 });
                    break;
                }
                this._playAnim('walk');
                const target = this.patrolPoints[this.patrolIndex];
                if (this._moveTowards(target, this.walkSpeed, dt)) {
                    this.patrolIndex = (this.patrolIndex + 1) % this.patrolPoints.length;
                }
                break;
            }

            case AI_STATES.SUSPICIOUS:
                this.stateTimer += dt;
                this._playAnim('roar');
                if (seesPlayer) {
                    this.state = AI_STATES.CHASING;
                    audio?.playSound('villager_alert', { volume: 0.5 });
                    break;
                }
                if (this.stateTimer > 0.8) {
                    this.state = AI_STATES.SEARCHING;
                    this.stateTimer = 0;
                }
                break;

            case AI_STATES.SEARCHING:
                this.stateTimer += dt;
                this._playAnim('walk');
                if (seesPlayer) {
                    this.state = AI_STATES.CHASING;
                    break;
                }
                this._moveTowards(this.investigatePos, this.walkSpeed * 1.15, dt);
                if (this.stateTimer > 5.0) {
                    this.state = AI_STATES.RETURNING;
                    this.stateTimer = 0;
                }
                break;

            case AI_STATES.CHASING:
                this._playAnim('run');
                if (seesPlayer || distToPlayer < 10) {
                    this.lastKnownPlayerPos.copy(playerPos);
                    this.stateTimer = 0;
                } else {
                    this.stateTimer += dt;
                    if (this.stateTimer > 5.5) {
                        this.state = AI_STATES.SEARCHING;
                        this.investigatePos.copy(this.lastKnownPlayerPos);
                        this.stateTimer = 0;
                        break;
                    }
                }
                if (distToPlayer <= this.attackRange) {
                    this.state = AI_STATES.ATTACKING;
                } else {
                    this._moveTowards(this.lastKnownPlayerPos, this.chaseSpeed, dt);
                }
                break;

            case AI_STATES.ATTACKING:
                if (distToPlayer > this.attackRange + 0.5) {
                    this.state = AI_STATES.CHASING;
                    break;
                }
                this._faceTarget(playerPos, dt);
                this._playAnim('attack');
                if (this.attackCooldown <= 0) {
                    this.attackCooldown = 1.25;
                    onAttackPlayer?.(18);
                }
                break;

            case AI_STATES.RETURNING:
                this._playAnim('walk');
                if (seesPlayer) {
                    this.state = AI_STATES.CHASING;
                    break;
                }
                if (this._moveTowards(this.homePos, this.walkSpeed, dt)) {
                    this.state = this.role === 'sitter' ? AI_STATES.IDLE : AI_STATES.PATROL;
                }
                break;
        }

        if (this.hasTorch && this.torchLight) {
            this.torchLight.intensity = 11 + Math.sin(this.animTime * 18) * 2.5;
        }
    }

    _moveTowards(target, speed, dt) {
        this._moveDir.subVectors(target, this.mesh.position);
        this._moveDir.y = 0;
        const dist = this._moveDir.length();
        if (dist < 0.45) return true;

        this._moveDir.normalize();
        this.mesh.position.x += this._moveDir.x * speed * dt;
        this.mesh.position.z += this._moveDir.z * speed * dt;
        this._faceTarget(target, dt);
        return false;
    }

    _faceTarget(target, dt) {
        const dx = target.x - this.mesh.position.x;
        const dz = target.z - this.mesh.position.z;
        const targetAngle = Math.atan2(dx, dz);
        let diff = targetAngle - this.mesh.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.mesh.rotation.y += diff * Math.min(1, 8 * dt);
    }
}
