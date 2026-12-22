/** Survival passives section: unlocked, running and cooling down. */

import {
  PASSIVE_DEFS,
  type PassiveSkillsState,
  SURVIVAL_PASSIVE_IDS,
  type SurvivalPassiveId,
} from '../../../../../sim/systems/survivalPassives';
import { fmt1 } from '../format';
import { STEPS_PER_SECOND } from '../numbers';
import { PASSIVE_EFFECT_SUMMARIES } from './labels.data';
import type { CombatPassivesSummary, SurvivalPassiveSummary } from './types';

/** Live values of the other sections that the status texts show. */
export interface PassiveLiveValues {
  readonly capacitorShield: number;
  readonly overShield: number;
  readonly anyAilmentPressure: boolean;
  readonly adrenalineActive: boolean;
}

/** Text of an unlocked passive that is running, or null when it is idle. */
function runningDetail(
  id: SurvivalPassiveId,
  cooldownSteps: number,
  passives: PassiveSkillsState,
  live: PassiveLiveValues,
): string | null {
  switch (id) {
    case 'emergency_capacitor':
      return live.capacitorShield > 0 && (!passives.unlocked.kinetic_siphon || cooldownSteps > 0)
        ? `SHD ${fmt1(live.capacitorShield)}`
        : null;
    case 'reactive_carapace':
      return passives.carapaceStacks > 0 ? `×${passives.carapaceStacks}` : null;
    case 'kinetic_siphon':
      return live.capacitorShield > 0 ? `SHD ${fmt1(live.capacitorShield)}` : null;
    case 'thermal_grounding':
      return live.anyAilmentPressure ? '-30% BUILDUP' : null;
    case 'evade_phase': {
      if (!(passives.evadePhaseSteps > 0)) return null;
      const seconds = `${(passives.evadePhaseSteps / STEPS_PER_SECOND).toFixed(1)}s`;
      return passives.evadeDeflectReady ? `DEFLECT ${seconds}` : seconds;
    }
    case 'adrenaline_surge':
      return live.adrenalineActive ? '+25% SPD' : null;
    case 'auto_stim_injector':
      return null;
    case 'reinforced_bulkhead':
      return live.overShield > 0 ? `OVR ${fmt1(live.overShield)}` : null;
  }
}

function statusText(
  unlocked: boolean,
  unlockLevel: number | null,
  detail: string | null,
  cooldownSteps: number,
): string {
  if (!unlocked) return unlockLevel !== null ? `LOCKED (LV ${unlockLevel})` : 'LOCKED';
  if (detail !== null) return `ACTIVE · ${detail}`;
  return cooldownSteps > 0 ? `CD ${(cooldownSteps / STEPS_PER_SECOND).toFixed(1)}s` : 'READY';
}

export function passivesSummary(
  passives: PassiveSkillsState,
  live: PassiveLiveValues,
): CombatPassivesSummary {
  const items: SurvivalPassiveSummary[] = SURVIVAL_PASSIVE_IDS.map((id) => {
    const def = PASSIVE_DEFS[id];
    const unlocked = Boolean(passives.unlocked[id]);
    const cooldownSteps = unlocked ? Math.max(0, Math.floor(passives.cooldowns[id] ?? 0)) : 0;
    const detail = unlocked ? runningDetail(id, cooldownSteps, passives, live) : null;
    return {
      id,
      code: def.code,
      name: def.name,
      unlockLevel: def.unlockLevel,
      unlocked,
      active: detail !== null,
      sources: [...passives.sources[id]],
      cooldownSteps,
      cooldownSec: cooldownSteps / STEPS_PER_SECOND,
      statusText: statusText(unlocked, def.unlockLevel, detail, cooldownSteps),
      effectSummary: PASSIVE_EFFECT_SUMMARIES[id],
    };
  });

  const unlocked = items.filter((p) => p.unlocked);
  const active = items.filter((p) => p.active);
  return {
    items,
    unlocked,
    active,
    unlockedCount: unlocked.length,
    activeCount: active.length,
    summaryText:
      unlocked.length === 0
        ? 'No survival passives unlocked'
        : `${unlocked.length}/${items.length} unlocked (${unlocked.map((p) => p.code).join(' · ')})`,
  };
}
