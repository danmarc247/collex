import type { Entity, World } from 'koota';
import type { SimEvent } from '../events';
import { type EffectId, type InventoryState, STAT_KEYS, type Stats, type WeaponClass } from '../items';
import { type CombatDownsides, noDownsides } from '../items/paradoxDownsides';
import type { HubNpcSim } from '../npc/hubNpcs';
import type { Rng } from '../rng';
import type { Sim } from '../sim';
import { Inventory, Run } from '../traits';
import type { DamageSource } from './damageCause';

/** The weapon a running swing began with (swingWeapon.ts). */
export interface HeldSwing {
  readonly weaponClass: WeaponClass;
  readonly sheet: Pick<PlayerScratch, 'stats' | 'cond' | 'downsides' | 'effects' | 'hasWeapon'>;
}

export interface PlayerScratch {
  /** Direction of the running attack, fixed when it starts. */
  attackAngle: number;
  /** Steps left in which a new attack continues the combo chain. */
  comboWindow: number;
  /** Phase steps of the running attack (after attack speed). */
  windup: number;
  active: number;
  recover: number;
  /** The weapon of the running attack, when another one was equipped during its wind-up. */
  swing: HeldSwing | null;
  dodgeX: number;
  dodgeZ: number;
  dodgeScale: number;
  /** Distance walked since the last footfall event. */
  stride: number;
  nextFoot: 'l' | 'r';
  stimSteps: number;
  stimPerStep: number;
  stats: Stats;
  effects: Set<EffectId>;
  hasWeapon: boolean;
  /** Click-to-move cost field toward the goal cell. */
  moveField: Uint16Array;
  moveGoal: number;
  /** Steps of stillness counted toward the next stillness Friction. */
  stillFriction: number;
  /** Energy earned since the last player step (kills). */
  energyGain: number;
  /**
   * Conditional affix contributions of the equipment, one sheet per condition, computed in refreshStats
   * so hits and frames read them without allocating. They are not part of `stats` (see dodgeBonus).
   */
  cond: CondStats;
  /** What worn paradox affixes cost outside the stat sheet. */
  downsides: CombatDownsides;
  /** Steps since the last dodge started; -1 before the first dodge. */
  sinceDodge: number;
  /** True while `cond.dodge` is added into `stats` (the after-dodge window is open). */
  dodgeBonus: boolean;
  /** Steps remaining in the dodge input buffer (0 when empty). */
  dodgeBufferSteps: number;
}

/** Stats of conditional affixes, by the condition under which they count. */
export interface CondStats {
  elite: Stats;
  staggered: Stats;
  still: Stats;
  paint: Stats;
  dodge: Stats;
}

export interface EnemyExtra {
  /** Strike target point fixed at wind-up (slams, canisters). */
  tx: number;
  tz: number;
  /** Sideways preference for flanking and strafing: -1 or 1. */
  side: number;
  /** Already damaged the player during this strike. */
  struck: boolean;
  /** Boss: next health share at which it summons, index into ENEMY.bossSummonAt. */
  summons: number;
  summonPending: boolean;
  leashArmed: boolean;
  /** Steps left in an idle pause (boss leash). */
  pause: number;
  /** True for enemies spawned in an elite or boss room (they gate the exit). */
  guard: boolean;
  /** Damage factor of the floor the enemy was spawned on. */
  floorDamage: number;
  /** Wind-up steps of the running attack, set when its marker starts. */
  warn?: number;
  /** Steps it has waited for its turn to attack. */
  held?: number;
  /** Last step in which an ability asked for its turn, the steps it has waited, and the distance it needs (m). */
  abilityAsk?: { readonly tick: number; readonly held: number; readonly range?: number };
  /** Ticks at which its running marked abilities end. */
  markedUntil?: readonly number[];
  /** Called in by a caller: no loot, no XP, no part of the clearance. */
  called?: boolean;
  /** Called in by a boss: never waits for its turn. */
  bossAdd?: boolean;
  /** Boss: hits can not stagger it before this tick. */
  steadyUntil?: number;
}

