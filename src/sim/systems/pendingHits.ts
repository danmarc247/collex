import { SHEARING } from '../tuning';
import { Clock } from '../world/traits';
import { damageEnemy, hitProvingTarget } from './combat';
import { must, type SimInternal } from './internal';

/** Delayed Chromatic Shearing hits. */
export function pendingHitStep(sim: SimInternal): void {
  if (sim.pendingHits.length === 0) return;
  const tick = must(sim.world.get(Clock)).tick;
  const keep = [];
  for (const h of sim.pendingHits) {
    if (h.at > tick) {
      keep.push(h);
      continue;
    }
    if (h.provingTargetId) {
      const target = sim.provingBay?.targets.find((t) => t.id === h.provingTargetId);
      if (target) {
        hitProvingTarget(sim, target, h.amount, {
          forceCrit: h.crit,
          stagger: 4,
          leech: true,
          delayed: true,
        });
      }
      continue;
    }
    damageEnemy(sim, h.target, h.amount, {
      forceCrit: h.crit,
      dirX: Math.sin(h.angle),
      dirZ: Math.cos(h.angle),
      knockback: 0,
      stagger: 4,
      armorShare: SHEARING.share,
      leech: true,
      delayed: true,
    });
  }
  sim.pendingHits = keep;
}
