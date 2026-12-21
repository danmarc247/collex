/**
 * Every number of the simulation core in one place. Times are in steps (60 per second), distances in
 * metres, angles in radians unless the name says otherwise.
 */

import type { EnemyKind, WeaponClass } from '../shared';

const DEG = Math.PI / 180;

export const PLAYER = {
  radius: 0.4,
  baseHp: 100,
  /** Maximum health gained per character level above 1. */
  levelHp: 12,
  baseEnergy: 100,
  /** Top speed in m/s before moveSpeedPct. */
  speed: 7.8,
  /** Steps to reach top speed from rest and to stop from top speed (crisp ARPG responsiveness). */
  accelSteps: 2,
  decelSteps: 2,
  /** Turn rate in rad/s. */
  turnRate: 42,
  /** Move speed factor while an attack winds up or strikes, and while it recovers. */
  attackMoveFactor: 0.3,
  recoverMoveFactor: 0.85,
  /** Click-to-move arrival radius (prevents foot micro-jitter). */
  arriveRadius: 0.45,
  /** Distance between footfall events. */
  stride: 0.95,
  energyRegenPerSecond: 16,
  energyPerKill: 10,
  /** Steps after an attack ends in which holding attack continues the combo chain. */
  comboWindow: 24,
  /** Base crit chance in percent, before critPct. */
  baseCritPct: 12,
  critMult: 1.75,
  /** Player armour: damage * 100 / (100 + armor). */
  armorScale: 100,
  /** Hits taking at least this share of max hp put the player into the 'hit' state. */
  hitStateShare: 0.15,
  hitStateSteps: 10,
  stationRange: 3.5,
} as const;

export const DODGE = {
  steps: 15,
  distance: 7.8,
  iframes: 12,
  cost: 20,
  cooldown: 22,
  /** cardboard_decoy relic: decoy lifetime and the range in which it draws aggro. */
  decoySteps: 120,
  decoyAggroRange: 8,
} as const;

export const STIM = { healShare: 0.45, steps: 60, minAfterHub: 2 } as const;

export interface WeaponStats {
  /** Per combo index 0..2. */
  windup: readonly [number, number, number];
  active: readonly [number, number, number];
  recover: readonly [number, number, number];
  /** Full width of the hit arc in radians (2 PI = all around). */
  arc: readonly [number, number, number];
  range: readonly [number, number, number];
  mult: readonly [number, number, number];
  /** Flat weapon damage used when the sheet has none (no weapon equipped). */
  baseDamage: number;
  /** Knockback impulse in metres applied over a few steps. */
  knockback: number;
  /** Stagger built per hit before staggerPct. */
  stagger: number;
  /** Ranged classes: projectiles per shot, cone width, speed m/s, life in steps, damage share each. */
  projectile: null | {
    kind: 'pellet' | 'round';
    count: number;
    spread: number;
    speed: number;
    ttl: number;
    radius: number;
    pierce: number;
    share: number;
  };
  /** Batons: Static Debt gained per hit. */
  staticPerHit: number;
}

const BATON: WeaponStats = {
  windup: [5, 5, 6],
  active: [3, 3, 3],
  recover: [6, 6, 9],
  arc: [100 * DEG, 100 * DEG, 120 * DEG],
  range: [1.9, 1.9, 2.0],
  mult: [1, 1, 1.3],
  baseDamage: 7,
  knockback: 0.35,
  stagger: 18,
  projectile: null,
  staticPerHit: 12,
};

export const WEAPONS: Record<WeaponClass, WeaponStats> = {
  halberd: {
    windup: [12, 12, 14],
    active: [4, 4, 6],
    recover: [14, 14, 18],
    arc: [150 * DEG, 150 * DEG, Math.PI * 2],
    range: [3.0, 3.0, 3.2],
    mult: [1, 1.1, 1.5],
    baseDamage: 14,
    knockback: 1.1,
    stagger: 24,
    projectile: null,
    staticPerHit: 0,
  },
  baton: BATON,
  shotgun: {
    windup: [4, 4, 4],
    active: [1, 1, 1],
    recover: [26, 26, 26],
    arc: [34 * DEG, 34 * DEG, 34 * DEG],
    range: [8, 8, 8],
    mult: [1, 1, 1],
    baseDamage: 10,
    knockback: 2.6,
    stagger: 10,
    projectile: {
      kind: 'pellet',
      count: 9,
      spread: 34 * DEG,
      speed: 30,
      ttl: 16,
      radius: 0.15,
      pierce: 0,
      share: 0.35,
    },
    staticPerHit: 0,
  },
  rifle: {
    windup: [8, 8, 8],
    active: [1, 1, 1],
    recover: [18, 18, 18],
    arc: [0, 0, 0],
    range: [30, 30, 30],
    mult: [1, 1, 1],
    baseDamage: 16,
    knockback: 0.6,
    stagger: 30,
    projectile: {
      kind: 'round',
      count: 1,
      spread: 0,
      speed: 60,
      ttl: 30,
      radius: 0.2,
      pierce: 1,
      share: 2.2,
    },
    staticPerHit: 0,
  },
  /** Treated as a baton for now. */
  proptool: BATON,
};

