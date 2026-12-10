import * as THREE from 'three';
import { WEAPONS } from './utils/Constants.js';

/**
 * WeaponManager — First-person weapon viewmodel, melee swing & pistol shooting,
 * reloading, durability, and noise emission for EnemyAI.
 */
export class WeaponManager {
    constructor() {
        this.camera = null;
        this.audio = null;
        this.ui = null;
        this.camController = null;

        this.unlocked = new Set();
        this.inventoryRefs = {}; // weaponId -> inventory entry (for durability)
        this.currentWeaponId = null;

        // Pistol ammo
        this.clipAmmo = 6;
        this.reserveAmmo = 0;

        // Animation / cooldown
        this.cooldownTimer = 0;
        this.swingTimer = 0;
        this.recoilOffset = 0;
        this.isReloading = false;
        this.reloadTimer = 0;

        // Viewmodel group attached to camera
        this.viewGroup = new THREE.Group();
        this.meshes = {};
        this.muzzleFlash = null;

        this.raycaster = new THREE.Raycaster();
        this._centre = new THREE.Vector2(0, 0);
        this._onNoise = null;
        this._onBreak = null;
    }

    init({ camera, audio, ui, camController, assets, onNoise, onBreak }) {
        this.camera = camera;
        this.audio = audio;
        this.ui = ui;
        this.camController = camController;
        this.assets = assets;
        this._onNoise = onNoise;
        this._onBreak = onBreak;

        this._buildViewmodels();
        this.camera.add(this.viewGroup);
        this._updateHUD();
    }

    reset() {
        this.unlocked.clear();
        this.inventoryRefs = {};
        this.currentWeaponId = null;
        this.clipAmmo = 6;
        this.reserveAmmo = 0;
        this.cooldownTimer = 0;
        this.swingTimer = 0;
        this.isReloading = false;
        this._setActiveMesh(null);
        this._updateHUD();
    }

