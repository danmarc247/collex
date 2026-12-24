import { Paint, type PaintId } from '../../world/events';

export const SECTOR_NUMBERS = [1, 2, 3, 4, 5] as const;
export type SectorNumber = (typeof SECTOR_NUMBERS)[number];

export interface SectorHazardScale {
  readonly sector: SectorNumber;
  readonly label: string;
  readonly hpMult: number;
  readonly damageMult: number;
  readonly buildupMult: number;
}

export const SECTOR_HAZARD_SCALES: Readonly<Record<SectorNumber, SectorHazardScale>> = Object.freeze({
  1: Object.freeze({
    sector: 1,
    label: 'Projection Sanctuary',
    hpMult: 1,
    damageMult: 1,
    buildupMult: 1,
  }),
  2: Object.freeze({
    sector: 2,
    label: 'Foundry',
    hpMult: 1.15,
    damageMult: 1.2,
    buildupMult: 1.1,
  }),
  3: Object.freeze({
    sector: 3,
    label: 'Gallery',
    hpMult: 1.3,
    damageMult: 1.35,
    buildupMult: 1.2,
  }),
  4: Object.freeze({
    sector: 4,
    label: 'Bleached Space',
    hpMult: 1.5,
    damageMult: 1.55,
    buildupMult: 1.3,
  }),
  5: Object.freeze({
    sector: 5,
    label: 'Collapse Zone',
    hpMult: 1.75,
    damageMult: 1.8,
    buildupMult: 1.45,
  }),
});

export const COVER_TIERS = [
  'wood_crate',
  'industrial_crate',
  'reinforced_crate',
  'slag_barrier',
  'vault_bulkhead',
] as const;

export type CoverTier = (typeof COVER_TIERS)[number];
export type CoverIntegrity = 'intact' | 'damaged' | 'shattered' | 'destroyed';
export type CoverLootTable = 'none' | 'crate' | 'industrial' | 'vault';

export interface CoverTierSpec {
  readonly tier: CoverTier;
  readonly hp: number;
  readonly shatterThreshold: number;
  readonly radius: number;
  readonly debrisCount: number;
  readonly paintDrop: PaintId | null;
  readonly lootTable: CoverLootTable;
}

export const COVER_TIER_SPECS: Readonly<Record<CoverTier, CoverTierSpec>> = Object.freeze({
  wood_crate: Object.freeze({
    tier: 'wood_crate',
    hp: 60,
    shatterThreshold: 15,
    radius: 0.55,
    debrisCount: 6,
    paintDrop: Paint.OCHRE,
    lootTable: 'crate',
  }),
  industrial_crate: Object.freeze({
    tier: 'industrial_crate',
    hp: 100,
    shatterThreshold: 25,
    radius: 0.6,
    debrisCount: 8,
    paintDrop: Paint.FOAM,
    lootTable: 'industrial',
  }),
  reinforced_crate: Object.freeze({
    tier: 'reinforced_crate',
    hp: 160,
    shatterThreshold: 40,
    radius: 0.65,
    debrisCount: 10,
    paintDrop: Paint.FOAM,
    lootTable: 'industrial',
  }),
  slag_barrier: Object.freeze({
    tier: 'slag_barrier',
    hp: 240,
    shatterThreshold: 60,
    radius: 0.75,
    debrisCount: 12,
    paintDrop: Paint.AMBER,
    lootTable: 'vault',
  }),
  vault_bulkhead: Object.freeze({
    tier: 'vault_bulkhead',
    hp: 320,
    shatterThreshold: 80,
    radius: 0.8,
    debrisCount: 14,
    paintDrop: Paint.WHITE,
    lootTable: 'vault',
  }),
});

export const HAZARD_TUNING = Object.freeze({
  slag: Object.freeze({
    hp: 40,
    radius: 0.45,
    blastRadius: 3.5,
    damage: 55,
    burnBuildup: 65,
    ignitionThreshold: 50,
    chainIgnitionBuildup: 60,
    /** Warning before the blast, for a canister shot down and for one set off by another. */
    fuseSteps: 36,
    chainFuseSteps: 30,
    /** Most of the player's maximum health that one blast takes. */
    maxPlayerShare: 0.35,
    paint: Paint.AMBER,
  }),
  coolant: Object.freeze({
    conduitHp: 30,
    conduitRadius: 0.4,
    poolRadius: 2.8,
    poolDurationSteps: 360,
    speedMult: 0.6,
    coldBuildupPerStep: 1.5,
    freezeThreshold: 100,
    freezeDurationSteps: 90,
    paint: Paint.CYAN,
  }),
  vent: Object.freeze({
    intervalSteps: 180,
    activeSteps: 45,
    range: 5.5,
    halfWidth: 0.65,
    stagger: 35,
    knockback: 1.2,
    damage: 6,
    obscureRadius: 2.5,
  }),
  arcPylon: Object.freeze({
    beamWidth: 0.35,
    shockBuildup: 100,
    damage: 22,
    chainRange: 4.5,
    maxChains: 2,
    chainDamageFalloff: 0.7,
    chainShockFalloff: 0.6,
    rearmSteps: 120,
  }),
  ailments: Object.freeze({
    threshold: 100,
    decayPerStep: 0.25,
    burnDurationSteps: 240,
    burnTickInterval: 30,
    burnDotPerTick: 2.5,
    shockDurationSteps: 240,
    staggerDurationSteps: 45,
  }),
  penetration: Object.freeze({
    minAttenuation: 0.1,
    defaultMaxCarryRatio: 0.75,
  }),
});
