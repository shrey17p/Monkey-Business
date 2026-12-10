import * as THREE from 'three';
import { AudioSFX } from './AudioSFX.js';
import { AssetManager } from './AssetManager.js';

/**
 * MONKEY BUSINESS — Top-Down 2.5D Island Horde Survival in Three.js!
 * Uses Monkey.glb, Beach GLB models, Chibi People GLBs, and WAV sound assets.
 */

const ISLAND_HALF = 74;

const WEAPON_DEFS = {
    banana: {
        name: 'Banana Toss', icon: '🍌',
        desc: 'Throws spinning bananas at the nearest angry pursuer.',
        maxLv: 8,
    },
    coconut: {
        name: 'Coconut Bomb', icon: '🥥',
        desc: 'Lobs heavy coconuts that explode into juicy AoE splashes!',
        maxLv: 8,
    },
    beachball: {
        name: 'Bouncing Beach Ball', icon: '🏖️',
        desc: 'Launches giant striped beach balls that ricochet between mobs.',
        maxLv: 8,
    },
    pineapple: {
        name: 'Orbiting Pineapples', icon: '🍍',
        desc: 'Spiky tropical pineapples orbit you and shred crowds.',
        maxLv: 8,
    },
    wave: {
        name: 'Tidal Splash', icon: '🌊',
        desc: 'Pulses a turquoise wave ring that blasts back nearby foes.',
        maxLv: 8,
    },
};

const PASSIVE_DEFS = {
    might:    { name: 'Gorilla Grip', icon: '💪', desc: '+15% All Tropical Damage', maxLv: 5 },
    haste:    { name: 'Flip-Flops',   icon: '🩴', desc: '+12% Move Speed',          maxLv: 5 },
    cooldown: { name: 'Island Breeze',icon: '🌴', desc: '-10% Attack Cooldown',     maxLv: 5 },
    magnet:   { name: 'Phone Magnet', icon: '🧲', desc: '+35% Pickup Magnet Radius',maxLv: 5 },
    vitality: { name: 'Coconut Milk', icon: '🥛', desc: '+25 Max HP & Heal 25',     maxLv: 5 },
};

class MonkeyBusinessGame {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.minimapCanvas = document.getElementById('minimap');
        this.minimapCtx = this.minimapCanvas.getContext('2d');

