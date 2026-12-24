/** Short-lived memory of the relic effects: gone with the level, never saved. */
import type { Entity } from 'koota';
import type { WeaponClass } from '../../items';
import type { Level } from '../../level';
import { Clock, Enemy } from '../../world/traits';
import { emit, must, type SimInternal } from '../internal';

export interface RelicLine {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
  readonly until: number;
  readonly crossed: Set<Entity>;
}

export interface RelicRuntime {
  readonly level: Level;
  mirror: {
    at: number;
    weapon: WeaponClass;
    angle: number;
    arc: number;
    range: number;
    damage: number;
  } | null;
  dodge: { path: { x: number; z: number }[]; steps: number; painted: boolean; hit: Set<Entity> } | null;
  cast: { slot: number; targets: Set<number>; paid: boolean } | null;
  pullReadyAt: number;
  lines: RelicLine[];
  /** Health at the end of the last step, null while the harness is off. */
  hp: number | null;
  losses: { tick: number; amount: number }[];
  blockUntil: number;
  harnessReadyAt: number;
  takeReadyAt: number;
  /** Tick from which amber paint can blind the enemy again. */
  blindAgainAt: Map<Entity, number>;
  /** Enemies this step's shots already charged Static Debt with. */
  charged: { tick: number; targets: Set<Entity> };
}

const runtimes = new WeakMap<object, RelicRuntime>();

export function relicRuntime(sim: SimInternal): RelicRuntime {
  const known = runtimes.get(sim.world);
  if (known && known.level === sim.level) return known;
  const fresh: RelicRuntime = {
    level: sim.level,
    mirror: null,
    dodge: null,
    cast: null,
    pullReadyAt: 0,
    lines: [],
    hp: null,
    losses: [],
    blockUntil: -1,
    harnessReadyAt: 0,
    takeReadyAt: 0,
    blindAgainAt: new Map(),
    charged: { tick: -1, targets: new Set() },
  };
  runtimes.set(sim.world, fresh);
  return fresh;
}

export const tickOf = (sim: SimInternal): number => must(sim.world.get(Clock)).tick;

/** Neither elite nor boss: the enemies relics may stagger, pull or blind. */
export function isNormalEnemy(e: Entity): boolean {
  const E = e.get(Enemy);
  return E !== undefined && !E.elite && E.kind !== 'understudy';
}

/** Staggers an enemy at once. Frozen enemies stay frozen. */
export function setStaggered(e: Entity): boolean {
  const E = must(e.get(Enemy));
  if (E.state === 'frozen') return false;
  e.set(Enemy, { ...E, state: 'stagger', stateSteps: 0, stagger: 0 });
  return true;
}

/** Staggers a normal enemy at once and shows it. */
export function staggerNormal(
  sim: SimInternal,
  e: Entity,
  effect: 'blot_treads' | 'load_bearing_line',
  at: { x: number; z: number },
): void {
  if (setStaggered(e)) emit(sim, { type: 'relic', effect, x: at.x, z: at.z, radius: 0.8 });
}
