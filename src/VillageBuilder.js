import * as THREE from 'three';
import { WORLD, CAR_PARTS, WEAPONS } from './utils/Constants.js';
import { TextureGenerator } from './utils/TextureGenerator.js';

/**
 * VillageBuilder — Constructs the winding forest trail (Chapter 2),
 * atmospheric trail scares, central bonfire, 6 distinct houses with
 * interactive doors & interiors, sheds, fences, pickups, and mini-game props.
 */
export class VillageBuilder {
    constructor() {
        this.scene = null;
        this.colliders = [];
        this.interactables = []; // { mesh, prompt, type, data }
        this.doors = [];         // { pivot, isOpen, targetAngle }
        this.bonfireLight = null;
        this.embers = null;
        this.birdsGroup = null;
        this.birdsActive = false;
        this.birdsTimer = 0;

        this.trailWaypoints = [
            new THREE.Vector3(6, 0, 6),
            new THREE.Vector3(14, 0, 22),
            new THREE.Vector3(24, 0, 42),
            new THREE.Vector3(36, 0, 62),
            new THREE.Vector3(46, 0, 80),
        ];
    }

    build(scene, assets = null) {
        this.scene = scene;
        this.assets = assets;
        this._buildTrailPath();
        this._buildTrailScares();
        this._buildBonfire();
        this._buildHouses();
        this._buildLockedCage();
        this._buildElectricalShed();
        this._buildVillageProps();
        this._buildTrailPickups();
    }

    // ── TRAIL PATH ───────────────────────────────────────

