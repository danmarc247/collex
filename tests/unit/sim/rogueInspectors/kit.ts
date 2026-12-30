/** Replays with a rogue inspector of the tester's choice, and the same replay without one. */
import type { Entity } from 'koota';
import { HEX_DIRS } from '../../../../src/sim/core';
import { createSim, destroySim } from '../../../../src/sim/create';
import { type ExtendedSaveData, parseSave, toSave } from '../../../../src/sim/save';
import { step } from '../../../../src/sim/step';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import {
  type InspectorOrder,
  orderInspector,
  readInspector,
} from '../../../../src/sim/systems/rogueInspectors';
import { noActions } from '../../../../src/sim/world/actions';
import type { SimEvent } from '../../../../src/sim/world/events';
import { cellAt } from '../../../../src/sim/world/nav';
import { Enemy, Health, Position, PrevPosition } from '../../../../src/sim/world/traits';
import { saveAt } from '../../fixtures/campaignRoute';
import { deployZone, enemiesOf } from '../../fixtures/campaignRun';

const open: SimInternal[] = [];
export function closeAll(): void {
  for (const sim of open.splice(0)) destroySim(sim);
}

export function start(save: ExtendedSaveData, seed = save.seed): SimInternal {
  const sim = createSim({ seed, scene: 'hub', save }) as SimInternal;
  open.push(sim);
  return sim;
}

let cleared: ExtendedSaveData | null = null;
/** A character with all 15 Zones cleared, who stands in Outpost V. */
export function veteran(seed: number, order?: InspectorOrder): SimInternal {
  cleared ??= saveAt(4, { cleared: 3, level: 27 });
  const sim = start({ ...structuredClone(cleared), seed });
  orderInspector(sim, order);
  return sim;
}

/** A replay that stands on its first floor. */
export function replay(seed: number, zoneId: string, order?: InspectorOrder): SimInternal {
  const sim = veteran(seed, order);
  deployZone(sim, zoneId);
  return sim;
}

export function reopen(sim: SimInternal): SimInternal {
  const save = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
  if (!save) throw new Error('save refused');
  return start(save);
}

export const rivalOf = (sim: SimInternal): Entity => {
  const id = readInspector(sim)?.id;
  const found = enemiesOf(sim).find((e) => (e as number) === id);
  if (!found) throw new Error('no rival');
  return found;
};

export const at = (e: Entity) => ({ ...(e.get(Position) ?? { x: 0, z: 0 }) });

export function putHero(sim: SimInternal, spot: { x: number; z: number }): void {
  sim.player?.set(Position, { ...spot });
  sim.player?.set(PrevPosition, { ...spot });
}

/** A free cell between `from` and `to` metres from the rival that sees it. */
export function spotNear(sim: SimInternal, rival: Entity, from: number, to: number) {
  const c = at(rival);
  for (let r = from; r <= to; r += 0.5)
    for (let i = 0; i < 24; i++) {
      const p = { x: c.x + Math.cos((i * Math.PI) / 12) * r, z: c.z + Math.sin((i * Math.PI) / 12) * r };
      const cell = cellAt(sim.nav, p.x, p.z);
      if (cell >= 0 && sim.nav.walk[cell] === 1 && clear(sim, c, p)) return p;
    }
  throw new Error('no spot near the rival');
}

function clear(sim: SimInternal, a: { x: number; z: number }, b: { x: number; z: number }): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25);
  for (let i = 0; i <= n; i++) {
    const cell = cellAt(sim.nav, a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n);
    if (cell < 0 || sim.nav.walk[cell] !== 1) return false;
  }
  return true;
}

/** Only the rival is left on the floor, sturdy, and the hero stands in front of it. */
export function duel(sim: SimInternal, metres: number): Entity {
  const rival = rivalOf(sim);
  for (const e of enemiesOf(sim)) if (e !== rival) e.destroy();
  rival.set(Health, { hp: 1e7, max: 1e7 });
  putHero(sim, spotNear(sim, rival, metres, metres + 3));
  return rival;
}

export function wake(e: Entity): void {
  const E = e.get(Enemy);
  if (E) e.set(Enemy, { ...E, awake: true });
}

export function run(
  sim: SimInternal,
  steps: number,
  each?: (events: readonly SimEvent[], i: number) => void,
) {
  for (let i = 0; i < steps; i++) {
    step(sim, noActions());
    each?.(sim.events, i);
  }
}

/** Whether the start and `to` are joined by walkable cells. */
export function walkable(sim: SimInternal, to: { x: number; z: number }): boolean {
  const { nav, level } = sim;
  const goal = cellAt(nav, to.x, to.z);
  const seen = new Set([cellAt(nav, level.start.x, level.start.z)]);
  for (const cell of seen) {
    if (cell === goal) return true;
    const row = Math.floor(cell / nav.w);
    for (const [dc, dr] of HEX_DIRS[row & 1] ?? []) {
      const next = (row + dr) * nav.w + (cell % nav.w) + dc;
      if (nav.walk[next] === 1) seen.add(next);
    }
  }
  return false;
}
