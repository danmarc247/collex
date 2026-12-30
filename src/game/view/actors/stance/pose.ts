/**
 * One held pose of a minor figure as a row of numbers, so that poses can be mixed without allocating.
 * Angles are in degrees and belong to the figure, not to the parent bone: pitch leans forward, yaw turns to
 * the figure's left, roll tips to its right. An arm is two directions: outward from the body, up, forward.
 */
const FIELDS = [
  /** Weight of the pose against the clip: torso and head, right arm, left arm. */
  'torso',
  'armR',
  'armL',
  /** Hips: how far they sink and move ahead. */
  'sink',
  'ahead',
  /** Hips to its left: over the foot that carries. */
  'aside',
  /** Feet: apart to the sides, right foot behind the left. */
  'wide',
  'split',
  'hipsP',
  'hipsY',
  'hipsR',
  'spineP',
  'spineY',
  'spineR',
  'chestP',
  'chestY',
  'chestR',
  'headP',
  'headY',
  'headR',
  /** Right arm: upper arm, forearm, turn of the forearm about itself. */
  'ruX',
  'ruY',
  'ruZ',
  'rfX',
  'rfY',
  'rfZ',
  'rTurn',
  'luX',
  'luY',
  'luZ',
  'lfX',
  'lfY',
  'lfZ',
  'lTurn',
] as const;

type Field = (typeof FIELDS)[number];
export type Pose = Float32Array;
/** Place of each number in a pose. */
export const AT = Object.fromEntries(FIELDS.map((f, i) => [f, i])) as Readonly<Record<Field, number>>;
const SIZE = FIELDS.length;

type V3 = readonly [number, number, number];
/** A pose as it is written in the tables. What is left out is that of the clip. */
export interface PoseSpec {
  readonly torso?: number;
  readonly sink?: number;
  readonly ahead?: number;
  readonly aside?: number;
  readonly wide?: number;
  readonly split?: number;
  readonly hips?: V3;
  readonly spine?: V3;
  readonly chest?: V3;
  readonly head?: V3;
  /** Upper arm, forearm, turn of the forearm in degrees, weight against the clip. */
  readonly right?: readonly [V3, V3, number?, number?];
  readonly left?: readonly [V3, V3, number?, number?];
}

/** The clip alone. */
export const blank = (): Pose => {
  const p = new Float32Array(SIZE);
  // Arms hang, so that a mix out of the clip never passes through a missing direction.
  p[AT.ruY] = p[AT.rfY] = p[AT.luY] = p[AT.lfY] = -1;
  return p;
};

export function poseOf(s: PoseSpec): Pose {
  const p = blank();
  const put3 = (at: number, v: V3 | undefined) => {
    if (v) p.set(v, at);
  };
  p[AT.torso] = s.torso ?? 1;
  for (const key of ['sink', 'ahead', 'aside', 'wide', 'split'] as const) p[AT[key]] = s[key] ?? 0;
  put3(AT.hipsP, s.hips);
  put3(AT.spineP, s.spine);
  put3(AT.chestP, s.chest);
  put3(AT.headP, s.head);
  for (const [arm, upper, turn, weight] of [
    [s.right, AT.ruX, AT.rTurn, AT.armR],
    [s.left, AT.luX, AT.lTurn, AT.armL],
  ] as const) {
    if (!arm) continue;
    put3(upper, arm[0]);
    put3(upper + 3, arm[1]);
    p[turn] = arm[2] ?? 0;
    p[weight] = arm[3] ?? 1;
  }
  return p;
}

/** Writes `a` moved by the share `k` towards `b`. */
export function mix(out: Pose, a: Pose, b: Pose, k: number): Pose {
  for (let i = 0; i < SIZE; i++) out[i] = (a[i] as number) + ((b[i] as number) - (a[i] as number)) * k;
  return out;
}

/** Parts of the body that move one after the other. */
export const PARTS = ['hips', 'spine', 'chest', 'head', 'upper', 'fore'] as const;
export type Part = (typeof PARTS)[number];
export type PerPart = Readonly<Record<Part, number>>;
/** The part each number of a pose belongs to. The weights against the clip go with the hips. */
export const PART_OF: readonly Part[] = FIELDS.map((f) => {
  if (/^(spine|chest|head)/.test(f)) return f.slice(0, -1) as Part;
  if (/^[rl]u/.test(f)) return 'upper';
  if (/^[rl](f|Turn)/.test(f)) return 'fore';
  return 'hips';
});

const shares = new Float32Array(PARTS.length);
/** `PART_OF` as places in `PARTS`. */
export const INDEX: readonly number[] = PART_OF.map((p) => PARTS.indexOf(p));

/**
 * As `mix`, but the parts set off one after the other: `late` is the share of the way by which a part starts after the
 * first. All are there at `x` 1. `curve` gives the course of each part.
 */
export function mixInTurn(
  out: Pose,
  a: Pose,
  b: Pose,
  x: number,
  late: PerPart,
  curve: (u: number) => number,
): Pose {
  let last = 0;
  for (const p of PARTS) last = Math.max(last, late[p]);
  for (let i = 0; i < PARTS.length; i++)
    shares[i] = curve(Math.min(1, Math.max(0, (x - late[PARTS[i] as Part]) / (1 - last))));
  for (let i = 0; i < SIZE; i++) {
    const k = shares[INDEX[i] as number] as number;
    out[i] = (a[i] as number) + ((b[i] as number) - (a[i] as number)) * k;
  }
  return out;
}
