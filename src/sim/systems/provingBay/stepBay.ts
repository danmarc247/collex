/** One fixed step of the bay. */

import { round2 } from '../../math/rounding';
import type { SimEvent } from '../../world/events';
import type {
  ProvingBayEvent,
  ProvingBayState,
  ProvingStepInput,
  ProvingStepResult,
} from '../../world/provingBay';
import { PROVING_AILMENTS, PROVING_BAY_CONSTANTS } from '../../world/provingModes.data';
import { buildSafetyFlags, isInsideProvingBay } from './bay';
import { damageProvingTarget } from './hits';
import { isAnyTargetDirty, restoreTarget } from './targets';
import { emitTelemetryEvent, refreshProvingTelemetry } from './telemetry';

/**
 * Advances the Proving Bay simulation by one fixed `1/60 s` step:
 *  - Decays hit-flash and active ailment proc timers.
 *  - Prunes the rolling 5-second (`300`-step) DPS interval.
 *  - Restores full HP, shield, and clears ailment stacks after `180` idle steps without hits.
 *  - Updates zero-penalty bay flags and rapid energy restoration when stepping out of the bay.
 */
export function stepProvingBay(
  bay: ProvingBayState,
  input?: ProvingStepInput,
  simEvents?: SimEvent[],
): ProvingStepResult {
  const events: ProvingBayEvent[] = bay.pendingEvents.splice(0, bay.pendingEvents.length);
  bay.tick += 1;

  for (const target of bay.targets) {
    if (target.hitFlashSteps > 0) {
      target.hitFlashSteps -= 1;
    }
    for (const ailment of PROVING_AILMENTS) {
      if (target.ailmentActiveSteps[ailment] > 0) {
        target.ailmentActiveSteps[ailment] -= 1;
      }
    }
  }

  let hadHitThisStep = false;
  if (input?.hits && input.hits.length > 0) {
    hadHitThisStep = true;
    for (const entry of input.hits) {
      const hitRes = damageProvingTarget(bay, entry.targetId, entry.hit, simEvents);
      // Drain the pending events just added by damageProvingTarget into this step's list.
      bay.pendingEvents.splice(0, bay.pendingEvents.length);
      for (const ev of hitRes.events) {
        events.push(ev);
      }
    }
  }

  let resetTriggered = false;
  if (!hadHitThisStep && isAnyTargetDirty(bay)) {
    bay.idleSteps += 1;
    if (bay.idleSteps >= PROVING_BAY_CONSTANTS.idleResetSteps) {
      for (const target of bay.targets) {
        restoreTarget(target);
      }
      bay.idleSteps = 0;
      resetTriggered = true;
      const resetEv: ProvingBayEvent = {
        type: 'provingReset',
        tick: bay.tick,
        reason: 'idle_timeout',
        mode: bay.mode,
      };
      events.push(resetEv);
      if (simEvents) {
        simEvents.push({
          type: 'bark',
          speaker: 'PROVING-04',
          line: 'Bay targets auto-reset after 3s inactivity.',
        });
      }
    }
  } else if (!isAnyTargetDirty(bay)) {
    bay.idleSteps = 0;
  }

  let playerEnergy: number | null = null;
  if (input?.player) {
    const p = input.player;
    const inBay = isInsideProvingBay(bay, p.x, p.z);
    if (inBay) {
      bay.wasInsideBay = true;
      bay.rapidEnergyRestore = false;
      if (p.energy !== undefined) {
        playerEnergy = p.energy;
      }
    } else {
      const energyMax = p.energyMax ?? 100;
      if (bay.wasInsideBay && p.energy !== undefined && p.energy < energyMax) {
        bay.rapidEnergyRestore = true;
      }
      bay.wasInsideBay = false;
      if (p.energy !== undefined) {
        if (bay.rapidEnergyRestore) {
          const nextEnergy = round2(
            Math.min(energyMax, p.energy + PROVING_BAY_CONSTANTS.rapidEnergyRestorePerStep),
          );
          playerEnergy = nextEnergy;
          if (nextEnergy >= energyMax) {
            bay.rapidEnergyRestore = false;
            events.push({
              type: 'provingSafetyTrigger',
              tick: bay.tick,
              reason: 'energy_restored',
            });
          }
        } else {
          playerEnergy = p.energy;
        }
      }
    }
    bay.safety = buildSafetyFlags(inBay, bay.rapidEnergyRestore);
  }

  const telemetry = refreshProvingTelemetry(bay);
  if (hadHitThisStep || resetTriggered) {
    const alreadyHasTelemetry = events.some((e) => e.type === 'provingTelemetry');
    if (!alreadyHasTelemetry || resetTriggered) {
      events.push(emitTelemetryEvent(bay, telemetry));
    }
  }

  bay.events = events;

  return {
    tick: bay.tick,
    mode: bay.mode,
    resetTriggered,
    telemetry,
    safety: bay.safety,
    playerEnergy,
    events,
  };
}
