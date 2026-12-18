/**
 * Every number of the simulation core in one place. Times are in steps (60 per second), distances in
 * metres, angles in radians unless the name says otherwise.
 */

import type { WeaponClass } from './items/types';
import type { EnemyKind } from './level/schema';

const DEG = Math.PI / 180;

export const PLAYER = {
  radius: 0.4,
  baseHp: 100,
  baseEnergy: 100,
  /** Top speed in m/s before moveSpeedPct. */
  speed: 6.2,
  /** Steps to reach top speed from rest and to stop from top speed. */
  accelSteps: 6,
  decelSteps: 5,
  /** Turn rate in rad/s. */
  turnRate: 18,
  /** Move speed factor while an attack winds up or strikes, and while it recovers. */
  attackMoveFactor: 0.25,
  recoverMoveFactor: 0.5,
  /** Click-to-move arrival radius. */
  arriveRadius: 0.3,
  /** Distance between footfall events. */
  stride: 0.95,
  energyRegenPerSecond: 14,
  energyPerKill: 6,
  /** Steps after an attack ends in which holding attack continues the combo chain. */
  comboWindow: 20,
  /** Base crit chance in percent, before critPct. */
  baseCritPct: 5,
  critMult: 1.5,
  /** Player armour: damage * 100 / (100 + armor). */
  armorScale: 100,
  /** Hits taking at least this share of max hp put the player into the 'hit' state. */
  hitStateShare: 0.15,
  hitStateSteps: 10,
  stationRange: 2.2,
} as const;

export const DODGE = {
  steps: 16,
  distance: 7.5,
  iframes: 11,
  cost: 25,
  cooldown: 30,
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

export const STATIC_DEBT = {
  max: 100,
  radius: 3.5,
  damageMult: 3,
  stagger: 100,
  /** Extra debt per enemy hit while a Static Debt relic (weapon or gear) is worn, on any weapon class. */
  relicPerHit: 6,
} as const;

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
  minAge: 20,
  magnet: 1.6,
  itemRange: 1.0,
  scatter: 1.2,
} as const;

export const PROPS = {
  hp: { crate: 8, barrel_red: 8, camera_post: 5, default: 16 } as Record<string, number>,
  crateScrip: [2, 6] as readonly [number, number],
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

/**
 * Compliance presentation scale, 0..1: what audio gain, loot beams, loot labels and telescreen
 * praise multiply by. Continuous (Compliance / 100), clamped; NaN reads as 0. Presentation only:
 * it never changes enemy stats or the damage formula.
 */
export function complianceScale(compliance: number): number {
  if (!(compliance > 0)) return 0;
  return Math.min(1, compliance / 100);
}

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
  cue: { speaker: 'interlocutor', line: 'Roll the tape!' },
} as const;

/**
 * Hangar-00 (design bible, section 8). Phase 1: on the cue the twelve actors attack. Phase 2:
 * when the player stops attacking the actors lower their props and wait; after the whole quiet
 * window without an attack the stage emits the `collapse` event, once per visit.
 */
export const STAGE = {
  /** Steps after entering before the actors get their cue ("Roll the tape!"). */
  cueSteps: 90,
  /** Steps without an attack after which the actors stop and wait for their line. */
  holdSteps: 120,
  /** Steps without an attack that trigger the Collapse: 8 seconds. Counted from the cue. */
  quietSteps: 480,
  /** Idle pause written into a waiting actor each step (it re-arms while the hold lasts). */
  holdPause: 2,
  /** Quiet steps after which the actors stop starting attacks and lower a raised prop (story-four-acts 6.8). */
  easeSteps: 45,
  /** Floor for a slain actor's corpse timer in the hangar: the actor lies flat and stays. */
  corpseHold: 90,
} as const;

/**
 * The Interlocutor's lines in the hangar (story-four-acts 6.8): steps after entering, before the
 * cue at `STAGE.cueSteps`; plus the line he adds when the actors lower their props.
 */
export const INTERLOCUTOR = {
  speaker: 'interlocutor',
  lines: [
    { at: 8, line: 'Good, you are on time. I will pretend that was planned.' },
    { at: 34, line: 'Nobody here owns an umbrella. Somebody was let go for that in the second quarter.' },
    { at: 62, line: 'Twelve colleagues, one chair, no cooldowns. Please keep it tasteful.' },
  ],
  /** Radians the Interlocutor's chair turns per step. */
  spin: 0.0042,
  /** Spoken once a quiet streak reaches `STAGE.holdSteps`. */
  hold: 'Or do the quiet thing. Quiet tests very well.',
} as const;

/** Second Take cue core: slain trash returns once as a harmless stand-in that bursts into paint. */
export const SECOND_TAKE = {
  /** Enemy kinds that count as trash. Elites and bosses never return. */
  trashKinds: ['standin', 'runner', 'drone', 'heretic'] as readonly EnemyKind[],
  /** Paint blob radius in metres when a stand-in bursts. */
  burstRadius: 1.6,
};
