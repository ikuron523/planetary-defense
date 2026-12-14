export const GAME_SIZE = 960;
export const CENTER_X = GAME_SIZE / 2;
export const CENTER_Y = GAME_SIZE / 2;
export const PLAYFIELD_RADIUS = GAME_SIZE / 2;

export const EARTH_RADIUS = 46;
export const EARTH_MAX_HP = 100;
export const EARTH_ROTATION_SPEED = 0.055; // revolutions per second (~18s per full rotation)

export const EARTH_SHOT_INITIAL_AMMO = 3;
export const EARTH_SHOT_ANNIHILATIONS_PER_BONUS = 10;
export const EARTH_SHOT_WAVE_SPEED = 720; // px/s
export const EARTH_SHOT_COOLDOWN = 0.9; // seconds (prevents accidental double-fire)

const DEG_TO_RAD = Math.PI / 180;

export const SHIP_ORBIT_RADIUS = 100;
export const SHIP_ORBIT_SPEED = 2.5; // rad/s

export const KNOCK_CHARGE_TIME = 0.85; // seconds to reach 100% charge
export const KNOCK_FULL_CHARGE_THRESHOLD = 0.95; // charge ratio required to stop a giant meteor
export const KNOCK_COOLDOWN = 0.55; // seconds after firing
export const KNOCK_MIN_SPEED = 420;
export const KNOCK_MAX_SPEED = 680;
export const KNOCK_MIN_IMPULSE = 140;
export const KNOCK_MAX_IMPULSE = 420;
export const KNOCK_MIN_ARC_RADIUS = 34;
export const KNOCK_MAX_ARC_RADIUS = 50;
export const KNOCK_ARC_HALF_ANGLE = 54 * DEG_TO_RAD;
export const KNOCK_ARC_THICKNESS = 14;
export const KNOCK_LIFETIME = 1.35; // seconds

export type MeteorSize = 1 | 2 | 3 | 4 | 5;

export interface MeteorSpec {
  radius: number;
  mass: number;
  color: number;
  strokeColor: number;
  baseScore: number;
}

export const GIANT_METEOR_SIZE: MeteorSize = 5;

export const METEOR_SPECS: Record<MeteorSize, MeteorSpec> = {
  1: { radius: 10, mass: 1, color: 0x9aa7b8, strokeColor: 0xd0dce8, baseScore: 30 },
  2: { radius: 18, mass: 3, color: 0x8b7e74, strokeColor: 0xc9b9ad, baseScore: 70 },
  3: { radius: 28, mass: 8, color: 0x7c6354, strokeColor: 0xc49c85, baseScore: 140 },
  4: { radius: 40, mass: 18, color: 0x6b473a, strokeColor: 0xc98268, baseScore: 260 },
  5: { radius: 54, mass: 36, color: 0x5c2c2c, strokeColor: 0xe36a6a, baseScore: 450 },
};

// Spawn speed range (px/s) per meteor size
export const METEOR_SPEED_TABLE: Record<MeteorSize, { min: number; max: number }> = {
  1: { min: 57, max: 118 },
  2: { min: 50, max: 105 },
  3: { min: 43, max: 91 },
  4: { min: 37, max: 77 },
  5: { min: 40, max: 56 },
};

// Relative speed thresholds (px/s) for meteor-to-meteor collisions
export const SAME_SIZE_ANNIHILATE_SPEED = 160;
export const DIFF_SIZE_HIGH_SPEED = 205;
export const DIFF_SIZE_MED_SPEED = 105;

export const SPAWN_GRACE_TIME = 0.18; // seconds newly created fragments ignore re-collision
export const SPAWN_INITIAL_INTERVAL = 2.4; // seconds
export const SPAWN_MIN_INTERVAL = 0.85; // seconds
export const SPAWN_RADIUS = PLAYFIELD_RADIUS + 42;
export const DESPAWN_RADIUS = PLAYFIELD_RADIUS + 95;
