/** What each Lens and Cue effect changes. */

import type { CueEffectId, LensEffectId } from './constants';

export interface LensModifierProfile {
  readonly effect: LensEffectId;
  readonly attackSpeedPct: number;
  readonly thermalConversionPct: number;
  readonly critDamagePct: number;
  readonly moveSpeedPct: number;
  readonly compliancePct: number;
  readonly multiHitCount: number;
  readonly multiHitDamageSharePct: number;
}

export interface CueModifierProfile {
  readonly effect: CueEffectId;
  readonly critDamagePct: number;
  readonly energyRegenPct: number;
  readonly dodgeCooldownPct: number;
  readonly resourceDrainOnMiss: number;
  readonly fragilityBonusPct: number;
}

export const LENS_MODIFIER_PROFILES: Readonly<Record<LensEffectId, LensModifierProfile>> = {
  sodium_overdrive: {
    effect: 'sodium_overdrive',
    attackSpeedPct: 15,
    thermalConversionPct: 25,
    critDamagePct: 0,
    moveSpeedPct: 0,
    compliancePct: 0,
    multiHitCount: 1,
    multiHitDamageSharePct: 100,
  },
  chromatic_shearing: {
    effect: 'chromatic_shearing',
    attackSpeedPct: 5,
    thermalConversionPct: 0,
    critDamagePct: 20,
    moveSpeedPct: 0,
    compliancePct: 0,
    multiHitCount: 3,
    multiHitDamageSharePct: 40,
  },
  industrial_cyan: {
    effect: 'industrial_cyan',
    attackSpeedPct: 10,
    thermalConversionPct: 0,
    critDamagePct: 0,
    moveSpeedPct: 12,
    compliancePct: 0,
    multiHitCount: 1,
    multiHitDamageSharePct: 100,
  },
  monochrome_bleach: {
    effect: 'monochrome_bleach',
    attackSpeedPct: 0,
    thermalConversionPct: 0,
    critDamagePct: 30,
    moveSpeedPct: 0,
    compliancePct: 25,
    multiHitCount: 1,
    multiHitDamageSharePct: 100,
  },
};

export const CUE_MODIFIER_PROFILES: Readonly<Record<CueEffectId, CueModifierProfile>> = {
  missed_mark: {
    effect: 'missed_mark',
    critDamagePct: 25,
    energyRegenPct: -10,
    dodgeCooldownPct: 12,
    resourceDrainOnMiss: 4,
    fragilityBonusPct: 0,
  },
  budget_cut: {
    effect: 'budget_cut',
    critDamagePct: 45,
    energyRegenPct: -15,
    dodgeCooldownPct: 0,
    resourceDrainOnMiss: 0,
    fragilityBonusPct: 35,
  },
  second_take: {
    effect: 'second_take',
    critDamagePct: 35,
    energyRegenPct: -10,
    dodgeCooldownPct: 8,
    resourceDrainOnMiss: 0,
    fragilityBonusPct: 15,
  },
  cut_to_black: {
    effect: 'cut_to_black',
    critDamagePct: 120,
    energyRegenPct: -30,
    dodgeCooldownPct: 0,
    resourceDrainOnMiss: 8,
    fragilityBonusPct: 0,
  },
};
