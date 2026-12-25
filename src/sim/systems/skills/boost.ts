/** Adds the bonus of a timed self-buff to the stat sheet, and takes exactly that off again. */
import type { Stats } from '../../items';
import type { SimInternal } from '../internal';

type StatKey = keyof Stats;

export const EMPTY_BOOST: Stats = Object.freeze({});

interface BoostEntry {
  sheet: Stats;
  bonus: Stats;
  hasBonus: boolean;
}

const applied = new WeakMap<object, BoostEntry>();

function isNonEmpty(stats: Stats): boolean {
  for (const _ in stats) return true;
  return false;
}

/** A new sheet (gear, level) starts without the bonus and gets it again. */
export function syncBoost(sim: SimInternal, bonus: Stats): void {
  const sheet = sim.p.stats;
  const known = applied.get(sim.world);
  const nextHasBonus = bonus !== EMPTY_BOOST && isNonEmpty(bonus);
  if (known) {
    if (known.sheet === sheet && !known.hasBonus && !nextHasBonus) return;
    const before = known.sheet === sheet ? known.bonus : EMPTY_BOOST;
    if (known.sheet === sheet && known.hasBonus) {
      for (const k in before) {
        const key = k as StatKey;
        const delta = (bonus[key] ?? 0) - (before[key] ?? 0);
        if (delta !== 0) sheet[key] = (sheet[key] ?? 0) + delta;
      }
    }
    if (nextHasBonus) {
      for (const k in bonus) {
        const key = k as StatKey;
        if (known.sheet === sheet && known.hasBonus && key in before) continue;
        const val = bonus[key] ?? 0;
        if (val !== 0) sheet[key] = (sheet[key] ?? 0) + val;
      }
    }
    known.sheet = sheet;
    known.bonus = nextHasBonus ? bonus : EMPTY_BOOST;
    known.hasBonus = nextHasBonus;
    return;
  }
  if (nextHasBonus) {
    for (const k in bonus) {
      const key = k as StatKey;
      const val = bonus[key] ?? 0;
      if (val !== 0) sheet[key] = (sheet[key] ?? 0) + val;
    }
  }
  applied.set(sim.world, { sheet, bonus: nextHasBonus ? bonus : EMPTY_BOOST, hasBonus: nextHasBonus });
}
