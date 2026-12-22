/** Constants of the bay and its three target setups. */

const FIXED_STEP_S = 1 / 60;

export const PROVING_MODES = ['single_standin', 'three_pack_cluster', 'armored_elite'] as const;

export type ProvingMode = (typeof PROVING_MODES)[number];

export const PROVING_AILMENTS = ['stagger', 'shock', 'burn', 'corrosive', 'cryo'] as const;

export type ProvingAilment = (typeof PROVING_AILMENTS)[number];

export const PROVING_BAY_CONSTANTS = {
  fixedStepS: FIXED_STEP_S,
  idleResetSteps: 180,
  dpsWindowSteps: 300,
  dpsWindowSeconds: 5,
  hitFlashSteps: 6,
  ailmentProcThreshold: 100,
  ailmentProcDurationSteps: 180,
  rapidEnergyRestorePerSecond: 120,
  rapidEnergyRestorePerStep: 120 * FIXED_STEP_S,
  defaultCenter: Object.freeze({ x: 32.5, z: 10.5 }),
  defaultHalfExtents: Object.freeze({ x: 4.0, z: 4.0 }),
  defaultEntrance: Object.freeze({ x: 28.5, z: 10.5 }),
} as const;

export interface ProvingVec2 {
  readonly x: number;
  readonly z: number;
}

export interface ProvingTargetSpec {
  readonly mode: ProvingMode;
  readonly label: string;
  readonly count: number;
  readonly elite: boolean;
  readonly maxHp: number;
  readonly maxShield: number;
  readonly armor: number;
  readonly damageReduction: number;
  readonly ailmentResistance: number;
  readonly staggerResist: number;
  readonly radius: number;
  readonly offsets: readonly ProvingVec2[];
}

export const PROVING_MODE_SPECS: Readonly<Record<ProvingMode, ProvingTargetSpec>> = Object.freeze({
  single_standin: Object.freeze({
    mode: 'single_standin',
    label: 'Single Proxy Frame',
    count: 1,
    elite: false,
    maxHp: 1000,
    maxShield: 0,
    armor: 0,
    damageReduction: 0,
    ailmentResistance: 0,
    staggerResist: 1,
    radius: 0.4,
    offsets: Object.freeze([Object.freeze({ x: 0, z: 0 })]),
  }),
  three_pack_cluster: Object.freeze({
    mode: 'three_pack_cluster',
    label: 'Three-Pack Cluster',
    count: 3,
    elite: false,
    maxHp: 600,
    maxShield: 100,
    armor: 10,
    damageReduction: 0.05,
    ailmentResistance: 0.1,
    staggerResist: 1,
    radius: 0.4,
    offsets: Object.freeze([
      Object.freeze({ x: 0, z: -1.4 }),
      Object.freeze({ x: -1.4, z: 1.1 }),
      Object.freeze({ x: 1.4, z: 1.1 }),
    ]),
  }),
  armored_elite: Object.freeze({
    mode: 'armored_elite',
    label: 'Armored Elite',
    count: 1,
    elite: true,
    maxHp: 2400,
    maxShield: 600,
    armor: 50,
    damageReduction: 0.35,
    ailmentResistance: 0.5,
    staggerResist: 3,
    radius: 0.56,
    offsets: Object.freeze([Object.freeze({ x: 0, z: 0 })]),
  }),
});
