import * as THREE from 'three';
import { WORLD, COLORS } from './utils/Constants.js';
import { VillageBuilder } from './VillageBuilder.js';
import { TextureGenerator } from './utils/TextureGenerator.js';

/**
 * EnvironmentManager — Builds and manages the 3-D world:
 * forest road, trees, vegetation, car, trail entrance, sky, lighting, fog.
 */
export class EnvironmentManager {
    constructor() {
        this.scene = null;
        this.colliders = [];
        this.interactables = [];   // { mesh, prompt, type }
        this.car = null;
        this.carParts = {};
        this.headlights = [];
        this.carCollider = null;
        this.carTrigger = null;
        this.assets = null;
        this.village = new VillageBuilder();
    }

    init(scene, assets = null) {
        this.scene = scene;
        this.assets = assets;
        this._createSky();
        this._createLighting();
        this._createFog();
        this._createGround();
        this._createRoad();
        this._createTrees();
        this._createRoadsideDetails();
        this._createCar();
        this._createTrailEntrance();
        this.village.build(scene, assets);
        this.colliders.push(...this.village.colliders);
        this.interactables.push(...this.village.interactables);
        this._createWorldBounds();
    }

    // ══════════════════════════════════════════════════════
    //  SKY
    // ══════════════════════════════════════════════════════

    _createSky() {
        this.scene.background = new THREE.Color(COLORS.SKY);

        // Sky dome with night clouds & horizon gradient
        const skyGeo = new THREE.SphereGeometry(280, 24, 16);
        const skyMat = new THREE.MeshBasicMaterial({
            map: TextureGenerator.createSkyDomeTexture(),
            side: THREE.BackSide,
            fog: false,
            depthWrite: false,
        });
        this.scene.add(new THREE.Mesh(skyGeo, skyMat));

        // Glowing Full Moon
        const moonMesh = new THREE.Mesh(
            new THREE.SphereGeometry(8.5, 20, 20),
            new THREE.MeshBasicMaterial({ color: 0xe6eeff, fog: false })
        );
        moonMesh.position.set(85, 130, 120);
        this.scene.add(moonMesh);

        // Soft Moon Halo
        const halo = new THREE.Mesh(
            new THREE.SphereGeometry(14, 16, 16),
            new THREE.MeshBasicMaterial({ color: 0x5577aa, transparent: true, opacity: 0.16, fog: false })
        );
        halo.position.copy(moonMesh.position);
        this.scene.add(halo);

        // Stars
        const count = 800;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi   = Math.random() * Math.PI * 0.44;
            const r = 250;
            positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
            positions[i * 3 + 1] = r * Math.cos(phi);
            positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.PointsMaterial({
            color: 0xdde8ff, size: 0.7, sizeAttenuation: true,
            transparent: true, opacity: 0.65, fog: false,
        });
        this.scene.add(new THREE.Points(geo, mat));
    }

    // ══════════════════════════════════════════════════════
    //  LIGHTING
    // ══════════════════════════════════════════════════════

    _createLighting() {
        // Eerie cold moonlight
        const moon = new THREE.DirectionalLight(COLORS.MOONLIGHT, 0.42);
        moon.position.set(50, 100, 40);
        moon.castShadow = true;
        moon.shadow.mapSize.set(2048, 2048);
        moon.shadow.camera.near = 0.5;
        moon.shadow.camera.far  = 240;
        const s = 65;
        moon.shadow.camera.left = -s; moon.shadow.camera.right = s;
        moon.shadow.camera.top  =  s; moon.shadow.camera.bottom = -s;
        moon.shadow.bias = -0.001;
        this.scene.add(moon);

        // Low horror ambient fill
        this.scene.add(new THREE.AmbientLight(0x141b2b, 0.20));
        this.scene.add(new THREE.HemisphereLight(0x182338, 0x0a0f08, 0.22));
    }

    // ══════════════════════════════════════════════════════
    //  FOG
    // ══════════════════════════════════════════════════════

    _createFog() {
        this.scene.fog = new THREE.FogExp2(COLORS.FOG, WORLD.FOG_DENSITY);
    }

