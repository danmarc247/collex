import { BOSS_STEP_SECONDS, type BossPatternId, type BossPhase } from '../../ai/bossChoreography';
import type { Act2BossPatternId } from '../../enemies/act2FoundryRoster';
import { TILESET_ECOLOGIES } from '../../enemies/ecology';

export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;
/** The entity's own id; the bits above it hold the world and would break determinism. */
export const ENTITY_ID_MASK = 0xfffff;

/** `0.8 s` at 60 Hz fixed simulation rate. */
export const BOSS_PHASE_SHIFT_INVULN_TICKS = 48;
export const BOSS_PHASE_SHIFT_INVULN_SECONDS = BOSS_PHASE_SHIFT_INVULN_TICKS * BOSS_STEP_SECONDS;

/** Locked boss spawn placement range ahead of K-04 on walkable floor (metres). */
export const BOSS_SPAWN_AHEAD_MIN_M = 6;
export const BOSS_SPAWN_AHEAD_MAX_M = 8;

export const SECTOR1_ZONE_BOSS_IDS = ['corroded_noir', 'subdeck_media', 'cyanotype_vault'] as const;
export type Sector1ZoneBossId = (typeof SECTOR1_ZONE_BOSS_IDS)[number];

export interface Sector1ZoneBossSpec {
  readonly zoneId: Sector1ZoneBossId;
  readonly bossName: string;
  /** Model and death effect id, shared by the three bosses. */
  readonly archetype: 'ochre_sovereign';
  /** Id its audio events carry (sound sets in `src/engine/audio/sector1BossSounds.ts`). */
  readonly soundId: 'rorschach_auditor' | 'deck05_sovereign' | 'prussian_architect';
  readonly shockwaveRadiusMeters: number;
  readonly shockwaveKnockbackMeters: number;
  readonly ringAccentHex: number;
  readonly phasePatterns: Readonly<Record<BossPhase, readonly BossPatternId[]>>;
}

export const SECTOR1_ZONE_BOSS_SPECS: Readonly<Record<Sector1ZoneBossId, Sector1ZoneBossSpec>> = {
  corroded_noir: {
    zoneId: 'corroded_noir',
    bossName: TILESET_ECOLOGIES.corroded_noir?.boss.name ?? 'THE RORSCHACH AUDITOR',
    archetype: 'ochre_sovereign',
    soundId: 'rorschach_auditor',
    shockwaveRadiusMeters: 6.5,
    shockwaveKnockbackMeters: 3.8,
    ringAccentHex: 0xff2442,
    phasePatterns: {
      1: ['cleave_sweep', 'piercing_lance'],
      2: ['cleave_sweep', 'halo_charge', 'piercing_lance'],
      3: ['cleave_sweep', 'halo_charge', 'piercing_lance', 'ground_fissure'],
    },
  },
  subdeck_media: {
    zoneId: 'subdeck_media',
    bossName: TILESET_ECOLOGIES.subdeck_media?.boss.name ?? 'DECK-05 SOVEREIGN',
    archetype: 'ochre_sovereign',
    soundId: 'deck05_sovereign',
    shockwaveRadiusMeters: 6.8,
    shockwaveKnockbackMeters: 4.0,
    ringAccentHex: 0xffb347,
    phasePatterns: {
      1: ['halo_charge', 'piercing_lance'],
      2: ['halo_charge', 'piercing_lance', 'ground_fissure'],
      3: ['halo_charge', 'piercing_lance', 'ground_fissure', 'cleave_sweep'],
    },
  },
  cyanotype_vault: {
    zoneId: 'cyanotype_vault',
    bossName: TILESET_ECOLOGIES.cyanotype_vault?.boss.name ?? 'PRUSSIAN ARCHITECT',
    archetype: 'ochre_sovereign',
    soundId: 'prussian_architect',
    shockwaveRadiusMeters: 7.2,
    shockwaveKnockbackMeters: 4.2,
    ringAccentHex: 0x18e0d0,
    phasePatterns: {
      1: ['ground_fissure', 'cleave_sweep'],
      2: ['ground_fissure', 'cleave_sweep', 'halo_charge'],
      3: ['ground_fissure', 'cleave_sweep', 'halo_charge', 'piercing_lance'],
    },
  },
};

export const SECTOR2_CAPSTONE_PATTERN_IDS = [
  'cobalt_arc_sweep',
  'ferrofluid_eruption',
  'sodium_crucible_beam',
  'magnetic_vortex',
  'slag_fissure',
  'rail_barrage',
] as const;
export type Sector2CapstonePatternId = (typeof SECTOR2_CAPSTONE_PATTERN_IDS)[number];

export const ACT2_TO_CAPSTONE_PATTERN: Readonly<Record<Act2BossPatternId, Sector2CapstonePatternId>> = {
  slag_cleave: 'cobalt_arc_sweep',
  ferrofluid_spike_ring: 'ferrofluid_eruption',
  sodium_beam_sweep: 'sodium_crucible_beam',
  magnetic_vortex_pull: 'magnetic_vortex',
  crucible_eruption: 'slag_fissure',
  cobalt_orbital_barrage: 'rail_barrage',
};

export const ACT2_TO_BASE_BOSS_PATTERN: Readonly<Record<Act2BossPatternId, BossPatternId>> = {
  slag_cleave: 'cleave_sweep',
  ferrofluid_spike_ring: 'halo_charge',
  sodium_beam_sweep: 'piercing_lance',
  magnetic_vortex_pull: 'halo_charge',
  crucible_eruption: 'ground_fissure',
  cobalt_orbital_barrage: 'halo_charge',
};

export function isSector1ZoneBossId(value: string | undefined | null): value is Sector1ZoneBossId {
  return value === 'corroded_noir' || value === 'subdeck_media' || value === 'cyanotype_vault';
}

export function getSector1ZoneBossSpec(zoneId: Sector1ZoneBossId): Sector1ZoneBossSpec {
  return SECTOR1_ZONE_BOSS_SPECS[zoneId];
}

export const COBALT_LEVIATHAN_SHOCKWAVE_RADIUS_M = 9.0;
export const COBALT_LEVIATHAN_SHOCKWAVE_KNOCKBACK_M = 5.4;
export const COBALT_LEVIATHAN_ACCENT_HEX = 0x18e0d0;
