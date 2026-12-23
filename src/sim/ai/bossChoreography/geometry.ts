import { createRng, deriveSeed } from '../../rng';
import type { BossPhase } from '../bossCadence';
import { type BossPatternId, type BossPatternPlan, DEG, resolvePatternPlan, TAU } from './patterns';
import type { BossAttackInstance, BossTelegraphSegment } from './types';

/** Shortest signed angle difference in `[-PI, PI]`. */
export function angleDiff(a: number, b: number): number {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** Shortest distance from point `(px, pz)` to line segment `(x1, z1)-(x2, z2)`. */
function pointToSegmentDist(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number {
  const vx = x2 - x1;
  const vz = z2 - z1;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 1e-12) return Math.hypot(px - x1, pz - z1);
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (pz - z1) * vz) / lenSq));
  const projX = x1 + vx * t;
  const projZ = z1 + vz * t;
  return Math.hypot(px - projX, pz - projZ);
}

/** Builds deterministic world-space telegraph & hit segments for a concrete attack instance. */
export function buildAttackSegments(
  plan: BossPatternPlan,
  originX: number,
  originZ: number,
  angle: number,
  seed: number,
  attackIndex: number,
): readonly BossTelegraphSegment[] {
  const segments: BossTelegraphSegment[] = [];
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);

  switch (plan.pattern) {
    case 'cleave_sweep': {
      // Multi-ribbon concentric arc bands spanning inner-to-outer cleave reach.
      const count = plan.subCount;
      for (let i = 0; i < count; i++) {
        const fraction = count === 1 ? 1 : 0.48 + (0.52 * i) / (count - 1);
        const radius = Number((plan.rangeMeters * fraction).toFixed(3));
        const endX = Number((originX + sin * radius).toFixed(4));
        const endZ = Number((originZ + cos * radius).toFixed(4));
        segments.push({
          kind: 'arc_ribbon',
          index: i,
          startX: originX,
          startZ: originZ,
          endX,
          endZ,
          angle,
          arcRad: plan.arcRad,
          radiusMeters: radius,
          widthMeters: plan.widthMeters,
        });
      }
      break;
    }

    case 'halo_charge': {
      // Concentric geometric halo charge rings from innerRadiusMeters to rangeMeters.
      const count = plan.subCount;
      const span = Math.max(0.5, plan.rangeMeters - plan.innerRadiusMeters);
      for (let i = 0; i < count; i++) {
        const fraction = count === 1 ? 1 : i / (count - 1);
        const radius = Number((plan.innerRadiusMeters + span * fraction).toFixed(3));
        segments.push({
          kind: 'halo_ring',
          index: i,
          startX: originX,
          startZ: originZ,
          endX: originX,
          endZ: originZ,
          angle: 0,
          arcRad: TAU,
          radiusMeters: radius,
          widthMeters: plan.widthMeters,
        });
      }
      break;
    }

    case 'piercing_lance': {
      // Primary axial beam + phase-escalated flank rails along the firing vector.
      const count = plan.subCount;
      const spreadStep = 14 * DEG;
      for (let i = 0; i < count; i++) {
        const offsetIndex = i - (count - 1) / 2;
        const rayAngle = angle + offsetIndex * spreadStep;
        const endX = Number((originX + Math.sin(rayAngle) * plan.rangeMeters).toFixed(4));
        const endZ = Number((originZ + Math.cos(rayAngle) * plan.rangeMeters).toFixed(4));
        segments.push({
          kind: 'beam_ray',
          index: i,
          startX: originX,
          startZ: originZ,
          endX,
          endZ,
          angle: rayAngle,
          arcRad: plan.arcRad,
          radiusMeters: plan.rangeMeters,
          widthMeters: i === Math.floor(count / 2) ? plan.widthMeters : plan.widthMeters * 0.75,
        });
      }
      break;
    }

    case 'ground_fissure': {
      // Primary branching ground lightning fissures + deterministic forked sub-branches.
      const rng = createRng(deriveSeed(seed, `fissure:${attackIndex}:p${plan.phase}`));
      const primaryCount = plan.subCount;
      const halfCone = plan.arcRad * 0.5;
      let segIdx = 0;

      for (let i = 0; i < primaryCount; i++) {
        const t = primaryCount === 1 ? 0 : (i / (primaryCount - 1)) * 2 - 1;
        const jitter = rng.range(-6 * DEG, 6 * DEG);
        const branchAngle = angle + t * halfCone + jitter;
        const branchLen = Number((plan.rangeMeters * rng.range(0.84, 1.0)).toFixed(3));
        const sx = Number((originX + Math.sin(branchAngle) * plan.innerRadiusMeters).toFixed(4));
        const sz = Number((originZ + Math.cos(branchAngle) * plan.innerRadiusMeters).toFixed(4));
        const ex = Number((originX + Math.sin(branchAngle) * branchLen).toFixed(4));
        const ez = Number((originZ + Math.cos(branchAngle) * branchLen).toFixed(4));

        segments.push({
          kind: 'fissure_branch',
          index: segIdx++,
          startX: sx,
          startZ: sz,
          endX: ex,
          endZ: ez,
          angle: branchAngle,
          arcRad: 0,
          radiusMeters: branchLen,
          widthMeters: plan.widthMeters,
        });

        // Deterministic secondary fork splitting out from the midpoint in Phases 2 and 3 (and center in Phase 1).
        if (plan.phase >= 2 || i === Math.floor(primaryCount / 2)) {
          const midDist = branchLen * 0.52;
          const mx = Number((originX + Math.sin(branchAngle) * midDist).toFixed(4));
          const mz = Number((originZ + Math.cos(branchAngle) * midDist).toFixed(4));
          const forkSide = i % 2 === 0 ? 1 : -1;
          const forkAngle = branchAngle + forkSide * rng.range(20 * DEG, 34 * DEG);
          const forkLen = branchLen * 0.48;
          const fx = Number((mx + Math.sin(forkAngle) * forkLen).toFixed(4));
          const fz = Number((mz + Math.cos(forkAngle) * forkLen).toFixed(4));
          segments.push({
            kind: 'fissure_branch',
            index: segIdx++,
            startX: mx,
            startZ: mz,
            endX: fx,
            endZ: fz,
            angle: forkAngle,
            arcRad: 0,
            radiusMeters: Number(forkLen.toFixed(3)),
            widthMeters: Number((plan.widthMeters * 0.8).toFixed(3)),
          });
        }
      }
      break;
    }
  }

  return segments;
}

