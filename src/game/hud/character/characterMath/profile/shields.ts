/** Largest shields the unlocked survival passives allow, and whether Adrenaline Surge runs. */

import { PASSIVE_DEFS, type PassiveSkillsState } from '../../../../../sim/systems/survivalPassives';

/** Capacitor shield limit: the live value, else what the strongest unlocked passive would give. */
export function capacitorShieldLimit(passives: PassiveSkillsState, hpMax: number): number {
  return passives.capacitorShieldMax > 0
    ? passives.capacitorShieldMax
    : passives.unlocked.kinetic_siphon
      ? Math.max(
          PASSIVE_DEFS.kinetic_siphon.shieldCapBase,
          Math.round(hpMax * PASSIVE_DEFS.kinetic_siphon.shieldCapPct),
        )
      : passives.unlocked.emergency_capacitor
        ? Math.max(
            PASSIVE_DEFS.emergency_capacitor.minShieldAmount,
            Math.round(hpMax * PASSIVE_DEFS.emergency_capacitor.shieldMaxPct),
          )
        : 0;
}

/** Over-Shield limit: the live value, else what Reinforced Bulkhead would give. */
export function overShieldLimit(passives: PassiveSkillsState, hpMax: number): number {
  return passives.overShieldMax > 0
    ? passives.overShieldMax
    : passives.unlocked.reinforced_bulkhead
      ? Math.max(
          PASSIVE_DEFS.reinforced_bulkhead.overShieldMaxBase,
          Math.round(hpMax * PASSIVE_DEFS.reinforced_bulkhead.overShieldMaxPct),
        )
      : 0;
}

export function adrenalineRuns(passives: PassiveSkillsState): boolean {
  return Boolean(passives.unlocked.adrenaline_surge && passives.adrenalineActive);
}