        this.sfx = new AudioSFX();
        this.assets = new AssetManager();

        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x1fa3c9);

        this.camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 260);
        this.cameraOffset = new THREE.Vector3(0, 22, 14);

        this.clock = new THREE.Clock();
        this.keys = {};
        this.state = 'menu';
        this.playerMixer = null;

        this._bootstrap();
    }

    async _bootstrap() {
        await Promise.all([
            this.assets.preloadAll(),
            this._preloadTextures(),
        ]);
        this._initIslandWorld();
        this._initMonkeyPlayer();
        this._initEvents();
        this._resetRun();

        const btn = document.getElementById('start-btn');
        btn.disabled = false;
        btn.textContent = 'START THE CHAOS';
        this._loop();
    }

    async _preloadTextures() {
        const loadTex = (url, repeatX, repeatY, fallbackColor) => new Promise((resolve) => {
            const c = document.createElement('canvas');
            c.width = 512; c.height = 512;
            const cx = c.getContext('2d');
            cx.fillStyle = fallbackColor;
            cx.fillRect(0, 0, 512, 512);

            const img = new Image();
            img.onload = () => {
                cx.drawImage(img, 0, 0, 512, 512);
                const t = new THREE.CanvasTexture(c);
                t.wrapS = t.wrapT = THREE.RepeatWrapping;
                t.repeat.set(repeatX, repeatY);
                t.colorSpace = THREE.SRGBColorSpace;
                resolve(t);
            };
            img.onerror = () => {
                const t = new THREE.CanvasTexture(c);
                t.wrapS = t.wrapT = THREE.RepeatWrapping;
                t.repeat.set(repeatX, repeatY);
                t.colorSpace = THREE.SRGBColorSpace;
                resolve(t);
            };
            img.src = url;
        });

        const v = Date.now();
        [this.sandTex, this.grassTex] = await Promise.all([
            loadTex(`/texture/beach.png?v=${v}`, 22, 22, '#dcb97c'),
            loadTex(`/texture/grass.png?v=${v}`, 10, 10, '#5ca33e'),
        ]);
    }

    // ══════════════════════════════════════════════════════
    //  BIG 4-SIDED TROPICAL ISLAND (Using Beach .glb Models)
    // ══════════════════════════════════════════════════════

    _initIslandWorld() {
        this.scene.add(new THREE.AmbientLight(0xfff5e4, 0.95));
        this.scene.add(new THREE.HemisphereLight(0x8be4ff, 0xe8c488, 0.65));

        const sun = new THREE.DirectionalLight(0xfff1cc, 1.85);
        sun.position.set(35, 55, 25);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        const s = 75;
        sun.shadow.camera.left = -s; sun.shadow.camera.right = s;
        sun.shadow.camera.top = s;   sun.shadow.camera.bottom = -s;
        sun.shadow.bias = -0.0008;
        this.scene.add(sun);

        // Animated Sparkling Ocean Water on ALL 4 sides
        const waterCanvas = document.createElement('canvas');
        waterCanvas.width = 256; waterCanvas.height = 256;
        const wctx = waterCanvas.getContext('2d');
        wctx.fillStyle = '#0ea5c6';
        wctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 90; i++) {
            wctx.fillStyle = i % 2 === 0 ? 'rgba(130, 240, 255, 0.22)' : 'rgba(6, 110, 145, 0.25)';
            wctx.beginPath();
            wctx.ellipse(Math.random() * 256, Math.random() * 256, 18 + Math.random() * 28, 5 + Math.random() * 8, 0.2, 0, Math.PI * 2);
            wctx.fill();
        }
        this.oceanTex = new THREE.CanvasTexture(waterCanvas);
        this.oceanTex.wrapS = this.oceanTex.wrapT = THREE.RepeatWrapping;
        this.oceanTex.repeat.set(32, 32);
        this.oceanTex.colorSpace = THREE.SRGBColorSpace;

        this.ocean = new THREE.Mesh(
            new THREE.PlaneGeometry(520, 520),
            new THREE.MeshStandardMaterial({
                map: this.oceanTex,
                color: 0x38d6f5,
                roughness: 0.14,
                metalness: 0.22,
            })
        );
        this.ocean.rotation.x = -Math.PI / 2;
        this.ocean.position.y = -0.18;
        this.scene.add(this.ocean);

        // Shallow turquoise reef shelf + animated white seafoam ring
        const shallowRing = new THREE.Mesh(
            new THREE.BoxGeometry(ISLAND_HALF * 2 + 11, 0.06, ISLAND_HALF * 2 + 11),
            new THREE.MeshBasicMaterial({ color: 0x48e5ff, transparent: true, opacity: 0.45 })
        );
        shallowRing.position.y = -0.14;
        this.scene.add(shallowRing);

        this.foamRing = new THREE.Mesh(
            new THREE.BoxGeometry(ISLAND_HALF * 2 + 4.5, 0.08, ISLAND_HALF * 2 + 4.5),
            new THREE.MeshBasicMaterial({ color: 0xecfeff, transparent: true, opacity: 0.78 })
        );
        this.foamRing.position.y = -0.06;
        this.scene.add(this.foamRing);

        // Island Sand & Grass Textures (preloaded & decoded in _preloadTextures)
        const islandMesh = new THREE.Mesh(
            new THREE.BoxGeometry(ISLAND_HALF * 2, 0.6, ISLAND_HALF * 2),
            new THREE.MeshStandardMaterial({ map: this.sandTex, roughness: 0.92 })
        );
        islandMesh.position.y = -0.3;
        islandMesh.receiveShadow = true;
        this.scene.add(islandMesh);

        const grass = new THREE.Mesh(
            new THREE.CylinderGeometry(24, 26, 0.06, 24),
            new THREE.MeshStandardMaterial({ map: this.grassTex, roughness: 0.9 })
        );
        grass.position.y = 0.01;
        grass.receiveShadow = true;
        this.scene.add(grass);

        // 4 Wooden Boardwalk Docks + Beach Fences
        const woodMat = new THREE.MeshStandardMaterial({ color: 0x704929, roughness: 0.9 });
        for (const [dx, dz, rot] of [[0, -ISLAND_HALF - 4, 0], [0, ISLAND_HALF + 4, 0], [-ISLAND_HALF - 4, 0, Math.PI / 2], [ISLAND_HALF + 4, 0, Math.PI / 2]]) {
            const dock = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 11), woodMat);
            dock.position.set(dx, 0.12, dz);
            dock.rotation.y = rot;
            dock.receiveShadow = true;
            this.scene.add(dock);

            if (this.assets.has('lightpost')) {
                const lp = this.assets.clone('lightpost');
                lp.position.set(dx * 0.92, 0, dz * 0.92);
                lp.rotation.y = rot;
                this.scene.add(lp);
            }
        }

        // Beach Fences along shoreline corners
        if (this.assets.has('fence')) {
            for (const [fx, fz, rot] of [[-55, -ISLAND_HALF + 3, 0], [55, -ISLAND_HALF + 3, 0], [-55, ISLAND_HALF - 3, 0], [55, ISLAND_HALF - 3, 0]]) {
                const f = this.assets.clone('fence');
                f.position.set(fx, 0, fz);
                f.rotation.y = rot;
                this.scene.add(f);
            }
        }

        // Palm Trees (using tree.glb!)
        for (let i = 0; i < 85; i++) {
            const x = (Math.random() - 0.5) * (ISLAND_HALF * 2 - 10);
            const z = (Math.random() - 0.5) * (ISLAND_HALF * 2 - 10);
            if (Math.hypot(x, z) < 7) continue;
            if (this.assets.has('palm')) {
                const palm = this.assets.clone('palm');
                palm.position.set(x, 0, z);
                palm.scale.multiplyScalar(0.85 + Math.random() * 0.45);
                palm.rotation.y = Math.random() * Math.PI * 2;
                this.scene.add(palm);
            } else {
                this._createFallbackPalm(x, z);
            }
        }

        // Tropical Leaves / Bushes (using leaf.glb!)
        if (this.assets.has('leaf')) {
            for (let i = 0; i < 55; i++) {
                const x = (Math.random() - 0.5) * (ISLAND_HALF * 2 - 12);
                const z = (Math.random() - 0.5) * (ISLAND_HALF * 2 - 12);
                if (Math.hypot(x, z) < 6) continue;
                const lf = this.assets.clone('leaf');
                lf.position.set(x, 0, z);
                lf.rotation.y = Math.random() * Math.PI * 2;
                this.scene.add(lf);
            }
        }

        // Beach Umbrella Spots (using blue_beach_umbrella.glb, red_beach_umbrella.glb, beach_chair.glb, beach_ball.glb!)
        for (let i = 0; i < 48; i++) {
            const x = (Math.random() - 0.5) * (ISLAND_HALF * 2 - 14);
            const z = (Math.random() - 0.5) * (ISLAND_HALF * 2 - 14);
            if (Math.hypot(x, z) < 8) continue;
            this._createBeachSpot(x, z, i % 2 === 0);
        }

        // Extra scattered Beach Balls & Surfboards
        for (let i = 0; i < 24; i++) {
            const x = (Math.random() - 0.5) * (ISLAND_HALF * 2 - 12);
            const z = (Math.random() - 0.5) * (ISLAND_HALF * 2 - 12);
            if (Math.hypot(x, z) < 6) continue;
            if (i % 2 === 0 && this.assets.has('beach_ball')) {
                const ball = this.assets.clone('beach_ball');
                ball.position.set(x, 0, z);
                this.scene.add(ball);
            } else {
                const board = new THREE.Mesh(
                    new THREE.BoxGeometry(0.55, 0.06, 2.2),
                    new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0x2ec4b6 : 0xff9f1c, roughness: 0.4 })
                );
                board.position.set(x, 0.04, z);
                board.rotation.y = Math.random() * Math.PI * 2;
                this.scene.add(board);
            }
        }
    }

    _createFallbackPalm(x, z) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 4.5, 7), new THREE.MeshStandardMaterial({ color: 0x6b4b2e }));
        trunk.position.y = 2.25;
        g.add(trunk);
        this.scene.add(g);
    }

    _createBeachSpot(x, z, isBlue) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.rotation.y = Math.random() * Math.PI * 2;

        const umbKey = isBlue ? 'umbrella_blue' : 'umbrella_red';
        if (this.assets.has(umbKey)) {
            g.add(this.assets.clone(umbKey));
        }
        if (this.assets.has('beach_chair')) {
            const chair = this.assets.clone('beach_chair');
            chair.position.set(1.2, 0, 0.4);
            chair.rotation.y = -0.35;
            g.add(chair);
        }
        if (this.assets.has('beach_ball') && Math.random() < 0.65) {
            const ball = this.assets.clone('beach_ball');
            ball.position.set(-1.1, 0, 0.7);
            g.add(ball);
        }

        this.scene.add(g);
    }

    // ══════════════════════════════════════════════════════
    //  MONKEY HERO (Uses Monkey.glb with SkeletonUtils + Run/Idle animation!)
    // ══════════════════════════════════════════════════════

    _initMonkeyPlayer() {
        this.playerMesh = new THREE.Group();
        this.playerIdleAction = null;
        this.playerMoveAction = null;
        this.playerMoving = false;

        if (this.assets.has('monkey')) {
            const model = this.assets.cloneSkinned('monkey');
            this.playerMonkeyModel = model;
            this.playerMesh.add(model);

            const anims = this.assets.getAnimations('monkey');
            if (anims.length > 0) {
                this.playerMixer = new THREE.AnimationMixer(model);
                const moveClip = anims.find(a => /run|walk|move/i.test(a.name)) || anims[0];
                const idleClip = anims.find(a => /idle|stand|breath/i.test(a.name)) || anims[0];
                this.playerMoveAction = this.playerMixer.clipAction(moveClip);
                this.playerIdleAction = this.playerMixer.clipAction(idleClip);
                this.playerMoveAction.setLoop(THREE.LoopRepeat);
                this.playerIdleAction.setLoop(THREE.LoopRepeat);
                this.playerIdleAction.play();
                if (this.playerMoveAction === this.playerIdleAction) {
                    this.playerIdleAction.paused = true;
                }
            }
        } else {
            const furMat = new THREE.MeshStandardMaterial({ color: 0x734423, roughness: 0.8 });
            const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.85, 10), furMat);
            torso.position.y = 0.65;
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 12), furMat);
            head.position.y = 1.32;
            this.playerMesh.add(torso, head);
        }

        const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.55, 0.68, 24),
            new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        this.playerMesh.add(ring);

        this.scene.add(this.playerMesh);

        // Subtle, clean ground ripple ring for Tidal Splash (non-distracting)
        this.waterShield = new THREE.Group();
        this.waveRing = new THREE.Mesh(
            new THREE.RingGeometry(0.92, 1.0, 40),
            new THREE.MeshBasicMaterial({ color: 0x38e4ff, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
        );
        this.waveRing.rotation.x = -Math.PI / 2;
        this.waveRing.position.y = 0.05;

        this.waterShield.add(this.waveRing);
        this.waterShield.visible = false;
        this.playerMesh.add(this.waterShield);

        this.orbGroup = new THREE.Group();
        this.playerMesh.add(this.orbGroup);
    }

    // ══════════════════════════════════════════════════════
    //  GAME RESET & EVENTS
    // ══════════════════════════════════════════════════════

    _resetRun() {
        for (const e of (this.enemies || [])) this.scene.remove(e.mesh);
        for (const p of (this.projectiles || [])) this.scene.remove(p.mesh);
        for (const d of (this.drops || [])) this.scene.remove(d.mesh);
        for (const fx of (this.effects || [])) this.scene.remove(fx.mesh);
        for (const pt of (this.particles || [])) this.scene.remove(pt.mesh);
        for (const pl of (this.peels || [])) this.scene.remove(pl.mesh);
        for (const ev of (this.events || [])) this.scene.remove(ev.mesh);
        for (const cb of (this.cannonballs || [])) { this.scene.remove(cb.mesh); this.scene.remove(cb.ring); }
        this.orbGroup.clear();

        this.enemies = [];
        this.projectiles = [];
        this.drops = [];
        this.effects = [];
        this.particles = [];
        this.peels = [];
        this.events = [];
        this.cannonballs = [];

        this.playerPos = new THREE.Vector3(0, 0, 0);
        this.playerMesh.position.set(0, 0, 0);
        this.lastMoveDir = new THREE.Vector3(0, 0, 1);

        this.hp = 100;
        this.maxHp = 100;
        this.xp = 0;
        this.xpToNext = 8;
        this.level = 1;
        this.kills = 0;
        this.phones = 0;
        this.elapsed = 0;
        this.shakeAmt = 0;
        this.hitCooldown = 0;
        this._lastKills = 0;
        this._lastPhones = 0;
        this._streakKills = 0;
        this._streakTimer = 0;

        // Dash, Fever Mode & Anti-AFK pressure
        this.dashTimer = 0;
        this.dashCooldown = 0;
        this.dashDir = new THREE.Vector3(0, 0, 1);
        this.feverTimer = 0;
        this.eventTimer = 14;
        this.activeBoss = null;
        this.campAnchor = new THREE.Vector3();
        this.campTimer = 0;

        this.weapons = { banana: 1 };
        this.passives = {};
        this.cooldowns = { banana: 0, coconut: 0, beachball: 0, wave: 0 };
        this.orbAngle = 0;
        this.spawnTimer = 0;
        this.nextBossTime = 45;

        document.getElementById('boss-hp-wrap').style.display = 'none';
        document.getElementById('fever-banner').style.display = 'none';
        this._rebuildPineapples();
        this._updateHUD();

        // Spawn an initial wave of angry tourists right away!
        for (let i = 0; i < 10; i++) {
            this._spawnEnemy('tourist');
        }
    }

    _initEvents() {
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });

        window.addEventListener('keydown', (e) => {
            const k = e.key.toLowerCase();
            this.keys[k] = true;
            if (k === 'escape' && (this.state === 'playing' || this.state === 'paused')) this._togglePause();
            if (k === 'm') this._toggleMute();
            if (this.state === 'levelup' && ['1', '2', '3'].includes(k)) {
                const cards = document.querySelectorAll('.upg-card');
                const idx = Number(k) - 1;
                if (cards[idx]) cards[idx].click();
            }
        });
        window.addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });

        document.getElementById('mute-btn').addEventListener('click', () => this._toggleMute());

        document.getElementById('start-btn').addEventListener('click', () => {
            this.sfx.init();
            this.sfx.startMusic();
            this.sfx.playMonkey();
            document.getElementById('main-menu').style.display = 'none';
            document.getElementById('hud').style.display = 'block';
            document.getElementById('xp-bar-container').style.display = 'block';
            this._resetRun();
            this.state = 'playing';
        });

        document.getElementById('resume-btn').addEventListener('click', () => this._togglePause());
        document.getElementById('restart-btn').addEventListener('click', () => {
            document.getElementById('pause-modal').style.display = 'none';
            this._resetRun();
            this.state = 'playing';
        });
        document.getElementById('play-again-btn').addEventListener('click', () => {
            document.getElementById('gameover-screen').style.display = 'none';
            document.getElementById('hud').style.display = 'block';
            document.getElementById('xp-bar-container').style.display = 'block';
            this._resetRun();
            this.state = 'playing';
        });
    }

    _toggleMute() {
        this.sfx.setMuted(!this.sfx.muted);
        document.getElementById('mute-btn').textContent = this.sfx.muted ? '🔇 MUTED' : '🔊 SOUND ON';
    }

    _togglePause() {
        if (this.state === 'playing') {
            this.state = 'paused';
            document.getElementById('pause-modal').style.display = 'flex';
        } else if (this.state === 'paused') {
            this.state = 'playing';
            document.getElementById('pause-modal').style.display = 'none';
        }
    }

    _mightMult()    { return 1 + (this.passives.might || 0) * 0.15; }
    _speedMult()    { return (1 + (this.passives.haste || 0) * 0.12) * (this.feverTimer > 0 ? 1.3 : 1.0); }
    _cdMult()       { return Math.pow(0.9, this.passives.cooldown || 0) * (this.feverTimer > 0 ? 0.5 : 1.0); }
    _magnetRadius() { return 3.8 * (1 + (this.passives.magnet || 0) * 0.35); }
    _isEvolved(id)  {
        if (id === 'banana') return (this.weapons.banana || 0) >= 5 && (this.passives.haste || 0) >= 1;
        if (id === 'coconut') return (this.weapons.coconut || 0) >= 5 && (this.passives.might || 0) >= 1;
        return false;
    }

    // ══════════════════════════════════════════════════════
    //  ENEMY VARIANTS (Angry Tourists, Staff, Crabs, Gulls, Boss)
    // ══════════════════════════════════════════════════════

    _spawnEnemy(type = 'tourist') {
        const angle = Math.random() * Math.PI * 2;
        const dist = 22 + Math.random() * 6;
        const x = Math.max(-ISLAND_HALF + 2, Math.min(ISLAND_HALF - 2, this.playerPos.x + Math.cos(angle) * dist));
        const z = Math.max(-ISLAND_HALF + 2, Math.min(ISLAND_HALF - 2, this.playerPos.z + Math.sin(angle) * dist));

        const scaleMult = 1 + this.elapsed / 42;
        const speedMult = 1 + Math.min(0.65, this.elapsed / 180);
        let hp = 28 * scaleMult, speed = 3.1 * speedMult, dmg = 11, size = 0.5, dropType = 'phone', xpVal = 3;
        let mapColor = '#ff4d4d';

        const group = new THREE.Group();
        let mixer = null;

        if (type === 'boss') {
            hp = 520 * scaleMult; speed = 2.85; dmg = 28; size = 1.15; dropType = 'chest'; xpVal = 30; mapColor = '#d946ef';
            this.sfx.playMonkey();
            const banner = document.getElementById('boss-banner');
            banner.style.display = 'block';
            setTimeout(() => { banner.style.display = 'none'; }, 3500);

            if (this.assets.has('pirate')) {
                const pirate = this.assets.cloneSkinned('pirate');
                pirate.rotation.y = -Math.PI / 2;
                group.add(pirate);
                const anims = this.assets.getAnimations('pirate');
                if (anims.length > 0) {
                    mixer = new THREE.AnimationMixer(pirate);
                    const clip = anims.find(a => /walk|run/i.test(a.name)) || anims[0];
                    mixer.clipAction(clip).play();
                }
            } else {
                const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x9b1c31 }));
                body.position.y = 1.1;
                group.add(body);
            }
        } else if (type === 'tourist' || type === 'staff') {
            const keys = type === 'staff'
                ? ['waiter_a', 'maid_a']
                : ['guest_a', 'guest_b', 'kid_a', 'elder_a'];
            const key = keys[Math.floor(Math.random() * keys.length)];

            if (type === 'staff') {
                hp = 52 * scaleMult; speed = 3.3; dmg = 14; size = 0.55; dropType = Math.random() < 0.25 ? 'medkit' : 'phone'; xpVal = 5; mapColor = '#ff9f1c';
            }

            if (this.assets.has(key)) {
                const char = this.assets.cloneSkinned(key);
                group.add(char);
                const anims = this.assets.getAnimations(key);
                if (anims.length > 0) {
                    mixer = new THREE.AnimationMixer(char);
                    const clip = anims.find(a => /walk|run/i.test(a.name)) || anims[0];
                    mixer.clipAction(clip).play();
                }
            } else {
                const body = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.3, 0.35, 1.3, 8),
                    new THREE.MeshStandardMaterial({ color: 0x3b82f6 })
                );
                body.position.y = 0.65;
                group.add(body);
            }
        } else if (type === 'crab') {
            hp = 20 * scaleMult; speed = 3.2; dmg = 9; size = 0.45; dropType = 'shell'; xpVal = 2; mapColor = '#ff6b35';
            if (this.assets.has('crab')) {
                group.add(this.assets.clone('crab'));
            } else {
                const crabMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.5 });
                const shell = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.32, 0.48), crabMat);
                shell.position.y = 0.22;
                group.add(shell);
            }
        } else if (type === 'gull') {
            hp = 16 * scaleMult; speed = 7.4; dmg = 9; size = 0.48; dropType = 'gem'; xpVal = 3; mapColor = '#ffffff';
            if (this.assets.has('seagull')) {
                const sg = this.assets.cloneSkinned('seagull');
                sg.position.y = 1.45;
                sg.rotation.y = Math.PI / 2;
                group.add(sg);
                const anims = this.assets.getAnimations('seagull');
                if (anims.length > 0) {
                    mixer = new THREE.AnimationMixer(sg);
                    const action = mixer.clipAction(anims[0]);
                    action.timeScale = 1.8;
                    action.play();
                }
            } else {
                const gull = new THREE.Mesh(
                    new THREE.ConeGeometry(0.3, 0.75, 5),
                    new THREE.MeshStandardMaterial({ color: 0xf1faee, roughness: 0.6 })
                );
                gull.position.y = 1.45;
                gull.rotation.x = Math.PI / 2;
                group.add(gull);
            }
            // Ground shadow disc so fast-flying gulls are always easy to spot!
            const shadowDisc = new THREE.Mesh(
                new THREE.CircleGeometry(0.45, 12),
                new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 })
            );
            shadowDisc.rotation.x = -Math.PI / 2;
            shadowDisc.position.y = 0.03;
            group.add(shadowDisc);
        }

        group.position.set(x, 0, z);
        this.scene.add(group);

        const enemyObj = {
            type, mesh: group, mixer, hp, maxHp: hp, speed, dmg, size, dropType, xpVal, mapColor,
            flashTimer: 0, orbCd: 0, stunTimer: 0, cannonCd: 3.2,
        };
        if (type === 'boss') {
            this.activeBoss = enemyObj;
            document.getElementById('boss-hp-wrap').style.display = 'block';
        }
        this.enemies.push(enemyObj);
    }

    // ══════════════════════════════════════════════════════
    //  TROPICAL WEAPONS
    // ══════════════════════════════════════════════════════

    _createBananaMesh() {
        if (this.assets.has('banana')) {
            return this.assets.clone('banana');
        }
        const banana = new THREE.Mesh(
            new THREE.TorusGeometry(0.26, 0.08, 6, 12, Math.PI * 0.78),
            new THREE.MeshStandardMaterial({ color: 0xffe033, emissive: 0x443300, roughness: 0.4 })
        );
        banana.rotation.x = Math.PI / 2;
        return banana;
    }

    _updateWeapons(dt) {
        if (this.weapons.banana) {
            this.cooldowns.banana -= dt;
            if (this.cooldowns.banana <= 0) {
                const lv = this.weapons.banana;
                const evolved = this._isEvolved('banana');
                this.cooldowns.banana = Math.max(0.18, (0.85 - lv * 0.07) * this._cdMult());
                const count = (evolved ? 2 : 1) + Math.floor((lv - 1) / 2);
                const nearest = this._getNearestEnemies(count);
                if (nearest.length > 0) {
                    this.sfx.playThrow();
                    for (const target of nearest) {
                        const dir = new THREE.Vector3().subVectors(target.mesh.position, this.playerPos).setY(0).normalize();
                        const mesh = this._createBananaMesh();
                        if (evolved) mesh.scale.multiplyScalar(1.3);
                        this._spawnProjectile({
                            kind: 'banana', mesh,
                            pos: this.playerPos.clone().setY(0.8), dir, speed: evolved ? 22 : 17.5,
                            damage: (22 + lv * 6) * this._mightMult() * (evolved ? 1.5 : 1),
                            pierce: evolved ? 4 : (lv >= 4 ? 2 : 1), size: 0.32, life: 1.5,
                        });
                    }
                }
            }
        }

        if (this.weapons.coconut) {
            this.cooldowns.coconut -= dt;
            if (this.cooldowns.coconut <= 0 && this.enemies.length > 0) {
                const lv = this.weapons.coconut;
                const evolved = this._isEvolved('coconut');
                this.cooldowns.coconut = Math.max(0.55, (2.3 - lv * 0.18) * this._cdMult());
                const target = this._getNearestEnemies(1)[0];
                if (target) {
                    const dir = new THREE.Vector3().subVectors(target.mesh.position, this.playerPos).setY(0).normalize();
                    const coco = this.assets.has('coconut')
                        ? this.assets.clone('coconut')
                        : new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshStandardMaterial({ color: 0x5c381b, roughness: 0.85 }));
                    if (evolved) coco.scale.multiplyScalar(1.4);
                    this._spawnProjectile({
                        kind: 'coconut', mesh: coco, pos: this.playerPos.clone().setY(0.9), dir, speed: 13.5,
                        damage: (36 + lv * 10) * this._mightMult() * (evolved ? 1.6 : 1),
                        pierce: 1, explosiveRadius: (evolved ? 5.5 : 2.8) + lv * 0.3, size: 0.35, life: 1.6,
                    });
                }
            }
        }

        if (this.weapons.beachball) {
            this.cooldowns.beachball -= dt;
            if (this.cooldowns.beachball <= 0 && this.enemies.length > 0) {
                const lv = this.weapons.beachball;
                this.cooldowns.beachball = Math.max(0.75, (2.2 - lv * 0.16) * this._cdMult());
                const target = this._getNearestEnemies(1)[0];
                if (target) {
                    const dir = new THREE.Vector3().subVectors(target.mesh.position, this.playerPos).setY(0).normalize();
                    const ball = this.assets.has('beach_ball')
                        ? this.assets.clone('beach_ball')
                        : new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 12), new THREE.MeshStandardMaterial({ color: 0xff595e, emissive: 0x331111, roughness: 0.3 }));
                    this._spawnProjectile({
                        kind: 'beachball', mesh: ball, pos: this.playerPos.clone().setY(0.75), dir, speed: 14,
                        damage: (26 + lv * 7) * this._mightMult(), pierce: 3 + lv, bounce: true, size: 0.42, life: 2.6,
                    });
                }
            }
        }

        if (this.weapons.pineapple) {
            const lv = this.weapons.pineapple;
            this.orbAngle += dt * (2.8 + lv * 0.25);
            this.orbGroup.rotation.y = this.orbAngle;
            const dmg = (20 + lv * 6) * this._mightMult();

            for (const orb of this.orbGroup.children) {
                const worldPos = new THREE.Vector3();
                orb.getWorldPosition(worldPos);
                for (const e of this.enemies) {
                    if (e.orbCd > 0) continue;
                    if (Math.hypot(e.mesh.position.x - worldPos.x, e.mesh.position.z - worldPos.z) < e.size + 0.55) {
                        e.orbCd = 0.32;
                        this._damageEnemy(e, dmg, true);
                    }
                }
            }
        }

        if (this.weapons.wave) {
            const lv = this.weapons.wave;
            const radius = 2.8 + lv * 0.45;
            this.waterShield.visible = true;
            this.waterShield.scale.set(radius, 1, radius);
            this.cooldowns.wave -= dt;
            if (this.cooldowns.wave <= 0) {
                this.cooldowns.wave = Math.max(0.35, 0.85 * this._cdMult());
                this.sfx.playSplash();
                const dmg = (14 + lv * 5) * this._mightMult();
                for (const e of this.enemies) {
                    if (e.mesh.position.distanceTo(this.playerPos) <= radius + e.size) {
                        this._damageEnemy(e, dmg, true);
                    }
                }
            }
        } else {
            this.waterShield.visible = false;
        }
    }

    _rebuildPineapples() {
        this.orbGroup.clear();
        const lv = this.weapons.pineapple || 0;
        if (lv <= 0) return;
        const count = 1 + lv;
        const radius = 2.5 + Math.min(1.2, lv * 0.15);
        for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2;
            const p = new THREE.Group();
            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.46, 8), new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.6 }));
            const crown = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.28, 6), new THREE.MeshStandardMaterial({ color: 0x2a9d8f, roughness: 0.7 }));
            crown.position.y = 0.34;
            p.add(body, crown);
            p.position.set(Math.cos(a) * radius, 0.85, Math.sin(a) * radius);
            this.orbGroup.add(p);
        }
    }

    _getNearestEnemies(count) {
        return [...this.enemies]
            .sort((a, b) => a.mesh.position.distanceToSquared(this.playerPos) - b.mesh.position.distanceToSquared(this.playerPos))
            .slice(0, count);
    }

    _spawnProjectile(cfg) {
        cfg.mesh.position.copy(cfg.pos);
        this.scene.add(cfg.mesh);
        this.projectiles.push({ ...cfg, hitSet: new Set() });
    }

    _spawnEffect(pos, color, radius, duration) {
        const mesh = new THREE.Mesh(
            new THREE.CylinderGeometry(radius, radius, 0.16, 18),
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.65 })
        );
        mesh.position.set(pos.x, 0.12, pos.z);
        this.scene.add(mesh);
        this.effects.push({ mesh, timer: duration, max: duration });
    }

    _spawnBurstParticles(pos, color) {
        for (let i = 0; i < 6; i++) {
            const mesh = new THREE.Mesh(
                new THREE.BoxGeometry(0.14, 0.14, 0.14),
                new THREE.MeshBasicMaterial({ color })
            );
            mesh.position.set(pos.x, 0.6, pos.z);
            this.scene.add(mesh);
            this.particles.push({
                mesh,
                vel: new THREE.Vector3((Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 6),
                life: 0.45,
            });
        }
    }

    _damageEnemy(e, dmg, knockback = true) {
        if (e.hp <= 0) return;
        const finalDmg = Math.round(dmg);
        e.hp -= finalDmg;
        e.flashTimer = 0.1;
        this.sfx.playHit();
        this._spawnDamageNumber(e.mesh.position, finalDmg, finalDmg >= 40);

        if (knockback) {
            const kb = new THREE.Vector3().subVectors(e.mesh.position, this.playerPos).setY(0).normalize();
            e.mesh.position.addScaledVector(kb, e.type === 'boss' ? 0.08 : 0.22);
        }

        if (e.hp <= 0) {
            this.kills++;
            this._streakKills++;
            this._streakTimer = 2.0;
            if (this._streakKills >= 10 && this._streakKills % 5 === 0) {
                const sn = document.getElementById('streak-notify');
                sn.innerHTML = `<div class="streak-text">🔥 ${this._streakKills} KILL STREAK!</div>`;
            }
            this.shakeAmt = Math.max(this.shakeAmt, 0.08);
            this._spawnBurstParticles(e.mesh.position, e.type === 'crab' ? 0xe63946 : 0xffe066);
            this._spawnDrop(e.mesh.position, e.dropType, e.xpVal);
            if (e === this.activeBoss) {
                this.activeBoss = null;
                document.getElementById('boss-hp-wrap').style.display = 'none';
            }
            this.scene.remove(e.mesh);
        }
    }

    _spawnDrop(pos, dropType, xpVal) {
        let mesh;
        if (dropType === 'phone') {
            mesh = this.assets.has('phone')
                ? this.assets.clone('phone')
                : new THREE.Mesh(
                    new THREE.BoxGeometry(0.22, 0.36, 0.05),
                    new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0x38bdf8, emissiveIntensity: 0.9 })
                );
        } else if (dropType === 'chest') {
            mesh = new THREE.Mesh(
                new THREE.BoxGeometry(0.55, 0.42, 0.4),
                new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.5 })
            );
        } else if (dropType === 'medkit') {
            mesh = new THREE.Mesh(
                new THREE.SphereGeometry(0.24, 8, 8),
                new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.6 })
            );
        } else if (dropType === 'shell') {
            mesh = new THREE.Mesh(
                new THREE.ConeGeometry(0.2, 0.28, 6),
                new THREE.MeshStandardMaterial({ color: 0xffb5a7, emissive: 0xff758f, emissiveIntensity: 0.35 })
            );
        } else {
            mesh = new THREE.Mesh(
                new THREE.OctahedronGeometry(0.22, 0),
                new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffaa00, emissiveIntensity: 0.45 })
            );
        }

        mesh.position.set(pos.x, 0.4, pos.z);
        this.scene.add(mesh);
        this.drops.push({ mesh, dropType, xpVal });
    }

    _spawnDamageNumber(worldPos, amount, isCrit) {
        const v = worldPos.clone().project(this.camera);
        if (v.z > 1) return;
        const x = (v.x * 0.5 + 0.5) * window.innerWidth;
        const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
        const el = document.createElement('div');
        el.className = `dmg-num${isCrit ? ' crit' : ''}`;
        el.textContent = isCrit ? `${amount}!` : `${amount}`;
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        document.getElementById('damage-numbers').appendChild(el);
        setTimeout(() => el.remove(), 650);
    }

    // ══════════════════════════════════════════════════════
    //  LEVEL UP & LOOP
    // ══════════════════════════════════════════════════════

    _gainXP(val) {
        this.xp += val;
        if (this.xp >= this.xpToNext) {
            this.xp -= this.xpToNext;
            this.level++;
            this.xpToNext = Math.round(this.xpToNext * 1.32 + 5);
            // Level-up flash effect
            const flash = document.getElementById('levelup-flash');
            flash.classList.remove('active');
            void flash.offsetWidth;
            flash.classList.add('active');
            setTimeout(() => flash.classList.remove('active'), 500);
            this._showLevelUp();
        }
        this._updateHUD();
    }

    _showLevelUp() {
        this.state = 'levelup';
        this.sfx.playLevelUp();

        const pool = [];
        for (const [id, def] of Object.entries(WEAPON_DEFS)) {
            const cur = this.weapons[id] || 0;
            if (cur < def.maxLv) pool.push({ kind: 'weapon', id, def, cur });
        }
        for (const [id, def] of Object.entries(PASSIVE_DEFS)) {
            const cur = this.passives[id] || 0;
            if (cur < def.maxLv) pool.push({ kind: 'passive', id, def, cur });
        }

        pool.sort(() => Math.random() - 0.5);
        const choices = pool.slice(0, 3);

        const container = document.getElementById('upgrade-cards');
        container.innerHTML = '';

        choices.forEach((c, idx) => {
            const card = document.createElement('div');
            card.className = `upg-card ${c.kind}`;
            const tag = c.cur === 0 ? 'NEW!' : `LV ${c.cur} → ${c.cur + 1}`;
            card.innerHTML = `
                <span class="upg-type-pill">${c.kind === 'weapon' ? 'WEAPON' : 'PASSIVE'}</span>
                <div class="upg-icon">${c.def.icon}</div>
                <div class="upg-name">${c.def.name}</div>
                <div class="upg-tag">${tag}</div>
                <div class="upg-desc">${c.def.desc}</div>
                <span class="upg-key">PRESS [${idx + 1}]</span>
            `;
            card.addEventListener('click', () => {
                if (c.kind === 'weapon') {
                    this.weapons[c.id] = (this.weapons[c.id] || 0) + 1;
                    if (c.id === 'pineapple') this._rebuildPineapples();
                } else {
                    this.passives[c.id] = (this.passives[c.id] || 0) + 1;
                    if (c.id === 'vitality') {
                        this.maxHp += 25;
                        this.hp = Math.min(this.maxHp, this.hp + 25);
                    }
                }
                document.getElementById('levelup-modal').style.display = 'none';
                this.state = 'playing';
                this._updateHUD();
            });
            container.appendChild(card);
        });

        if (choices.length === 0) {
            this.hp = Math.min(this.maxHp, this.hp + 30);
            this.state = 'playing';
            return;
        }
        document.getElementById('levelup-modal').style.display = 'flex';
    }

    _loop() {
        requestAnimationFrame(() => this._loop());
        const dt = Math.min(this.clock.getDelta(), 0.05);

        if (this.oceanTex) {
            this.oceanTex.offset.x += dt * 0.03;
            this.oceanTex.offset.y += dt * 0.018;
        }
        if (this.foamRing) {
            const s = 1 + Math.sin(performance.now() * 0.0025) * 0.014;
            this.foamRing.scale.set(s, 1, s);
        }

        if (this.state === 'playing') {
            this._updatePlaying(dt);
            this._drawMinimap();
        }
        this.renderer.render(this.scene, this.camera);
    }

    _updatePlaying(dt) {
        this.elapsed += dt;
        if (this.hitCooldown > 0) this.hitCooldown -= dt;
        if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
        if (this._streakTimer > 0) {
            this._streakTimer -= dt;
            if (this._streakTimer <= 0) this._streakKills = 0;
        }
        if (this.feverTimer > 0) {
            this.feverTimer -= dt;
            if (this.feverTimer <= 0) document.getElementById('fever-banner').style.display = 'none';
        }
        if (this.playerMixer) this.playerMixer.update(dt);

        const move = new THREE.Vector3();
        if (this.keys['w'] || this.keys['arrowup'])    move.z -= 1;
        if (this.keys['s'] || this.keys['arrowdown'])  move.z += 1;
        if (this.keys['a'] || this.keys['arrowleft'])  move.x -= 1;
        if (this.keys['d'] || this.keys['arrowright']) move.x += 1;

        if (move.lengthSq() > 0) {
            move.normalize();
            this.lastMoveDir.copy(move);
        }

        // Trigger Banana-Peel Dash on SPACE
        if (this.keys[' '] && this.dashCooldown <= 0 && this.dashTimer <= 0) {
            this.dashTimer = 0.22;
            this.dashCooldown = 2.6;
            this.dashDir.copy(this.lastMoveDir);
            this.sfx.playDash();
            // Drop slippery Banana Peel behind!
            const peel = this._createBananaMesh();
            peel.position.set(this.playerPos.x, 0.15, this.playerPos.z);
            this.scene.add(peel);
            this.peels.push({ mesh: peel, life: 6.0 });
        }

        const isMoving = move.lengthSq() > 0 || this.dashTimer > 0;
        if (this.dashTimer > 0) {
            this.dashTimer -= dt;
            this.playerPos.addScaledVector(this.dashDir, 22 * dt);
            this.playerMesh.rotation.y = Math.atan2(this.dashDir.x, this.dashDir.z);
        } else if (move.lengthSq() > 0) {
            const spd = 6.6 * this._speedMult();
            this.playerPos.addScaledVector(move, spd * dt);
            this.playerMesh.rotation.y = Math.atan2(move.x, move.z);
            this.playerMesh.position.y = Math.abs(Math.sin(this.elapsed * 14)) * 0.14;
            if (this.playerMonkeyModel) {
                this.playerMonkeyModel.rotation.z = Math.sin(this.elapsed * 14) * 0.08;
            }
        } else {
            this.playerMesh.position.y = 0;
            if (this.playerMonkeyModel) this.playerMonkeyModel.rotation.z = 0;
        }
        this.playerPos.x = Math.max(-ISLAND_HALF + 1.2, Math.min(ISLAND_HALF - 1.2, this.playerPos.x));
        this.playerPos.z = Math.max(-ISLAND_HALF + 1.2, Math.min(ISLAND_HALF - 1.2, this.playerPos.z));

        // Interactive Island Events (Fever Charging Station / Magnet Bomb)
        this.eventTimer -= dt;
        if (this.eventTimer <= 0 && this.events.length < 3) {
            this.eventTimer = 22;
            this._spawnIslandEvent();
        }
        for (let i = this.events.length - 1; i >= 0; i--) {
            const ev = this.events[i];
            ev.mesh.rotation.y += dt * 2.5;
            if (Math.hypot(ev.mesh.position.x - this.playerPos.x, ev.mesh.position.z - this.playerPos.z) < 1.5) {
                this.scene.remove(ev.mesh);
                this.events.splice(i, 1);
                if (ev.kind === 'fever') {
                    this.feverTimer = 8.0;
                    document.getElementById('fever-banner').style.display = 'block';
                    this.sfx.playFever();
                } else if (ev.kind === 'jackpot') {
                    this.phones += 10;
                    this.hp = Math.min(this.maxHp, this.hp + 30);
                    this.sfx.playLevelUp();
                    this._gainXP(15);
                } else {
                    // Magnet Bomb: pull ALL drops on the island!
                    this.sfx.playPhone();
                    for (const d of this.drops) d.magnetized = true;
                }
            }
        }

        // Banana Peels stun enemies!
        for (let i = this.peels.length - 1; i >= 0; i--) {
            const pl = this.peels[i];
            pl.life -= dt;
            let triggered = false;
            for (const e of this.enemies) {
                if (e.hp > 0 && Math.hypot(e.mesh.position.x - pl.mesh.position.x, e.mesh.position.z - pl.mesh.position.z) < 1.1) {
                    e.stunTimer = 2.0;
                    this._damageEnemy(e, 15, true);
                    triggered = true;
                    break;
                }
            }
            if (triggered || pl.life <= 0) {
                this.scene.remove(pl.mesh);
                this.peels.splice(i, 1);
            }
        }

        if (isMoving !== this.playerMoving) {
            this.playerMoving = isMoving;
            if (this.playerMoveAction && this.playerIdleAction) {
                if (this.playerMoveAction === this.playerIdleAction) {
                    this.playerMoveAction.paused = !isMoving;
                    this.playerMoveAction.timeScale = 1.5;
                } else if (isMoving) {
                    this.playerMoveAction.reset().fadeIn(0.15).play();
                    this.playerIdleAction.fadeOut(0.15);
                } else {
                    this.playerIdleAction.reset().fadeIn(0.15).play();
                    this.playerMoveAction.fadeOut(0.15);
                }
            }
        }
        this.playerMesh.position.x = this.playerPos.x;
        this.playerMesh.position.z = this.playerPos.z;

        // Anti-AFK: If monkey camps in one spot > 3.5s, drop a warning cannonball & spawn flankers!
        if (this.playerPos.distanceTo(this.campAnchor) < 2.8) {
            this.campTimer += dt;
            if (this.campTimer >= 3.5) {
                this.campTimer = 1.5;
                this._fireCannonball(
                    new THREE.Vector3(this.playerPos.x + 12, 8, this.playerPos.z + 12),
                    this.playerPos
                );
                this._spawnEnemy('gull');
                this._spawnEnemy('staff');
            }
        } else {
            this.campAnchor.copy(this.playerPos);
            this.campTimer = 0;
        }

        const spawnInterval = Math.max(0.11, 0.55 - this.elapsed * 0.004);
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0 && this.enemies.length < 200) {
            this.spawnTimer = spawnInterval;
            const batch = this.elapsed > 35 ? 3 : (this.elapsed > 15 ? 2 : 1);
            for (let b = 0; b < batch; b++) {
                const r = Math.random();
                let type = 'tourist';
                if (r < 0.16) type = 'crab';
                else if (this.elapsed > 12 && r < 0.30) type = 'gull';
                else if (this.elapsed > 20 && r > 0.76) type = 'staff';
                this._spawnEnemy(type);
            }
        }
        if (this.elapsed >= this.nextBossTime) {
            this.nextBossTime += 45;
            this._spawnEnemy('boss');
        }

        this._updateWeapons(dt);

        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            p.life -= dt;
            p.mesh.position.addScaledVector(p.dir, p.speed * dt);
            if (p.kind === 'banana') p.mesh.rotation.z += dt * 14;
            if (p.kind === 'beachball') p.mesh.rotation.x += dt * 10;

            let remove = p.life <= 0;

            for (const e of this.enemies) {
                if (e.hp <= 0 || p.hitSet.has(e)) continue;
                if (Math.hypot(e.mesh.position.x - p.mesh.position.x, e.mesh.position.z - p.mesh.position.z) < e.size + p.size) {
                    p.hitSet.add(e);
                    if (p.explosiveRadius) {
                        this.sfx.playCoconut();
                        this._spawnEffect(p.mesh.position, 0xff9f1c, p.explosiveRadius, 0.28);
                        for (const ae of this.enemies) {
                            if (ae.mesh.position.distanceTo(p.mesh.position) <= p.explosiveRadius) {
                                this._damageEnemy(ae, p.damage, true);
                            }
                        }
                        remove = true;
                        break;
                    } else {
                        this._damageEnemy(e, p.damage, true);
                        p.pierce--;
                        if (p.pierce <= 0) {
                            remove = true;
                            break;
                        } else if (p.bounce) {
                            this.sfx.playBoing();
                            const next = this.enemies.find(ne => ne.hp > 0 && !p.hitSet.has(ne));
                            if (next) p.dir.subVectors(next.mesh.position, p.mesh.position).setY(0).normalize();
                        }
                    }
                }
            }

            if (remove) {
                this.scene.remove(p.mesh);
                this.projectiles.splice(i, 1);
            }
        }

        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (e.hp <= 0) {
                this.enemies.splice(i, 1);
                continue;
            }
            if (e.mixer) e.mixer.update(dt * 1.35);
            if (e.orbCd > 0) e.orbCd -= dt;
            if (e.stunTimer > 0) {
                e.stunTimer -= dt;
                e.mesh.rotation.y += dt * 10;
                continue;
            }

            // Pirate Boss Cannonball Attack
            if (e.type === 'boss') {
                e.cannonCd -= dt;
                if (e.cannonCd <= 0) {
                    e.cannonCd = 3.2;
                    this._fireCannonball(e.mesh.position, this.playerPos);
                }
            }

            const dir = new THREE.Vector3().subVectors(this.playerPos, e.mesh.position).setY(0);
            const dist = dir.length();
            if (dist > 0.01) {
                dir.normalize();
                e.mesh.position.addScaledVector(dir, e.speed * dt);
                e.mesh.rotation.y = Math.atan2(dir.x, dir.z);
                if (e.type === 'gull') {
                    e.mesh.position.y = Math.sin(this.elapsed * 11 + i) * 0.25;
                    e.mesh.rotation.z = Math.sin(this.elapsed * 9 + i) * 0.18;
                } else if (e.type === 'boss' && !e.mixer) {
                    e.mesh.position.y = Math.abs(Math.sin(this.elapsed * 7)) * 0.18;
                    e.mesh.rotation.z = Math.sin(this.elapsed * 7) * 0.08;
                } else if (e.type === 'crab') {
                    e.mesh.rotation.z = Math.sin(this.elapsed * 16 + i) * 0.1;
                }
            }

            if (dist < e.size + 0.45 && this.hitCooldown <= 0 && this.dashTimer <= 0) {
                this.hitCooldown = 0.45;
                this.hp = Math.max(0, this.hp - e.dmg);
                this.shakeAmt = 0.3;
                this.sfx.playPlayerHit();
                const vig = document.getElementById('hit-vignette');
                vig.classList.add('active');
                setTimeout(() => vig.classList.remove('active'), 180);

                if (this.hp <= 0) {
                    this._gameOver();
                    return;
                }
            }
        }

        const magR = this._magnetRadius();
        for (let i = this.drops.length - 1; i >= 0; i--) {
            const d = this.drops[i];
            d.mesh.rotation.y += dt * 3;
            const dist = Math.hypot(d.mesh.position.x - this.playerPos.x, d.mesh.position.z - this.playerPos.z);
            if (dist < magR || d.magnetized) {
                const pull = new THREE.Vector3().subVectors(this.playerPos, d.mesh.position).setY(0).normalize();
                d.mesh.position.addScaledVector(pull, (d.magnetized ? 26 : 15) * dt);
            }
            if (dist < 0.85) {
                this.scene.remove(d.mesh);
                this.drops.splice(i, 1);

                if (d.dropType === 'phone') {
                    this.phones++;
                    this.sfx.playPhone();
                } else if (d.dropType === 'medkit') {
                    this.hp = Math.min(this.maxHp, this.hp + 20);
                    this.sfx.playGem();
                } else if (d.dropType === 'chest') {
                    this.phones += 3;
                    this.hp = Math.min(this.maxHp, this.hp + 30);
                    this.sfx.playLevelUp();
                } else {
                    this.sfx.playGem();
                }
                this._gainXP(d.xpVal);
            }
        }

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const pt = this.particles[i];
            pt.life -= dt;
            pt.vel.y -= 16 * dt;
            pt.mesh.position.addScaledVector(pt.vel, dt);
            if (pt.life <= 0) {
                this.scene.remove(pt.mesh);
                this.particles.splice(i, 1);
            }
        }
        for (let i = this.effects.length - 1; i >= 0; i--) {
            const fx = this.effects[i];
            fx.timer -= dt;
            fx.mesh.material.opacity = Math.max(0, (fx.timer / fx.max) * 0.65);
            if (fx.timer <= 0) {
                this.scene.remove(fx.mesh);
                this.effects.splice(i, 1);
            }
        }

        // Update Pirate Cannonballs
        for (let i = this.cannonballs.length - 1; i >= 0; i--) {
            const cb = this.cannonballs[i];
            cb.t += dt / cb.dur;
            const p = Math.min(1, cb.t);
            cb.mesh.position.lerpVectors(cb.start, cb.target, p);
            cb.mesh.position.y = 0.4 + Math.sin(p * Math.PI) * 5.5;
            if (p >= 1) {
                this.sfx.playCoconut();
                this._spawnEffect(cb.target, 0xff4444, 2.2, 0.25);
                if (this.playerPos.distanceTo(cb.target) < 2.2 && this.dashTimer <= 0) {
                    this.hp = Math.max(0, this.hp - 22);
                    this.shakeAmt = 0.35;
                    this.sfx.playPlayerHit();
                    if (this.hp <= 0) { this._gameOver(); return; }
                }
                this.scene.remove(cb.mesh);
                this.scene.remove(cb.ring);
                this.cannonballs.splice(i, 1);
            }
        }

        const sx = (Math.random() - 0.5) * this.shakeAmt;
        const sz = (Math.random() - 0.5) * this.shakeAmt;
        this.shakeAmt *= Math.exp(-10 * dt);
        this.camera.position.set(
            this.playerPos.x + this.cameraOffset.x + sx,
            this.cameraOffset.y,
            this.playerPos.z + this.cameraOffset.z + sz
        );
        this.camera.lookAt(this.playerPos.x, 0, this.playerPos.z);

        this._updateHUD();
    }

    _drawMinimap() {
        const ctx = this.minimapCtx;
        const size = 144;
        const pad = 12;
        const mapSpan = size - pad * 2;
        const toMap = (wx, wz) => [
            pad + ((wx + ISLAND_HALF) / (ISLAND_HALF * 2)) * mapSpan,
            pad + ((wz + ISLAND_HALF) / (ISLAND_HALF * 2)) * mapSpan,
        ];

        ctx.fillStyle = '#1496b8';
        ctx.fillRect(0, 0, size, size);

        ctx.fillStyle = '#dcb97c';
        ctx.fillRect(pad, pad, mapSpan, mapSpan);

        ctx.fillStyle = '#5ca33e';
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, (24 / (ISLAND_HALF * 2)) * mapSpan, 0, Math.PI * 2);
        ctx.fill();

        for (const d of this.drops) {
            if (d.dropType !== 'phone' && d.dropType !== 'chest') continue;
            const [mx, my] = toMap(d.mesh.position.x, d.mesh.position.z);
            ctx.fillStyle = d.dropType === 'chest' ? '#ffd147' : '#38bdf8';
            ctx.fillRect(mx - 1.5, my - 1.5, 3, 3);
        }

        for (const e of this.enemies) {
            const [mx, my] = toMap(e.mesh.position.x, e.mesh.position.z);
            ctx.fillStyle = e.mapColor;
            ctx.beginPath();
            ctx.arc(mx, my, e.type === 'boss' ? 4 : 2, 0, Math.PI * 2);
            ctx.fill();
        }

        // Island Events (Gold/Cyan Stars on Minimap)
        for (const ev of this.events) {
            const [mx, my] = toMap(ev.mesh.position.x, ev.mesh.position.z);
            ctx.fillStyle = ev.kind === 'fever' ? '#ffd147' : '#22d3ee';
            ctx.fillRect(mx - 3, my - 3, 6, 6);
        }

        const [px, py] = toMap(this.playerPos.x, this.playerPos.z);
        ctx.fillStyle = '#ffe066';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    _updateHUD() {
        const mins = String(Math.floor(this.elapsed / 60)).padStart(2, '0');
        const secs = String(Math.floor(this.elapsed % 60)).padStart(2, '0');
        const wave = 1 + Math.floor(this.elapsed / 30);

        document.getElementById('wave-badge').textContent = `WAVE ${wave}`;
        document.getElementById('timer').textContent = `${mins}:${secs}`;
        document.getElementById('phone-counter').textContent = this.phones;
        document.getElementById('kill-counter').textContent = this.kills;
        document.getElementById('level-badge').textContent = this.level;
        document.getElementById('xp-fill').style.width = `${(this.xp / this.xpToNext) * 100}%`;

        // HP bar color transitions
        const hpPct = this.hp / this.maxHp;
        const hpFill = document.getElementById('hp-fill');
        hpFill.style.width = `${hpPct * 100}%`;
        hpFill.classList.toggle('low', hpPct <= 0.25);
        hpFill.classList.toggle('medium', hpPct > 0.25 && hpPct <= 0.55);
        document.getElementById('hp-text').textContent = `${Math.ceil(this.hp)} / ${this.maxHp}`;

        // Stat pill bump animations
        if (this.kills !== this._lastKills) {
            const kp = document.querySelector('.stat-pill.kill');
            kp.classList.remove('bump');
            void kp.offsetWidth;
            kp.classList.add('bump');
            this._lastKills = this.kills;
        }
        if (this.phones !== this._lastPhones) {
            const pp = document.querySelector('.stat-pill.phone');
            pp.classList.remove('bump');
            void pp.offsetWidth;
            pp.classList.add('bump');
            this._lastPhones = this.phones;
        }

        // Dash Bar & Boss HP Bar
        const dashRatio = Math.max(0, 1 - this.dashCooldown / 2.6);
        document.getElementById('dash-fill').style.width = `${dashRatio * 100}%`;
        document.getElementById('dash-label').textContent = dashRatio >= 1 ? '[SPACE] BANANA DASH READY' : 'DASH RECHARGING...';

        if (this.activeBoss && this.activeBoss.hp > 0) {
            document.getElementById('boss-hp-fill').style.width = `${(this.activeBoss.hp / this.activeBoss.maxHp) * 100}%`;
        }

        // Render compact square icon dock for Weapons & Passives
        const wSlots = document.getElementById('weapon-slots');
        wSlots.innerHTML = '';
        for (const [id, lv] of Object.entries(this.weapons)) {
            const def = WEAPON_DEFS[id];
            const evo = this._isEvolved(id);
            const tile = document.createElement('div');
            tile.className = `dock-tile${evo ? ' evolved' : ''}`;
            tile.title = `${def.name} Lv${lv}${evo ? ' (EVOLVED!)' : ''}`;
            tile.innerHTML = `${def.icon}<span class="dock-lv">${evo ? 'MAX' : lv}</span>`;
            wSlots.appendChild(tile);
        }

        const pSlots = document.getElementById('passive-slots');
        pSlots.innerHTML = '';
        for (const [id, lv] of Object.entries(this.passives)) {
            const def = PASSIVE_DEFS[id];
            const tile = document.createElement('div');
            tile.className = 'dock-tile passive';
            tile.title = `${def.name} Lv${lv}`;
            tile.innerHTML = `${def.icon}<span class="dock-lv">${lv}</span>`;
            pSlots.appendChild(tile);
        }
    }

    _spawnIslandEvent() {
        const r = Math.random();
        const kind = r < 0.4 ? 'fever' : (r < 0.75 ? 'magnet' : 'jackpot');
        const x = (Math.random() - 0.5) * (ISLAND_HALF * 2 - 20);
        const z = (Math.random() - 0.5) * (ISLAND_HALF * 2 - 20);
        const color = kind === 'fever' ? 0xffca3a : (kind === 'magnet' ? 0x22d3ee : 0x4ade80);
        const mesh = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.7, 0),
            new THREE.MeshStandardMaterial({
                color,
                emissive: color,
                emissiveIntensity: 0.85,
            })
        );
        mesh.position.set(x, 1.0, z);
        this.scene.add(mesh);
        this.events.push({ kind, mesh });
    }

    _fireCannonball(fromPos, targetPos) {
        const start = fromPos.clone().setY(1.8);
        const target = targetPos.clone().setY(0.1);
        const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(0.35, 10, 10),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.8 })
        );
        mesh.position.copy(start);
        const ring = new THREE.Mesh(
            new THREE.RingGeometry(1.9, 2.2, 24),
            new THREE.MeshBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(target.x, 0.06, target.z);
        this.scene.add(mesh, ring);
        this.cannonballs.push({ mesh, ring, start, target, t: 0, dur: 1.15 });
    }

    _gameOver() {
        this.state = 'gameover';
        const mins = String(Math.floor(this.elapsed / 60)).padStart(2, '0');
        const secs = String(Math.floor(this.elapsed % 60)).padStart(2, '0');
        const wave = 1 + Math.floor(this.elapsed / 30);
        document.getElementById('run-stats').innerHTML = `
            <div class="stat-row">
                <span class="stat-row-icon">⏱️</span>
                <span class="stat-row-label">Time Survived</span>
                <span class="stat-row-value">${mins}:${secs}</span>
            </div>
            <div class="stat-row">
                <span class="stat-row-icon">🌊</span>
                <span class="stat-row-label">Wave Reached</span>
                <span class="stat-row-value">${wave}</span>
            </div>
            <div class="stat-row">
                <span class="stat-row-icon">📱</span>
                <span class="stat-row-label">Phones Stolen</span>
                <span class="stat-row-value">${this.phones}</span>
            </div>
            <div class="stat-row">
                <span class="stat-row-icon">⭐</span>
                <span class="stat-row-label">Level Reached</span>
                <span class="stat-row-value">${this.level}</span>
            </div>
            <div class="stat-row">
                <span class="stat-row-icon">💥</span>
                <span class="stat-row-label">Beach Crowd Defeated</span>
                <span class="stat-row-value">${this.kills}</span>
            </div>
        `;
        document.getElementById('gameover-screen').style.display = 'flex';
    }
}

new MonkeyBusinessGame();