    // ══════════════════════════════════════════════════════
    //  GROUND
    // ══════════════════════════════════════════════════════

    _createGround() {
        const geo = new THREE.PlaneGeometry(WORLD.GROUND_SIZE, WORLD.GROUND_SIZE, 40, 40);
        // Slight terrain undulation outside the road
        const pos = geo.attributes.position.array;
        const roadHalf = WORLD.ROAD_WIDTH / 2 + 1;
        for (let i = 0; i < pos.length; i += 3) {
            if (Math.abs(pos[i]) > roadHalf) {
                pos[i + 2] = (Math.random() - 0.5) * 0.35;
            }
        }
        geo.computeVertexNormals();

        const mat = new THREE.MeshStandardMaterial({
            map: TextureGenerator.createForestGround(),
            roughness: 0.95,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.receiveShadow = true;
        this.scene.add(mesh);
    }

    // ══════════════════════════════════════════════════════
    //  ROAD & FENCING (only 1 gap at trail entrance)
    // ══════════════════════════════════════════════════════

    _createRoad() {
        const halfLen = WORLD.ROAD_LENGTH / 2;
        const roadZ   = -halfLen + 10;

        // Textured Wet Asphalt surface (reflects headlights & moonlight in puddles)
        const road = new THREE.Mesh(
            new THREE.PlaneGeometry(WORLD.ROAD_WIDTH, WORLD.ROAD_LENGTH),
            new THREE.MeshStandardMaterial({
                map: TextureGenerator.createAsphalt(),
                roughnessMap: TextureGenerator.createWetAsphaltRoughness(),
                bumpMap: TextureGenerator.createBumpNoise(2, 40),
                bumpScale: 0.03,
                roughness: 0.75,
                metalness: 0.25,
            }),
        );
        road.rotation.x = -Math.PI / 2;
        road.position.set(0, 0.01, roadZ);
        road.receiveShadow = true;
        this.scene.add(road);

        // Centre dashes
        const dashLen = 3, gapLen = 2;
        const dashGeo = new THREE.PlaneGeometry(0.15, dashLen);
        const dashMat = new THREE.MeshStandardMaterial({
            color: 0xcccc99, roughness: 0.7,
            emissive: 0x222200, emissiveIntensity: 0.15,
        });
        for (let z = 10; z > -WORLD.ROAD_LENGTH + 10; z -= dashLen + gapLen) {
            const d = new THREE.Mesh(dashGeo, dashMat);
            d.rotation.x = -Math.PI / 2;
            d.position.set(0, 0.02, z);
            this.scene.add(d);
        }

        // Edge lines
        const edgeGeo = new THREE.PlaneGeometry(0.12, WORLD.ROAD_LENGTH);
        const edgeMat = new THREE.MeshStandardMaterial({ color: 0x999977, roughness: 0.7 });
        for (const sx of [-1, 1]) {
            const e = new THREE.Mesh(edgeGeo, edgeMat);
            e.rotation.x = -Math.PI / 2;
            e.position.set(sx * (WORLD.ROAD_WIDTH / 2 - 0.3), 0.02, roadZ);
            this.scene.add(e);
        }

        // Lightweight wooden roadside fences (keeps FPS high & no giant mesh artifacts)
        const fenceMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1a, roughness: 0.9 });
        const postGeo = new THREE.BoxGeometry(0.16, 1.1, 0.16);
        const railGeo = new THREE.BoxGeometry(0.08, 0.1, 4.0);

        for (const side of [-1, 1]) {
            const fx = side * (WORLD.ROAD_WIDTH / 2 + 0.7);
            for (let z = -32; z <= 12; z += 4) {
                if (side === 1 && z >= 4 && z <= 8) continue;

                const post = new THREE.Mesh(postGeo, fenceMat);
                post.position.set(fx, 0.55, z);
                post.castShadow = true;
                this.scene.add(post);

                if (z < 12 && !(side === 1 && z >= 0 && z <= 8)) {
                    for (const ry of [0.42, 0.82]) {
                        const rail = new THREE.Mesh(railGeo, fenceMat);
                        rail.position.set(fx, ry, z + 2);
                        this.scene.add(rail);
                    }
                }
            }

            // Solid fence colliders along the roadside
            if (side === -1) {
                this.colliders.push({
                    type: 'box',
                    box: new THREE.Box3(new THREE.Vector3(fx - 0.3, 0, -180), new THREE.Vector3(fx + 0.3, 3, 18)),
                });
            } else {
                this.colliders.push({
                    type: 'box',
                    box: new THREE.Box3(new THREE.Vector3(fx - 0.3, 0, -180), new THREE.Vector3(fx + 0.3, 3, 3.8)),
                });
                this.colliders.push({
                    type: 'box',
                    box: new THREE.Box3(new THREE.Vector3(fx - 0.3, 0, 8.4), new THREE.Vector3(fx + 0.3, 3, 18)),
                });
            }
        }

        // Old street lights along road & trailhead
        if (this.assets?.has('streetlight')) {
            for (const [lx, lz, rot] of [[-4.8, -60, 0], [4.8, 3.5, Math.PI]]) {
                const sl = this.assets.clone('streetlight');
                sl.position.set(lx, 0, lz);
                sl.rotation.y = rot;
                this.scene.add(sl);
            }
        }

        // Road end barrier behind car & ahead at z = 14
        this.colliders.push({
            type: 'box',
            box: new THREE.Box3(new THREE.Vector3(-6, 0, 12.5), new THREE.Vector3(6, 3, 14)),
        });
    }

