/** Finale attack: expanding ring the player has to jump over. */

import { ACT5_FINALE_ATTACK_SPECS, ACT5_FINALE_BOSS_SPEC, type Act5FinaleBossPhase } from './bosses.data';
import { round4 } from './constants';

export interface Act5ResonanceShockwaveRing {
  readonly originX: number;
  readonly originY: number;
  readonly currentRadiusMeters: number;
  readonly thicknessMeters: number;
  readonly maxRadiusMeters: number;
  readonly speedMetersPerStep: number;
  readonly damage: number;
  readonly requiresJump: true;
  readonly active: boolean;
}

/** Creates an expanding Wet Room resonance shockwave ring that requires jumping to clear. */
export function createAct5ResonanceShockwave(
  originX: number,
  originY: number,
  phase: Act5FinaleBossPhase = 1,
): Act5ResonanceShockwaveRing {
  const spec = ACT5_FINALE_ATTACK_SPECS.resonance_shockwave_ring;
  const phaseSpec = ACT5_FINALE_BOSS_SPEC.phases[phase];
  return {
    originX,
    originY,
    currentRadiusMeters: spec.innerRadiusMeters,
    thicknessMeters: spec.ringThicknessMeters,
    maxRadiusMeters: spec.rangeMeters,
    speedMetersPerStep: round4((spec.rangeMeters - spec.innerRadiusMeters) / spec.activeSteps),
    damage: Math.round(ACT5_FINALE_BOSS_SPEC.baseDamage * spec.damageMult * phaseSpec.damageMultiplier),
    requiresJump: true,
    active: true,
  };
}

/** Advances an expanding resonance shockwave ring by one step and checks grounded vs jumped player collision. */
export function stepAct5ResonanceShockwave(
  ring: Act5ResonanceShockwaveRing,
  player: { readonly x: number; readonly y: number; readonly radius: number; readonly jumping: boolean },
): { readonly ring: Act5ResonanceShockwaveRing; readonly hitPlayer: boolean; readonly damage: number } {
  if (!ring.active) {
    return { ring, hitPlayer: false, damage: 0 };
  }

  const nextRadius = round4(ring.currentRadiusMeters + ring.speedMetersPerStep);
  const stillActive = nextRadius <= ring.maxRadiusMeters;
  const dist = Math.hypot(player.x - ring.originX, player.y - ring.originY);
  const halfBand = ring.thicknessMeters * 0.5 + player.radius;
  const inRingBand = Math.abs(dist - nextRadius) <= halfBand;
  const hitPlayer = stillActive && inRingBand && !player.jumping;

  return {
    ring: {
      ...ring,
      currentRadiusMeters: nextRadius,
      active: stillActive,
    },
    hitPlayer,
    damage: hitPlayer ? ring.damage : 0,
  };
}
