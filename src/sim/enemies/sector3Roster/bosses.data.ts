/** Sector III: profiles of the Zone bosses. */

import { BOSS_PHASE_THRESHOLDS, type BossPatternId, type BossPhase } from '../../ai/bossChoreography';
import type { Act3BossPatternId, Act3EnemyKind, Act3ZoneBossId } from '../act3GalleryRoster';
import { type BossArchetype, TILESET_BOSS_ARCHETYPES, TILESET_ECOLOGIES } from '../ecology';
import type { Sector3NameplateEnergyMeta } from './ecology.data';
import {
  SECTOR3_BOSS_LEVEL_DELTA,
  SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS,
  SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
  type Sector3ZoneId,
} from './zones.data';

export type Sector3ZoneBossId = Act3ZoneBossId;

export type Sector3BossArenaHazard =
  'none' | 'uv_aperture_lanes' | 'triptych_mirror_walls' | 'prismatic_laser_grid';

export interface Sector3ZoneBossPhaseProfile {
  readonly phase: BossPhase;
  readonly designation: string;
  readonly hpRatioUpper: number;
  readonly hpRatioLower: number;
  readonly invulnTicksOnEntry: 0 | typeof SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS;
  readonly invulnSecondsOnEntry: 0 | 0.8;
  readonly emitsShockwaveKnockback: boolean;
  readonly damageMultiplier: number;
  readonly speedMultiplier: number;
  readonly cadenceMultiplier: number;
  readonly patterns: readonly BossPatternId[];
  readonly gallerySignatures: readonly Act3BossPatternId[];
  readonly addSpawnCount: number;
  readonly addArchetype: Act3EnemyKind | null;
  readonly arenaHazard: Sector3BossArenaHazard;
}

export interface Sector3ZoneBossProfile {
  readonly zoneId: Sector3ZoneId;
  readonly bossId: Sector3ZoneBossId;
  readonly bossName: string;
  readonly archetype: BossArchetype;
  readonly baseKind: 'understudy';
  readonly isBoss: true;
  readonly canonicalZoneLevel: 13 | 15 | 17;
  readonly canonicalBossLevel: 16 | 18 | 20;
  readonly bossLevelDelta: typeof SECTOR3_BOSS_LEVEL_DELTA;
  readonly maxAffixes: 0;
  readonly baseHp: number;
  readonly baseDamage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly aggroRadius: number;
  readonly nameplateEnergy: Sector3NameplateEnergyMeta;
  readonly phase2ThresholdRatio: typeof BOSS_PHASE_THRESHOLDS.phase2MaxRatio;
  readonly phase3ThresholdRatio: typeof BOSS_PHASE_THRESHOLDS.phase3MaxRatio;
  readonly phaseShiftInvulnTicks: typeof SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS;
  readonly phaseShiftInvulnSeconds: number;
  readonly shockwaveRadiusMeters: number;
  readonly shockwaveKnockbackMeters: number;
  readonly ringAccentHex: number;
  readonly deathArchetype: 'chrome_dreadnought';
  readonly lootProfileId: 'act3_zone_boss';
  readonly signatureRelicId: string;
  readonly phases: Readonly<Record<BossPhase, Sector3ZoneBossPhaseProfile>>;
}

