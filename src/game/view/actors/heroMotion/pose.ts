/**
 * One pose of K-04 as a row of numbers, so that poses can be mixed and driven by springs without allocating.
 * Metres and degrees in the space of the figure: x to its left, y up, z ahead. Yaw turns to its left, pitch leans ahead,
 * roll tips to its right. The weapon is posed first and both hands are solved onto it (solver.ts).
 */
const FIELDS = [
  /** Pelvis: how far it sinks, moves ahead and to its left. */
  'sink',
  'ahead',
  'aside',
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
  /** The left hand, on the fore-grip: angle around the body, distance from its middle, height. */
  'gripY',
  'gripD',
  'gripH',
  /** The shaft from that hand to the head of the weapon: angle around the upright, height angle, turn about itself. */
  'shaftY',
  'shaftP',
  'shaftR',
  /** How firmly the left hand holds (0 to 1). */
  'holds',
  /** The left hand while it holds nothing: angle around the body, distance from its middle, height. */
  'freeY',
  'freeD',
  'freeH',
  /** The whole figure turned, feet and all. It carries the weapon, so it keeps the time of the weapon. */
  'spin',
] as const;
export type Field = (typeof FIELDS)[number];
export type Pose = Float64Array;
export const SIZE = FIELDS.length;
export const AT = Object.fromEntries(FIELDS.map((f, i) => [f, i])) as Readonly<Record<Field, number>>;
export type PoseSpec = Readonly<Partial<Record<Field, number>>>;

export const blank = (): Pose => new Float64Array(SIZE);
/** `spec` over `base`: what is left out stays. */
export function poseOf(spec: PoseSpec, base?: Pose): Pose {
  const p = base ? base.slice() : blank();
  for (const [f, v] of Object.entries(spec)) p[AT[f as Field]] = v;
  return p;
}

/** Parts that move one after the other: the pelvis first, the weapon last. */
const PARTS = ['hips', 'chest', 'head', 'arms'] as const;
export type Part = (typeof PARTS)[number];
export type PerPart = Readonly<Record<Part, number>>;
export const PART_OF: readonly Part[] = FIELDS.map((f) =>
  /^(sink|ahead|aside|hips)/.test(f)
    ? 'hips'
    : /^(spine|chest)/.test(f)
      ? 'chest'
      : f.startsWith('head')
        ? 'head'
        : 'arms',
);

const near = (a: number, to: number) => a - 360 * Math.round((a - to) / 360);
/**
 * Writes the shaft of `p` so that the way to `goal` is the short one. A shaft can be told in two ways: over the
 * shoulder is behind and up, or ahead and more than upright.
 */
export function nearest(p: Pose, goal: Pose): void {
  const [y, e, r] = [AT.shaftY, AT.shaftP, AT.shaftR];
  const [gy, ge] = [goal[y] as number, goal[e] as number];
  const plain = [near(p[y] as number, gy), near(p[e] as number, ge)] as const;
  const over = [near((p[y] as number) + 180, gy), near(180 - (p[e] as number), ge)] as const;
  const far = (w: readonly [number, number]) => Math.abs(w[0] - gy) + Math.abs(w[1] - ge);
  const flips = far(over) < far(plain);
  [p[y], p[e]] = flips ? over : plain;
  p[r] = near((p[r] as number) + (flips ? 180 : 0), goal[r] as number);
  p[AT.gripY] = near(p[AT.gripY] as number, goal[AT.gripY] as number);
}
