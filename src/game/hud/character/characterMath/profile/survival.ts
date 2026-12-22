/** Survival section: HP, armor, shields and energy. */

import type { AilmentId } from '../../../../../sim/systems/ailments';
import { maxHpFor } from '../../../../../sim/systems/rating';
import { PASSIVE_DEFS, type PassiveSkillsState } from '../../../../../sim/systems/survivalPassives';
import { PLAYER } from '../../../../../sim/tuning';
import { fmt1 } from '../format';
import { clampNum } from '../numbers';
import type { CombatStatsInput } from '../skillTypes';
import { buildFormulaEntry } from './formula';
import { adrenalineRuns, capacitorShieldLimit, overShieldLimit } from './shields';
import type { CombatProfileInput, CombatSurvivalSummary, ResistanceSummary } from './types';

/** The survival section without resistances and formula texts. */
export type SurvivalNumbers = Omit<CombatSurvivalSummary, 'resistances' | 'formulas'>;

/** Share of damage that the running passives let through (1 = no reduction). */
function passiveDamageTaken(passives: PassiveSkillsState): number {
  const carapaceDr = passives.unlocked.reactive_carapace
    ? Math.min(
        PASSIVE_DEFS.reactive_carapace.maxDr,
        passives.carapaceStacks * PASSIVE_DEFS.reactive_carapace.drPerStack,
      )
    : 0;
  const evadeDr =
    passives.unlocked.evade_phase && passives.evadePhaseSteps > 0
      ? PASSIVE_DEFS.evade_phase.damageReduction
      : 0;
  return (1 - carapaceDr) * (1 - evadeDr);
}

export function survivalNumbers(
  input: CombatProfileInput,
  stats: CombatStatsInput,
  level: number,
  passives: PassiveSkillsState,
  incomingDamageMult: number,
): SurvivalNumbers {
  const hpMax = Math.max(1, input.hpMax ?? maxHpFor(level, stats.retention ?? 0));
  const hp = clampNum(input.hp ?? hpMax, 0, hpMax);
  const baseArmor = Math.max(0, stats.armor ?? 0);
  const bonusArmor = passives.unlocked.reactive_carapace
    ? passives.carapaceStacks * PASSIVE_DEFS.reactive_carapace.armorPerStack
    : 0;
  const armor = baseArmor + bonusArmor;
  const damageTakenFactor = PLAYER.armorScale / (PLAYER.armorScale + armor);
  const armorMitigation = 1 - damageTakenFactor;
  const armorMitigationPct = armorMitigation * 100;
  const ehp = hpMax / damageTakenFactor;

  const passiveDrMult = passiveDamageTaken(passives);
  const passiveDrPct = (1 - passiveDrMult) * 100;

  const capacitorShield = Math.max(0, passives.capacitorShield);
  const capacitorShieldMax = capacitorShieldLimit(passives, hpMax);
  const overShield = Math.max(0, passives.overShield);
  const overShieldMax = overShieldLimit(passives, hpMax);
  const totalShield = capacitorShield + overShield;
  const totalShieldMax = capacitorShieldMax + overShieldMax;

  const energyMax = Math.max(1, input.energyMax ?? PLAYER.baseEnergy + (stats.caffeine ?? 0));
  const energy = clampNum(input.energy ?? energyMax, 0, energyMax);
  const energyRegenPerSec =
    PLAYER.energyRegenPerSecond *
    (adrenalineRuns(passives) ? PASSIVE_DEFS.adrenaline_surge.energyRegenMult : 1);
  const effectiveEhp = (hpMax + totalShield) / (damageTakenFactor * passiveDrMult * incomingDamageMult);

  return {
    hp,
    hpMax,
    ehp,
    effectiveEhp,
    armor,
    baseArmor,
    bonusArmor,
    armorMitigation,
    armorMitigationPct,
    passiveDrPct,
    capacitorShield,
    capacitorShieldMax,
    overShield,
    overShieldMax,
    totalShield,
    totalShieldMax,
    energy,
    energyMax,
    energyRegenPerSec,
  };
}

export function survivalFormulas(
  survival: SurvivalNumbers,
  resistances: Record<AilmentId, ResistanceSummary>,
  stats: CombatStatsInput,
  level: number,
) {
  const { hpMax, ehp, armor, armorMitigationPct, capacitorShield, overShield } = survival;
  const { totalShield, totalShieldMax, energyMax } = survival;
  const retention = stats.retention ?? 0;
  return {
    ehp: buildFormulaEntry(
      'ehp',
      'Effective HP',
      'EHP = HP / (1 - Mitigation)',
      `EHP = ${Math.round(hpMax)} / (1 - ${fmt1(armorMitigationPct)}%) = ${Math.round(ehp)}`,
      String(Math.round(ehp)),
    ),
    hpMax: buildFormulaEntry(
      'hpMax',
      'Max Integrity (HP)',
      `HP = ${PLAYER.baseHp} + ${PLAYER.levelHp} × (Level - 1) + Retention`,
      `HP = ${PLAYER.baseHp} + ${PLAYER.levelHp} × (${level} - 1) + ${Math.round(retention)} = ${Math.round(hpMax)}`,
      String(Math.round(hpMax)),
    ),
    armorMitigation: buildFormulaEntry(
      'armorMitigation',
      'Armor Mitigation',
      `Mitigation = Armor / (${PLAYER.armorScale} + Armor)`,
      `Mitigation = ${Math.round(armor)} / (${PLAYER.armorScale} + ${Math.round(armor)}) = ${fmt1(armorMitigationPct)}%`,
      `${fmt1(armorMitigationPct)}%`,
    ),
    shield: buildFormulaEntry(
      'shield',
      'Shield Pool',
      'Shield = Capacitor Shield + Over-Shield',
      `Shield = ${fmt1(capacitorShield)} + ${fmt1(overShield)} = ${fmt1(totalShield)} / ${Math.round(totalShieldMax)}`,
      fmt1(totalShield),
    ),
    energyMax: buildFormulaEntry(
      'energyMax',
      'Max Stamina / Energy',
      `Energy = ${PLAYER.baseEnergy} + Caffeine`,
      `Energy = ${PLAYER.baseEnergy} + ${Math.round(stats.caffeine ?? 0)} = ${Math.round(energyMax)}`,
      String(Math.round(energyMax)),
    ),
    resistBurn: buildFormulaEntry(
      'resistBurn',
      'Burn Resistance',
      'Burn Buildup = clamp(1 - BurnResist% / 100, 0.10, 1.50)',
      resistances.burn.formula,
      `${fmt1(resistances.burn.effectivePct)}%`,
    ),
    resistPoison: buildFormulaEntry(
      'resistPoison',
      'Poison Resistance',
      'Poison Buildup = clamp(1 - PoisonResist% / 100, 0.10, 1.50)',
      resistances.poison.formula,
      `${fmt1(resistances.poison.effectivePct)}%`,
    ),
    resistShock: buildFormulaEntry(
      'resistShock',
      'Shock Resistance',
      'Shock Buildup = clamp(1 - ShockResist% / 100, 0.10, 1.50)',
      resistances.shock.formula,
      `${fmt1(resistances.shock.effectivePct)}%`,
    ),
  };
}
