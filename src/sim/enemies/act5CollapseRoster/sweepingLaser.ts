/** Finale attack: rotating laser beams. */

import { normalizeAngleRad, TAU } from '../../math/angles';
import { pointToSegmentDistance } from '../../math/segments';
import { ACT5_FINALE_ATTACK_SPECS, ACT5_FINALE_BOSS_SPEC, type Act5FinaleBossPhase } from './bosses.data';
import { round4 } from './constants';

export interface Act5SweepingLaserState {
  readonly originX: number;
  readonly originY: number;
  readonly angleRad: number;
  readonly angularVelocityRadPerStep: number;
  readonly beamCount: number;
  readonly rangeMeters: number;
  readonly beamWidthMeters: number;
  readonly remainingSteps: number;
  readonly damage: number;
}

/** Creates a Phase 2+ sweeping laser state across the folded Wet Room chamber. */
export function createAct5SweepingLaser(
  originX: number,
  originY: number,
  startAngleRad: number,
  phase: Act5FinaleBossPhase = 2,
): Act5SweepingLaserState {
  const spec = ACT5_FINALE_ATTACK_SPECS.dimensional_fold_laser_sweep;
  const phaseSpec = ACT5_FINALE_BOSS_SPEC.phases[phase];
  return {
    originX,
    originY,
    angleRad: normalizeAngleRad(startAngleRad),
    angularVelocityRadPerStep: round4(spec.arcRad / spec.activeSteps),
    beamCount: spec.beamCount,
    rangeMeters: spec.rangeMeters,
    beamWidthMeters: spec.beamWidthMeters,
    remainingSteps: spec.activeSteps,
    damage: Math.round(ACT5_FINALE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier),
  };
}

/** Advances sweeping lasers by one step and checks intersection with the target. */
export function stepAct5SweepingLaser(
  laser: Act5SweepingLaserState,
  target: { readonly x: number; readonly y: number; readonly radius: number },
): { readonly laser: Act5SweepingLaserState; readonly hitPlayer: boolean; readonly damage: number } {
  if (laser.remainingSteps <= 0) {
    return { laser, hitPlayer: false, damage: 0 };
  }

  const nextAngle = normalizeAngleRad(laser.angleRad + laser.angularVelocityRadPerStep);
  const nextRemaining = laser.remainingSteps - 1;
  let hitPlayer = false;

  for (let i = 0; i < laser.beamCount; i++) {
    const beamAngle = normalizeAngleRad(nextAngle + (i * TAU) / Math.max(1, laser.beamCount));
    const endX = laser.originX + Math.cos(beamAngle) * laser.rangeMeters;
    const endY = laser.originY + Math.sin(beamAngle) * laser.rangeMeters;
    const dist = pointToSegmentDistance(target.x, target.y, laser.originX, laser.originY, endX, endY);
    if (dist <= laser.beamWidthMeters * 0.5 + target.radius) {
      hitPlayer = true;
      break;
    }
  }

  return {
    laser: {
      ...laser,
      angleRad: nextAngle,
      remainingSteps: nextRemaining,
    },
    hitPlayer,
    damage: hitPlayer ? laser.damage : 0,
  };
}
