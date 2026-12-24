import { observedEnemy, observeWorld } from '../../../sim/observations';
import type { Sim } from '../../../sim/world/sim';
import { DECAL, type DecalBatch, decalSpec } from './decals';
import { TELEGRAPH } from './fx-tuning';

/** Share of the attack marker's opacity: a lasting area stays quieter than an attack. */
const AURA_ALPHA = 0.5;

/** Up to this distance (m) between player and rim a ring is fully drawn; it fades out over the next one. */
export const AURA_NEAR = 2;
const AURA_FADE = 1;

/** How strongly the ring is drawn, 0 to 1. A crowd far away must not cover the floor with rings. */
export function auraVisibility(rimDistance: number): number {
  return Math.min(1, Math.max(0, 1 - (rimDistance - AURA_NEAR) / AURA_FADE));
}

export class AuraMarks {
  private spec = decalSpec();

  update(sim: Sim, alpha: number, batch: DecalBatch): void {
    const s = this.spec;
    s.y = TELEGRAPH.lift;
    s.color.setHex(TELEGRAPH.color);
    s.shape = DECAL.disk;
    s.fill = 0;
    s.stripes = 1;
    const frame = observeWorld(sim);
    const player = frame.players[0]?.position;
    if (!player) return;
    for (const aura of frame.auras) {
      const seen = auraVisibility(Math.hypot(aura.x - player.x, aura.z - player.z) - aura.radius);
      if (seen <= 0) continue;
      s.alpha = TELEGRAPH.alpha * AURA_ALPHA * seen;
      const prev = observedEnemy(frame, aura.entity)?.previous;
      s.x = prev ? prev.x + (aura.x - prev.x) * alpha : aura.x;
      s.z = prev ? prev.z + (aura.z - prev.z) * alpha : aura.z;
      s.sx = aura.radius;
      s.sz = aura.radius;
      batch.push(s);
    }
  }
}