export interface ProjectileExtra {
  pierce: number;
  hits: Entity[];
  /** Proving Bay target IDs already hit by this piercing projectile. */
  provingHits?: string[];
  knockback: number;
  stagger: number;
  /** Pellets: their damage share, see HitOpts. */
  armorShare?: number;
  /** Canisters: start, target and flight time. */
  sx: number;
  sz: number;
  tx: number;
  tz: number;
  total: number;
  /** Entity that fired it (enemy projectiles), 0 for the player. */
  source: number;
  /** Level of the enemy that fired it, and its level for the level gap. */
  level?: number;
  gapLevel?: number;
  /** The enemy that fired it, described in its first step: it may be dead when it hits. */
  by?: DamageSource;
}

export interface PendingHit {
  target: Entity;
  /** When set, applies the delayed hit to this Proving Bay target instead of an enemy entity. */
  provingTargetId?: string;
  at: number;
  amount: number;
  crit: boolean;
  angle: number;
}

/** The simulation with its private parts. Only src/sim code sees this shape. */
export interface SimInternal extends Sim {
  npcs?: NpcRuntime;
  rng: { combat: Rng; loot: Rng; spawn: Rng };
  player: Entity | null;
  p: PlayerScratch;
  enemyExtra: Map<Entity, EnemyExtra>;
  projExtra: Map<Entity, ProjectileExtra>;
  brokenProps: Set<number>;
  /** Living guards of the elite/boss rooms. */
  guards: number;
  levelKills: number;
  lastKillTick: number;
  noKillSteps: number;
  killTicks: number[];
  fragileNext: boolean;
  pendingHits: PendingHit[];
  pendingExplosions: { x: number; z: number }[];
  /** Dropped by the player; not picked up until the player stepped away. */
  noPickup: Set<Entity>;
  statsDirty: boolean;
  /** Set while a travel happened in this step (the level event goes first). */
  traveled: boolean;
  /** Debug god mode, set only by the `god_mode` command inside step(). Not saved. */
  god?: boolean;
}

export function must<T>(v: T | undefined | null, what = 'value'): T {
  if (v === undefined || v === null) throw new Error(`missing ${what}`);
  return v;
}

export function run(world: World) {
  return must(world.get(Run), 'Run');
}

export function inventory(world: World): InventoryState {
  return must(world.get(Inventory), 'Inventory');
}

export function emit(sim: Sim, ev: SimEvent): void {
  sim.events.push(ev);
}

/** Wraps an angle difference into -PI..PI. */
export function angleDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Turns `from` toward `to` by at most `rate` radians. Result in -PI..PI. */
export function turnToward(from: number, to: number, rate: number): number {
  const d = angleDiff(to, from);
  const r = Math.abs(d) <= rate ? to : from + Math.sign(d) * rate;
  return angleDiff(r, 0);
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));

export function newPlayerScratch(): PlayerScratch {
  return {
    attackAngle: 0,
    comboWindow: 0,
    windup: 0,
    active: 0,
    recover: 0,
    swing: null,
    dodgeX: 0,
    dodgeZ: 1,
    dodgeScale: 1,
    stride: 0,
    nextFoot: 'l',
    stimSteps: 0,
    stimPerStep: 0,
    stats: {},
    effects: new Set(),
    hasWeapon: false,
    moveField: new Uint16Array(0),
    moveGoal: -1,
    stillFriction: 0,
    energyGain: 0,
    cond: { elite: {}, staggered: {}, still: {}, paint: {}, dodge: {} },
    downsides: noDownsides(),
    sinceDodge: -1,
    dodgeBonus: false,
    dodgeBufferSteps: 0,
  };
}

/** Adds (sign 1) or removes (sign -1) every stat of `from` into `into`, in place. */
export function addStats(into: Stats, from: Stats, sign: 1 | -1): void {
  for (const k of STAT_KEYS) {
    const v = from[k];
    if (v !== undefined) into[k] = (into[k] ?? 0) + sign * v;
  }
}

export interface NpcRuntime {
  hub?: HubNpcSim;
  crew: import('../npc/routines').Crew[];
  /** Ground of the hub a bystander may stroll on. */
  isFree: (x: number, z: number) => boolean;
  actors: Map<string, Entity>;
  sounds: SimEvent[];
}