    _buildTrailPath() {
        const dirtMat = new THREE.MeshStandardMaterial({
            map: TextureGenerator.createDirtTrail(),
            roughness: 0.96,
        });
        const postMat = new THREE.MeshStandardMaterial({ color: 0x45311e, roughness: 0.9 });
        const railMat = new THREE.MeshStandardMaterial({ color: 0x3a2817, roughness: 0.92 });

        for (let i = 0; i < this.trailWaypoints.length - 1; i++) {
            const a = this.trailWaypoints[i];
            const b = this.trailWaypoints[i + 1];
            const len = a.distanceTo(b);
            const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
            const angle = Math.atan2(b.x - a.x, b.z - a.z);

            const seg = new THREE.Mesh(new THREE.PlaneGeometry(3.2, len + 2.0), dirtMat);
            seg.rotation.order = 'YXZ';
            seg.rotation.y = angle;
            seg.rotation.x = -Math.PI / 2;
            seg.position.set(mid.x, 0.018, mid.z);
            seg.receiveShadow = true;
            this.scene.add(seg);

            // Fence both sides of this trail segment so player stays on the trail
            const perpX = Math.cos(angle);
            const perpZ = -Math.sin(angle);
            for (const side of [-1, 1]) {
                const offset = side * 2.25;
                const fx = mid.x + perpX * offset;
                const fz = mid.z + perpZ * offset;

                const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, len + 1.5), railMat);
                rail.rotation.y = angle;
                rail.position.set(fx, 0.68, fz);
                this.scene.add(rail);

                // Posts along the segment
                const steps = Math.max(2, Math.floor(len / 4));
                for (let s = 0; s <= steps; s++) {
                    const t = s / steps;
                    const px = a.x + (b.x - a.x) * t + perpX * offset;
                    const pz = a.z + (b.z - a.z) * t + perpZ * offset;
                    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.15, 6), postMat);
                    post.position.set(px, 0.58, pz);
                    this.scene.add(post);
                    this.colliders.push({ type: 'cylinder', position: new THREE.Vector3(px, 0, pz), radius: 0.75 });
                }
            }

            // Warm trail lantern at every second segment
            if (i % 2 === 1) {
                const lx = mid.x + perpX * 2.05;
                const lz = mid.z + perpZ * 2.05;
                const bulb = new THREE.Mesh(
                    new THREE.SphereGeometry(0.08, 8, 8),
                    new THREE.MeshBasicMaterial({ color: 0xffaa44 })
                );
                bulb.position.set(lx, 1.35, lz);
                this.scene.add(bulb);
                const lt = new THREE.PointLight(0xff9933, 5.5, 16, 1.3);
                lt.position.set(lx, 1.35, lz);
                this.scene.add(lt);
            }
        }

        // Village dirt clearing
        const vc = WORLD.VILLAGE_CENTER;
        const clearing = new THREE.Mesh(new THREE.CircleGeometry(34, 24), dirtMat);
        clearing.rotation.x = -Math.PI / 2;
        clearing.position.set(vc.x, 0.014, vc.z);
        clearing.receiveShadow = true;
        this.scene.add(clearing);
    }

    _buildTrailScares() {
        // Flock of dark birds perched near waypoint (24, 0, 46)
        this.birdsGroup = new THREE.Group();
        this.birdsGroup.position.set(27, 1.2, 46);
        const birdMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0d });
        for (let i = 0; i < 9; i++) {
            const bird = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 3), birdMat);
            bird.position.set((Math.random() - 0.5) * 2.2, Math.random() * 1.1, (Math.random() - 0.5) * 2.2);
            bird.rotation.x = Math.PI / 2;
            this.birdsGroup.add(bird);
        }
        this.scene.add(this.birdsGroup);
    }

    triggerBirdsScare() {
        if (this.birdsActive) return;
        this.birdsActive = true;
        this.birdsTimer = 0;
    }

    _buildTrailPickups() {
        // Flashlight on a crate right along the start of the trail
        const crate = new THREE.Mesh(
            new THREE.BoxGeometry(0.7, 0.7, 0.7),
            new THREE.MeshStandardMaterial({ color: 0x3d2a18, roughness: 0.9 })
        );
        crate.position.set(8.2, 0.35, 11);
        crate.castShadow = true;
        this.scene.add(crate);

        const flGroup = new THREE.Group();
        const body = new THREE.Mesh(
            new THREE.CylinderGeometry(0.04, 0.04, 0.26, 8),
            new THREE.MeshStandardMaterial({ color: 0x22252a, metalness: 0.7, roughness: 0.3 })
        );
        body.rotation.z = Math.PI / 2;
        flGroup.add(body);
        flGroup.position.set(8.2, 0.75, 11);
        this.scene.add(flGroup);

        this.interactables.push({
            mesh: flGroup,
            prompt: 'Press E to pick up Flashlight',
            type: 'pickup_flashlight',
        });

        // Wooden Stick near the trail bend (first weapon before entering village)
        const stump = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.35, 0.45, 7),
            new THREE.MeshStandardMaterial({ color: 0x3b2716, roughness: 0.95 })
        );
        stump.position.set(14.8, 0.22, 22.0);
        this.scene.add(stump);
        this._addWeaponPickup(this.scene, 14.8, 0.50, 22.0, 'stick');
    }

    // ── CENTRAL BONFIRE ──────────────────────────────────

    _buildBonfire() {
        const vc = WORLD.VILLAGE_CENTER;
        const g = new THREE.Group();
        g.position.set(vc.x, 0, vc.z);

        // Campfire 3D model or fallback logs
        const cfModel = this.assets?.clone('campfire');
        if (cfModel) {
            g.add(cfModel);
        } else {
            const logMat = new THREE.MeshStandardMaterial({ color: 0x2b180c, roughness: 0.95 });
            for (let i = 0; i < 6; i++) {
                const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.8, 6), logMat);
                const a = (i / 6) * Math.PI * 2;
                log.position.set(Math.cos(a) * 0.4, 0.3, Math.sin(a) * 0.4);
                log.rotation.z = 0.75;
                log.rotation.y = a;
                g.add(log);
            }
            const core = new THREE.Mesh(
                new THREE.ConeGeometry(0.55, 1.3, 6),
                new THREE.MeshBasicMaterial({ color: 0xff6611 })
            );
            core.position.y = 0.65;
            g.add(core);
        }

        // Firelight
        this.bonfireLight = new THREE.PointLight(0xff6b22, 42, 46, 1.25);
        this.bonfireLight.position.set(0, 1.8, 0);
        this.bonfireLight.castShadow = true;
        this.bonfireLight.shadow.mapSize.set(1024, 1024);
        g.add(this.bonfireLight);

        // Rising ember particles
        const count = 45;
        const pos = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            pos[i * 3] = (Math.random() - 0.5) * 1.0;
            pos[i * 3 + 1] = Math.random() * 4.5;
            pos[i * 3 + 2] = (Math.random() - 0.5) * 1.0;
        }
        const emberGeo = new THREE.BufferGeometry();
        emberGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        this.embers = new THREE.Points(
            emberGeo,
            new THREE.PointsMaterial({ color: 0xff9933, size: 0.08, transparent: true, opacity: 0.85 })
        );
        g.add(this.embers);

        // Wooden benches around the bonfire
        const benchMat = new THREE.MeshStandardMaterial({ color: 0x3b2818, roughness: 0.9 });
        for (const [bx, bz, rot] of [[0, -3.5, 0], [0, 3.5, 0], [-3.8, 0, Math.PI / 2], [3.8, 0, Math.PI / 2]]) {
            const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.55), benchMat);
            bench.position.set(bx, 0.23, bz);
            bench.rotation.y = rot;
            bench.castShadow = true;
            g.add(bench);
        }

        this.scene.add(g);
        this.colliders.push({ type: 'cylinder', position: new THREE.Vector3(vc.x, 0, vc.z), radius: 1.4 });
    }

    // ── 6 DISTINCT HOUSES ────────────────────────────────

    _buildHouses() {
        const vc = WORLD.VILLAGE_CENTER;

        // House 1: Kitchen Cabin (Engine Oil)
        const h1 = this._createHouse({
            x: vc.x - 17, z: vc.z - 15, rotY: 0.45, modelKey: 'cabin', bulbColor: 0xffcc77,
        });
        this._addFurnitureBox(h1, 0, 0.42, 3.8, 1.8, 0.84, 0.85, 0x4b3522);
        this._addCarPartPickup(h1, 0, 0.98, 3.8, 'engine_oil', 0x222222);

        // House 2: Clue Cabin (Safe Code Note + Bandage)
        const h2 = this._createHouse({
            x: vc.x + 17, z: vc.z - 15, rotY: -0.45, modelKey: 'log_cabin', bulbColor: 0xddaa66,
        });
        this._addFurnitureBox(h2, 0, 0.42, 3.8, 1.8, 0.84, 0.85, 0x3b2a1d);
        this._addNotePickup(h2, -0.4, 0.88, 3.8, 'Elder\'s Ledger', 'The outsiders never leave.\nKeep the spark plugs locked in the Elder\'s safe.\n\nSafe Code: 4 - 7 - 2');
        this._addSupplyPickup(h2, 0.45, 0.92, 3.8, {
            id: 'bandage_1', name: 'Bandage', type: 'heal', icon: '🩹',
            desc: 'Clean gauze wrap. Restores +35 Health.', qty: 1,
        }, 0xdddddd);

        // House 3: Workshop Cabin (Metal Rod + Pistol Ammo)
        const h3 = this._createHouse({
            x: vc.x - 21, z: vc.z + 4, rotY: Math.PI / 2, modelKey: 'log_cabin', bulbColor: 0xffbb66,
        });
        this._addFurnitureBox(h3, 0, 0.42, 3.8, 2.2, 0.84, 0.85, 0x3d2f22);
        this._addWeaponPickup(h3, -0.5, 0.92, 3.8, 'rod');
        this._addSupplyPickup(h3, 0.55, 0.92, 3.8, {
            id: 'ammo_box', name: '9mm Ammo Box', type: 'ammo', icon: '📦',
            desc: '4 rounds of 9mm pistol ammunition.', qty: 1, ammoAmount: 4,
        }, 0x776633);

        // House 4: Elder's Cabin (Old Pistol + Combination Safe -> Spark Plugs)
        const h4 = this._createHouse({
            x: vc.x + 21, z: vc.z + 4, rotY: -Math.PI / 2, modelKey: 'cabin', bulbColor: 0xffaa55,
        });
        this._addFurnitureBox(h4, -0.6, 0.42, 3.8, 1.3, 0.84, 0.85, 0x3a2518);
        this._addWeaponPickup(h4, -0.6, 0.90, 3.8, 'pistol');
        this._addCombinationSafe(h4, 0.7, 0.45, 3.8);

        // House 5: Storage Cabin (Radiator Hose + Bandage)
        const h5 = this._createHouse({
            x: vc.x - 14, z: vc.z + 21, rotY: Math.PI - 0.35, modelKey: 'cabin', bulbColor: 0xeebb77,
        });
        this._addFurnitureBox(h5, 0, 0.45, 3.8, 1.4, 0.9, 0.9, 0x423020);
        this._addCarPartPickup(h5, -0.25, 1.02, 3.8, 'radiator_hose', 0x181818);
        this._addSupplyPickup(h5, 0.35, 0.98, 3.8, {
            id: 'bandage_2', name: 'Bandage', type: 'heal', icon: '🩹',
            desc: 'Clean gauze wrap. Restores +35 Health.', qty: 1,
        }, 0xdddddd);

        // House 6: Abandoned Farmhouse (Lore Note + Pistol Ammo)
        const h6 = this._createHouse({
            x: vc.x + 14, z: vc.z + 21, rotY: Math.PI + 0.35, modelKey: 'log_cabin', bulbColor: 0xff9955,
        });
        this._addFurnitureBox(h6, 0, 0.42, 3.8, 1.6, 0.84, 0.85, 0x3a271a);
        this._addNotePickup(h6, -0.35, 0.88, 3.8, 'Desperate Scribble', 'My car broke down on the highway two weeks ago.\nIf you are reading this, grab the parts and RUN.\nDo not let them surround you.');
        this._addSupplyPickup(h6, 0.4, 0.92, 3.8, {
            id: 'ammo_box', name: '9mm Ammo Box', type: 'ammo', icon: '📦',
            desc: '4 rounds of 9mm pistol ammunition.', qty: 1, ammoAmount: 4,
        }, 0x776633);
    }

    _createHouse({ x, z, rotY, modelKey = 'cabin', bulbColor = 0xffcc77, scale = 1.0 }) {
        const house = new THREE.Group();
        house.position.set(x, 0, z);
        house.rotation.y = rotY;

        // Use real .glb cabin model!
        const model = this.assets?.clone(modelKey);
        if (model) {
            model.scale.multiplyScalar(scale);
            house.add(model);
        } else {
            const box = new THREE.Mesh(
                new THREE.BoxGeometry(6 * scale, 3 * scale, 6 * scale),
                new THREE.MeshStandardMaterial({ color: 0x3a2c20, map: TextureGenerator.createWoodPlanks(), roughness: 0.9 })
            );
            box.position.y = 1.5 * scale;
            house.add(box);
        }

        // Warm porch lantern illuminating the cabin & porch items
        const bulb = new THREE.PointLight(bulbColor, 18, 18, 1.3);
        bulb.position.set(0, 2.6, 3.4);
        house.add(bulb);

        this.scene.add(house);
        house.updateMatrixWorld(true);

        // Solid cabin footprint collider
        const half = 3.1 * scale;
        this.colliders.push({
            type: 'box',
            box: new THREE.Box3(
                new THREE.Vector3(x - half, 0, z - half),
                new THREE.Vector3(x + half, 4, z + half)
            ),
        });

        return house;
    }

    _addWall(parent, x, y, z, w, h, d, mat) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z);
        m.castShadow = true;
        m.receiveShadow = true;
        parent.add(m);
    }

    _addFurnitureBox(parent, x, y, z, w, h, d, color) {
        const m = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            new THREE.MeshStandardMaterial({ color, roughness: 0.9 })
        );
        m.position.set(x, y, z);
        m.castShadow = true;
        parent.add(m);
    }

    // ── PICKUPS & MINIGAME OBJECTS ───────────────────────

    _addCarPartPickup(parent, x, y, z, partId, color) {
        const part = CAR_PARTS.find(p => p.id === partId);
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.28, 0.26),
            new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.4, emissive: 0x222211 })
        );
        mesh.position.set(x, y, z);
        parent.add(mesh);

        this.interactables.push({
            mesh,
            prompt: `Press E to take ${part.name}`,
            type: 'pickup_item',
            data: { ...part, type: 'car_part', qty: 1 },
        });
    }

    _addWeaponPickup(parent, x, y, z, weaponId) {
        const w = WEAPONS[weaponId];
        let mesh = null;
        if (weaponId === 'pistol' && this.assets?.has('pistol')) {
            mesh = this.assets.clone('pistol');
        } else if (weaponId === 'rod' && this.assets?.has('metal_pipe')) {
            mesh = this.assets.clone('metal_pipe');
            mesh.rotation.z = Math.PI / 2;
        } else {
            mesh = new THREE.Mesh(
                weaponId === 'pistol' ? new THREE.BoxGeometry(0.24, 0.14, 0.06) : new THREE.CylinderGeometry(0.03, 0.03, 0.85, 6),
                new THREE.MeshStandardMaterial({ color: weaponId === 'stick' ? 0x5c3e20 : 0x505660, roughness: 0.5, metalness: weaponId === 'stick' ? 0 : 0.7 })
            );
            mesh.rotation.z = Math.PI / 2;
        }
        mesh.position.set(x, y, z);
        parent.add(mesh);

        this.interactables.push({
            mesh,
            prompt: `Press E to take ${w.name}`,
            type: 'pickup_item',
            data: {
                id: w.id, name: w.name, type: 'weapon', icon: w.icon, desc: w.desc,
                qty: 1, durability: w.maxDurability, maxDurability: w.maxDurability,
            },
        });
    }

    _addSupplyPickup(parent, x, y, z, itemData, color) {
        let mesh = null;
        if (itemData.type === 'ammo' && this.assets?.has('ammo_box')) {
            mesh = this.assets.clone('ammo_box');
        } else {
            mesh = new THREE.Mesh(
                new THREE.BoxGeometry(0.22, 0.14, 0.18),
                new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
            );
        }
        mesh.position.set(x, y, z);
        parent.add(mesh);

        this.interactables.push({
            mesh,
            prompt: `Press E to take ${itemData.name}`,
            type: 'pickup_item',
            data: itemData,
        });
    }

    _addNotePickup(parent, x, y, z, title, noteText) {
        const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(0.28, 0.36),
            new THREE.MeshStandardMaterial({ color: 0xd8cbb4, roughness: 0.9, side: THREE.DoubleSide })
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(x, y, z);
        parent.add(mesh);

        this.interactables.push({
            mesh,
            prompt: `Press E to read ${title}`,
            type: 'read_note',
            data: { id: `note_${title}`, name: title, type: 'note', icon: '📜', desc: noteText, noteText },
        });
    }

    _addCombinationSafe(parent, x, y, z) {
        const safe = new THREE.Mesh(
            new THREE.BoxGeometry(0.75, 0.9, 0.65),
            new THREE.MeshStandardMaterial({ color: 0x26292e, metalness: 0.8, roughness: 0.4 })
        );
        safe.position.set(x, y, z);
        parent.add(safe);

        this.interactables.push({
            mesh: safe,
            prompt: 'Press E to unlock Combination Safe',
            type: 'minigame_combination',
            data: { code: '472', rewardPartId: 'spark_plugs' },
        });
    }

    // ── LOCKED CAGE (Lockpick -> Car Battery) ─────────────

    _buildLockedCage() {
        const vc = WORLD.VILLAGE_CENTER;
        const cage = new THREE.Group();
        cage.position.set(vc.x - 24, 0, vc.z - 6);

        const ironMat = new THREE.MeshStandardMaterial({ color: 0x2f333a, metalness: 0.85, roughness: 0.4 });
        const barGeo = new THREE.CylinderGeometry(0.03, 0.03, 2.0, 6);

        // Base & top frames
        const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 2.2), ironMat);
        base.position.y = 0.05;
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 2.2), ironMat);
        top.position.y = 2.0;
        cage.add(base, top);

        // Vertical iron bars on all 4 sides
        for (let i = -1.0; i <= 1.01; i += 0.4) {
            for (const z of [-1.0, 1.0]) {
                const b = new THREE.Mesh(barGeo, ironMat);
                b.position.set(i, 1.0, z);
                cage.add(b);
            }
            for (const x of [-1.0, 1.0]) {
                const b = new THREE.Mesh(barGeo, ironMat);
                b.position.set(x, 1.0, i);
                cage.add(b);
            }
        }

        // Invisible hit-box for raycasting
        const hitBox = new THREE.Mesh(
            new THREE.BoxGeometry(2.2, 2.0, 2.2),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
        );
        hitBox.position.y = 1.0;
        cage.add(hitBox);

        // Car Battery inside with terminals
        const bat = new THREE.Group();
        const batBody = new THREE.Mesh(
            new THREE.BoxGeometry(0.45, 0.30, 0.30),
            new THREE.MeshStandardMaterial({ color: 0x1b232e, roughness: 0.6 })
        );
        const posTerm = new THREE.Mesh(
            new THREE.CylinderGeometry(0.03, 0.03, 0.06, 6),
            new THREE.MeshStandardMaterial({ color: 0xcc2222 })
        );
        posTerm.position.set(-0.12, 0.18, 0);
        const negTerm = new THREE.Mesh(
            new THREE.CylinderGeometry(0.03, 0.03, 0.06, 6),
            new THREE.MeshStandardMaterial({ color: 0x222222 })
        );
        negTerm.position.set(0.12, 0.18, 0);
        bat.add(batBody, posTerm, negTerm);
        bat.position.y = 0.25;
        cage.add(bat);

        this.scene.add(cage);
        this.colliders.push({
            type: 'box',
            box: new THREE.Box3(new THREE.Vector3(vc.x - 25.2, 0, vc.z - 7.2), new THREE.Vector3(vc.x - 22.8, 2.2, vc.z - 4.8)),
        });

        this.interactables.push({
            mesh: hitBox,
            prompt: 'Press E to lockpick Storage Cage',
            type: 'minigame_lockpick',
            data: { rewardPartId: 'car_battery', visualMesh: bat },
        });
    }

    // ── ELECTRICAL SHED (Electrical Puzzle -> Coolant) ───

    _buildElectricalShed() {
        const vc = WORLD.VILLAGE_CENTER;
        this._createHouse({
            x: vc.x, z: vc.z + 28, rotY: Math.PI, modelKey: 'cabin', bulbColor: 0x88ccaa, scale: 0.72,
        });

        // Electrical panel mounted in front of shed
        const panel = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, 0.72, 0.18),
            new THREE.MeshStandardMaterial({ color: 0x3b4248, metalness: 0.6, roughness: 0.4 })
        );
        panel.position.set(vc.x + 1.4, 1.35, vc.z + 25.2);
        this.scene.add(panel);

        this.interactables.push({
            mesh: panel,
            prompt: 'Press E to repair Electrical Panel',
            type: 'minigame_electrical',
            data: { rewardPartId: 'coolant' },
        });
    }

    // ── VILLAGE PROPS ────────────────────────────────────

    _buildVillageProps() {
        const vc = WORLD.VILLAGE_CENTER;
        const fenceMat = new THREE.MeshStandardMaterial({ color: 0x382818, roughness: 0.95 });

        // Scenic log cabins & ruined rock fences on the village perimeter
        if (this.assets?.has('log_cabin')) {
            const c1 = this.assets.clone('log_cabin');
            c1.position.set(vc.x - 27, 0, vc.z - 22);
            c1.rotation.y = 0.6;
            this.scene.add(c1);
        }
        if (this.assets?.has('cabin')) {
            const c2 = this.assets.clone('cabin');
            c2.position.set(vc.x + 27, 0, vc.z - 22);
            c2.rotation.y = -0.6;
            this.scene.add(c2);
        }
        if (this.assets?.has('rock_fence')) {
            for (const [rx, rz, rot] of [
                [vc.x - 24, vc.z + 24, 0.7],
                [vc.x + 24, vc.z + 24, -0.7],
                [vc.x - 29, vc.z + 10, 1.5],
                [vc.x + 29, vc.z + 10, -1.5],
            ]) {
                const rf = this.assets.clone('rock_fence');
                rf.position.set(rx, 0, rz);
                rf.rotation.y = rot;
                this.scene.add(rf);
            }
        }

        // Perimeter wooden fence posts
        for (let i = 0; i < 16; i++) {
            const angle = (i / 16) * Math.PI * 2;
            // Leave opening at trail entrance (south-west)
            if (angle > 4.2 && angle < 5.1) continue;
            const fx = vc.x + Math.cos(angle) * 29;
            const fz = vc.z + Math.sin(angle) * 29;
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.3, 0.25), fenceMat);
            post.position.set(fx, 0.65, fz);
            this.scene.add(post);
        }
    }

    update(dt) {
        // Animate doors
        for (const d of this.doors) {
            d.pivot.rotation.y += (d.targetAngle - d.pivot.rotation.y) * 8 * dt;
        }

        // Flicker bonfire
        if (this.bonfireLight) {
            const t = performance.now() * 0.008;
            this.bonfireLight.intensity = 38 + Math.sin(t) * 6.5 + Math.sin(t * 2.7) * 3.5;
        }

        // Animate rising embers
        if (this.embers) {
            const pos = this.embers.geometry.attributes.position.array;
            for (let i = 0; i < pos.length; i += 3) {
                pos[i + 1] += dt * 1.4;
                pos[i] += Math.sin(performance.now() * 0.003 + i) * dt * 0.2;
                if (pos[i + 1] > 4.5) pos[i + 1] = 0.2;
            }
            this.embers.geometry.attributes.position.needsUpdate = true;
        }

        // Animate birds scare
        if (this.birdsActive && this.birdsGroup) {
            this.birdsTimer += dt;
            this.birdsGroup.position.y += dt * 7.5;
            this.birdsGroup.position.x -= dt * 4.5;
            this.birdsGroup.position.z += dt * 3.0;
            if (this.birdsTimer > 4.0) {
                this.birdsGroup.visible = false;
                this.birdsActive = false;
            }
        }
    }
}
