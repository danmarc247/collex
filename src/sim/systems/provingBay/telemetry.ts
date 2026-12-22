/** Damage in the rolling window, hit counters and the event queue. */

import { PROVING_AILMENTS, PROVING_BAY_CONSTANTS, type ProvingAilment } from './modes.data';
import type { ProvingBayEvent, ProvingBayState, ProvingTelemetry } from './types';
import { emptyAilmentRecord, round1, round2 } from './values';

function pruneRollingWindow(bay: ProvingBayState): void {
  const cutoff = bay.tick - PROVING_BAY_CONSTANTS.dpsWindowSteps;
  while (bay.damageSamples.length > 0) {
    const oldest = bay.damageSamples[0];
    if (!oldest || oldest.tick > cutoff) break;
    bay.damageSamples.shift();
  }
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

/** Computes a deeply frozen live telemetry snapshot from the proving bay state. */
export function getProvingTelemetry(bay: ProvingBayState): ProvingTelemetry {
  pruneRollingWindow(bay);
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

  return Object.freeze({
    rollingDps,
    windowDamage,
    peakCrit: bay.peakCrit,
    totalHits: bay.totalHits,
    totalCritHits: bay.totalCritHits,
    totalDamage: round1(bay.totalDamage),
    activeAilments: Object.freeze([...activeSet]),
    ailmentBuildup: Object.freeze(buildup),
    ailmentProcs: Object.freeze({ ...bay.ailmentProcs }),
    totalAilmentProcs: bay.totalAilmentProcs,
  });
}