/** Unarmed: a weak baton. */
export const UNARMED_DAMAGE_SHARE = 0.5;

export const STATIC_DEBT = { max: 100, radius: 3.5, damageMult: 3, stagger: 100 } as const;

export const RIFLE_STILL = { fullSteps: 240, maxMult: 2.5 } as const;

/** Chromatic Shearing lens: extra delayed hits per strike. */
export const SHEARING = { hits: 3, share: 0.4, gap: 9 } as const;

export type EnemyAttackShape = 'arc' | 'lunge' | 'slam' | 'canister' | 'zap' | 'boss';

export interface EnemyStats {
  hp: number;
  damage: number;
  armor: number;
  /** Chase speed m/s. */
  speed: number;
  radius: number;
  /** Share of the velocity difference closed per step (1 = instant). */
  accel: number;
  /** Distance to the player at which the attack starts. */
  engage: number;
  shape: EnemyAttackShape;
  windup: number;
  active: number;
  recover: number;
  /** Steps between the end of one attack and the next. */
  cooldown: number;
  /** Strike reach (arc range, slam radius, lunge length, projectile range). */
  reach: number;
  /** Full arc width in radians for arc attacks. */
  arc: number;
  /** Knockback on the player in metres. */
  knockback: number;
  /** Divides stagger build-up. */
  staggerResist: number;
  flying: boolean;
  /** Ranged kinds keep this distance band. 0 = melee. */
  keepMin: number;
  keepMax: number;
}

export const ENEMY_STATS: Record<EnemyKind, EnemyStats> = {
  standin: {
    hp: 22,
    damage: 8,
    armor: 0,
    speed: 3.2,
    radius: 0.4,
    accel: 0.25,
    engage: 1.4,
    shape: 'arc',
    windup: 20,
    active: 3,
    recover: 18,
    cooldown: 40,
    reach: 1.6,
    arc: 90 * DEG,
    knockback: 0.3,
    staggerResist: 1,
    flying: false,
    keepMin: 0,
    keepMax: 0,
  },
  runner: {
    hp: 14,
    damage: 9,
    armor: 0,
    speed: 5.4,
    radius: 0.35,
    accel: 0.3,
    engage: 3.2,
    shape: 'lunge',
    windup: 18,
    active: 8,
    recover: 24,
    cooldown: 50,
    reach: 3.6,
    arc: 30 * DEG,
    knockback: 0.5,
    staggerResist: 0.8,
    flying: false,
    keepMin: 0,
    keepMax: 0,
  },
  enforcer: {
    hp: 110,
    damage: 26,
    armor: 4,
    speed: 2.2,
    radius: 0.6,
    accel: 0.15,
    engage: 2.6,
    shape: 'slam',
    windup: 36,
    active: 3,
    recover: 30,
    cooldown: 60,
    reach: 2.6,
    arc: Math.PI * 2,
    knockback: 3,
    staggerResist: 3,
    flying: false,
    keepMin: 0,
    keepMax: 0,
  },
  heretic: {
    hp: 30,
    damage: 10,
    armor: 0,
    speed: 3.0,
    radius: 0.4,
    accel: 0.2,
    engage: 12,
    shape: 'canister',
    windup: 24,
    active: 1,
    recover: 30,
    cooldown: 90,
    reach: 2,
    arc: Math.PI * 2,
    knockback: 0.4,
    staggerResist: 1,
    flying: false,
    keepMin: 7,
    keepMax: 10,
  },
  drone: {
    hp: 10,
    damage: 6,
    armor: 0,
    speed: 4.2,
    radius: 0.35,
    accel: 0.2,
    engage: 9,
    shape: 'zap',
    windup: 18,
    active: 1,
    recover: 20,
    cooldown: 70,
    reach: 9,
    arc: 8 * DEG,
    knockback: 0.2,
    staggerResist: 0.6,
    flying: true,
    keepMin: 5,
    keepMax: 7,
  },
  understudy: {
    hp: 1400,
    damage: 30,
    armor: 6,
    speed: 2.6,
    radius: 1.1,
    accel: 0.12,
    engage: 3.6,
    shape: 'boss',
    windup: 40,
    active: 4,
    recover: 40,
    cooldown: 50,
    reach: 4,
    arc: 200 * DEG,
    knockback: 2.5,
    staggerResist: 8,
    flying: false,
    keepMin: 0,
    keepMax: 0,
  },
};

