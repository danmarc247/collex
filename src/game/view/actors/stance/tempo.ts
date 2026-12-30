/**
 * The rhythm of a Sector, laid over the stance of a role. Same poses, other motion: how a wind-up gets into place, in which
 * order the body follows, how it settles, and how it steps. The simulation keeps its timing.
 */
import { FINALE_KITS, SECTOR_KITS } from '../kits/table';
import type { StepStyle } from './footwork';
import type { PerPart } from './pose';

export interface Tempo {
  readonly name: string;
  /** Course of a wind-up into its coil, 0 to 1. May pass 1 on the way, ends on it. */
  readonly coil: (u: number) => number;
  /** Share of the wind-up it takes, against that of the role. */
  readonly takes: number;
  /** How far the coil tightens while it holds. */
  readonly creep: number;
  /** Share of the way by which each part starts late. */
  readonly late: PerPart;
  /** Course of the way back after a blow, and how long it stays in it, as a share of the recovery. */
  readonly back: (u: number) => number;
  readonly stays: number;
  /** How fast it settles against its role, and how much it swings past: 1 not at all. */
  readonly settle: number;
  readonly damp: number;
  /** Twitches: time between them, time they take. */
  readonly every: number;
  readonly quick: number;
  /** Times a second the body may move at all, 0 always. Feet stay smooth. */
  readonly ticks: number;
  /** Slow drift of the hips, in skeleton units; and degrees by which a part jumps out of place for a moment. */
  readonly drift: number;
  readonly breaks: number;
  /** Against the walk of the role. */
  readonly walk: Readonly<Record<'length' | 'stands' | 'lift' | 'peak' | 'weight', number>>;
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const out3 = (u: number) => 1 - (1 - u) ** 3;
const smooth = (u: number) => u * u * (3 - 2 * u);
/** No hurry at all, then no doubt. */
const certain = (u: number) => u ** 3 * (u * (6 * u - 15) + 10);

/** Two strokes of a pump: even speed, a stop, even speed, a stop. */
const pumped = (u: number) =>
  u < 0.24 ? (u / 0.24) * 0.5 : u < 0.6 ? 0.5 : 0.5 + clamp((u - 0.6) / 0.34) * 0.5;
/** There at once, then nothing moves. */
const exact = (u: number) => 1 - (1 - u) ** 6;
/** Four cuts, each made in a blink. */
const cut = (u: number) => {
  const n = Math.min(3, Math.floor(u * 4));
  return u >= 1 ? 1 : (n + clamp((u * 4 - n) * 3.5)) / 4;
};
/** Past its place, back too far, then there. */
const broken = (u: number) => 1 - (1 - u) ** 2 * Math.cos(u * 9.5);

const inTurn = (by: number): PerPart => ({
  hips: 0,
  spine: 0.2 * by,
  chest: 0.4 * by,
  head: 0.1 * by,
  upper: 0.62 * by,
  fore: 0.9 * by,
});
/** The hands start and the body is dragged after them. */
const DRAGGED: PerPart = { hips: 0.42, spine: 0.3, chest: 0.2, head: 0.45, upper: 0.08, fore: 0 };

const EVEN = { length: 1, stands: 1, lift: 1, peak: 1, weight: 1 } as const;

/** Sector I to V, then the finale. */
export const TEMPOS: readonly Tempo[] = [
  {
    name: 'nervous',
    coil: out3,
    takes: 1,
    creep: 0.07,
    late: inTurn(0.55),
    back: out3,
    stays: 0.4,
    settle: 1,
    damp: 0.72,
    every: 1,
    quick: 1,
    ticks: 0,
    drift: 0,
    breaks: 0,
    walk: EVEN,
  },
  {
    name: 'hydraulic',
    coil: pumped,
    takes: 1.35,
    creep: 0.02,
    late: inTurn(0.5),
    back: pumped,
    stays: 0.52,
    settle: 0.62,
    damp: 0.95,
    every: 1.7,
    quick: 2.2,
    ticks: 0,
    drift: 0,
    breaks: 0,
    walk: { length: 0.9, stands: 1.1, lift: 0.95, peak: 1.35, weight: 1.6 },
  },
  {
    name: 'glassy',
    coil: exact,
    takes: 0.95,
    creep: 0,
    late: inTurn(0.22),
    back: exact,
    stays: 0.46,
    settle: 1.5,
    damp: 1,
    every: 1.5,
    quick: 0.6,
    ticks: 0,
    drift: 0,
    breaks: 0,
    walk: { length: 1.04, stands: 1, lift: 0.92, peak: 1, weight: 0.4 },
  },
  {
    name: 'surgical',
    coil: cut,
    takes: 1.3,
    creep: 0,
    late: inTurn(0.12),
    back: cut,
    stays: 0.34,
    settle: 1.7,
    damp: 1,
    every: 0.62,
    quick: 0.5,
    ticks: 11,
    drift: 0,
    breaks: 0,
    walk: { length: 0.94, stands: 1, lift: 1.05, peak: 0.85, weight: 0.8 },
  },
  {
    name: 'broken',
    coil: broken,
    takes: 1.3,
    creep: 0.03,
    late: DRAGGED,
    back: smooth,
    stays: 0.3,
    settle: 0.6,
    damp: 0.42,
    every: 1.9,
    quick: 1.4,
    ticks: 0,
    drift: 0.03,
    breaks: 26,
    walk: { length: 1.12, stands: 0.94, lift: 1.25, peak: 0.95, weight: 1.3 },
  },
  {
    name: 'certain',
    coil: certain,
    takes: 1.6,
    creep: 0.05,
    late: inTurn(0.35),
    back: smooth,
    stays: 0.5,
    settle: 0.55,
    damp: 1.05,
    every: 2.6,
    quick: 3,
    ticks: 0,
    drift: 0,
    breaks: 0,
    walk: { length: 1.08, stands: 1.06, lift: 0.75, peak: 1.1, weight: 1.2 },
  },
];

const OF_KIT = new Map<string, Tempo>();
for (const [i, kits] of [...Object.values(SECTOR_KITS), FINALE_KITS].entries())
  for (const id of Object.values(kits)) OF_KIT.set(id, TEMPOS[i] as Tempo);

/** The rhythm of the Sector a body belongs to; that of the first for the plain chassis. */
export const tempoOf = (kit: string | null | undefined): Tempo =>
  (kit && OF_KIT.get(kit)) || (TEMPOS[0] as Tempo);

/** The walk of a role in the rhythm of a Sector. */
export const walkIn = (walk: StepStyle, by: Tempo['walk']): StepStyle => ({
  ...walk,
  length: walk.length * by.length,
  stands: Math.min(0.66, walk.stands * by.stands),
  lift: walk.lift * by.lift,
  peak: walk.peak * by.peak,
});
