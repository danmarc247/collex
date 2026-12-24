/** Adds the bonus of a timed self-buff to the stat sheet, and takes exactly that off again. */
import type { Stats } from '../../items';
import type { SimInternal } from '../internal';

type StatKey = keyof Stats;

const applied = new WeakMap<object, { sheet: Stats; bonus: Stats }>();

/** A new sheet (gear, level) starts without the bonus and gets it again. */
export function syncBoost(sim: SimInternal, bonus: Stats): void {
  const sheet = sim.p.stats;
  const known = applied.get(sim.world);
  const before = known?.sheet === sheet ? known.bonus : {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(bonus)] as StatKey[])) {
    const delta = (bonus[key] ?? 0) - (before[key] ?? 0);
    if (delta !== 0) sheet[key] = (sheet[key] ?? 0) + delta;
  }
  applied.set(sim.world, { sheet, bonus });
}
