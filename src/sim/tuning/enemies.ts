import type { EnemyKind } from '../../shared';
import { DEG } from '../math/angles';

export type EnemyAttackShape = 'arc' | 'lunge' | 'slam' | 'canister' | 'zap' | 'burst' | 'boss';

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
    windup: 30,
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
  /** Stagger of elites and bosses. */
  staggerSteps: 40,
  /** Stagger of lesser enemies, and how long nothing staggers them after it. */
  flinchSteps: 12,
  firmSteps: 60,
  /** Hit-flinch: damage taken without stagger does not interrupt. */
  separation: 1,
  /** Turn rate rad/step; multiplied by cyanTurn on cyan paint. */
  turnRate: 0.25,
  cyanTurn: 0.35,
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
  levelStacks: 3,
} as const;

/** Steps an enemy stands still when it staggers. */
export const staggerStepsOf = (kind: EnemyKind, elite: boolean): number =>
  elite || kind === 'understudy' ? ENEMY.staggerSteps : ENEMY.flinchSteps;
