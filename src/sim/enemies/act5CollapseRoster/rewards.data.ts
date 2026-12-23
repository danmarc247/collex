/** Sector V Paradox relics, stat catalysts and drop profiles. */

import type { StatKey, Tier } from '../../items';
import type { SkillId } from '../../systems/skillIds';
import type { Act5FinaleBossId, Act5RewardProfileId, Act5ZoneBossId } from './ids';

export interface Act5ParadoxRelicMeta {
  readonly id: string;
  readonly name: string;
  readonly action: SkillId;
  readonly base: string;
  readonly slot: 'weapon' | 'chest' | 'head' | 'lanyard';
  readonly tier: 5 | 6;
  readonly minFriction: number;
  readonly sourceBossId: Act5ZoneBossId | Act5FinaleBossId;
  readonly paradoxAffixId: string | null;
  readonly summary: string;
}

export interface Act5StatCatalystMeta {
  readonly id: string;
  readonly name: string;
  readonly stat: StatKey;
  readonly permanentBonus: number;
  readonly minFriction: number;
  readonly description: string;
}

export const ACT5_RELIC_CATALOG: readonly Act5ParadoxRelicMeta[] = [
  {
    id: 'splintered_weaver_filament',
    name: 'Splintered Weaver Filament',
    action: 'thread_run',
    base: 'press_credentials',
    slot: 'lanyard',
    tier: 5,
    minFriction: 0,
    sourceBossId: 'splintered_weaver',
    paradoxAffixId: null,
    summary: 'Thread Run shocks enemies along a dash and recovers energy for each hit.',
  },
  {
    id: 'celestial_parallax_gimbal',
    name: 'Celestial Parallax Gimbal',
    action: 'prism_guard',
    base: 'ranging_optic',
    slot: 'head',
    tier: 5,
    minFriction: 0,
    sourceBossId: 'celestial_parallax',
    paradoxAffixId: null,
    summary: 'Prism Guard protects the wearer while firing three piercing bolts.',
  },
  {
    id: 'cortex_node_zero_carapace',
    name: 'Cortex Node Zero Carapace',
    action: 'zero_hour',
    base: 'utility_coat',
    slot: 'chest',
    tier: 5,
    minFriction: 0,
    sourceBossId: 'cortex_node_zero',
    paradoxAffixId: null,
    summary: 'Zero Hour chills nearby enemies for a follow-up shatter.',
  },
  {
    id: 'interlocutor_cut_polearm',
    name: "Sovereign's Pale Pole-Cannon",
    action: 'pale_divide',
    base: 'boom_halberd',
    slot: 'weapon',
    tier: 5,
    minFriction: 0,
    sourceBossId: 'wet_room_interlocutor',
    paradoxAffixId: null,
    summary: 'Pale Divide cleaves twice with burning shockwaves.',
  },
  {
    id: 'unredacted_wet_room_singularity',
    name: 'Unredacted Wet Room Singularity',
    action: 'event_horizon',
    base: 'conduit_halberd',
    slot: 'weapon',
    tier: 6,
    minFriction: 1,
    sourceBossId: 'wet_room_interlocutor',
    paradoxAffixId: 'paradox_crit_overload',
    summary: 'Event Horizon pulls enemies inward in four pulses.',
  },
  {
    id: 'paradox_interlocutor_shroud',
    name: 'Paradox Sovereign Shroud',
    action: 'phase_stitch',
    base: 'kevlar_rig',
    slot: 'chest',
    tier: 6,
    minFriction: 25,
    sourceBossId: 'wet_room_interlocutor',
    paradoxAffixId: 'paradox_phase_tempo',
    summary: 'Phase Stitch chains three short invulnerable dashes.',
  },
  {
    id: 'paradox_astrolabe_crown',
    name: 'Unredacted Astrolabe Gimbal',
    action: 'blood_orbit',
    base: 'safety_goggles',
    slot: 'head',
    tier: 6,
    minFriction: 50,
    sourceBossId: 'celestial_parallax',
    paradoxAffixId: 'paradox_blood_resonance',
    summary: 'Blood Orbit restores energy as its burning arc circles the wearer.',
  },
] as const;

export const ACT5_STAT_CATALYST_CATALOG: readonly Act5StatCatalystMeta[] = [
  {
    id: 'catalyst_wet_room_retention',
    name: 'Catalyst: Wet Room Continuity',
    stat: 'retention',
    permanentBonus: 35,
    minFriction: 0,
    description: 'Permanently increases Retention (Max HP) by 35.',
  },
  {
    id: 'catalyst_signal_collapse_damage',
    name: 'Catalyst: Unredacted Edge',
    stat: 'damagePct',
    permanentBonus: 10,
    minFriction: 0,
    description: 'Permanently increases total damage by 10%.',
  },
  {
    id: 'catalyst_paradox_precision',
    name: 'Catalyst: Singularity Calibration',
    stat: 'critDamagePct',
    permanentBonus: 25,
    minFriction: 1,
    description: 'Friction-unlocked catalyst permanently adding +25% critical damage.',
  },
] as const;

