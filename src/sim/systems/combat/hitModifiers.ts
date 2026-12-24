import { RIFLE_STILL } from '../../tuning';
import { Player } from '../../world/traits';
import type { SimInternal } from '../internal';
import { sheetCritChance, sheetCritMult } from '../sheetNumbers';

/** Crit chance (0..1) of a player hit on this target; conditional affixes count at the moment of the hit. */
export function critChance(sim: SimInternal, E: { elite: boolean; state: string }, bonusCritPct = 0): number {
  const c = sim.p.cond;
  let pct = bonusCritPct;
  if (E.elite) pct += c.elite.critPct ?? 0;
  if (E.state === 'stagger') pct += c.staggered.critPct ?? 0;
  return sheetCritChance(sim.p.stats, pct);
}

/** Crit multiplier of a player hit on this target. */
export function critMult(sim: SimInternal, E: { elite: boolean; state: string }): number {
  const s = sim.p.stats;
  const c = sim.p.cond;
  const pl = sim.player ? sim.player.get(Player) : undefined;
  const still =
    pl && pl.weaponClass === 'rifle' && pl.stillSteps >= RIFLE_STILL.fullSteps
      ? (s.stillCritPct ?? 0) + (c.still.stillCritPct ?? 0)
      : 0;
  let pct = still;
  if (E.elite) pct += c.elite.critDamagePct ?? 0;
  if (E.state === 'stagger') pct += c.staggered.critDamagePct ?? 0;
  return sheetCritMult(s, pct);
}

/**
 * Damage percentage that conditional affixes add on this target. Percentages add before multiplying,
 * so the caller rescales a raw amount that already carries the sheet's damagePct.
 */
export function condDamagePct(sim: SimInternal, E: { elite: boolean; state: string }): number {
  const c = sim.p.cond;
  let pct = 0;
  if (E.elite) pct += c.elite.damagePct ?? 0;
  if (E.state === 'stagger') pct += c.staggered.damagePct ?? 0;
  return pct;
}
