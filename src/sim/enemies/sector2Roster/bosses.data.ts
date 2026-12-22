/** Sector II: profiles of the Zone bosses and the capstone boss. */

import { BOSS_PHASE_THRESHOLDS, type BossPatternId, type BossPhase } from '../../ai/bossChoreography';
import type { Act2BossPatternId, Act2EnemyKind } from '../act2FoundryRoster';
import { type BossArchetype, TILESET_BOSS_ARCHETYPES, TILESET_ECOLOGIES } from '../ecology';
import type { Sector2ZoneBossId } from './bossAliases.data';
import {
  SECTOR2_BOSS_LEVEL_DELTA,
  SECTOR2_BOSS_PHASE_SHIFT_INVULN_SECONDS,
  SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
  type Sector2ZoneId,
} from './zones.data';

export type Sector2BossArenaHazard =
  'none' | 'sodium_arc_lanes' | 'ferro_surge_channels' | 'crucible_meltdown';

export interface Sector2ZoneBossPhaseProfile {
  readonly phase: BossPhase;
  readonly designation: string;
  readonly hpRatioUpper: number;
  readonly hpRatioLower: number;
  readonly invulnTicksOnEntry: 0 | typeof SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS;
  readonly invulnSecondsOnEntry: 0 | 0.8;
  readonly emitsShockwaveKnockback: boolean;
  readonly damageMultiplier: number;
  readonly speedMultiplier: number;
  readonly cadenceMultiplier: number;
  readonly patterns: readonly BossPatternId[];
  readonly foundrySignatures: readonly Act2BossPatternId[];
  readonly addSpawnCount: number;
  readonly addArchetype: Act2EnemyKind | null;
  readonly arenaHazard: Sector2BossArenaHazard;
}

export interface Sector2ZoneBossProfile {
  readonly zoneId: Sector2ZoneId;
  readonly bossId: Sector2ZoneBossId;
  readonly bossName: string;
  readonly archetype: BossArchetype;
  readonly baseKind: 'understudy';
  readonly canonicalZoneLevel: 7 | 9 | 11;
  readonly canonicalBossLevel: 10 | 12 | 14;
  readonly bossLevelDelta: typeof SECTOR2_BOSS_LEVEL_DELTA;
  readonly maxAffixes: 0;
  readonly baseHp: number;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly aggroRadius: number;
  readonly phase2ThresholdRatio: typeof BOSS_PHASE_THRESHOLDS.phase2MaxRatio;
  readonly phase3ThresholdRatio: typeof BOSS_PHASE_THRESHOLDS.phase3MaxRatio;
  readonly phaseShiftInvulnTicks: typeof SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS;
  readonly phaseShiftInvulnSeconds: number;
  readonly shockwaveRadiusMeters: number;
  readonly shockwaveKnockbackMeters: number;
  readonly ringAccentHex: number;
  readonly deathArchetype: 'cobalt_leviathan';
  readonly lootProfileId: 'sector2_zone_boss';
  readonly signatureRelicId: string;
  readonly phases: Readonly<Record<BossPhase, Sector2ZoneBossPhaseProfile>>;
}

