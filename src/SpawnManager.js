import * as THREE from 'three';
import { EnemyAI, AI_STATES } from './EnemyAI.js';
import { WORLD } from './utils/Constants.js';

/**
 * SpawnManager — Controlled villager population & off-screen respawning.
 * Dead enemies stay down briefly before being replaced by new villagers
 * entering from distant village/forest entrances outside the player's view.
 */
export class SpawnManager {
    constructor() {
        this.scene = null;
        this.assets = null;
        this.enemies = [];
        this.maxActive = 6;
        this.spawnPoints = [];
        this.respawnTimer = 0;
        this._nextId = 1;
    }

    init(scene, assets = null) {
        this.scene = scene;
        this.assets = assets;
        const vc = WORLD.VILLAGE_CENTER;

        // Predefined village perimeter entrances (outside central houses)
        this.spawnPoints = [
            new THREE.Vector3(vc.x + 28, 0, vc.z + 24),
            new THREE.Vector3(vc.x - 28, 0, vc.z + 22),
            new THREE.Vector3(vc.x + 26, 0, vc.z - 25),
            new THREE.Vector3(vc.x - 26, 0, vc.z - 24),
        ];

        this._spawnInitialVillagers();
    }

    reset() {
        for (const e of this.enemies) {
            this.scene.remove(e.mesh);
        }
        this.enemies = [];
        this.respawnTimer = 0;
        this._spawnInitialVillagers();
    }

    _spawnInitialVillagers() {
        const vc = WORLD.VILLAGE_CENTER;

        // 2 villagers sitting/standing near the central bonfire
        this._addEnemy({
            position: new THREE.Vector3(vc.x - 3.2, 0, vc.z + 1.5),
            role: 'sitter',
            hasTorch: false,
        });
        this._addEnemy({
            position: new THREE.Vector3(vc.x + 3.4, 0, vc.z - 1.2),
            role: 'sitter',
            hasTorch: true,
        });

        // 4 patrolling villagers around the 6 houses
        this._addEnemy({
            position: new THREE.Vector3(vc.x - 14, 0, vc.z - 12),
            patrolPoints: [
                new THREE.Vector3(vc.x - 14, 0, vc.z - 12),
                new THREE.Vector3(vc.x + 14, 0, vc.z - 12),
                new THREE.Vector3(vc.x + 12, 0, vc.z + 4),
            ],
            role: 'patrol',
            hasTorch: true,
        });

        this._addEnemy({
            position: new THREE.Vector3(vc.x + 15, 0, vc.z + 14),
            patrolPoints: [
                new THREE.Vector3(vc.x + 15, 0, vc.z + 14),
                new THREE.Vector3(vc.x - 15, 0, vc.z + 14),
                new THREE.Vector3(vc.x - 12, 0, vc.z - 4),
            ],
            role: 'patrol',
            hasTorch: false,
        });

        this._addEnemy({
            position: new THREE.Vector3(vc.x + 2, 0, vc.z + 20),
            patrolPoints: [
                new THREE.Vector3(vc.x + 2, 0, vc.z + 20),
                new THREE.Vector3(vc.x + 18, 0, vc.z + 2),
                new THREE.Vector3(vc.x - 4, 0, vc.z - 18),
            ],
            role: 'patrol',
            hasTorch: true,
        });

        this._addEnemy({
            position: new THREE.Vector3(vc.x - 18, 0, vc.z + 2),
            patrolPoints: [
                new THREE.Vector3(vc.x - 18, 0, vc.z + 2),
                new THREE.Vector3(vc.x - 4, 0, vc.z + 18),
                new THREE.Vector3(vc.x + 6, 0, vc.z + 18),
            ],
            role: 'patrol',
            hasTorch: false,
        });
    }

    _addEnemy(cfg) {
        const e = new EnemyAI({ id: `villager_${this._nextId++}`, assets: this.assets, ...cfg });
        this.scene.add(e.mesh);
        this.enemies.push(e);
        return e;
    }

    alertAllToNoise(pos, radius) {
        for (const e of this.enemies) {
            e.alertToNoise(pos, radius);
        }
    }

    triggerFinalChase(playerPos) {
        for (const e of this.enemies) {
            if (e.isAlive()) {
                e.setTorch(true);
                e.chaseSpeed = 5.4;
                e.forceChase(playerPos);
            }
        }
    }

    updateAnimationsOnly(dt) {
        for (const e of this.enemies) {
            if (e.mixer) e.mixer.update(dt);
        }
    }

    update(dt, context) {
        const { playerPos, hostileMode, isChase } = context;

        // Update all active enemies
        for (const e of this.enemies) {
            e.update(dt, context);
        }

        // Controlled off-screen respawning when hostile
        if (hostileMode) {
            const aliveCount = this.enemies.filter(e => e.isAlive()).length;
            const targetMax = isChase ? this.maxActive + 1 : this.maxActive;

            if (aliveCount < targetMax) {
                this.respawnTimer += dt;
                if (this.respawnTimer >= (isChase ? 4.5 : 14.0)) {
                    this.respawnTimer = 0;
                    this._tryRespawnOffscreen(playerPos, isChase);
                }
            }
        }
    }

    _tryRespawnOffscreen(playerPos, forceChase) {
        // Pick a spawn point at least 22m away from player
        const candidates = this.spawnPoints.filter(p => p.distanceTo(playerPos) >= 22);
        if (candidates.length === 0) return;

        const pt = candidates[Math.floor(Math.random() * candidates.length)];
        const vc = WORLD.VILLAGE_CENTER;

        const e = this._addEnemy({
            position: pt.clone(),
            patrolPoints: [
                pt.clone(),
                new THREE.Vector3(vc.x + (Math.random() - 0.5) * 20, 0, vc.z + (Math.random() - 0.5) * 20),
            ],
            role: 'patrol',
            hasTorch: true,
        });

        if (forceChase) {
            e.chaseSpeed = 5.4;
            e.forceChase(playerPos);
        }
    }
}
