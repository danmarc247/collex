import { Health } from '../../world/traits';
import type { SimInternal } from '../internal';

/** Redacted Velocity: a crit costs K-04 a share of its damage, but never the last point of health. */
export function critRecoil(sim: SimInternal, damage: number): void {
  const pct = sim.p.downsides.selfDamagePctOnCrit;
  const h = pct > 0 ? sim.player?.get(Health) : undefined;
  if (!h || h.hp <= 1) return;
  sim.player?.set(Health, { hp: Math.max(1, h.hp - (damage * pct) / 100), max: h.max });
}
