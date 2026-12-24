/** A hit on a target: armor, shield, ailments and events. */

import { round1 } from '../../math/rounding';
import type { SimEvent } from '../../world/events';
import type {
  ProvingBayEvent,
  ProvingBayState,
  ProvingHitInput,
  ProvingHitResult,
} from '../../world/provingBay';
import { PROVING_AILMENTS, PROVING_BAY_CONSTANTS, type ProvingAilment } from '../../world/provingModes.data';
import { emitTelemetryEvent, pushEvent, refreshProvingTelemetry } from './telemetry';

/**
 * Applies a player hit and optional ailment buildup to a proving bay target.
 * Updates rolling 5s DPS, peak crit, total hits, hit-flash timer (6 ticks), and resets the idle timer.
 */
export function damageProvingTarget(
  bay: ProvingBayState,
  targetId: string,
  input: ProvingHitInput,
  simEvents?: SimEvent[],
): ProvingHitResult {
  const target = bay.targets.find((t) => t.id === targetId);
  if (!target) {
    throw new Error(`Unknown proving target: ${targetId}`);
  }

  const crit = Boolean(input.crit);
  const critMult = crit && input.critMult !== undefined ? Math.max(1, input.critMult) : 1;
  const rawIncoming = Math.max(0, input.amount) * critMult;

  let effectiveDamage = 0;
  if (rawIncoming > 0) {
    if (input.ignoreArmor) {
      effectiveDamage = Math.max(1, round1(rawIncoming));
    } else {
      const afterDR = rawIncoming * (1 - target.damageReduction);
      const armorFactor = 100 / (100 + Math.max(0, target.armor));
      effectiveDamage = Math.max(1, round1(afterDR * armorFactor));
    }
  }

  const prevHp = target.hp;
  const shieldAbsorbed = round1(Math.min(target.shield, effectiveDamage));
  target.shield = round1(Math.max(0, target.shield - shieldAbsorbed));

  const hpDamage = round1(Math.max(0, effectiveDamage - shieldAbsorbed));
  target.hp = round1(Math.max(0, target.hp - hpDamage));
  const killed = prevHp > 0 && target.hp <= 0;
  if (target.hp <= 0) {
    target.defeated = true;
  }

  if (effectiveDamage > 0) {
    target.hitFlashSteps = PROVING_BAY_CONSTANTS.hitFlashSteps;
    target.lastHitTick = bay.tick;
    bay.idleSteps = 0;
    bay.totalHits += 1;
    bay.totalDamage = round1(bay.totalDamage + effectiveDamage);
    bay.damageSamples.push({
      tick: bay.tick,
      amount: effectiveDamage,
      crit,
      targetId: target.id,
    });
    if (crit) {
      bay.totalCritHits += 1;
      if (effectiveDamage > bay.peakCrit) {
        bay.peakCrit = effectiveDamage;
      }
    }
  }

  const stepEvents: ProvingBayEvent[] = [];
  const hitEv: ProvingBayEvent = {
    type: 'provingHit',
    tick: bay.tick,
    targetId: target.id,
    amount: effectiveDamage,
    shieldAbsorbed,
    hpDamage,
    crit,
    killed,
  };
  stepEvents.push(hitEv);
  pushEvent(bay, hitEv);

  if (simEvents) {
    simEvents.push({
      type: 'hit',
      target: target.entityId,
      x: target.x,
      z: target.z,
      amount: effectiveDamage,
      crit,
      player: false,
      killed,
    });
  }

  const proccedAilments: ProvingAilment[] = [];
  if (input.ailments) {
    for (const ailment of PROVING_AILMENTS) {
      const baseBuildup = input.ailments[ailment];
      if (!baseBuildup || baseBuildup <= 0) continue;
      const resistScale = 1 - target.ailmentResistance;
      const effectiveBuildup = round1(baseBuildup * resistScale);
      if (effectiveBuildup <= 0) continue;
      bay.idleSteps = 0;
      target.ailmentBuildup[ailment] = round1(target.ailmentBuildup[ailment] + effectiveBuildup);

      while (target.ailmentBuildup[ailment] >= PROVING_BAY_CONSTANTS.ailmentProcThreshold) {
        target.ailmentBuildup[ailment] = round1(
          target.ailmentBuildup[ailment] - PROVING_BAY_CONSTANTS.ailmentProcThreshold,
        );
        target.ailmentActiveSteps[ailment] = PROVING_BAY_CONSTANTS.ailmentProcDurationSteps;
        target.ailmentProcs[ailment] += 1;
        bay.ailmentProcs[ailment] += 1;
        bay.totalAilmentProcs += 1;
        proccedAilments.push(ailment);

        const procEv: ProvingBayEvent = {
          type: 'provingAilmentProc',
          tick: bay.tick,
          targetId: target.id,
          ailment,
          procCount: target.ailmentProcs[ailment],
        };
        stepEvents.push(procEv);
        pushEvent(bay, procEv);

        if (simEvents && ailment === 'shock') {
          simEvents.push({
            type: 'static',
            x: target.x,
            z: target.z,
            radius: 1.5,
          });
        }
      }
    }
  }

  const telemetry = refreshProvingTelemetry(bay);
  const telEv = emitTelemetryEvent(bay, telemetry);
  stepEvents.push(telEv);
  pushEvent(bay, telEv);

  return {
    targetId: target.id,
    effectiveDamage,
    shieldAbsorbed,
    hpDamage,
    crit,
    killed,
    proccedAilments,
    telemetry,
    events: stepEvents,
  };
}
