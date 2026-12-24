/** Floor hazards of the Foundry: which are active, which cells they cover, what they touch. */

import { hexToWorld } from '../core';
import { cellAt } from '../world/nav';
import type { NavGrid, Sim } from '../world/sim';
import { POOL_HAZARD_MARGIN, VENT_HAZARD_MARGIN } from './limits.data';
import { tmpWorld } from './scratch';

export interface FloorHazardZone {
  x: number;
  z: number;
  radius: number;
  urgent: boolean;
  /** Ends by itself, so waiting beside it is better than crossing it. */
  passes: boolean;
}

export function collectActiveFloorHazards(sim: Sim): FloorHazardZone[] {
  const act2 = sim.act2Hazards;
  if (!act2) return [];
  const hazards: FloorHazardZone[] = [];
  for (const vent of act2.vents) {
    if (vent.phase === 'telegraph' || vent.phase === 'erupting') {
      hazards.push({
        x: vent.spec.x,
        z: vent.spec.z,
        radius: vent.spec.radius + VENT_HAZARD_MARGIN,
        urgent: true,
        passes: true,
      });
    }
  }
  const surgeScale = Math.max(1, act2.surge.activeRadiusScale);
  const highSurge = act2.surge.phase === 'high_surge';
  for (const pool of act2.pools) {
    if (
      pool.damagePerStep > 0 ||
      pool.thermalPerStep > 0 ||
      pool.kind === 'molten_sodium' ||
      pool.kind === 'ferrofluid'
    ) {
      const scale = pool.kind === 'ferrofluid' ? surgeScale : 1;
      hazards.push({
        x: pool.x,
        z: pool.z,
        radius: pool.baseRadius * scale + POOL_HAZARD_MARGIN,
        urgent: pool.damagePerStep > 0 || (pool.kind === 'ferrofluid' && highSurge),
        passes: pool.kind === 'ferrofluid',
      });
    }
  }
  return hazards;
}

export function buildHazardCellSet(nav: NavGrid, hazards: readonly FloorHazardZone[]): Set<number> | null {
  if (hazards.length === 0) return null;
  const set = new Set<number>();
  const { w, h, walk } = nav;
  for (const hz of hazards) {
    const center = cellAt(nav, hz.x, hz.z);
    if (center < 0) continue;
    const cc = center % w;
    const cr = (center - cc) / w;
    const span = Math.ceil(hz.radius * 2) + 2;
    const r2 = hz.radius * hz.radius;
    const minC = Math.max(0, cc - span);
    const maxC = Math.min(w - 1, cc + span);
    const minR = Math.max(0, cr - span);
    const maxR = Math.min(h - 1, cr + span);
    for (let row = minR; row <= maxR; row++) {
      for (let col = minC; col <= maxC; col++) {
        const idx = row * w + col;
        if (walk[idx] !== 1) continue;
        const pt = hexToWorld(col, row, tmpWorld);
        const dx = pt.x - hz.x;
        const dz = pt.z - hz.z;
        if (dx * dx + dz * dz <= r2) {
          set.add(idx);
        }
      }
    }
  }
  return set.size > 0 ? set : null;
}

export function segmentHitsHazard(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  hazards: readonly FloorHazardZone[],
): boolean {
  if (hazards.length === 0) return false;
  const vx = x1 - x0;
  const vz = z1 - z0;
  const lenSq = vx * vx + vz * vz;
  for (const hz of hazards) {
    let t = 0;
    if (lenSq > 1e-6) {
      t = ((hz.x - x0) * vx + (hz.z - z0) * vz) / lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    }
    const cx = x0 + vx * t;
    const cz = z0 + vz * t;
    const dx = hz.x - cx;
    const dz = hz.z - cz;
    if (dx * dx + dz * dz <= hz.radius * hz.radius) {
      return true;
    }
  }
  return false;
}

export function findOverlappingHazard(
  px: number,
  pz: number,
  hazards: readonly FloorHazardZone[],
): FloorHazardZone | null {
  let best: FloorHazardZone | null = null;
  let bestDist = Infinity;
  for (const hz of hazards) {
    if (!hz.urgent) continue;
    const dist = Math.hypot(px - hz.x, pz - hz.z);
    if (dist <= hz.radius && dist < bestDist - 1e-5) {
      bestDist = dist;
      best = hz;
    }
  }
  return best;
}
