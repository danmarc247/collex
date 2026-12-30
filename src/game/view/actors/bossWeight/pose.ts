/**
 * What the weight of a boss adds to its clip, as a row of numbers. Lengths in leg lengths, turns in degrees: pitch leans
 * ahead, yaw turns to its left, roll tips to its right. On an arm a pitch below 0 lifts it ahead, `rise` lifts it to the side.
 */
const FIELDS = [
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
  'rightP',
  'rightRise',
  'rightElbow',
  'leftP',
  'leftRise',
  'leftElbow',
] as const;
export type Field = (typeof FIELDS)[number];
export type Pose = Float64Array;
export const SIZE = FIELDS.length;
export const AT = Object.fromEntries(FIELDS.map((f, i) => [f, i])) as Readonly<Record<Field, number>>;
export type PoseSpec = Readonly<Partial<Record<Field, number>>>;

/** Parts in the order in which a blow runs through the body: 0 pelvis, 1 spine, 2 chest and head, 3 arms. */
export const PART: readonly number[] = FIELDS.map((f) =>
  /^(sink|ahead|aside|hips)/.test(f) ? 0 : f.startsWith('spine') ? 1 : /^(chest|head)/.test(f) ? 2 : 3,
);

export const blank = (): Pose => new Float64Array(SIZE);
export function poseOf(spec: PoseSpec): Pose {
  const p = blank();
  for (const [f, v] of Object.entries(spec)) p[AT[f as Field]] = v;
  return p;
}
export const add = (p: Pose, f: Field, by: number): void => {
  const i = AT[f];
  p[i] = (p[i] as number) + by;
};
