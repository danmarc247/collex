/**
 * How each role takes a blow. Degrees for the heaviest blow, metres where it says so.
 * A change here is a change of feel and needs pictures (review jump `reactions`).
 */
import type { SkinnedEnemy } from '../anim-table';

export interface Build {
  /** Spine and chest bent away from the blow, and turned with the struck side. */
  readonly bend: number;
  readonly twist: number;
  /** Head on top of the chest. */
  readonly head: number;
  /** Struck arm thrown back. */
  readonly arm: number;
  /** Plates that jump off their seat, in skeleton units. */
  readonly jolt: number;
  /** Way of the stagger step, in skeleton units; 0: it stands. */
  readonly step: number;
  /** How far it sinks into its knees. */
  readonly sink: number;
}

const BUILDS: Readonly<Record<Exclude<SkinnedEnemy, 'understudy'>, Build>> = {
  standin: { bend: 36, twist: 32, head: 38, arm: 54, jolt: 0.014, step: 0.28, sink: 0.1 },
  // Light and fast: it is thrown farther than the others and is back sooner.
  runner: { bend: 42, twist: 40, head: 42, arm: 56, jolt: 0.012, step: 0.35, sink: 0.13 },
  // A press does not bend. The blow goes into the plates.
  enforcer: { bend: 12, twist: 12, head: 24, arm: 14, jolt: 0.078, step: 0, sink: 0.05 },
  heretic: { bend: 32, twist: 26, head: 46, arm: 44, jolt: 0.014, step: 0.26, sink: 0.06 },
};
/** Hounds go on four legs: their back is level, so the same turn throws the shoulders aside. */
const HOUND: Build = { bend: 16, twist: 26, head: 34, arm: 14, jolt: 0.012, step: 0, sink: 0 };

/** Bodies that take a blow by their own build, not by their role. */
const OF_KIT: Readonly<Record<string, Build>> = {
  // The weld turns, the plates do not bend, and the jaw swings out.
  foundry_hand: { bend: 20, twist: 48, head: 30, arm: 66, jolt: 0.04, step: 0.22, sink: 0.12 },
  // Glass: it does not bend, it rings and is shoved aside in one piece.
  gallery_usher: { bend: 24, twist: 12, head: 14, arm: 34, jolt: 0.06, step: 0.34, sink: 0 },
};

export const buildOf = (kind: SkinnedEnemy, upright: boolean, kit: string | null = null): Build =>
  upright ? (kit && OF_KIT[kit]) || BUILDS[kind === 'understudy' ? 'enforcer' : kind] : HOUND;