export const SECTOR3_ZONE_BOSS_PROFILES: Readonly<Record<Sector3ZoneId, Sector3ZoneBossProfile>> = {
  bloom_gallery: {
    zoneId: 'bloom_gallery',
    bossId: 'ultraviolet_choreographer',
    bossName: TILESET_ECOLOGIES.bloom_gallery?.boss.name ?? 'ULTRAVIOLET CHOREOGRAPHER',
    archetype: TILESET_BOSS_ARCHETYPES.bloom_gallery ?? 'chrome_dreadnought',
    baseKind: 'understudy',
    isBoss: true,
    canonicalZoneLevel: 13,
    canonicalBossLevel: 16,
    bossLevelDelta: SECTOR3_BOSS_LEVEL_DELTA,
    maxAffixes: 0,
    baseHp: 1480,
    baseDamage: 38,
    armor: 12,
    speed: 3.45,
    radius: 1.44,
    aggroRadius: 20,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.4,
      shieldColorHex: '#c084fc',
      energyBarLabel: 'UV APERTURE SHIELD',
      shieldRegenDelayTicks: 240,
      shieldRegenPerSecondRatio: 0.1,
    },
    phase2ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
    phase3ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
    phaseShiftInvulnTicks: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
    phaseShiftInvulnSeconds: SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS,
    shockwaveRadiusMeters: 8.0,
    shockwaveKnockbackMeters: 4.8,
    ringAccentHex: 0xc084fc,
    deathArchetype: 'chrome_dreadnought',
    lootProfileId: 'act3_zone_boss',
    signatureRelicId: 'uv_choreographer_prism',
    phases: {
      1: {
        phase: 1,
        designation: 'Phase I: Ultraviolet Collimator Sweep',
        hpRatioUpper: 1.0,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        invulnTicksOnEntry: 0,
        invulnSecondsOnEntry: 0,
        emitsShockwaveKnockback: false,
        damageMultiplier: 1.0,
        speedMultiplier: 1.0,
        cadenceMultiplier: 1.0,
        patterns: ['piercing_lance', 'cleave_sweep'],
        gallerySignatures: ['mirage_scatter_ring', 'prism_sweep_arc'],
        addSpawnCount: 0,
        addArchetype: null,
        arenaHazard: 'none',
      },
      2: {
        phase: 2,
        designation: 'Phase II: Aperture Bloom Refraction',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        invulnTicksOnEntry: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.2,
        speedMultiplier: 1.14,
        cadenceMultiplier: 0.85,
        patterns: ['piercing_lance', 'halo_charge', 'cleave_sweep'],
        gallerySignatures: ['optic_lattice_barrage', 'mirage_scatter_ring', 'prism_sweep_arc'],
        addSpawnCount: 2,
        addArchetype: 'prism_caster',
        arenaHazard: 'uv_aperture_lanes',
      },
      3: {
        phase: 3,
        designation: 'Phase III: Full-Spectrum Overexposure',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        hpRatioLower: 0,
        invulnTicksOnEntry: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.42,
        speedMultiplier: 1.26,
        cadenceMultiplier: 0.72,
        patterns: ['piercing_lance', 'halo_charge', 'cleave_sweep', 'ground_fissure'],
        gallerySignatures: ['chrome_beam_split', 'optic_lattice_barrage', 'mirage_scatter_ring'],
        addSpawnCount: 2,
        addArchetype: 'refractive_sentinel',
        arenaHazard: 'prismatic_laser_grid',
      },
    },
  },
  triptych_monolith: {
    zoneId: 'triptych_monolith',
    bossId: 'three_panel_warden',
    bossName: TILESET_ECOLOGIES.triptych_monolith?.boss.name ?? 'THE THREE-PANEL WARDEN',
    archetype: TILESET_BOSS_ARCHETYPES.triptych_monolith ?? 'chrome_dreadnought',
    baseKind: 'understudy',
    isBoss: true,
    canonicalZoneLevel: 15,
    canonicalBossLevel: 18,
    bossLevelDelta: SECTOR3_BOSS_LEVEL_DELTA,
    maxAffixes: 0,
    baseHp: 1720,
    baseDamage: 42,
    armor: 16,
    speed: 2.95,
    radius: 1.56,
    aggroRadius: 19,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.5,
      shieldColorHex: '#e2e8f0',
      energyBarLabel: 'TRIPTYCH BARRIER',
      shieldRegenDelayTicks: 240,
      shieldRegenPerSecondRatio: 0.09,
    },
    phase2ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
    phase3ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
    phaseShiftInvulnTicks: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
    phaseShiftInvulnSeconds: SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS,
    shockwaveRadiusMeters: 8.4,
    shockwaveKnockbackMeters: 5.1,
    ringAccentHex: 0x38bdf8,
    deathArchetype: 'chrome_dreadnought',
    lootProfileId: 'act3_zone_boss',
    signatureRelicId: 'triptych_monolith_plate',
    phases: {
      1: {
        phase: 1,
        designation: 'Phase I: Three-Panel Containment Lock',
        hpRatioUpper: 1.0,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        invulnTicksOnEntry: 0,
        invulnSecondsOnEntry: 0,
        emitsShockwaveKnockback: false,
        damageMultiplier: 1.0,
        speedMultiplier: 1.0,
        cadenceMultiplier: 1.0,
        patterns: ['cleave_sweep', 'ground_fissure'],
        gallerySignatures: ['prism_sweep_arc', 'monolith_prism_slam'],
        addSpawnCount: 0,
        addArchetype: null,
        arenaHazard: 'none',
      },
      2: {
        phase: 2,
        designation: 'Phase II: Rotated Mirror Partition',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        invulnTicksOnEntry: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.24,
        speedMultiplier: 1.15,
        cadenceMultiplier: 0.83,
        patterns: ['cleave_sweep', 'ground_fissure', 'halo_charge'],
        gallerySignatures: ['monolith_prism_slam', 'mirage_scatter_ring', 'prism_sweep_arc'],
        addSpawnCount: 2,
        addArchetype: 'monolith_warden',
        arenaHazard: 'triptych_mirror_walls',
      },
      3: {
        phase: 3,
        designation: 'Phase III: Monolith Convergence Array',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        hpRatioLower: 0,
        invulnTicksOnEntry: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.46,
        speedMultiplier: 1.28,
        cadenceMultiplier: 0.7,
        patterns: ['cleave_sweep', 'ground_fissure', 'halo_charge', 'piercing_lance'],
        gallerySignatures: ['monolith_prism_slam', 'chrome_beam_split', 'optic_lattice_barrage'],
        addSpawnCount: 3,
        addArchetype: 'refractive_sentinel',
        arenaHazard: 'prismatic_laser_grid',
      },
    },
  },
  polarized_prism: {
    zoneId: 'polarized_prism',
    bossId: 'ruby_chevron_prime',
    bossName: TILESET_ECOLOGIES.polarized_prism?.boss.name ?? 'RUBY CHEVRON PRIME',
    archetype: TILESET_BOSS_ARCHETYPES.polarized_prism ?? 'chrome_dreadnought',
    baseKind: 'understudy',
    isBoss: true,
    canonicalZoneLevel: 17,
    canonicalBossLevel: 20,
    bossLevelDelta: SECTOR3_BOSS_LEVEL_DELTA,
    maxAffixes: 0,
    baseHp: 1940,
    baseDamage: 46,
    armor: 15,
    speed: 3.35,
    radius: 1.52,
    aggroRadius: 21,
    nameplateEnergy: {
      hasEnergyShield: true,
      shieldRatio: 0.45,
      shieldColorHex: '#ff2e88',
      energyBarLabel: 'CHEVRON PRISM SHIELD',
      shieldRegenDelayTicks: 210,
      shieldRegenPerSecondRatio: 0.11,
    },
    phase2ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
    phase3ThresholdRatio: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
    phaseShiftInvulnTicks: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
    phaseShiftInvulnSeconds: SECTOR3_BOSS_PHASE_SHIFT_INVULN_SECONDS,
    shockwaveRadiusMeters: 8.8,
    shockwaveKnockbackMeters: 5.4,
    ringAccentHex: 0xff2e88,
    deathArchetype: 'chrome_dreadnought',
    lootProfileId: 'act3_zone_boss',
    signatureRelicId: 'ruby_chevron_optics',
    phases: {
      1: {
        phase: 1,
        designation: 'Phase I: Polarized Aperture Lock',
        hpRatioUpper: 1.0,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        invulnTicksOnEntry: 0,
        invulnSecondsOnEntry: 0,
        emitsShockwaveKnockback: false,
        damageMultiplier: 1.0,
        speedMultiplier: 1.0,
        cadenceMultiplier: 1.0,
        patterns: ['piercing_lance', 'halo_charge'],
        gallerySignatures: ['chrome_beam_split', 'optic_lattice_barrage'],
        addSpawnCount: 0,
        addArchetype: null,
        arenaHazard: 'none',
      },
      2: {
        phase: 2,
        designation: 'Phase II: Ruby Chevron Beam-Split',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase2MaxRatio,
        hpRatioLower: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        invulnTicksOnEntry: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.26,
        speedMultiplier: 1.18,
        cadenceMultiplier: 0.82,
        patterns: ['piercing_lance', 'halo_charge', 'ground_fissure'],
        gallerySignatures: ['chrome_beam_split', 'optic_lattice_barrage', 'mirage_scatter_ring'],
        addSpawnCount: 2,
        addArchetype: 'optic_stalker',
        arenaHazard: 'triptych_mirror_walls',
      },
      3: {
        phase: 3,
        designation: 'Phase III: Dreadnought Overdrive Convergence',
        hpRatioUpper: BOSS_PHASE_THRESHOLDS.phase3MaxRatio,
        hpRatioLower: 0,
        invulnTicksOnEntry: SECTOR3_BOSS_PHASE_SHIFT_INVULN_TICKS,
        invulnSecondsOnEntry: 0.8,
        emitsShockwaveKnockback: true,
        damageMultiplier: 1.5,
        speedMultiplier: 1.32,
        cadenceMultiplier: 0.68,
        patterns: ['piercing_lance', 'halo_charge', 'ground_fissure', 'cleave_sweep'],
        gallerySignatures: [
          'dreadnought_overdrive_convergence',
          'chrome_beam_split',
          'optic_lattice_barrage',
        ],
        addSpawnCount: 3,
        addArchetype: 'refractive_sentinel',
        arenaHazard: 'prismatic_laser_grid',
      },
    },
  },
};