/** Instantiates a concrete world-space attack instance from coordinates and phase. */
export function createBossAttackInstance(
  pattern: BossPatternId,
  phase: BossPhase,
  seed: number,
  attackIndex: number,
  originX: number,
  originZ: number,
  targetX: number,
  targetZ: number,
): BossAttackInstance {
  const plan = resolvePatternPlan(pattern, phase);
  const dx = targetX - originX;
  const dz = targetZ - originZ;
  const angle = Math.hypot(dx, dz) > 1e-6 ? Math.atan2(dx, dz) : 0;
  const segments = buildAttackSegments(plan, originX, originZ, angle, seed, attackIndex);

  return {
    attackIndex,
    pattern,
    phase,
    callout: plan.callout,
    shape: plan.shape,
    originX,
    originZ,
    targetX,
    targetZ,
    angle,
    windupTicks: plan.windupTicks,
    activeTicks: plan.activeTicks,
    recoveryTicks: plan.recoveryTicks,
    arcRad: plan.arcRad,
    rangeMeters: plan.rangeMeters,
    innerRadiusMeters: plan.innerRadiusMeters,
    widthMeters: plan.widthMeters,
    subCount: plan.subCount,
    damageMultiplier: plan.damageMultiplier,
    knockbackMeters: plan.knockbackMeters,
    segments,
  };
}

/**
 * Pure hit-test against a resolved `BossAttackInstance` for a circular target body.
 * Matches Collex's fixed-step coordinate frame (`x`, `z`, `atan2(dx, dz)`).
 */
export function isPointInBossAttack(
  attack: BossAttackInstance,
  px: number,
  pz: number,
  targetRadius = 0.4,
): boolean {
  const dx = px - attack.originX;
  const dz = pz - attack.originZ;
  const dist = Math.hypot(dx, dz);

  switch (attack.pattern) {
    case 'cleave_sweep': {
      if (dist > attack.rangeMeters + targetRadius) return false;
      if (attack.arcRad >= TAU || dist < 1e-6) return true;
      const hitAngle = Math.atan2(dx, dz);
      const pad = Math.asin(Math.min(1, targetRadius / dist));
      return Math.abs(angleDiff(hitAngle, attack.angle)) <= attack.arcRad * 0.5 + pad;
    }

    case 'halo_charge': {
      return (
        dist >= Math.max(0, attack.innerRadiusMeters - targetRadius) &&
        dist <= attack.rangeMeters + targetRadius
      );
    }

    case 'piercing_lance':
    case 'ground_fissure': {
      for (const seg of attack.segments) {
        const halfWidth = seg.widthMeters * 0.5 + targetRadius;
        if (pointToSegmentDist(px, pz, seg.startX, seg.startZ, seg.endX, seg.endZ) <= halfWidth) {
          return true;
        }
      }
      return false;
    }
  }
}