    // ══════════════════════════════════════════════════════
    //  TREES  (instanced meshes)
    // ══════════════════════════════════════════════════════

    _createTrees() {
        const roadHalf = WORLD.ROAD_WIDTH / 2 + 2.0;
        const trailX0 = WORLD.ROAD_WIDTH / 2 - 0.5;
        const trailX1 = WORLD.ROAD_WIDTH / 2 + 7;
        const trailZ0 = 1, trailZ1 = 14;
        const vc = WORLD.VILLAGE_CENTER;

        const pickTreePos = () => {
            let x = 0, z = 0;
            for (let attempt = 0; attempt < 25; attempt++) {
                // Bias trees close to road, trail, or village perimeter so forest feels dense!
                const r = Math.random();
                if (r < 0.55) {
                    const side = Math.random() < 0.5 ? -1 : 1;
                    x = side * (roadHalf + 0.8 + Math.random() * 22);
                    z = -165 + Math.random() * 195;
                } else if (r < 0.8) {
                    // Around trail
                    const wp = this.village.trailWaypoints[Math.floor(Math.random() * this.village.trailWaypoints.length)];
                    const ang = Math.random() * Math.PI * 2;
                    const dist = 6.5 + Math.random() * 16;
                    x = wp.x + Math.cos(ang) * dist;
                    z = wp.z + Math.sin(ang) * dist;
                } else {
                    // Surrounding village clearing
                    const ang = Math.random() * Math.PI * 2;
                    const dist = 34 + Math.random() * 24;
                    x = vc.x + Math.cos(ang) * dist;
                    z = vc.z + Math.sin(ang) * dist;
                }
                if (Math.abs(x) < roadHalf && z < 16) continue;
                if (x > trailX0 && x < trailX1 && z > trailZ0 && z < trailZ1) continue;
                const dvx = x - vc.x, dvz = z - vc.z;
                if (dvx * dvx + dvz * dvz < 33 * 33) continue;
                let onTrail = false;
                for (const wp of this.village.trailWaypoints) {
                    if (Math.hypot(x - wp.x, z - wp.z) < 6.0) { onTrail = true; break; }
                }
                if (onTrail) continue;
                break;
            }
            return { x, z };
        };

        // Use real .glb forest tree model if loaded!
        if (this.assets?.has('tree')) {
            const treeCount = 95;
            for (let i = 0; i < treeCount; i++) {
                const { x, z } = pickTreePos();
                const tree = this.assets.clone('tree');
                const scale = 0.8 + Math.random() * 0.55;
                tree.position.set(x, 0, z);
                tree.scale.multiplyScalar(scale);
                tree.rotation.y = Math.random() * Math.PI * 2;
                this.scene.add(tree);

                this.colliders.push({
                    type: 'cylinder',
                    position: new THREE.Vector3(x, 0, z),
                    radius: 0.4 * scale,
                });
            }
            return;
        }

        // Fallback instanced trees
        const trunkGeo  = new THREE.CylinderGeometry(0.15, 0.25, 6, 6);
        const trunkMat  = new THREE.MeshStandardMaterial({ color: COLORS.TRUNK, roughness: 0.9 });
        const coneGeo   = new THREE.ConeGeometry(2.5, 5, 6);
        const coneMat   = new THREE.MeshStandardMaterial({ color: COLORS.CANOPY_DARK, roughness: 0.85 });
        const sphereGeo = new THREE.SphereGeometry(2, 6, 5);
        const sphereMat = new THREE.MeshStandardMaterial({ color: COLORS.CANOPY_DARKER, roughness: 0.9 });

        const N = WORLD.TREE_COUNT;
        const trunks  = new THREE.InstancedMesh(trunkGeo, trunkMat, N);
        const cones   = new THREE.InstancedMesh(coneGeo, coneMat, N);
        const spheres = new THREE.InstancedMesh(sphereGeo, sphereMat, N);
        trunks.castShadow = true;  trunks.receiveShadow = true;
        cones.castShadow  = true;
        spheres.castShadow = true;

        const dummy = new THREE.Object3D();
        let ci = 0, si = 0;

        for (let i = 0; i < N; i++) {
            const { x, z } = pickTreePos();
            const scale = 0.7 + Math.random() * 0.8;
            const h = 6 * scale;

            // Trunk
            dummy.position.set(x, h / 2, z);
            dummy.scale.set(scale, scale, scale);
            dummy.rotation.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.05);
            dummy.updateMatrix();
            trunks.setMatrixAt(i, dummy.matrix);

            // Canopy
            if (Math.random() < 0.6) {
                dummy.position.set(x, h + 1.5 * scale, z);
                dummy.scale.set(scale, scale * (0.8 + Math.random() * 0.4), scale);
                dummy.rotation.set(0, Math.random() * Math.PI, 0);
                dummy.updateMatrix();
                if (ci < N) cones.setMatrixAt(ci++, dummy.matrix);
            } else {
                dummy.position.set(x, h + 1 * scale, z);
                dummy.scale.set(scale * 1.2, scale * (0.8 + Math.random() * 0.5), scale * 1.2);
                dummy.updateMatrix();
                if (si < N) spheres.setMatrixAt(si++, dummy.matrix);
            }

            // Collider
            this.colliders.push({
                type: 'cylinder',
                position: new THREE.Vector3(x, 0, z),
                radius: 0.3 * scale,
            });
        }

