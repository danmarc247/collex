/** The wings of Sector I that the board can send a player to. */
export const SECTOR1_WING_COUNT = 5;

export const SECTOR1_WING_INDICES = [1, 2, 3, 4, 5] as const;
export type Sector1WingIndex = (typeof SECTOR1_WING_INDICES)[number];

export interface Sector1WingSpec {
  readonly wing: Sector1WingIndex;
  readonly id: string;
  readonly name: string;
  readonly threatLabel: string;
  readonly recommendedLevel: number;
}

export const SECTOR1_WINGS: readonly Sector1WingSpec[] = [
  {
    wing: 1,
    id: 'wing_1_entry_airlock',
    name: 'Entry Airlock',
    threatLabel: 'Baseline Patrols',
    recommendedLevel: 1,
  },
  {
    wing: 2,
    id: 'wing_2_drainage_spine',
    name: 'Drainage Spine',
    threatLabel: 'Acid Runoff & Swarm Packs',
    recommendedLevel: 2,
  },
  {
    wing: 3,
    id: 'wing_3_industrial_junction',
    name: 'Industrial Junction',
    threatLabel: 'Mixed Squads & Heavy Cover',
    recommendedLevel: 3,
  },
  {
    wing: 4,
    id: 'wing_4_sump_chambers',
    name: 'Sump Chambers',
    threatLabel: 'High-Density Rare Champions',
    recommendedLevel: 4,
  },
  {
    wing: 5,
    id: 'wing_5_boss_vault',
    name: 'Boss Vault',
    threatLabel: 'Capstone Containment Arena',
    recommendedLevel: 5,
  },
] as const;
