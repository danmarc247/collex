import { type Entity, getStore } from 'koota';
import { entityIndex } from '../../core';
import { Q_ENEMY_POS } from '../../world/queries';
import { Position } from '../../world/traits';
import type { SimInternal } from '../internal';

export interface RadiusHit {
  entity: Entity;
  d2: number;
  dx: number;
  dz: number;
}

const RADIUS_POOL: RadiusHit[][] = [[], [], [], []];
let radiusDepth = 0;

function fillEnemiesInRadius(
  sim: SimInternal,
  exclude: Entity,
  cx: number,
  cz: number,
  radius: number,
  minDistSq: number,
  hits: RadiusHit[],
): number {
  const list = sim.world.query(Q_ENEMY_POS);
  if (list.length === 0) return 0;
  const r2 = radius * radius;
  const posStore = getStore(sim.world, Position);
  let count = 0;
  for (let i = 0; i < list.length; i++) {
    const other = list[i] as Entity;
    if (other === exclude) continue;
    const row = entityIndex(other as number);
    const dx = (posStore.x[row] as number) - cx;
    if (Math.abs(dx) > radius) continue;
    const dz = (posStore.z[row] as number) - cz;
    if (Math.abs(dz) > radius) continue;
    const d2 = dx * dx + dz * dz;
    if (d2 <= r2 && (minDistSq === 0 || d2 > minDistSq)) {
      let slot = hits[count];
      if (!slot) {
        slot = { entity: other, d2, dx, dz };
        hits[count] = slot;
      } else {
        slot.entity = other;
        slot.d2 = d2;
        slot.dx = dx;
        slot.dz = dz;
      }
      count++;
    }
  }
  return count;
}

/**
 * Runs `fn` over all living enemies within `radius` of `(cx, cz)` using a recursion-safe
 * pooled scratch buffer so crit/elite/harmonic/seismic AoE bursts allocate zero arrays or objects.
 */
export function withEnemiesInRadius(
  sim: SimInternal,
  exclude: Entity,
  cx: number,
  cz: number,
  radius: number,
  minDistSq: number,
  fn: (hits: RadiusHit[], count: number) => void,
): void {
  const hits = RADIUS_POOL[radiusDepth] ?? [];
  radiusDepth++;
  try {
    const count = fillEnemiesInRadius(sim, exclude, cx, cz, radius, minDistSq, hits);
    if (count > 0) fn(hits, count);
  } finally {
    radiusDepth--;
  }
}