        trunks.instanceMatrix.needsUpdate  = true;
        cones.count  = ci; cones.instanceMatrix.needsUpdate  = true;
        spheres.count = si; spheres.instanceMatrix.needsUpdate = true;

        this.scene.add(trunks, cones, spheres);
    }

    // ══════════════════════════════════════════════════════
    //  ROADSIDE DETAILS
    // ══════════════════════════════════════════════════════

    _createRoadsideDetails() {
        // Bushes
        const bushGeo = new THREE.SphereGeometry(0.6, 5, 4);
        const bushMat = new THREE.MeshStandardMaterial({ color: 0x0e1e0a, roughness: 0.9 });
        for (let i = 0; i < WORLD.BUSH_COUNT; i++) {
            const side  = Math.random() < 0.5 ? -1 : 1;
            const x     = side * (WORLD.ROAD_WIDTH / 2 + 0.5 + Math.random() * 3);
            const z     = (Math.random() - 0.5) * WORLD.ROAD_LENGTH * 0.9;
            const scale = 0.5 + Math.random() * 1.0;
            const b = new THREE.Mesh(bushGeo, bushMat);
            b.position.set(x, scale * 0.3, z);
            b.scale.set(scale, scale * 0.65, scale);
            b.castShadow = true;
            this.scene.add(b);
        }

        // Rocks
        const rockGeo = new THREE.DodecahedronGeometry(0.3, 0);
        const rockMat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.95 });
        for (let i = 0; i < 25; i++) {
            const side  = Math.random() < 0.5 ? -1 : 1;
            const x     = side * (WORLD.ROAD_WIDTH / 2 + Math.random() * 6);
            const z     = (Math.random() - 0.5) * WORLD.ROAD_LENGTH * 0.8;
            const scale = 0.3 + Math.random() * 0.9;
            const r = new THREE.Mesh(rockGeo, rockMat);
            r.position.set(x, scale * 0.12, z);
            r.scale.set(scale, scale * 0.55, scale);
            r.rotation.set(Math.random(), Math.random(), Math.random());
            r.castShadow = true;
            this.scene.add(r);
        }

        // Road signs
        const postGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.3, 4);
        const postMat = new THREE.MeshStandardMaterial({ color: 0x666666 });
        const signGeo = new THREE.BoxGeometry(0.6, 0.4, 0.02);
        const signMat = new THREE.MeshStandardMaterial({ color: 0x336633, emissive: 0x112211, emissiveIntensity: 0.1 });
        for (let i = 0; i < 3; i++) {
            const z = -25 - i * 55;
            const p = new THREE.Mesh(postGeo, postMat);
            p.position.set(WORLD.ROAD_WIDTH / 2 + 0.5, 0.65, z);
            this.scene.add(p);
            const sg = new THREE.Mesh(signGeo, signMat);
            sg.position.set(WORLD.ROAD_WIDTH / 2 + 0.5, 1.15, z);
            this.scene.add(sg);
        }
    }

    // ══════════════════════════════════════════════════════
    //  CAR
    // ══════════════════════════════════════════════════════

    _createCar() {
        const g = new THREE.Group();

        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1a1a2e, roughness: 0.35, metalness: 0.65 });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0x111118, roughness: 0.7, metalness: 0.2 });
        const dashMat = new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.85, metalness: 0.1 });

        // Floor pan
        const floor = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 4.4), trimMat);
        floor.position.set(0, 0.35, 0);
        g.add(floor);

        // Front hood / engine bay
        const hood = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.65, 1.55), bodyMat);
        hood.position.set(0, 0.75, 1.48);
        hood.castShadow = true;
        g.add(hood);

        // Rear trunk
        const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.72, 1.15), bodyMat);
        trunk.position.set(0, 0.78, -1.68);
        trunk.castShadow = true;
        g.add(trunk);

        // Side doors (lower body panels so windows stay open)
        for (const sx of [-0.94, 0.94]) {
            const door = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 2.0), bodyMat);
            door.position.set(sx, 0.75, -0.15);
            door.castShadow = true;
            g.add(door);
        }

        // Roof
        const roof = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.08, 1.75), bodyMat);
        roof.position.set(0, 2.0, -0.35);
        roof.castShadow = true;
        g.add(roof);

        // A-pillars (front windshield frame)
        for (const sx of [-0.86, 0.86]) {
            const ap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.98, 0.09), trimMat);
            ap.position.set(sx, 1.55, 0.58);
            ap.rotation.x = 0.35;
            g.add(ap);
        }

        // B-pillars & C-pillars
        for (const sx of [-0.88, 0.88]) {
            const bp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.1), trimMat);
            bp.position.set(sx, 1.55, -0.35);
            g.add(bp);
            const cp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.96, 0.12), trimMat);
            cp.position.set(sx, 1.55, -1.18);
            cp.rotation.x = -0.32;
            g.add(cp);
        }

        // Rearview mirror
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.04), trimMat);
        mirror.position.set(0, 1.85, 0.45);
        g.add(mirror);

        // Transparent windshield & rear window
        const winMat = new THREE.MeshStandardMaterial({
            color: 0x0a1018, roughness: 0.08, metalness: 0.2,
            transparent: true, opacity: 0.18, side: THREE.DoubleSide,
        });
        const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.92), winMat);
        ws.position.set(0, 1.54, 0.6);
        ws.rotation.x = -0.35;
        g.add(ws);

        const rw = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.9), winMat);
        rw.position.set(0, 1.54, -1.18);
        rw.rotation.set(0.32, Math.PI, 0);
        g.add(rw);

        // ── Interior Dashboard & Steering Wheel ──────────
        const dash = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.34, 0.48), dashMat);
        dash.position.set(0, 1.0, 0.52);
        g.add(dash);

        // Instrument cluster backdrop (driver is on +X = 0.42 looking toward +Z)
        const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.04), trimMat);
        cluster.position.set(0.42, 1.15, 0.32);
        g.add(cluster);

        // Glowing speedometer & RPM dials
        const dialMat = new THREE.MeshBasicMaterial({ color: 0x55cc99 });
        for (const dx of [0.32, 0.52]) {
            const dial = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), dialMat);
            dial.position.set(dx, 1.15, 0.298);
            dial.rotation.y = Math.PI;
            g.add(dial);
        }

        // Check-engine warning light (hidden/dim until breakdown)
        const warnMat = new THREE.MeshBasicMaterial({ color: 0x331100 });
        const warnLight = new THREE.Mesh(new THREE.CircleGeometry(0.018, 10), warnMat);
        warnLight.position.set(0.42, 1.18, 0.296);
        warnLight.rotation.y = Math.PI;
        g.add(warnLight);
        this.carParts.warningLight = warnLight;

        // Steering wheel group
        const steerGroup = new THREE.Group();
        steerGroup.position.set(0.42, 1.08, 0.20);
        steerGroup.rotation.x = -0.35;

        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 24), trimMat);
        steerGroup.add(rim);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12), trimMat);
        hub.rotation.x = Math.PI / 2;
        steerGroup.add(hub);
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.025, 0.015), trimMat);
        steerGroup.add(spoke);
        g.add(steerGroup);
        this.carParts.steeringWheel = steerGroup;

        // Subtle dashboard interior light
        const dashLight = new THREE.PointLight(0x55cc88, 1.4, 2.5);
        dashLight.position.set(0.42, 1.26, 0.16);
        g.add(dashLight);
        this.carParts.dashLight = dashLight;

        // Interior seats & center console
        const seatMat = new THREE.MeshStandardMaterial({ color: 0x1a191f, roughness: 0.9 });
        for (const sx of [-0.42, 0.42]) {
            const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.52), seatMat);
            cushion.position.set(sx, 0.56, -0.15);
            const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.65, 0.14), seatMat);
            backrest.position.set(sx, 0.92, -0.40);
            backrest.rotation.x = -0.14;
            g.add(cushion, backrest);
        }
        const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 1.05), trimMat);
        consoleBox.position.set(0, 0.56, 0.05);
        const shifter = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 6), trimMat);
        shifter.position.set(0, 0.76, 0.16);
        shifter.rotation.x = 0.2;
        g.add(consoleBox, shifter);

        // Bumpers, grille & side mirrors
        const bumperMat = new THREE.MeshStandardMaterial({ color: 0x101014, roughness: 0.5, metalness: 0.4 });
        const fBumper = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 0.18), bumperMat);
        fBumper.position.set(0, 0.46, 2.26);
        const rBumper = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 0.18), bumperMat);
        rBumper.position.set(0, 0.46, -2.26);
        const grille = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.05), bumperMat);
        grille.position.set(0, 0.76, 2.25);
        g.add(fBumper, rBumper, grille);

        for (const sx of [-1.02, 1.02]) {
            const sm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.12), bodyMat);
            sm.position.set(sx, 1.15, 0.48);
            g.add(sm);
        }

        // Wheels + Alloy Rims
        const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 16);
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.85 });
        const rimGeo   = new THREE.CylinderGeometry(0.20, 0.20, 0.26, 12);
        const rimMat   = new THREE.MeshStandardMaterial({ color: 0x777d88, roughness: 0.3, metalness: 0.8 });
        for (const [wx, wy, wz] of [[-0.98, .36, 1.32],[0.98, .36, 1.32],[-0.98, .36, -1.32],[0.98, .36, -1.32]]) {
            const w = new THREE.Mesh(wheelGeo, wheelMat);
            w.position.set(wx, wy, wz); w.rotation.z = Math.PI / 2; w.castShadow = true;
            const r = new THREE.Mesh(rimGeo, rimMat);
            r.position.set(wx, wy, wz); r.rotation.z = Math.PI / 2;
            g.add(w, r);
        }

        // Headlight meshes
        const hlGeo = new THREE.CircleGeometry(0.16, 12);
        const hlMat = new THREE.MeshStandardMaterial({ color: 0xffffee, emissive: 0xffffcc, emissiveIntensity: 3 });
        for (const sx of [-0.7, 0.7]) {
            const hl = new THREE.Mesh(hlGeo, hlMat);
            hl.position.set(sx, 0.82, 2.26);
            g.add(hl);
        }

        // Headlight spot lights (physical intensity units for Three r160)
        for (const sx of [-0.7, 0.7]) {
            const spot = new THREE.SpotLight(COLORS.HEADLIGHT, 55, 85, Math.PI / 4.8, 0.55, 1.05);
            spot.position.set(sx, 0.85, 2.3);
            spot.target.position.set(sx, -0.2, 28);
            spot.castShadow = true;
            spot.shadow.mapSize.set(1024, 1024);
            g.add(spot);
            g.add(spot.target);
            this.headlights.push(spot);
        }

        // Tail lights
        const tlMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0.5 });
        const tlGeo = new THREE.BoxGeometry(0.3, 0.15, 0.02);
        for (const sx of [-0.8, 0.8]) {
            const tl = new THREE.Mesh(tlGeo, tlMat);
            tl.position.set(sx, 0.85, -2.26);
            g.add(tl);
        }

        // Build Subaru GLB exterior mesh (shown when outside car; hidden during 1st-person driving)
        this.carInteriorMeshes = g.children.filter(c => c.isMesh && c !== this.carParts.warningLight && c !== this.carTrigger);
        this.carExteriorMesh = null;

        if (this.assets?.has('car')) {
            const subaru = this.assets.clone('car');
            subaru.traverse((child) => {
                if (child.isMesh && child.material) {
                    const mats = Array.isArray(child.material) ? child.material : [child.material];
                    for (const m of mats) {
                        if (m.color) m.color.multiplyScalar(0.55);
                        m.roughness = Math.max(m.roughness ?? 0.5, 0.45);
                        m.transparent = false;
                        m.opacity = 1.0;
                        m.depthWrite = true;
                        m.side = THREE.DoubleSide;
                        if ('transmission' in m) m.transmission = 0;
                    }
                }
            });
            subaru.visible = false; // start in 1st-person driving mode
            g.add(subaru);
            this.carExteriorMesh = subaru;
        }

        g.position.set(0, 0, -145);
        this.scene.add(g);
        this.car = g;

        // Car collision box (updated dynamically via syncCarCollider)
        this.carCollider = {
            type: 'box',
            box: new THREE.Box3(),
        };
        this.colliders.push(this.carCollider);
        this.syncCarCollider();

        // Interaction trigger — invisible box covering the car (active after exiting)
        const trigGeo = new THREE.BoxGeometry(3.2, 2.5, 5.5);
        const trigMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
        const carTrigger = new THREE.Mesh(trigGeo, trigMat);
        carTrigger.position.set(0, 1.3, 0);
        g.add(carTrigger);
        this.carTrigger = carTrigger;

        this.interactables.push({
            mesh: carTrigger,
            prompt: 'Press E to inspect the engine',
            type: 'car_inspect',
        });
    }

    syncCarCollider() {
        if (!this.car || !this.carCollider) return;
        const p = this.car.position;
        this.carCollider.box.set(
            new THREE.Vector3(p.x - 1.3, 0, p.z - 2.6),
            new THREE.Vector3(p.x + 1.3, 2.6, p.z + 2.6),
        );
    }

    // ══════════════════════════════════════════════════════
    //  TRAIL ENTRANCE
    // ══════════════════════════════════════════════════════

    _createTrailEntrance() {
        const rh = WORLD.ROAD_WIDTH / 2;
        const postMat = new THREE.MeshStandardMaterial({ color: 0x4a3520, roughness: 0.9 });

        // Gate posts
        for (const dx of [0.8, 3.2]) {
            const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.6, 6), postMat);
            p.position.set(rh + dx, 0.8, 5);
            this.scene.add(p);
        }

        // Dirt trail path
        const trail = new THREE.Mesh(
            new THREE.PlaneGeometry(2.2, 10),
            new THREE.MeshStandardMaterial({ color: 0x2a1f10, roughness: 0.95 }),
        );
        trail.rotation.x = -Math.PI / 2;
        trail.position.set(rh + 2, 0.015, 9);
        this.scene.add(trail);

        // Trail sign
        const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2, 4), postMat);
        signPost.position.set(rh + 0.3, 1, 4.5);
        this.scene.add(signPost);

        const sign = new THREE.Mesh(
            new THREE.BoxGeometry(0.9, 0.35, 0.03),
            new THREE.MeshStandardMaterial({ color: 0x3d2d1a, roughness: 0.9 }),
        );
        sign.position.set(rh + 0.3, 1.85, 4.5);
        this.scene.add(sign);

        // Warm trailhead lantern so the single trail gap is unmistakable
        const lanternBulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.08, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0xffaa44 })
        );
        lanternBulb.position.set(rh + 0.8, 1.72, 5.0);
        this.scene.add(lanternBulb);

        const lanternLight = new THREE.PointLight(0xff9933, 6.5, 16, 1.3);
        lanternLight.position.set(rh + 0.8, 1.72, 5.0);
        this.scene.add(lanternLight);

        this.interactables.push({
            mesh: sign,
            prompt: 'Press E to read sign',
            type: 'trail_sign',
        });

        // Trail entrance trigger
        const trigGeo = new THREE.BoxGeometry(3.5, 3, 2.5);
        const trigMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
        const trigger = new THREE.Mesh(trigGeo, trigMat);
        trigger.position.set(rh + 2, 1.5, 6);
        this.scene.add(trigger);

        this.interactables.push({
            mesh: trigger,
            prompt: 'Press E to follow the trail',
            type: 'trail_entrance',
        });
    }

    // ══════════════════════════════════════════════════════
    //  WORLD BOUNDS
    // ══════════════════════════════════════════════════════

    _createWorldBounds() {
        const h = WORLD.GROUND_SIZE / 2 - 2;
        this.colliders.push(
            { type: 'box', box: new THREE.Box3(new THREE.Vector3(-h - 1, 0, -h - 1), new THREE.Vector3(-h, 10, h + 1)) },
            { type: 'box', box: new THREE.Box3(new THREE.Vector3(h, 0, -h - 1),      new THREE.Vector3(h + 1, 10, h + 1)) },
            { type: 'box', box: new THREE.Box3(new THREE.Vector3(-h - 1, 0, -h - 1), new THREE.Vector3(h + 1, 10, -h)) },
            { type: 'box', box: new THREE.Box3(new THREE.Vector3(-h - 1, 0, h),       new THREE.Vector3(h + 1, 10, h + 1)) },
        );
    }

    // ══════════════════════════════════════════════════════
    //  PUBLIC API
    // ══════════════════════════════════════════════════════

    getColliders()    { return this.colliders; }
    getInteractables() { return this.interactables; }
    getCar()          { return this.car; }

    setHeadlights(on) { for (const l of this.headlights) l.visible = on; }

    setCarExteriorMode(isExterior) {
        if (!this.carExteriorMesh) return;
        this.carExteriorMesh.visible = isExterior;
        for (const m of (this.carInteriorMeshes || [])) {
            m.visible = !isExterior;
        }
        if (this.carParts.steeringWheel) this.carParts.steeringWheel.visible = !isExterior;
        if (this.carParts.warningLight) this.carParts.warningLight.visible = !isExterior;
    }

    update(dt) {
        this.village.update(dt);
    }

    dispose() { /* resource cleanup */ }
}
