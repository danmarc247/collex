/** Damage in the rolling window, hit counters and the event queue. */

import { round1, round2 } from '../../math/rounding';
import type { ProvingBayEvent, ProvingBayState, ProvingTelemetry } from '../../world/provingBay';
import { PROVING_AILMENTS, PROVING_BAY_CONSTANTS, type ProvingAilment } from '../../world/provingModes.data';
import { emptyAilmentRecord } from './values';

function pruneRollingWindow(bay: ProvingBayState): void {
  const cutoff = bay.tick - PROVING_BAY_CONSTANTS.dpsWindowSteps;
  let expired = 0;
  for (const sample of bay.damageSamples) {
    if (sample.tick > cutoff) break;
    expired++;
  }
  if (expired > 0) bay.damageSamples.splice(0, expired);
}

export function clearTelemetryCounters(bay: ProvingBayState): void {
  bay.damageSamples = [];
  bay.peakCrit = 0;
  bay.totalHits = 0;
  bay.totalCritHits = 0;
  bay.totalDamage = 0;
  bay.ailmentProcs = emptyAilmentRecord();
  bay.totalAilmentProcs = 0;
}

export function pushEvent(bay: ProvingBayState, event: ProvingBayEvent): void {
  bay.pendingEvents.push(event);
  bay.events.push(event);
}

export function emitTelemetryEvent(bay: ProvingBayState, telemetry: ProvingTelemetry): ProvingBayEvent {
  return {
    type: 'provingTelemetry',
    tick: bay.tick,
    mode: bay.mode,
    rollingDps: telemetry.rollingDps,
    peakCrit: telemetry.peakCrit,
    totalHits: telemetry.totalHits,
    totalAilmentProcs: telemetry.totalAilmentProcs,
    activeAilments: telemetry.activeAilments,
  };
}

/** Reading the HUD or taking a snapshot must never prune simulation state. */
export function getProvingTelemetry(bay: ProvingBayState): ProvingTelemetry {
  return bay.telemetry ?? computeTelemetry(bay);
}

/** Publish after a simulation change. Reuse the frozen result while the display is unchanged. */
export function refreshProvingTelemetry(bay: ProvingBayState): ProvingTelemetry {
  pruneRollingWindow(bay);
  bay.telemetry = computeTelemetry(bay);
  return bay.telemetry;
}

function computeTelemetry(bay: ProvingBayState): ProvingTelemetry {
  let windowDamage = 0;
  for (const sample of bay.damageSamples) {
    windowDamage += sample.amount;
  }
  windowDamage = round1(windowDamage);
  const rollingDps = round2(windowDamage / PROVING_BAY_CONSTANTS.dpsWindowSeconds);

  const buildup = emptyAilmentRecord();
  const activeSet = new Set<ProvingAilment>();
  for (const target of bay.targets) {
    for (const ailment of PROVING_AILMENTS) {
      if (target.ailmentBuildup[ailment] > buildup[ailment]) {
        buildup[ailment] = round1(target.ailmentBuildup[ailment]);
      }
      if (target.ailmentActiveSteps[ailment] > 0) {
        activeSet.add(ailment);
      }
    }
  }

  const prev = bay.telemetry;
  const activeAilments = [...activeSet];
  const totalDamage = round1(bay.totalDamage);
  if (
    prev &&
    prev.windowDamage === windowDamage &&
    prev.peakCrit === bay.peakCrit &&
    prev.totalHits === bay.totalHits &&
    prev.totalCritHits === bay.totalCritHits &&
    prev.totalDamage === totalDamage &&
    prev.totalAilmentProcs === bay.totalAilmentProcs &&
    prev.activeAilments.length === activeAilments.length &&
    prev.activeAilments.every((name, i) => name === activeAilments[i]) &&
    PROVING_AILMENTS.every(
      (name) =>
        prev.ailmentBuildup[name] === buildup[name] && prev.ailmentProcs[name] === bay.ailmentProcs[name],
    )
  ) {
    return prev;
  }

  return Object.freeze({
    rollingDps,
    windowDamage,
    peakCrit: bay.peakCrit,
    totalHits: bay.totalHits,
    totalCritHits: bay.totalCritHits,
    totalDamage,
    activeAilments: Object.freeze(activeAilments),
    ailmentBuildup: Object.freeze(buildup),
    ailmentProcs: Object.freeze({ ...bay.ailmentProcs }),
    totalAilmentProcs: bay.totalAilmentProcs,
  });
}