/** The understudy's attack cycle: 0 wide sweep, 1 triple slam line, 2 summon. */
export const BOSS_ATTACKS = [
  { name: 'sweep', windup: 40, active: 4, recover: 40 },
  { name: 'slam', windup: 34, active: 21, recover: 36 },
  { name: 'summon', windup: 50, active: 1, recover: 30 },
] as const;

/**
 * Crowd yield (enemy steering, systems/tactics.ts): a chasing enemy does not walk into an awake
 * neighbour it touches; it slides around it or holds, so packs wrap around the target instead of
 * stacking (spec gameplay-rulebook, enemies, "No stacking").
 */
export const CROWD = {
  /** Neighbours count as touching within the sum of the two radii plus this gap, metres. */
  contactGap: 0.08,
  /** After sliding, still heading into a touching neighbour faster than this share of full speed: hold. */
  blockedDot: 0.4,
  /** Hold when the slide left is shorter than this share of the wanted speed. */
  minSlide: 0.1,
} as const;

export const ENEMY = {
  /** hp and damage grow by this share per level above 1. */
  levelScale: 0.12,
  eliteHp: 2.6,
  eliteDamage: 1.4,
  eliteRadius: 1.2,
  wakeRange: 9,
  staggerSteps: 40,
  /** Hit-flinch: damage taken without stagger does not interrupt. */
  separation: 1,
  /** Turn rate rad/step; multiplied by cyanTurn on cyan paint. */
  turnRate: 0.25,
  cyanTurn: 0.35,
  /** Accel factor on cyan paint (enemies slide). */
  cyanAccel: 0.3,
  /** Runner lunge: distance covered during the active steps. */
  lungeDistance: 3.4,
  lungeHitRadius: 0.9,
  /** Enforcer slam: centre of the slam area in front of the body. */
  slamOffset: 1.6,
  canisterSteps: 40,
  canisterPool: 2,
  zapSpeed: 14,
  /** Boss. */
  leash: 14,
  leashPause: 90,
  bossSlamGap: 10,
  /** Distance of the first slam centre in front of the boss. */
  bossSlamStart: 2,
  bossSlamRadius: 1.8,
  bossSlamSpacing: 2.4,
  bossSummonAt: [0.6, 0.3] as readonly number[],
  bossSummonCount: 4,
  bossSummonRadius: 3,
  /** Frozen by the missed_mark cue core. */
  frozenSteps: 108,
  corpseSteps: 300,
  /** Level of spawns per scene. */
  levelTenement: 1,
  levelFoundry: 3,
  levelStacksBase: 2,
  levelStacksPerDepth: 1.2,
} as const;

export const PAINT_RULES = {
  killRadiusMin: 1.5,
  killRadiusMax: 2.5,
  ochreSlow: 0.6,
  cyanPlayerBoost: 1.25,
  /** Halberd streak: written along the arc at this share of the range. */
  streakAt: 0.75,
} as const;

export const PICKUP = {
  minAge: 14,
  magnet: 2.8,
  itemRange: 1.3,
  scatter: 1.2,
} as const;

export const PROPS = {
  hp: {
    crate: 1,
    table: 1,
    chair: 1,
    office_chair: 1,
    plywood_flat: 1,
    locker: 1,
    cart: 1,
    cable_spool: 1,
    barrel_red: 1,
    telescreen: 1,
    terminal: 1,
    floodlight_stand: 1,
    camera_post: 1,
    default: 1,
  } as Record<string, number>,
  crateScrip: [2, 6] as readonly [number, number],
  furnitureScripChance: 0.25,
  furnitureScrip: [2, 6] as readonly [number, number],
  explosionRadius: 3.5,
  explosionDamage: 40,
  cameraFriction: 8,
  hitRadius: 0.5,
} as const;

export const RATING = {
  streakWindow: 180,
  /** Compliance per kill = 1 + streak / streakDiv. */
  streakDiv: 3,
  bleachMult: 1.5,
  decaySteps: 300,
  stillSteps: 480,
  stillRange: 12,
  stillFriction: 6,
  emptySectorFriction: 15,
  /** Elite promotion chance on wake = friction / eliteDiv. */
  eliteDiv: 400,
  budgetCutKills: 5,
  budgetCutWindow: 180,
  fragileMult: 1.65,
} as const;

