/** Frozen snapshot of the bay for the HUD and tests. */

import { round2 } from '../../math/rounding';
import type { ProvingBaySnapshot, ProvingBayState, ProvingTargetSnapshot } from '../../world/provingBay';
import { PROVING_BAY_CONSTANTS } from '../../world/provingModes.data';
import { getProvingTelemetry } from './telemetry';

/** Returns a deeply frozen, timestamp-free deterministic snapshot of the Proving Bay state. */
export function snapshotProvingBay(bay: ProvingBayState): ProvingBaySnapshot {
  const telemetry = getProvingTelemetry(bay);
  const targets: ProvingTargetSnapshot[] = bay.targets.map((t) =>
    Object.freeze({
      id: t.id,
      entityId: t.entityId,
      index: t.index,
      mode: t.mode,
      elite: t.elite,
      x: t.x,
      z: t.z,
      radius: t.radius,
      hp: t.hp,
      maxHp: t.maxHp,
      shield: t.shield,
      maxShield: t.maxShield,
      armor: t.armor,
      damageReduction: t.damageReduction,
      ailmentResistance: t.ailmentResistance,
      staggerResist: t.staggerResist,
      hitFlashSteps: t.hitFlashSteps,
      hitFlashIntensity: round2(t.hitFlashSteps / PROVING_BAY_CONSTANTS.hitFlashSteps),
      lastHitTick: t.lastHitTick,
      defeated: t.defeated,
      ailmentBuildup: Object.freeze({ ...t.ailmentBuildup }),
      ailmentActiveSteps: Object.freeze({ ...t.ailmentActiveSteps }),
      ailmentProcs: Object.freeze({ ...t.ailmentProcs }),
    }),
  );

  return Object.freeze({
    seed: bay.seed,
    tick: bay.tick,
    mode: bay.mode,
    idleSteps: bay.idleSteps,
    idleResetSteps: PROVING_BAY_CONSTANTS.idleResetSteps,
    center: bay.center,
    bounds: bay.bounds,
    entrance: bay.entrance,
    targets: Object.freeze(targets),
    telemetry,
    safety: bay.safety,
  });
}
