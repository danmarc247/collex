/** The step at which a running attack lands. The snapshot holds only the length of the whole attack. */
import type { WeaponClass } from '../../../../sim/items';
import { attackPhaseSteps } from '../../../../sim/systems/sheetNumbers';
import { WEAPONS } from '../../../../sim/tuning';

type Phases = readonly [windup: number, active: number, recover: number];
const known = new Map<string, Phases>();

/** The steps of wind-up, blow and recovery for an attack of `total` steps, by the rule of the simulation. */
export function phasesOf(weapon: WeaponClass, combo: 0 | 1 | 2, total: number): Phases {
  const key = `${weapon}:${combo}:${total}`;
  const found = known.get(key);
  if (found) return found;
  const w = WEAPONS[weapon];
  const base = [w.windup[combo], w.active[combo], w.recover[combo]] as const;
  const sum = base[0] + base[1] + base[2];
  let best: Phases = base;
  if (total > 0 && total !== sum) {
    // Several speeds give the same length: the middle one is at most one step off.
    const fits: Phases[] = [];
    let near = Number.POSITIVE_INFINITY;
    for (let pct = -60; pct <= 400; pct++) {
      const p = base.map((n) => attackPhaseSteps(n, pct)) as unknown as Phases;
      const off = Math.abs(p[0] + p[1] + p[2] - total);
      if (off < near) {
        near = off;
        fits.length = 0;
      }
      if (off === near) fits.push(p);
    }
    best = fits[fits.length >> 1] ?? base;
  }
  known.set(key, best);
  return best;
}
