import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

/**
 * AssetManager — Preloads Monkey.glb, all beach/weapon/mob .glb models in /models/assets/,
 * and Chibi People .glb characters.
 */
export class AssetManager {
    constructor() {
        this.loader = new GLTFLoader();
        this.models = {};     // key -> THREE.Group
        this.animations = {}; // key -> THREE.AnimationClip[]
    }

    async preloadAll() {
        const staticModels = [
            { key: 'palm',          url: '/models/assets/stylized_palm_tree.glb', targetSize: 7.5 },
            { key: 'umbrella_blue', url: '/models/assets/blue_beach_umbrella.glb', targetSize: 3.6 },
            { key: 'umbrella_red',  url: '/models/assets/red_beach_umbrella.glb', targetSize: 3.6 },
            { key: 'beach_chair',   url: '/models/assets/beach_chair.glb', targetSize: 1.9 },
            { key: 'beach_ball',    url: '/models/assets/beach_ball.glb', targetSize: 0.85 },
            { key: 'banana',        url: '/models/assets/banana.glb', targetSize: 0.68 },
            { key: 'coconut',       url: '/models/assets/coconut_toon.glb', targetSize: 0.58 },
            { key: 'crab',          url: '/models/assets/game_cube_-_madagascar_-_crab_low-_poly.glb', targetSize: 1.05 },
            { key: 'phone',         url: '/models/assets/low_poly_mobile_phone.glb', targetSize: 0.50 },
        ];

        const characters = [
            { key: 'monkey',   url: '/models/monkey/Monkey.glb', targetH: 1.65 },
            { key: 'pirate',   url: '/models/assets/pirate.glb', targetH: 2.65 },
            { key: 'seagull',  url: '/models/assets/seagull.glb', targetH: 0.85 },
            { key: 'guest_a',  url: '/models/Chibi_People_Starter/person-guest-a.glb',  targetH: 1.65 },
            { key: 'guest_b',  url: '/models/Chibi_People_Starter/person-guest-b.glb',  targetH: 1.65 },
            { key: 'kid_a',    url: '/models/Chibi_People_Starter/person-kid-a.glb',    targetH: 1.30 },
            { key: 'elder_a',  url: '/models/Chibi_People_Starter/person-elder-a.glb',  targetH: 1.65 },
            { key: 'maid_a',   url: '/models/Chibi_People_Starter/person-maid-a.glb',   targetH: 1.65 },
            { key: 'waiter_a', url: '/models/Chibi_People_Starter/person-waiter-a.glb', targetH: 1.65 },
        ];

        const loadStatic = staticModels.map(async (m) => {
            try {
                const gltf = await new Promise((res, rej) => this.loader.load(m.url, res, undefined, rej));
                const wrapper = new THREE.Group();
                const scene = gltf.scene;
                wrapper.add(scene);

                wrapper.updateMatrixWorld(true);
                const box = new THREE.Box3().setFromObject(wrapper);
                const size = new THREE.Vector3();
                box.getSize(size);
                const maxDim = Math.max(size.x, size.y, size.z, 0.001);
                scene.scale.multiplyScalar(m.targetSize / maxDim);

                wrapper.updateMatrixWorld(true);
                const box2 = new THREE.Box3().setFromObject(wrapper);
                const center = new THREE.Vector3();
                box2.getCenter(center);
                scene.position.x -= center.x;
                scene.position.z -= center.z;
                scene.position.y -= box2.min.y;

                wrapper.traverse((c) => {
                    if (c.isMesh) {
                        c.castShadow = true;
                        c.receiveShadow = true;
                    }
                });

                this.models[m.key] = wrapper;
                this.animations[m.key] = gltf.animations || [];
            } catch (err) {
                console.warn(`[AssetManager] Failed static ${m.key}:`, err);
            }
        });

        const loadChars = characters.map(async (p) => {
            try {
                const gltf = await new Promise((res, rej) => this.loader.load(p.url, res, undefined, rej));
                const wrapper = new THREE.Group();
                const scene = gltf.scene;
                wrapper.add(scene);

                wrapper.updateMatrixWorld(true);
                const box = new THREE.Box3().setFromObject(wrapper);
                const size = new THREE.Vector3();
                box.getSize(size);
                scene.scale.multiplyScalar(p.targetH / Math.max(size.y, 0.01));

                wrapper.updateMatrixWorld(true);
                const box2 = new THREE.Box3().setFromObject(wrapper);
                const center = new THREE.Vector3();
                box2.getCenter(center);
                scene.position.x -= center.x;
                scene.position.z -= center.z;
                scene.position.y -= box2.min.y;

                wrapper.traverse((c) => {
                    if (c.isMesh) {
                        c.castShadow = true;
                        c.receiveShadow = true;
                    }
                });

                this.models[p.key] = wrapper;
                this.animations[p.key] = gltf.animations || [];
            } catch (err) {
                console.warn(`[AssetManager] Failed char ${p.key}:`, err);
            }
        });

        await Promise.all([...loadStatic, ...loadChars]);
    }

    has(key) { return !!this.models[key]; }
    clone(key) { return this.models[key] ? this.models[key].clone(true) : null; }
    cloneSkinned(key) { return this.models[key] ? SkeletonUtils.clone(this.models[key]) : null; }
    getAnimations(key) { return this.animations[key] || []; }
}
