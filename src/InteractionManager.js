import * as THREE from 'three';
import { PLAYER } from './utils/Constants.js';

/**
 * InteractionManager — Raycasts from the camera centre,
 * detects registered interactable meshes, displays prompts,
 * and fires callbacks on E-press.
 */
export class InteractionManager {
    constructor() {
        this.raycaster = new THREE.Raycaster();
        this.interactables = [];   // { mesh, prompt, onInteract, type, oneShot, active, used }
        this.currentTarget = null;
        this.camera = null;
        this.uiManager = null;
        this._centre = new THREE.Vector2(0, 0);
    }

    init(camera, uiManager) {
        this.camera = camera;
        this.uiManager = uiManager;
        this.raycaster.far = PLAYER.INTERACTION_DISTANCE;
    }

    /**
     * Register an Object3D as interactable.
     * @returns the interactable record (for later reference)
     */
    registerInteractable(mesh, config = {}) {
        const record = {
            mesh,
            prompt:    config.prompt    || 'Press E to interact',
            onInteract: config.onInteract || (() => {}),
            type:      config.type      || 'generic',
            oneShot:   !!config.oneShot,
            active:    config.active !== undefined ? config.active : true,
            used:      false,
        };
        mesh.userData.interactable = record;
        this.interactables.push(record);
        return record;
    }

    /**
     * Call once per frame.
     */
    update(inputManager) {
        if (!this.camera || !inputManager.isPointerLocked) {
            this._clearTarget();
            return;
        }

        // Cast from screen centre
        this.raycaster.setFromCamera(this._centre, this.camera);

        // Filter active, unused meshes
        const meshes = [];
        for (const r of this.interactables) {
            if (r.active && !(r.oneShot && r.used)) meshes.push(r.mesh);
        }

        const hits = this.raycaster.intersectObjects(meshes, true);

        if (hits.length > 0) {
            // Walk up the scene graph to find the interactable owner
            let target = null;
            for (const hit of hits) {
                let obj = hit.object;
                while (obj) {
                    if (obj.userData.interactable) {
                        target = obj.userData.interactable;
                        break;
                    }
                    obj = obj.parent;
                }
                if (target) break;
            }

            if (target) {
                if (target !== this.currentTarget) {
                    this.currentTarget = target;
                    this.uiManager.showPrompt(target.prompt);
                }

                // Handle E press
                if (inputManager.isKeyJustPressed('e')) {
                    target.onInteract(target);
                    if (target.oneShot) {
                        target.used = true;
                        this._clearTarget();
                    }
                }
            } else {
                this._clearTarget();
            }
        } else {
            this._clearTarget();
        }
    }

    // ── Helpers ──────────────────────────────────────────

    _clearTarget() {
        if (this.currentTarget) {
            this.currentTarget = null;
            this.uiManager.hidePrompt();
        }
    }

    removeInteractable(mesh) {
        const idx = this.interactables.findIndex(r => r.mesh === mesh);
        if (idx >= 0) this.interactables.splice(idx, 1);
        delete mesh.userData.interactable;
    }

    setActive(mesh, active) {
        const rec = mesh.userData.interactable;
        if (rec) rec.active = active;
    }

    resetUsed(mesh) {
        const rec = mesh.userData.interactable;
        if (rec) rec.used = false;
    }
}
