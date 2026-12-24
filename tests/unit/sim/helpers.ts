import type { Entity } from 'koota';
import { afterEach } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import type { WeaponClass } from '../../../src/sim/items/types';
import type { EnemyKind } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { refreshStats } from '../../../src/sim/systems/flow';
import { must } from '../../../src/sim/systems/internal';
import { type Actions, noActions } from '../../../src/sim/world/actions';
import type { SimEvent } from '../../../src/sim/world/events';
import type { SimOptions } from '../../../src/sim/world/sim';
import { Clock, Health, Inventory, Player, Position, PrevPosition, Run } from '../../../src/sim/world/traits';

export { must };

const live: SimInternal[] = [];

// koota holds at most 16 worlds: every test sim is destroyed after its test.
afterEach(() => {
  for (const s of live.splice(0)) destroySim(s);
});

export function makeSim(opts: Partial<SimOptions> = {}): SimInternal {
  const s = createSim({ seed: 7, ...opts }) as SimInternal;
  live.push(s);
  return s;
}

/** Sim on the 24 x 24 reference arena (no spawns), player at its centre (12, 12). */
export function refSim(seed = 7): SimInternal {
  return makeSim({ seed, scene: 'reference' });
}

export function actions(a: Partial<Actions> = {}): Actions {
  return { ...noActions(), ...a };
}

export interface Logged {
  tick: number;
  ev: SimEvent;
}

/** Runs n steps with the same actions, collecting every event with the tick it happened on. */
export function run(sim: SimInternal, a: Actions, n: number, each?: (i: number) => void): Logged[] {
  const out: Logged[] = [];
  for (let i = 0; i < n; i++) {
    each?.(i);
    step(sim, a);
    const t = tick(sim);
    for (const ev of sim.events) out.push({ tick: t, ev });
  }
  return out;
}

export const tick = (sim: SimInternal) => must(sim.world.get(Clock)).tick;
export const runState = (sim: SimInternal) => must(sim.world.get(Run));
export const inv = (sim: SimInternal) => must(sim.world.get(Inventory));
export const player = (sim: SimInternal): Entity => must(sim.player);
export const playerPos = (sim: SimInternal) => must(player(sim).get(Position));
export const playerRec = (sim: SimInternal) => must(player(sim).get(Player));
export const hpOf = (e: Entity) => must(e.get(Health)).hp;

export function placePlayer(sim: SimInternal, x: number, z: number): void {
  const pe = player(sim);
  pe.set(Position, { x, z });
  pe.set(PrevPosition, { x, z });
}

export function spawn(
  sim: SimInternal,
  kind: EnemyKind,
  x: number,
  z: number,
  o: { pack?: number; elite?: boolean; level?: number; awake?: boolean; guard?: boolean } = {},
): Entity {
  return spawnEnemy(sim, kind, x, z, {
    pack: o.pack ?? 100,
    elite: o.elite ?? false,
    level: o.level ?? 1,
    awake: o.awake ?? false,
    guard: o.guard ?? false,
  });
}

/** Equips a fresh tier-1 weapon of the class and refreshes the stat sheet. */
export function equipWeapon(sim: SimInternal, weaponClass: WeaponClass): void {
  const i = inv(sim);
  i.equipped.weapon = generateItem(sim.rng.loot, i, { tier: 1, level: 1, kind: 'weapon', weaponClass });
  refreshStats(sim);
}

/** Never let the crowd kill the test subject. */
export function invulnerable(sim: SimInternal, steps = 1_000_000): void {
  const pe = player(sim);
  const P = must(pe.get(Player));
  P.iframes = steps;
  pe.set(Player, P);
}

export function ofType<T extends SimEvent['type']>(log: Logged[], type: T) {
  return log.filter((l) => l.ev.type === type) as { tick: number; ev: Extract<SimEvent, { type: T }> }[];
}
