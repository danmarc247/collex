import { round4 } from '../../math/rounding';
import { clamp } from '../internal';
import { damageCoolantConduit, damageSlagCanister } from './containers';
import { damageCover } from './cover';
import { applyUnitDamage } from './damage';
import { compareIds, normalizeDir, rayAabbIntersect, rayCircleIntersect } from './geometry';
import { HAZARD_TUNING } from './tuning.data';
import type { TrapSimState } from './types';

export interface ProjectileShotInput {
  readonly id: string;
  readonly originX: number;
  readonly originZ: number;
  readonly dirX: number;
  readonly dirZ: number;
  readonly maxRange: number;
  readonly damage: number;
  readonly radius?: number;
  /** High-caliber penetration factor (> 0 enables carrying remaining damage through destroyed cover). */
  readonly penetration?: number;
  /** Maximum fraction of original shot damage allowed to carry through cover (clamped attenuation). */
  readonly maxCarryRatio?: number;
  readonly ignoreUnitId?: string;
}

export interface ProjectileShotResult {
  readonly hitIds: string[];
  readonly penetratedCoverIds: string[];
  readonly carriedDamage: number;
  readonly stoppedByWall: boolean;
}

interface RayHitCandidate {
  readonly t: number;
  readonly kind: 'unit' | 'cover' | 'slag' | 'conduit';
  readonly id: string;
}

/**
 * Resolves a deterministic projectile ray against walls, destructible cover (with high-caliber
 * penetration carry-through and clamped attenuation), hazards, and units.
 */
export function resolveProjectileShot(state: TrapSimState, shot: ProjectileShotInput): ProjectileShotResult {
  const dir = normalizeDir(shot.dirX, shot.dirZ);
  const projRadius = shot.radius ?? 0.15;
  const penetration = Math.max(0, shot.penetration ?? 0);
  const maxCarryRatio = clamp(
    shot.maxCarryRatio ?? HAZARD_TUNING.penetration.defaultMaxCarryRatio,
    HAZARD_TUNING.penetration.minAttenuation,
    1,
  );

  let wallRange = shot.maxRange;
  let stoppedByWall = false;
  for (const w of state.walls) {
    const t = rayAabbIntersect(shot.originX, shot.originZ, dir.x, dir.z, w.minX, w.minZ, w.maxX, w.maxZ);
    if (t !== null && t < wallRange) {
      wallRange = t;
      stoppedByWall = true;
    }
  }

  const candidates: RayHitCandidate[] = [];
  for (const u of state.units) {
    if (!u.alive || u.id === shot.ignoreUnitId) continue;
    const t = rayCircleIntersect(shot.originX, shot.originZ, dir.x, dir.z, u.x, u.z, u.radius + projRadius);
    if (t !== null && t <= wallRange) {
      candidates.push({ t, kind: 'unit', id: u.id });
    }
  }
  for (const c of state.covers) {
    if (!c.blocksProjectiles || c.integrity === 'destroyed') continue;
    const t = rayCircleIntersect(shot.originX, shot.originZ, dir.x, dir.z, c.x, c.z, c.radius + projRadius);
    if (t !== null && t <= wallRange) {
      candidates.push({ t, kind: 'cover', id: c.id });
    }
  }
  for (const s of state.slagCanisters) {
    if (s.detonated) continue;
    const t = rayCircleIntersect(shot.originX, shot.originZ, dir.x, dir.z, s.x, s.z, s.radius + projRadius);
    if (t !== null && t <= wallRange) {
      candidates.push({ t, kind: 'slag', id: s.id });
    }
  }
  for (const cc of state.coolantConduits) {
    if (cc.ruptured) continue;
    const t = rayCircleIntersect(
      shot.originX,
      shot.originZ,
      dir.x,
      dir.z,
      cc.x,
      cc.z,
      cc.radius + projRadius,
    );
    if (t !== null && t <= wallRange) {
      candidates.push({ t, kind: 'conduit', id: cc.id });
    }
  }

  candidates.sort((a, b) => a.t - b.t || compareIds(a.kind, b.kind) || compareIds(a.id, b.id));

  let remainingDamage = shot.damage;
  let lastCarriedDamage = 0;
  const hitIds: string[] = [];
  const penetratedCoverIds: string[] = [];
  let activePenetrationEvent: {
    coverId: string;
    initialDamage: number;
    carriedDamage: number;
    attenuation: number;
    hitUnitIds: string[];
  } | null = null;

  for (const cand of candidates) {
    if (remainingDamage <= 0) break;

    if (cand.kind === 'slag') {
      hitIds.push(cand.id);
      damageSlagCanister(state, cand.id, remainingDamage);
      break;
    }

    if (cand.kind === 'conduit') {
      hitIds.push(cand.id);
      damageCoolantConduit(state, cand.id, remainingDamage);
      break;
    }

    if (cand.kind === 'unit') {
      const unit = state.units.find((u) => u.id === cand.id);
      if (!unit?.alive) continue;
      hitIds.push(unit.id);
      applyUnitDamage(state, unit, remainingDamage, 'projectile', shot.id);
      if (activePenetrationEvent) {
        activePenetrationEvent.hitUnitIds.push(unit.id);
      }
      break;
    }

    if (cand.kind === 'cover') {
      const cover = state.covers.find((c) => c.id === cand.id);
      if (!cover?.blocksProjectiles || cover.integrity === 'destroyed') continue;

      hitIds.push(cover.id);
      const initialDamage = remainingDamage;
      const res = damageCover(state, cover.id, initialDamage);

      const canCarryThrough = penetration > 0 && (res.destroyed || cover.integrity === 'shattered');
      if (!canCarryThrough) {
        remainingDamage = 0;
        break;
      }

      const unblockedExcess = Math.max(0, initialDamage - res.hpBefore);
      if (unblockedExcess <= 0) {
        remainingDamage = 0;
        break;
      }

      const attenuation = clamp(penetration, HAZARD_TUNING.penetration.minAttenuation, maxCarryRatio);
      const carried = round4(clamp(unblockedExcess * attenuation, 0, shot.damage * maxCarryRatio));
      if (carried <= 0) {
        remainingDamage = 0;
        break;
      }

      remainingDamage = carried;
      lastCarriedDamage = carried;
      penetratedCoverIds.push(cover.id);
      activePenetrationEvent = {
        coverId: cover.id,
        initialDamage: round4(initialDamage),
        carriedDamage: carried,
        attenuation: round4(attenuation),
        hitUnitIds: [],
      };
      state.events.push({
        type: 'projectilePenetrated',
        projectileId: shot.id,
        coverId: activePenetrationEvent.coverId,
        initialDamage: activePenetrationEvent.initialDamage,
        carriedDamage: activePenetrationEvent.carriedDamage,
        attenuation: activePenetrationEvent.attenuation,
        hitUnitIds: activePenetrationEvent.hitUnitIds,
      });
    }
  }

  return {
    hitIds,
    penetratedCoverIds,
    carriedDamage: lastCarriedDamage,
    stoppedByWall: stoppedByWall && hitIds.length === 0,
  };
}