export interface Act5RewardDropProfile {
  readonly id: Act5RewardProfileId;
  readonly minItemTier: Tier;
  readonly maxItemTier: Tier;
  readonly frictionGatedMaxTier: Tier;
  readonly guaranteedItemCount: number;
  readonly bonusItemChance: number;
  readonly guaranteedTier5Count: number;
  readonly guaranteedTier6CountWhenFriction: number;
  readonly baseTierWeights: Readonly<Partial<Record<Tier, number>>>;
  readonly frictionTier6WeightBonus: number;
  readonly scripMin: number;
  readonly scripMax: number;
  readonly tapeMin: number;
  readonly tapeMax: number;
  readonly redactionMin: number;
  readonly redactionMax: number;
  readonly grantsCatalysts: boolean;
  readonly relicPoolIds: readonly string[];
}

export const ACT5_REWARD_DROP_BOUNDS = {
  minTier: 4 as Tier,
  maxTier: 6 as Tier,
  maxGuaranteedItems: 6,
  maxScrip: 1500,
  maxTape: 120,
} as const;

export const ACT5_REWARD_PROFILES: Readonly<Record<Act5RewardProfileId, Act5RewardDropProfile>> = {
  act5_common: {
    id: 'act5_common',
    minItemTier: 4,
    maxItemTier: 5,
    frictionGatedMaxTier: 5,
    guaranteedItemCount: 0,
    bonusItemChance: 0.42,
    guaranteedTier5Count: 0,
    guaranteedTier6CountWhenFriction: 0,
    baseTierWeights: { 4: 68, 5: 32 },
    frictionTier6WeightBonus: 0,
    scripMin: 36,
    scripMax: 72,
    tapeMin: 4,
    tapeMax: 9,
    redactionMin: 0,
    redactionMax: 1,
    grantsCatalysts: false,
    relicPoolIds: [],
  },
  act5_elite: {
    id: 'act5_elite',
    minItemTier: 4,
    maxItemTier: 5,
    frictionGatedMaxTier: 6,
    guaranteedItemCount: 1,
    bonusItemChance: 0.55,
    guaranteedTier5Count: 0,
    guaranteedTier6CountWhenFriction: 0,
    baseTierWeights: { 4: 45, 5: 55 },
    frictionTier6WeightBonus: 22,
    scripMin: 110,
    scripMax: 195,
    tapeMin: 10,
    tapeMax: 20,
    redactionMin: 0,
    redactionMax: 1,
    grantsCatalysts: false,
    relicPoolIds: ['splintered_weaver_filament', 'celestial_parallax_gimbal', 'paradox_astrolabe_crown'],
  },
  act5_zone_boss: {
    id: 'act5_zone_boss',
    minItemTier: 5,
    maxItemTier: 5,
    frictionGatedMaxTier: 6,
    guaranteedItemCount: 2,
    bonusItemChance: 0.8,
    guaranteedTier5Count: 1,
    guaranteedTier6CountWhenFriction: 0,
    baseTierWeights: { 5: 100 },
    frictionTier6WeightBonus: 36,
    scripMin: 260,
    scripMax: 420,
    tapeMin: 22,
    tapeMax: 40,
    redactionMin: 1,
    redactionMax: 2,
    grantsCatalysts: false,
    relicPoolIds: [
      'splintered_weaver_filament',
      'celestial_parallax_gimbal',
      'cortex_node_zero_carapace',
      'paradox_astrolabe_crown',
    ],
  },
  act5_finale_boss: {
    id: 'act5_finale_boss',
    minItemTier: 5,
    maxItemTier: 5,
    frictionGatedMaxTier: 6,
    guaranteedItemCount: 4,
    bonusItemChance: 1.0,
    guaranteedTier5Count: 2,
    guaranteedTier6CountWhenFriction: 1,
    baseTierWeights: { 5: 100 },
    frictionTier6WeightBonus: 55,
    scripMin: 600,
    scripMax: 950,
    tapeMin: 45,
    tapeMax: 80,
    redactionMin: 2,
    redactionMax: 4,
    grantsCatalysts: true,
    relicPoolIds: [
      'unredacted_wet_room_singularity',
      'paradox_interlocutor_shroud',
      'interlocutor_cut_polearm',
      'paradox_astrolabe_crown',
    ],
  },
};
