/** Ailment and paint synergies of the build, in display order. */

import { type EffectId, itemEffects, type WeaponClass } from '../../../../../sim/items';
import { AILMENT_PAINT_SYNERGY } from '../../../../../sim/systems/ailments';
import { ailmentText } from '../../../../../sim/systems/ailmentTexts';
import { STATIC_DISCHARGE_AILMENTS } from '../../../../../sim/systems/playerAilments';
import { PAINT_RULES, SHEARING, STATIC_DEBT } from '../../../../../sim/tuning';
import type { Equipped } from '../equipping';
import type { CombatStatsInput } from '../skillTypes';
import type { AilmentNumbers, ThermalGrounding } from './ailments';
import type { AilmentMasterySummary, AilmentSynergySummary } from './types';

export function ailmentSynergies(
  equipped: Equipped,
  weaponClass: WeaponClass,
  grounding: ThermalGrounding,
): AilmentSynergySummary[] {
  const effects: EffectId[] = itemEffects(equipped);
  const synergies: AilmentSynergySummary[] = [];
  if (grounding.active) {
    synergies.push({
      id: 'thermal_grounding',
      name: 'Thermal Grounding',
      detail: `${Math.round((1 - grounding.buildupMult) * 100)}% reduced ailment buildup, ${Math.round((1 - grounding.dotMult) * 100)}% reduced DoT`,
    });
  }
  if (weaponClass === 'baton' || weaponClass === 'proptool' || effects.includes('static_debt')) {
    synergies.push({
      id: 'static_debt',
      name: 'Static Debt',
      detail: `Hits charge to ${STATIC_DEBT.max} and detonate for ${STATIC_DEBT.damageMult}× damage. ${ailmentText(STATIC_DISCHARGE_AILMENTS)}`,
    });
  }
  if (effects.includes('sodium_overdrive')) {
    synergies.push({
      id: 'sodium_overdrive',
      name: 'Sodium Overdrive',
      detail: 'Crits leave amber paint that blinds enemies',
    });
  }
  if (effects.includes('industrial_cyan')) {
    synergies.push({
      id: 'industrial_cyan',
      name: 'Industrial Cyan',
      detail: `Cyan paint: ×${PAINT_RULES.cyanPlayerBoost} move speed, ×${AILMENT_PAINT_SYNERGY.cyanShockBuildupMult} shock buildup, ×${AILMENT_PAINT_SYNERGY.cyanBurnDecayMult} burn decay`,
    });
  }
  if (effects.includes('missed_mark')) {
    synergies.push({
      id: 'missed_mark',
      name: 'Missed Mark',
      detail: 'Enemies striking your dodge shadow freeze',
    });
  }
  if (effects.includes('cut_to_black')) {
    synergies.push({
      id: 'cut_to_black',
      name: 'Cut to Black',
      detail: 'Crit kills stamp black void tiles',
    });
  }
  if (effects.includes('chromatic_shearing')) {
    synergies.push({
      id: 'chromatic_shearing',
      name: 'Chromatic Shearing',
      detail: `Strikes hit ${SHEARING.hits}× at ${Math.round(SHEARING.share * 100)}% damage`,
    });
  }
  return synergies;
}

/** Ailment section of the profile. */
export function ailmentMastery(
  ailments: AilmentNumbers,
  stats: CombatStatsInput,
  synergies: readonly AilmentSynergySummary[],
): AilmentMasterySummary {
  const { incomingDamageMult, healMult, grounding } = ailments;
  return {
    ailments: ailments.ailments,
    activeCount: ailments.activeCount,
    dominantAilment: ailments.dominantAilment,
    incomingDamageMult,
    healMult,
    thermalGroundingActive: grounding.active,
    thermalBuildupMult: grounding.buildupMult,
    thermalDotMult: grounding.dotMult,
    splatterPct: stats.splatterPct ?? 0,
    staggerPct: stats.staggerPct ?? 0,
    cyanPaintSynergy: {
      shockBuildupMult: AILMENT_PAINT_SYNERGY.cyanShockBuildupMult,
      burnDecayMult: AILMENT_PAINT_SYNERGY.cyanBurnDecayMult,
    },
    synergies,
    formula: `Ailment Incoming ×${incomingDamageMult.toFixed(2)} · Heal ×${healMult.toFixed(2)}${grounding.active ? ' · Thermal Grounding -30% Buildup / -25% DoT' : ''}`,
  };
}