export const SECTOR2_ZONE_BOSS_PROFILES: Readonly<Record<Sector2ZoneId, Sector2ZoneBossProfile>> = {
  sodium_lightbox: {
    zoneId: 'sodium_lightbox',
    bossId: 'monolith_arbiter',
    bossName: TILESET_ECOLOGIES.sodium_lightbox?.boss.name ?? 'MONOLITH ARBITER',
    archetype: TILESET_BOSS_ARCHETYPES.sodium_lightbox ?? 'cobalt_leviathan',
    baseKind: 'understudy',
    canonicalZoneLevel: 7,
    canonicalBossLevel: 10,
    bossLevelDelta: SECTOR2_BOSS_LEVEL_DELTA,
    maxAffixes: 0,
    baseHp: 960,
    baseDamage: 28,
    armor: 8,
    speed: 2.9,
    radius: 1.35,
    aggroRadius: 18,
    phase2ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
    phase3ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
    phaseShiftInvulnTicks: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
    phaseShiftInvulnSeconds: SECTOR2_BOSS_PHASE_SHIFT_INVULN_SECONDS,
    shockwaveRadiusMeters: 7.4,
    shockwaveKnockbackMeters: 4.4,
    ringAccentHex: 0xffb347,
    deathArchetype: 'cobalt_leviathan',
    lootProfileId: 'sector2_zone_boss',
    signatureRelicId: 'sodium_arbiter_visor',
    phases: {
      1: {
        phase: 1,
        designation: 'Phase I: Sodium Collimator Sweep',
        hpRatioUpper: 1.0,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        invulnTicksOnEntry: 0,
        invulnSecondsOnEntry: 0,
        emitsShockwaveKnockback: false,
        damageMultiplier: 1.0,
        speedMultiplier: 1.0,
        cadenceMultiplier: 1.0,
        patterns: ['piercing_lance', 'cleave_sweep'],
        foundrySignatures: ['sodium_beam_sweep', 'slag_cleave'],
        addSpawnCount: 0,
        addArchetype: null,
        arenaHazard: 'none',
      },
      2: {
        phase: 2,
        designation: 'Phase II: Arc-Ballast Overload',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        invulnTicksOnEntry: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.18,
        speedMultiplier: 1.12,
        cadenceMultiplier: 0.86,
        patterns: ['piercing_lance', 'halo_charge', 'cleave_sweep'],
        foundrySignatures: ['sodium_beam_sweep', 'ferrofluid_spike_ring', 'slag_cleave'],
        addSpawnCount: 2,
        addArchetype: 'sodium_arc_drone',
        arenaHazard: 'sodium_arc_lanes',
      },
      3: {
        phase: 3,
        designation: 'Phase III: Crucible Vent Rupture',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        hpRatioLower: 0,
        invulnTicksOnEntry: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.38,
        speedMultiplier: 1.24,
        cadenceMultiplier: 0.72,
        patterns: ['piercing_lance', 'halo_charge', 'cleave_sweep', 'ground_fissure'],
        foundrySignatures: ['sodium_beam_sweep', 'crucible_eruption', 'ferrofluid_spike_ring'],
        addSpawnCount: 2,
        addArchetype: 'foundry_smelter',
        arenaHazard: 'crucible_meltdown',
      },
    },
  },
  ferrofluid_forge: {
    zoneId: 'ferrofluid_forge',
    bossId: 'copper_oxide_prime',
    bossName: TILESET_ECOLOGIES.ferrofluid_forge?.boss.name ?? 'COPPER-OXIDE PRIME',
    archetype: TILESET_BOSS_ARCHETYPES.ferrofluid_forge ?? 'cobalt_leviathan',
    baseKind: 'understudy',
    canonicalZoneLevel: 9,
    canonicalBossLevel: 12,
    bossLevelDelta: SECTOR2_BOSS_LEVEL_DELTA,
    maxAffixes: 0,
    baseHp: 1180,
    baseDamage: 32,
    armor: 11,
    speed: 2.75,
    radius: 1.48,
    aggroRadius: 18,
    phase2ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
    phase3ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
    phaseShiftInvulnTicks: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
    phaseShiftInvulnSeconds: SECTOR2_BOSS_PHASE_SHIFT_INVULN_SECONDS,
    shockwaveRadiusMeters: 7.8,
    shockwaveKnockbackMeters: 4.8,
    ringAccentHex: 0x18e0d0,
    deathArchetype: 'cobalt_leviathan',
    lootProfileId: 'sector2_zone_boss',
    signatureRelicId: 'copper_ferro_carapace',
    phases: {
      1: {
        phase: 1,
        designation: 'Phase I: Ferro-Coil Containment',
        hpRatioUpper: 1.0,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        invulnTicksOnEntry: 0,
        invulnSecondsOnEntry: 0,
        emitsShockwaveKnockback: false,
        damageMultiplier: 1.0,
        speedMultiplier: 1.0,
        cadenceMultiplier: 1.0,
        patterns: ['cleave_sweep', 'halo_charge'],
        foundrySignatures: ['slag_cleave', 'ferrofluid_spike_ring'],
        addSpawnCount: 0,
        addArchetype: null,
        arenaHazard: 'none',
      },
      2: {
        phase: 2,
        designation: 'Phase II: Magnetic Basin Surge',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        invulnTicksOnEntry: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.22,
        speedMultiplier: 1.14,
        cadenceMultiplier: 0.84,
        patterns: ['halo_charge', 'cleave_sweep', 'ground_fissure'],
        foundrySignatures: ['magnetic_vortex_pull', 'ferrofluid_spike_ring', 'slag_cleave'],
        addSpawnCount: 2,
        addArchetype: 'ferrofluid_hound',
        arenaHazard: 'ferro_surge_channels',
      },
      3: {
        phase: 3,
        designation: 'Phase III: Cobalt Stator Meltdown',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        hpRatioLower: 0,
        invulnTicksOnEntry: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.44,
        speedMultiplier: 1.28,
        cadenceMultiplier: 0.7,
        patterns: ['halo_charge', 'ground_fissure', 'cleave_sweep', 'piercing_lance'],
        foundrySignatures: ['cobalt_orbital_barrage', 'magnetic_vortex_pull', 'crucible_eruption'],
        addSpawnCount: 3,
        addArchetype: 'ferrofluid_hound',
        arenaHazard: 'crucible_meltdown',
      },
    },
  },
  amber_dew: {
    zoneId: 'amber_dew',
    bossId: 'amber_manifold',
    bossName: TILESET_ECOLOGIES.amber_dew?.boss.name ?? 'AMBER MANIFOLD',
    archetype: TILESET_BOSS_ARCHETYPES.amber_dew ?? 'cobalt_leviathan',
    baseKind: 'understudy',
    canonicalZoneLevel: 11,
    canonicalBossLevel: 14,
    bossLevelDelta: SECTOR2_BOSS_LEVEL_DELTA,
    maxAffixes: 0,
    baseHp: 1360,
    baseDamage: 35,
    armor: 12,
    speed: 3.15,
    radius: 1.52,
    aggroRadius: 19,
    phase2ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
    phase3ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
    phaseShiftInvulnTicks: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
    phaseShiftInvulnSeconds: SECTOR2_BOSS_PHASE_SHIFT_INVULN_SECONDS,
    shockwaveRadiusMeters: 8.2,
    shockwaveKnockbackMeters: 5.0,
    ringAccentHex: 0xff5a1f,
    deathArchetype: 'cobalt_leviathan',
    lootProfileId: 'sector2_zone_boss',
    signatureRelicId: 'amber_crucible_lanyard',
    phases: {
      1: {
        phase: 1,
        designation: 'Phase I: Condenser Manifold Lock',
        hpRatioUpper: 1.0,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        invulnTicksOnEntry: 0,
        invulnSecondsOnEntry: 0,
        emitsShockwaveKnockback: false,
        damageMultiplier: 1.0,
        speedMultiplier: 1.0,
        cadenceMultiplier: 1.0,
        patterns: ['ground_fissure', 'piercing_lance'],
        foundrySignatures: ['crucible_eruption', 'sodium_beam_sweep'],
        addSpawnCount: 0,
        addArchetype: null,
        arenaHazard: 'none',
      },
      2: {
        phase: 2,
        designation: 'Phase II: Thermal-Magnetic Resonance',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        invulnTicksOnEntry: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.24,
        speedMultiplier: 1.16,
        cadenceMultiplier: 0.82,
        patterns: ['ground_fissure', 'halo_charge', 'piercing_lance'],
        foundrySignatures: ['crucible_eruption', 'ferrofluid_spike_ring', 'magnetic_vortex_pull'],
        addSpawnCount: 2,
        addArchetype: 'foundry_smelter',
        arenaHazard: 'ferro_surge_channels',
      },
      3: {
        phase: 3,
        designation: 'Phase III: Plenum Pressure Criticality',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        hpRatioLower: 0,
        invulnTicksOnEntry: SECTOR2_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.48,
        speedMultiplier: 1.3,
        cadenceMultiplier: 0.68,
        patterns: ['ground_fissure', 'halo_charge', 'piercing_lance', 'cleave_sweep'],
        foundrySignatures: ['cobalt_orbital_barrage', 'crucible_eruption', 'sodium_beam_sweep'],
        addSpawnCount: 3,
        addArchetype: 'sodium_arc_drone',
        arenaHazard: 'crucible_meltdown',
      },
    },
  },
};
