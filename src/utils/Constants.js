// ===== PLAYER CONSTANTS =====
export const PLAYER = {
    HEIGHT: 1.7,
    WALK_SPEED: 4.2,
    SPRINT_SPEED: 7.2,
    CROUCH_SPEED: 2.1,
    CROUCH_HEIGHT: 1.0,
    JUMP_FORCE: 5.0,
    GRAVITY: -18.0,
    MOUSE_SENSITIVITY: 0.002,
    COLLISION_RADIUS: 0.38,
    INTERACTION_DISTANCE: 3.4,
    HEAD_BOB_SPEED: 8.5,
    HEAD_BOB_AMOUNT: 0.032,
    MAX_HEALTH: 100,
};

// ===== WORLD CONSTANTS =====
export const WORLD = {
    ROAD_WIDTH: 8,
    ROAD_LENGTH: 200,
    FOREST_DEPTH: 70,
    TREE_COUNT: 600,
    BUSH_COUNT: 60,
    FOG_DENSITY: 0.022,
    GROUND_SIZE: 360,
    VILLAGE_CENTER: { x: 46, z: 105 },
};

// ===== GAME STATE CONSTANTS =====
export const GAME_STATES = {
    MAIN_MENU: 'main_menu',
    LOADING: 'loading',
    DRIVING: 'driving',
    EXPLORATION: 'exploration',
    VILLAGE: 'village',
    STEALTH: 'stealth',
    COMBAT: 'combat',
    MINIGAME: 'minigame',
    CHASE: 'chase',
    REPAIR: 'repair',
    CUTSCENE: 'cutscene',
    ENDING: 'ending',
    GAMEOVER: 'gameover',
    PAUSED: 'paused',
};

// ===== REQUIRED CAR COMPONENTS =====
export const CAR_PARTS = [
    { id: 'engine_oil',     name: 'Engine Oil',     icon: '🛢️', desc: 'A dusty can of 10W-30 motor oil. Essential to keep the seized engine running.' },
    { id: 'coolant',        name: 'Coolant',        icon: '🧪', desc: 'A jug of green antifreeze coolant. The radiator was bone dry.' },
    { id: 'car_battery',    name: 'Car Battery',    icon: '🔋', desc: 'A heavy 12V lead-acid battery. Still holds a strong charge.' },
    { id: 'spark_plugs',    name: 'Spark Plugs',    icon: '⚡', desc: 'A set of clean spark plugs. Mine were fouled and cracked.' },
    { id: 'radiator_hose',  name: 'Radiator Hose',  icon: '🔧', desc: 'A reinforced rubber coolant hose to replace the burst one.' },
];

// ===== WEAPON DEFINITIONS =====
export const WEAPONS = {
    stick: {
        id: 'stick',
        name: 'Wooden Stick',
        icon: '🪵',
        damage: 28,
        maxDurability: 7,
        range: 2.3,
        cooldown: 0.55,
        noise: 0.4,
        desc: 'A sturdy fallen branch. Breaks easily, but better than bare hands.',
    },
    rod: {
        id: 'rod',
        name: 'Metal Rod',
        icon: '🔩',
        damage: 45,
        maxDurability: 14,
        range: 2.7,
        cooldown: 0.65,
        noise: 0.55,
        desc: 'A heavy iron crowbar/rod. Solid reach and stopping power.',
    },
    pistol: {
        id: 'pistol',
        name: 'Old Pistol',
        icon: '🔫',
        damage: 60, // 2 hits eliminate standard 100 HP villager
        maxClip: 6,
        range: 45,
        cooldown: 0.45,
        noise: 1.0,
        desc: 'A weathered 9mm pistol. Loud — gunfire will alert nearby villagers.',
    },
};

// ===== COLORS =====
export const COLORS = {
    SKY: 0x03050a,
    FOG: 0x04070e,
    MOONLIGHT: 0x4b6ea8,
    GROUND: 0x131c0c,
    ROAD: 0x1b1d22,
    TRUNK: 0x3d2817,
    CANOPY_DARK: 0x0b1c08,
    CANOPY_DARKER: 0x081606,
    HEADLIGHT: 0xfff2d8,
};
