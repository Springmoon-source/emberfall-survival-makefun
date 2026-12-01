// Emberfall: tuning for a 2D top-down survival game. One day lasts DAY_LEN seconds:
// a long bright day to gather, a short dusk to get home, a dark night when the wolves come.
// Survive WIN_NIGHTS nights and dawn breaks on the last day.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 1800;
export const WORLD_H = 1300;
export const STEP = 1 / 60;
export const DAY_LEN = 150;
export const DAY_END = 90;
export const DUSK_END = 110;
export const WIN_NIGHTS = 5;
export const BEST_KEY = 'emberfall-best';

export const PLAYER_SPEED = 172;
export const PLAYER_R = 16;
export const SWING_TIME = 0.34;
export const SWING_RANGE = 72;
export const SWING_ARC = 1.15;

export const WOLF_HP = 100;
export const WOLF_SPEED = 98;
export const WOLF_DMG = 9;
export const WOLF_ATTACK_CD = 1.1;
export const WOLF_ATTACK_RANGE = 36;

// What each craft costs and what it does. Keys 1-4 place them in front of the player.
export const RECIPES = [
  { key: 1, kind: 'fire', name: 'Campfire', icon: '🔥', wood: 5, stone: 3, desc: 'Light, warmth, cooks meat' },
  { key: 2, kind: 'torch', name: 'Torch', icon: '🕯️', wood: 2, stone: 0, desc: 'A small light that burns out' },
  { key: 3, kind: 'wall', name: 'Wall', icon: '🧱', wood: 4, stone: 0, desc: 'Blocks the wolves' },
  { key: 4, kind: 'spike', name: 'Spikes', icon: '⚠️', wood: 3, stone: 2, desc: 'Hurts wolves that step on it' },
];

export const FIRE_LIGHT_R = 230;
export const FIRE_KEEP_R = 185;
export const TORCH_LIGHT_R = 140;
export const TORCH_FUEL = 75;
export const WALL_HP = 70;
export const SPIKE_USES = 3;
export const SPIKE_DMG = 22;

export const HUNGER_DRAIN = 0.62;
export const WARMTH_NIGHT_DRAIN = 2.1;
export const WARMTH_RAIN_EXTRA = 1.2;
export const WARMTH_FIRE_REGEN = 7;
export const HP_REGEN = 1.6;
export const HP_STARVE = 2.2;
export const HP_FREEZE = 2.4;
