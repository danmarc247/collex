import type { Entity, World } from 'koota';
import type { SimEvent } from '../events';
import { type ConditionalSheet, emptyConditionalSheet } from '../items/stats';
import type { EffectId, InventoryState, Stats } from '../items/types';
import type { Rng } from '../rng';
import type { Sim } from '../sim';
import { Inventory, Run } from '../traits';

export interface PlayerScratch {
  /** Direction of the running attack, fixed when it starts. */
  attackAngle: number;
  /** Steps left in which a new attack continues the combo chain. */
  comboWindow: number;
  /** Phase steps of the running attack (after attack speed). */
  windup: number;
  active: number;
  recover: number;
  dodgeX: number;
  dodgeZ: number;
  dodgeScale: number;
  /** Distance walked since the last footfall event. */
  stride: number;
  stimSteps: number;
  stimPerStep: number;
  stats: Stats;
  /** Gated conditional affix totals (see items/stats.ts). */
  cond: ConditionalSheet;
  /** Steps since the last dodge started. */
  sinceDodge: number;
  effects: Set<EffectId>;
  hasWeapon: boolean;
  /** Click-to-move cost field toward the goal cell. */
  moveField: Uint16Array;
  moveGoal: number;
  /** Steps of stillness counted toward the next stillness Friction. */
  stillFriction: number;
  /** Energy earned since the last player step (kills). */
  energyGain: number;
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
}

export interface ProjectileExtra {
  pierce: number;
  hits: Entity[];
  knockback: number;
  stagger: number;
  /** Canisters: start, target and flight time. */
  sx: number;
  sz: number;
  tx: number;
  tz: number;
  total: number;
  /** Entity that fired it (enemy projectiles), 0 for the player. */
  source: number;
}

export interface PendingHit {
  target: Entity;
  at: number;
  amount: number;
  crit: boolean;
  angle: number;
}

/** Hangar-00 stage state, reset on every level entry (systems/stage.ts). */
export interface StageScratch {
  /** Steps spent in the current hangar visit. */
  steps: number;
  /** Consecutive steps without an attack, counted from the cue while the player lives. */
  quiet: number;
  /** The actors got their cue and woke. */
  cued: boolean;
  /** The collapse event fired in this visit. */
  collapsed: boolean;
}

export function newStageScratch(): StageScratch {
  return { steps: 0, quiet: 0, cued: false, collapsed: false };
}

/** The simulation with its private parts. Only src/sim code sees this shape. */
export interface SimInternal extends Sim {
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
  stage: StageScratch;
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
    dodgeX: 0,
    dodgeZ: 1,
    dodgeScale: 1,
    stride: 0,
    stimSteps: 0,
    stimPerStep: 0,
    stats: {},
    cond: emptyConditionalSheet(),
    sinceDodge: 1e9,
    effects: new Set(),
    hasWeapon: false,
    moveField: new Uint16Array(0),
    moveGoal: -1,
    stillFriction: 0,
    energyGain: 0,
  };
}