/** Character XP: needed per level `round(base * growth ^ (level - 1))`; per kill `killBase + killPerLevel * enemyLevel`. */
export const XP = {
  base: 100,
  growth: 1.22,
  maxLevel: 30,
  killBase: 18,
  killPerLevel: 8,
  eliteMult: 2.5,
  bossMult: 8,
} as const;

/** XP of campaign Zones (openspec change campaign-level-pacing); the Zone levels are in systems/campaignXp.ts. */
export const CAMPAIGN_XP = {
  /** Makes up for the level-difference factor, which pays less than 1 on average while a Zone is cleared. */
  budgetFactor: 1.15,
  /** Player level after the last of the 15 Zones. */
  finalExitLevel: 27,
  /** Per Zone once the campaign is cleared: about six clears from level 27 to 30. */
  repeatBudget: 11_860,
  /** Enemies per floor that the drop tables were made for: average of the floors before 22 Dec 2026. */
  lootNormals: { tenement: 474, foundry: 512 },
  lootElites: 14,
} as const;

/** Damage from the ground lands in ticks: at most two flashes per second, which is safe for photosensitive players. */
export const HAZARD = { tickSteps: 30 } as const;

/** Weapon damage share gained per character level above 1 (not yet read by player.ts: follow-up). */
export const LEVEL_DAMAGE_GROWTH = 0.08;

export type Sector1PacingBand = 'onboarding' | 'tactical_ramp' | 'skill_check';

export interface Sector1ZonePacingCurve {
  readonly floors: number;
  readonly campaignFloorOffset: number;
  readonly pacingBand: Sector1PacingBand;
  readonly packDensityRange: readonly [number, number];
  readonly enemyHpRange: readonly [number, number];
  readonly enemyDamageRange: readonly [number, number];
  readonly bossHpRange: readonly [number, number];
  readonly bossDamageRange: readonly [number, number];
  readonly hazardWeightRange: readonly [number, number];
  readonly lootTierOffset: number;
}

/**
 * Campaign-paced difficulty curve for Sector 1 (Owner Decision A4):
 * - Zone 1 (`corroded_noir`, 3 floors): forgiving onboarding on Floors 1–2 (`enemyDamageMult <= 0.85`).
 * - Zone 2 (`subdeck_media`, 4 floors): steady tactical ramp across 4 floors.
 * - Zone 3 (`cyanotype_vault`, 5 floors + Zone 3 Boss): real tactical skill check (`>= 1.25`).
 */
export const SECTOR1_PACING = {
  corroded_noir: {
    floors: 3,
    campaignFloorOffset: 0,
    pacingBand: 'onboarding',
    packDensityRange: [0.85, 1.05],
    enemyHpRange: [2.0, 2.2],
    enemyDamageRange: [0.7, 0.9],
    bossHpRange: [0.85, 1.0],
    bossDamageRange: [0.8, 0.95],
    hazardWeightRange: [0.1, 0.3],
    lootTierOffset: 0,
  },
  subdeck_media: {
    floors: 4,
    campaignFloorOffset: 3,
    pacingBand: 'tactical_ramp',
    packDensityRange: [1.12, 1.33],
    enemyHpRange: [2.25, 2.43],
    enemyDamageRange: [0.96, 1.14],
    bossHpRange: [1.06, 1.24],
    bossDamageRange: [1.0, 1.15],
    hazardWeightRange: [0.38, 0.62],
    lootTierOffset: 3,
  },
  cyanotype_vault: {
    floors: 5,
    campaignFloorOffset: 7,
    pacingBand: 'skill_check',
    packDensityRange: [1.4, 1.7],
    enemyHpRange: [2.48, 2.68],
    enemyDamageRange: [1.2, 1.4],
    bossHpRange: [1.3, 1.6],
    bossDamageRange: [1.2, 1.45],
    hazardWeightRange: [0.7, 1.0],
    lootTierOffset: 7,
  },
} as const satisfies Record<'corroded_noir' | 'subdeck_media' | 'cyanotype_vault', Sector1ZonePacingCurve>;

export const TRAVEL = {
  respawnScripLoss: 0.2,
  /** Item level for hub restocks: base + per sector cleared + per stacks floor reached. */
  restockBase: 1,
  restockPerSector: 0.75,
  restockPerDepth: 1.2,
} as const;

/** Flow-field range in cost units (2 per straight cell, 3 per diagonal). */
export const NAV = { maxCost: 2 * 60, straight: 2, diagonal: 3 } as const;

/** Lines the simulation emits in bark events. */
export const BARKS = {
  leash: { speaker: 'understudy', line: '...line?' },
  summon: { speaker: 'understudy', line: 'Places, everyone.' },
  frozen: { speaker: 'intercom', line: 'Sorry. Sorry. Going again from the top.' },
} as const;
