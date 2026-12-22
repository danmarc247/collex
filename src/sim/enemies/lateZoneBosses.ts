/**
 * Fight profiles of the zone bosses of Sectors III to V: name, sounds, shockwave and the telegraphed
 * attacks `bossChoreography.ts` may pick in each phase. The finale boss has its own module.
 */
import type { BossPatternId, BossPhase } from '../ai/bossChoreography';
import { ACT4_CAPSTONE_BOSS_SPEC, ACT4_ZONE_BOSS_SPECS } from './act4BleachRoster';
import { ACT5_ZONE_BOSS_SPECS } from './act5CollapseRoster';
import { TILESET_ECOLOGIES } from './ecology';
import { SECTOR3_ZONE_BOSS_PROFILES, SECTOR3_ZONE_IDS } from './sector3Roster';

export interface LateZoneBossProfile {
  readonly sector: 3 | 4 | 5;
  readonly bossName: string;
  /** Model and death effect id. */
  readonly archetype: string;
  /** Id its audio events carry. */
  readonly soundId: string;
  readonly baseDamage: number;
  readonly shockwaveRadiusMeters: number;
  readonly shockwaveKnockbackMeters: number;
  readonly ringAccentHex: number;
  readonly phasePatterns: Readonly<Record<BossPhase, readonly BossPatternId[]>>;
}

export const LATE_BOSS_ZONE_IDS = [
  ...SECTOR3_ZONE_IDS,
  'white_void',
  'schematic_vellum',
  'frost_monolith',
  'splintered_web',
  'astrolabe_abyss',
  'synaptic_cortex',
] as const;
export type LateBossZoneId = (typeof LATE_BOSS_ZONE_IDS)[number];

export function isLateBossZoneId(value: string | undefined | null): value is LateBossZoneId {
  return (LATE_BOSS_ZONE_IDS as readonly (string | null | undefined)[]).includes(value);
}

/** Each phase adds one attack to the two the boss starts with. */
function phases(
  a: BossPatternId,
  b: BossPatternId,
  second: BossPatternId,
  third: BossPatternId,
): LateZoneBossProfile['phasePatterns'] {
  return { 1: [a, b], 2: [a, b, second], 3: [a, b, second, third] };
}

function gallery(zoneId: (typeof SECTOR3_ZONE_IDS)[number]): LateZoneBossProfile {
  const p = SECTOR3_ZONE_BOSS_PROFILES[zoneId];
  return {
    sector: 3,
    bossName: p.bossName,
    archetype: p.archetype,
    soundId: p.archetype,
    baseDamage: p.baseDamage,
    shockwaveRadiusMeters: p.shockwaveRadiusMeters,
    shockwaveKnockbackMeters: p.shockwaveKnockbackMeters,
    ringAccentHex: p.ringAccentHex,
    phasePatterns: { 1: p.phases[1].patterns, 2: p.phases[2].patterns, 3: p.phases[3].patterns },
  };
}

function late(
  zoneId: string,
  spec: { readonly id: string; readonly name: string; readonly baseDamage: number },
  rest: Omit<LateZoneBossProfile, 'bossName' | 'soundId' | 'baseDamage' | 'archetype'>,
): LateZoneBossProfile {
  return {
    ...rest,
    bossName: TILESET_ECOLOGIES[zoneId]?.boss.name ?? spec.name.toUpperCase(),
    archetype: rest.sector === 4 ? 'ink_colossus' : 'masked_wraith',
    soundId: spec.id,
    baseDamage: spec.baseDamage,
  };
}

export const LATE_ZONE_BOSS_PROFILES: Readonly<Record<LateBossZoneId, LateZoneBossProfile>> = {
  bloom_gallery: gallery('bloom_gallery'),
  triptych_monolith: gallery('triptych_monolith'),
  polarized_prism: gallery('polarized_prism'),
  white_void: late('white_void', ACT4_ZONE_BOSS_SPECS.alabaster_coral, {
    sector: 4,
    shockwaveRadiusMeters: 8.4,
    shockwaveKnockbackMeters: 5.0,
    ringAccentHex: 0xe2e8f0,
    phasePatterns: phases('halo_charge', 'cleave_sweep', 'ground_fissure', 'piercing_lance'),
  }),
  schematic_vellum: late('schematic_vellum', ACT4_ZONE_BOSS_SPECS.compass_vector, {
    sector: 4,
    shockwaveRadiusMeters: 8.6,
    shockwaveKnockbackMeters: 5.1,
    ringAccentHex: 0x334155,
    phasePatterns: phases('piercing_lance', 'ground_fissure', 'cleave_sweep', 'halo_charge'),
  }),
  // The sector's last boss fights with the damage and sounds of its capstone.
  frost_monolith: late('frost_monolith', ACT4_CAPSTONE_BOSS_SPEC, {
    sector: 4,
    shockwaveRadiusMeters: 9.2,
    shockwaveKnockbackMeters: 5.4,
    ringAccentHex: 0xbae6fd,
    phasePatterns: phases('cleave_sweep', 'ground_fissure', 'halo_charge', 'piercing_lance'),
  }),
  splintered_web: late('splintered_web', ACT5_ZONE_BOSS_SPECS.splintered_weaver, {
    sector: 5,
    shockwaveRadiusMeters: 8.8,
    shockwaveKnockbackMeters: 5.2,
    ringAccentHex: 0x7a3cff,
    phasePatterns: phases('cleave_sweep', 'halo_charge', 'piercing_lance', 'ground_fissure'),
  }),
  astrolabe_abyss: late('astrolabe_abyss', ACT5_ZONE_BOSS_SPECS.celestial_parallax, {
    sector: 5,
    shockwaveRadiusMeters: 9.0,
    shockwaveKnockbackMeters: 5.3,
    ringAccentHex: 0x18e0d0,
    phasePatterns: phases('piercing_lance', 'halo_charge', 'cleave_sweep', 'ground_fissure'),
  }),
  synaptic_cortex: late('synaptic_cortex', ACT5_ZONE_BOSS_SPECS.cortex_node_zero, {
    sector: 5,
    shockwaveRadiusMeters: 9.4,
    shockwaveKnockbackMeters: 5.5,
    ringAccentHex: 0xff2e88,
    phasePatterns: phases('piercing_lance', 'ground_fissure', 'halo_charge', 'cleave_sweep'),
  }),
};
