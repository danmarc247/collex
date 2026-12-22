/** Delayed burst that a volatile elite leaves behind. */

import type { Act4AffixDef } from './affixes.data';

export interface Act4VolatileBurstState {
  readonly sourceId: string;
  readonly x: number;
  readonly y: number;
  readonly radiusMeters: number;
  readonly damage: number;
  readonly remainingSteps: number;
  readonly totalDelaySteps: number;
  readonly detonated: boolean;
}

export interface Act4VolatileTarget {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface Act4VolatileHitRecord {
  readonly targetId: string;
  readonly distance: number;
  readonly damage: number;
}

export interface Act4VolatileBurstStepResult {
  readonly state: Act4VolatileBurstState;
  readonly detonatedThisStep: boolean;
  readonly hits: readonly Act4VolatileHitRecord[];
}

/** Creates a delayed deterministic explosive burst when an elite with the volatile affix reaches 0 HP. */
export function createAct4VolatileDeathBurst(input: {
  readonly sourceId: string;
  readonly x: number;
  readonly y: number;
  readonly baseDamage: number;
  readonly affix: Act4AffixDef;
}): Act4VolatileBurstState | null {
  if (input.affix.deathExplosionRadius <= 0 || input.affix.deathExplosionDamageMult <= 0) {
    return null;
  }
  const delaySteps = Math.max(1, input.affix.deathExplosionDelaySteps);
  return {
    sourceId: input.sourceId,
    x: input.x,
    y: input.y,
    radiusMeters: input.affix.deathExplosionRadius,
    damage: Math.max(1, Math.round(input.baseDamage * input.affix.deathExplosionDamageMult)),
    remainingSteps: delaySteps,
    totalDelaySteps: delaySteps,
    detonated: false,
  };
}

/** Advances a volatile death burst timer by one fixed simulation step and evaluates radial hits upon detonation. */
export function stepAct4VolatileDeathBurst(
  state: Act4VolatileBurstState,
  targets: readonly Act4VolatileTarget[] = [],
): Act4VolatileBurstStepResult {
  if (state.detonated) {
    return { state, detonatedThisStep: false, hits: [] };
  }

  const nextRemaining = Math.max(0, state.remainingSteps - 1);
  if (nextRemaining > 0) {
    return {
      state: { ...state, remainingSteps: nextRemaining },
      detonatedThisStep: false,
      hits: [],
    };
  }

  const hits: Act4VolatileHitRecord[] = [];
  for (const target of targets) {
    const distance = Math.hypot(target.x - state.x, target.y - state.y);
    if (distance <= state.radiusMeters + target.radius + 1e-9) {
      hits.push({
        targetId: target.id,
        distance: Number(distance.toFixed(4)),
        damage: state.damage,
      });
    }
  }

  return {
    state: { ...state, remainingSteps: 0, detonated: true },
    detonatedThisStep: true,
    hits,
  };
}
