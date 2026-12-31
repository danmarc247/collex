export const RATING = {
  streakWindow: 180,
  /** Compliance per kill = 1 + streak / streakDiv. */
  streakDiv: 3,
  bleachMult: 1.5,
  decaySteps: 300,
  stillSteps: 480,
  stillRange: 12,
  stillFriction: 6,
  emptySectorFriction: 15,
  /** Elite promotion chance on wake = friction / eliteDiv. */
  eliteDiv: 400,
  budgetCutKills: 5,
  budgetCutWindow: 180,
  fragileMult: 1.65,
} as const;

/** Character XP: needed per level `round(base * growth ^ (level - 1))`; per kill `killBase + killPerLevel * enemyLevel`. */
export const XP = {
  base: 100,
  growth: 1.22,
  maxLevel: 30,
  killBase: 18,
  killPerLevel: 8,
  eliteMult: 2.5,
  bossMult: 8,
} as const;

/** XP of campaign Zones (openspec change campaign-level-pacing); the Zone levels are in systems/campaignXp.ts. */
export const CAMPAIGN_XP = {
  /** Makes up for the level-difference factor, which pays less than 1 on average while a Zone is cleared. */
  budgetFactor: 1.15,
  /** Player level after the last of the 15 Zones. */
  finalExitLevel: 27,
  /** Per Zone once the campaign is cleared: three to four clears from level 27 to 30. */
  repeatBudget: 20_500,
  /** Enemies per floor that the drop tables were made for: average of the floors before 22 Dec 2026. */
  lootNormals: { tenement: 474, foundry: 512 },
  lootElites: 14,
  /** Fraction of normal gear rolls kept. Elites still pay one item, including in the Foundry. */
  highLevelGear: { from: 25, ordinary: 0.006, eliteBudget: 23 },
  normalGear: { surface: 0.045, early: 0.021, late: 0.045, lateFromLevel: 13 },
  materialPerFloor: 1,
} as const;

/** Weapon damage share gained per character level above 1 (not yet read by player.ts: follow-up). */
export const LEVEL_DAMAGE_GROWTH = 0.08;

/**
 * Near the start of the first floor of the campaign (radius in meters) ordinary enemies stand in for
 * enforcers and elites: a new character has no gear yet and falls to a group of them within a minute.
 */
export const CALM_OPENING = { zoneId: 'corroded_noir', floor: 1, radius: 34 } as const;

export type Sector1PacingBand = 'onboarding' | 'tactical_ramp' | 'skill_check';

export interface Sector1ZonePacingCurve {
  readonly floors: number;
  readonly campaignFloorOffset: number;
  readonly pacingBand: Sector1PacingBand;
  readonly enemyHpRange: readonly [number, number];
  readonly enemyDamageRange: readonly [number, number];
  readonly bossHpRange: readonly [number, number];
  readonly bossDamageRange: readonly [number, number];
  readonly lootTierOffset: number;
}

/**
 * Campaign-paced difficulty curve for Sector 1 (Owner Decision A4):
 * - Zone 1 (`corroded_noir`, 3 floors): forgiving onboarding on Floors 1–2 (`enemyDamageMult <= 0.85`).
 * - Zone 2 (`subdeck_media`, 4 floors): steady tactical ramp across 4 floors.
 * - Zone 3 (`cyanotype_vault`, 5 floors + Zone 3 Boss): real tactical skill check (`>= 1.25`).
 */
export const SECTOR1_PACING = {
  corroded_noir: {
    floors: 3,
    campaignFloorOffset: 0,
    pacingBand: 'onboarding',
    enemyHpRange: [2.0, 2.04],
    enemyDamageRange: [0.56, 0.86],
    bossHpRange: [0.85, 1.0],
    bossDamageRange: [0.8, 0.95],
    lootTierOffset: 0,
  },
  subdeck_media: {
    floors: 4,
    campaignFloorOffset: 3,
    pacingBand: 'tactical_ramp',
    enemyHpRange: [2.05, 2.2],
    enemyDamageRange: [0.96, 1.14],
    bossHpRange: [1.06, 1.24],
    bossDamageRange: [1.0, 1.15],
    lootTierOffset: 3,
  },
  cyanotype_vault: {
    floors: 5,
    campaignFloorOffset: 7,
    pacingBand: 'skill_check',
    enemyHpRange: [2.25, 2.4],
    enemyDamageRange: [1.2, 1.4],
    bossHpRange: [1.3, 1.6],
    bossDamageRange: [1.2, 1.45],
    lootTierOffset: 7,
  },
} as const satisfies Record<'corroded_noir' | 'subdeck_media' | 'cyanotype_vault', Sector1ZonePacingCurve>;

/**
 * Enemies at least `from` levels above the character. The entries count up from there and the last one
 * holds for every larger gap. Spec: level-gap.
 */
export const LEVEL_GAP = {
  from: 3,
  /** Share of its damage the character still deals. */
  dealt: [0.4, 0.2, 0.1, 0.05],
  /** Multiplier on the hits the character takes. */
  taken: [1.75, 2.5, 3.5, 5],
  /** Share of the XP of a kill, so that a character cannot level up inside a Zone far above it. */
  xp: [0.4, 0.2, 0.1, 0.05],
} as const;