    _buildViewmodels() {
        // Wooden Stick
        const stick = new THREE.Group();
        const stickMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.022, 0.03, 0.72, 7),
            new THREE.MeshStandardMaterial({ color: 0x4d341c, roughness: 0.9 })
        );
        stickMesh.rotation.x = Math.PI * 0.35;
        stick.add(stickMesh);
        stick.position.set(0.28, -0.26, -0.45);
        stick.visible = false;
        this.viewGroup.add(stick);
        this.meshes.stick = stick;

        // Metal Rod (uses metal_pipe.glb if loaded)
        const rod = new THREE.Group();
        const pipeModel = this.assets?.clone('metal_pipe');
        if (pipeModel) {
            pipeModel.rotation.x = Math.PI * 0.35;
            rod.add(pipeModel);
        } else {
            const rodMesh = new THREE.Mesh(
                new THREE.CylinderGeometry(0.018, 0.018, 0.85, 8),
                new THREE.MeshStandardMaterial({ color: 0x555c66, roughness: 0.4, metalness: 0.8 })
            );
            rodMesh.rotation.x = Math.PI * 0.35;
            rod.add(rodMesh);
        }
        rod.position.set(0.28, -0.25, -0.45);
        rod.visible = false;
        this.viewGroup.add(rod);
        this.meshes.rod = rod;

        // Pistol (uses 9mm_pistol.glb if loaded — point barrel forward along -Z!)
        const pistol = new THREE.Group();
        const pistolModel = this.assets?.clone('pistol');
        if (pistolModel) {
            // Rotate so barrel points forward (-Z) and darken slightly to prevent bloom
            pistolModel.rotation.y = -Math.PI / 2;
            pistolModel.scale.setScalar(0.85);
            pistolModel.traverse((c) => {
                if (c.isMesh && c.material && c.material.color) {
                    c.material.color.multiplyScalar(0.55);
                }
            });
            pistol.add(pistolModel);
        } else {
            const gunMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.4, metalness: 0.75 });
            const slide = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.24), gunMat);
            slide.position.set(0, 0.02, 0);
            const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.06), gunMat);
            grip.position.set(0, -0.055, 0.07);
            grip.rotation.x = 0.22;
            pistol.add(slide, grip);
        }

        this.muzzleFlash = new THREE.PointLight(0xffaa44, 0, 6);
        this.muzzleFlash.position.set(0, 0.08, -0.22);
        pistol.add(this.muzzleFlash);

        pistol.position.set(0.22, -0.22, -0.38);
        pistol.visible = false;
        this.viewGroup.add(pistol);
        this.meshes.pistol = pistol;
    }

    unlockWeapon(id, invEntry) {
        this.unlocked.add(id);
        this.inventoryRefs[id] = invEntry;
        if (id === 'pistol' && this.clipAmmo === 0 && this.reserveAmmo === 0) {
            this.clipAmmo = 6;
        }
        // Auto-equip if player has nothing equipped
        if (!this.currentWeaponId) {
            this.equipWeapon(id);
        }
    }

    equipWeapon(id) {
        if (id && !this.unlocked.has(id)) return;
        this.currentWeaponId = id;
        this.isReloading = false;
        this._setActiveMesh(id);
        this._updateHUD();
    }

    _setActiveMesh(id) {
        for (const k in this.meshes) {
            this.meshes[k].visible = (k === id);
        }
    }

    addReserveAmmo(amount) {
        this.reserveAmmo += amount;
        this._updateHUD();
    }

    update(dt, input, enemies) {
        if (this.cooldownTimer > 0) this.cooldownTimer -= dt;

        // Number keys 1/2/3 quick switch
        if (input.isKeyJustPressed('1') && this.unlocked.has('stick'))  this.equipWeapon('stick');
        if (input.isKeyJustPressed('2') && this.unlocked.has('rod'))    this.equipWeapon('rod');
        if (input.isKeyJustPressed('3') && this.unlocked.has('pistol')) this.equipWeapon('pistol');

        // Reload pistol
        if (input.isKeyJustPressed('r') && this.currentWeaponId === 'pistol' && !this.isReloading) {
            this._startReload();
        }

        if (this.isReloading) {
            this.reloadTimer -= dt;
            if (this.reloadTimer <= 0) {
                this.isReloading = false;
                const needed = WEAPONS.pistol.maxClip - this.clipAmmo;
                const load = Math.min(needed, this.reserveAmmo);
                this.clipAmmo += load;
                this.reserveAmmo -= load;
                this._updateHUD();
            }
        }

        // Attack (Left mouse button)
        if (input.isMouseButtonDown(0) && this.currentWeaponId && this.cooldownTimer <= 0 && !this.isReloading) {
            this._attack(enemies);
        }

        // Animate viewmodel
        this._animateViewmodel(dt);
    }

    _startReload() {
        if (this.clipAmmo >= WEAPONS.pistol.maxClip || this.reserveAmmo <= 0) return;
        this.isReloading = true;
        this.reloadTimer = 1.1;
        this.audio?.playSound('reload', { volume: 0.45 });
        this.ui?.showSubtitle('Reloading...', 1000);
    }

    _attack(enemies) {
        const def = WEAPONS[this.currentWeaponId];
        if (!def) return;

        if (this.currentWeaponId === 'pistol') {
            if (this.clipAmmo <= 0) {
                this.cooldownTimer = 0.35;
                if (this.reserveAmmo > 0) this._startReload();
                else this.ui?.showSubtitle('Out of ammo!', 1500);
                return;
            }
            this.clipAmmo--;
            this.cooldownTimer = def.cooldown;
            this.recoilOffset = 0.08;
            this.muzzleFlash.intensity = 4;
            setTimeout(() => { if (this.muzzleFlash) this.muzzleFlash.intensity = 0; }, 55);

            this.audio?.playSound('gunshot', { volume: 0.7 });
            this.camController?.shake(0.035);
            this._onNoise?.(this.camera.position, 42); // Gunshots alert the whole area!
            this._performHitCheck(def, enemies);
            this._updateHUD();
        } else {
            // Melee (stick or rod)
            this.cooldownTimer = def.cooldown;
            this.swingTimer = 0.28;
            this.audio?.playSound('swing', { volume: 0.4 });
            this._performHitCheck(def, enemies);
        }
    }

    _performHitCheck(def, enemies) {
        if (!enemies || enemies.length === 0) return;

        this.raycaster.setFromCamera(this._centre, this.camera);
        this.raycaster.far = def.range;

        const enemyMeshes = [];
        for (const e of enemies) {
            if (e.isAlive()) enemyMeshes.push(e.mesh);
        }
        const hits = this.raycaster.intersectObjects(enemyMeshes, true);
        if (hits.length > 0) {
            let hitEnemy = null;
            for (const e of enemies) {
                if (hits[0].object === e.mesh || e.mesh.children.includes(hits[0].object) || hits[0].object.parent === e.mesh) {
                    hitEnemy = e;
                    break;
                }
            }
            if (hitEnemy) {
                hitEnemy.takeDamage(def.damage, this.camera.position);
                this.audio?.playSound('hit', { volume: 0.55 });
                this.camController?.shake(0.02);

                // Reduce melee durability on hit
                if (this.currentWeaponId !== 'pistol') {
                    const entry = this.inventoryRefs[this.currentWeaponId];
                    if (entry && entry.durability != null) {
                        entry.durability--;
                        if (entry.durability <= 0) {
                            const brokenId = this.currentWeaponId;
                            this.unlocked.delete(brokenId);
                            this.currentWeaponId = null;
                            this._setActiveMesh(null);
                            this._onBreak?.(brokenId);
                            this.ui?.showSubtitle(`${def.name} broke!`, 2200);
                        }
                        this._updateHUD();
                    }
                }
            }
        }
    }

    _animateViewmodel(dt) {
        const mesh = this.meshes[this.currentWeaponId];
        if (!mesh) return;

        if (this.swingTimer > 0) {
            this.swingTimer = Math.max(0, this.swingTimer - dt);
            const p = Math.sin((this.swingTimer / 0.28) * Math.PI);
            mesh.rotation.x = -p * 0.95;
            mesh.position.z = -0.45 - p * 0.14;
        } else {
            mesh.rotation.x += (0 - mesh.rotation.x) * 14 * dt;
            if (this.currentWeaponId !== 'pistol') {
                mesh.position.z += (-0.45 - mesh.position.z) * 14 * dt;
            }
        }

        if (this.currentWeaponId === 'pistol') {
            this.recoilOffset *= Math.exp(-15 * dt);
            mesh.position.z = -0.42 + this.recoilOffset;
            mesh.rotation.x = this.recoilOffset * 2.2 + (this.isReloading ? -0.5 : 0);
        }
    }

    _updateHUD() {
        if (!this.ui) return;
        if (!this.currentWeaponId) {
            this.ui.updateWeaponInfo('Unarmed');
            this.ui.updateAmmo(null);
            return;
        }
        const def = WEAPONS[this.currentWeaponId];
        this.ui.updateWeaponInfo(def.name);
        if (this.currentWeaponId === 'pistol') {
            this.ui.updateAmmo(`${this.clipAmmo} / ${this.reserveAmmo}`);
        } else {
            const entry = this.inventoryRefs[this.currentWeaponId];
            this.ui.updateAmmo(entry ? `${entry.durability}/${entry.maxDurability}` : '');
        }
    }
}
