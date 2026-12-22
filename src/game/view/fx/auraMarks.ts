/**
 * Ground marks of enemy burn auras: the rim of the hazard marker at the radius that burns, for as
 * long as the aura is active (spec combat-fairness). It moves with the enemy and never fills, so it
 * does not read as an attack that is about to land.
 */
import type { Entity } from 'koota';
import type { Sim } from '../../../sim/sim';
import { readEnemyAuras } from '../../../sim/systems/enemyAuras';
import { PrevPosition } from '../../../sim/traits';
import { DECAL, type DecalBatch, decalSpec } from './decals';
import { TELEGRAPH } from './fx-tuning';

/** Share of the attack marker's opacity: a lasting area stays quieter than an attack. */
const AURA_ALPHA = 0.5;

export class AuraMarks {
  private spec = decalSpec();

  update(sim: Sim, alpha: number, batch: DecalBatch): void {
    const s = this.spec;
    s.y = TELEGRAPH.lift;
    s.color.setHex(TELEGRAPH.color);
    s.alpha = TELEGRAPH.alpha * AURA_ALPHA;
    s.shape = DECAL.disk;
    s.fill = 0;
    s.stripes = 1;
    for (const aura of readEnemyAuras(sim.world)) {
      const prev = (aura.entity as unknown as Entity).get(PrevPosition);
      s.x = prev ? prev.x + (aura.x - prev.x) * alpha : aura.x;
      s.z = prev ? prev.z + (aura.z - prev.z) * alpha : aura.z;
      s.sx = aura.radius;
      s.sz = aura.radius;
      batch.push(s);
    }
  }
}
