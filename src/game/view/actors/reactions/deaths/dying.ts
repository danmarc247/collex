/** Plays the fall of one figure from the steps since its death. The same steps always give the same pose. */
import type * as THREE from 'three/webgpu';
import { FOOT } from '../../stance/footwork';
import { AT, blank, mix, type Pose } from '../../stance/pose';
import { PoseSolver } from '../../stance/solver';
import { ownFall } from './bodies';
import type { Fall } from './pick';
import { type Key, type Track, trackOf } from './tracks';

const EASE: Readonly<Record<Key['how'], (k: number) => number>> = {
  snap: (k) => 1 - (1 - k) ** 3,
  drop: (k) => k * k * k,
  even: (k) => k,
};
/** Reduced motion takes this much longer and lands softly. */
const SLOW = 1.8;
/** Steps after the last key at which the body is a thing and nothing is computed any more. */
const REST = 2;
/** The twitch comes up to this many steps later, by the seed. */
const LATER = 9;

/** One solver per skeleton: rigs go back to their pool and come again. */
const solvers = new WeakMap<THREE.Skeleton, PoseSolver>();
const solverOf = (skeleton: THREE.Skeleton): PoseSolver => {
  let s = solvers.get(skeleton);
  if (!s) {
    s = new PoseSolver(skeleton);
    solvers.set(skeleton, s);
  }
  return s;
};
/** Shared by all: a pose is written to the bones before the next figure needs these. */
const _pose = blank();
const _feet = new Float32Array(2 * FOOT);

export class Dying {
  /** Share of the way it is thrown, height, and turn in radians. For the root of the figure. */
  way = 0;
  lift = 0;
  turn = 0;
  private readonly solver: PoseSolver;
  private readonly from = blank();
  private readonly fromFeet = new Float32Array(2 * FOOT);
  private track: Track | null = null;
  private side: 1 | -1 = 1;
  private heavy: 1 | -1 = 1;
  private calm = false;
  private seed = 0;

  constructor(skeleton: THREE.Skeleton) {
    this.solver = solverOf(skeleton);
  }

  /** `side` 1: it turns to its left. */
  begin(fall: Fall, side: 1 | -1, seed: number, calm: boolean, role = '', kit: string | null = null): void {
    this.track = ownFall(kit) ?? trackOf(fall, role);
    this.side = side;
    // Arms of the tables are written right and left; a mirrored fall swaps them.
    this.heavy = side > 0 ? -1 : 1;
    this.calm = calm;
    this.seed = seed;
    // It starts from the first key at a third: the stance before is overwritten within two steps.
    const first = this.track.keys[0] as Key;
    this.from.set(first.pose);
    for (const at of [AT.hipsP, AT.spineP, AT.chestP, AT.headP])
      for (let i = 0; i < 3; i++) this.from[at + i] = (first.pose[at + i] as number) * 0.4;
    this.fromFeet.set(first.feet);
  }

  /** Steps from the death on until it lies still for good. */
  get over(): number {
    const { track } = this;
    if (!track) return 0;
    const last = (track.keys[track.keys.length - 1] as Key).at;
    return this.calm ? last * SLOW + REST : Math.max(last, track.twitch[0] + LATER + track.twitch[1]) + REST;
  }

  /** True when something heavy met the floor between two moments. */
  landed(before: number, now: number): boolean {
    if (this.calm || !this.track) return false;
    for (const at of this.track.lands) if (before < at && now >= at) return true;
    return false;
  }

  /** Reads the track. `steps`: since the death. For the root of the figure; `write` does it again. */
  read(steps: number): void {
    const { track } = this;
    if (!track) return;
    const t = this.calm ? steps / SLOW : steps;
    let a: Key | null = null;
    let b = track.keys[0] as Key;
    for (const key of track.keys) {
      if (key.at > t) {
        b = key;
        break;
      }
      a = key;
      b = key;
    }
    const start = a ? a.at : 0;
    const x = b === a ? 1 : Math.min(1, Math.max(0, (t - start) / (b.at - start)));
    const k = (this.calm ? EASE.even : EASE[b.how])(x);
    mix(_pose, a ? a.pose : this.from, b.pose, k);
    const feet = a ? a.feet : this.fromFeet;
    for (let i = 0; i < _feet.length; i++)
      _feet[i] = (feet[i] as number) + ((b.feet[i] as number) - (feet[i] as number)) * k;
    // The way is thrown evenly, not with the pose: a body in the air does not wait.
    const w = b.how === 'drop' ? x : k;
    this.way = (a?.way ?? 0) + (b.way - (a?.way ?? 0)) * w;
    this.lift =
      (a?.lift ?? 0) + (b.lift - (a?.lift ?? 0)) * (b.lift > (a?.lift ?? 0) ? 1 - (1 - x) ** 2 : x * x);
    this.turn = ((a?.turn ?? 0) + (b.turn - (a?.turn ?? 0)) * w) * this.side * (Math.PI / 180);
    if (!this.calm) this.twitch(_pose, t, track.twitch);
  }

  /** The last twitch: one jerk of an arm and the head, back at once, never again. */
  private twitch(p: Pose, t: number, [at, takes]: readonly [number, number]): void {
    const begins = at + Math.floor(this.seed * LATER);
    const x = (t - begins) / takes;
    if (x <= 0 || x >= 1) return;
    const k = x < 0.35 ? x / 0.35 : ((1 - x) / 0.65) ** 2;
    p[AT.headY] = (p[AT.headY] as number) + 24 * k;
    p[AT.headR] = (p[AT.headR] as number) + 14 * k;
    const arm = this.seed * 7 - Math.floor(this.seed * 7) < 0.5 ? AT.rfX : AT.lfX;
    p[arm + 1] = (p[arm + 1] as number) + 0.38 * k;
    p[arm] = (p[arm] as number) - 0.3 * k;
  }

  /** Puts the pose at `steps` on the bones, over whatever is on them. */
  write(steps: number): void {
    if (!this.track) return;
    this.read(steps);
    this.solver.read();
    if (this.side < 0) mirrorFeet(_feet);
    this.solver.write(_pose, this.heavy, _feet, 0);
  }
}

function mirrorFeet(feet: Float32Array): void {
  for (let i = 0; i < FOOT; i++) {
    const right = feet[i] as number;
    feet[i] = feet[FOOT + i] as number;
    feet[FOOT + i] = right;
  }
  feet[0] = -(feet[0] as number);
  feet[FOOT] = -(feet[FOOT] as number);
}
