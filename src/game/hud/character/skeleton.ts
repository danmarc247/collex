/**
 * The avatar's skeleton: named bones, forward kinematics and named poses. Pure data and maths, no DOM.
 * Angles are degrees, 0 points right (+x), 90 points down (+y, screen coordinates). Each bone's angle is
 * relative to its parent's absolute angle; root bones are relative to `rootAngle`.
 */
import type { ItemSlot } from '../../../sim/items';

export interface Bone {
  id: string;
  parent: string | null;
  len: number;
  /** Equipment slot drawn on this bone. */
  slot?: ItemSlot;
  /** Drawn thinner (clavicles, hips). */
  minor?: boolean;
}

export interface Placed {
  id: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Absolute angle in degrees. */
  abs: number;
}

export type Angles = Record<string, number>;

/** Places a chain of bones from local angles. Parents precede children. Reuse an output map only with the same skeleton. */
export function forwardKinematics(
  bones: readonly Bone[],
  angles: Angles,
  root: { x: number; y: number },
  rootAngle = 0,
  out = new Map<string, Placed>(),
): Map<string, Placed> {
  for (const b of bones) {
    const p = b.parent ? out.get(b.parent) : null;
    const x0 = p ? p.x1 : root.x;
    const y0 = p ? p.y1 : root.y;
    const abs = (p ? p.abs : rootAngle) + (angles[b.id] ?? 0);
    const r = (abs * Math.PI) / 180;
    let pose = out.get(b.id);
    if (!pose) {
      pose = { id: b.id, x0, y0, x1: 0, y1: 0, abs };
      out.set(b.id, pose);
    }
    pose.x0 = x0;
    pose.y0 = y0;
    pose.x1 = x0 + Math.cos(r) * b.len;
    pose.y1 = y0 + Math.sin(r) * b.len;
    pose.abs = abs;
  }
  return out;
}

/** K-04 as an abstract figure; the root is the pelvis and the root angle points up. */
export const BONES: readonly Bone[] = [
  { id: 'spine', parent: null, len: 34, slot: 'chest' },
  { id: 'neck', parent: 'spine', len: 8 },
  { id: 'head', parent: 'neck', len: 15, slot: 'head' },
  { id: 'tag', parent: 'neck', len: 12, slot: 'lanyard', minor: true },
  { id: 'clavL', parent: 'spine', len: 12, minor: true },
  { id: 'upperL', parent: 'clavL', len: 23 },
  { id: 'foreL', parent: 'upperL', len: 21, slot: 'gloves' },
  { id: 'clavR', parent: 'spine', len: 12, minor: true },
  { id: 'upperR', parent: 'clavR', len: 23 },
  { id: 'foreR', parent: 'upperR', len: 21, slot: 'gloves' },
  { id: 'weapon', parent: 'foreR', len: 30, slot: 'weapon' },
  { id: 'hipL', parent: null, len: 8, minor: true },
  { id: 'thighL', parent: 'hipL', len: 30 },
  { id: 'shinL', parent: 'thighL', len: 29, slot: 'boots' },
  { id: 'footL', parent: 'shinL', len: 8, slot: 'boots' },
  { id: 'hipR', parent: null, len: 8, minor: true },
  { id: 'thighR', parent: 'hipR', len: 30 },
  { id: 'shinR', parent: 'thighR', len: 29, slot: 'boots' },
  { id: 'footR', parent: 'shinR', len: 8, slot: 'boots' },
];

export const POSE_NAMES = ['idle', 'aim', 'strike', 'guard', 'stride'] as const;
export type PoseName = (typeof POSE_NAMES)[number];

const IDLE: Angles = {
  spine: 0,
  neck: 0,
  head: 0,
  tag: 160,
  clavL: -90,
  upperL: -78,
  foreL: -8,
  clavR: 90,
  upperR: 78,
  foreR: 8,
  weapon: -28,
  hipL: -90,
  thighL: -86,
  shinL: 2,
  footL: 84,
  hipR: 90,
  thighR: 86,
  shinR: -2,
  footR: -84,
};

/** Local angles per pose; missing bones fall back to idle. */
export const POSES: Record<PoseName, Angles> = {
  idle: IDLE,
  aim: {
    ...IDLE,
    neck: 6,
    head: 4,
    upperR: -6,
    foreR: -4,
    weapon: 0,
    upperL: 150,
    foreL: 30,
    thighL: -76,
    thighR: 70,
    shinR: 8,
  },
  strike: {
    ...IDLE,
    spine: 10,
    neck: -6,
    upperR: -40,
    foreR: -50,
    weapon: -40,
    upperL: -40,
    foreL: 30,
    thighL: -62,
    shinL: -18,
    thighR: 62,
    shinR: 30,
  },
  guard: {
    ...IDLE,
    spine: -4,
    upperL: -56,
    foreL: -190,
    upperR: 64,
    foreR: -170,
    weapon: -40,
    thighL: -72,
    shinL: 14,
    thighR: 72,
    shinR: -14,
  },
  stride: {
    ...IDLE,
    spine: 4,
    upperL: -60,
    foreL: 20,
    upperR: 100,
    foreR: 16,
    thighL: -68,
    shinL: -10,
    footL: 78,
    thighR: 64,
    shinR: 36,
    footR: -100,
  },
};

/** The pose a slot's hover shows. */
export const SLOT_POSE: Record<ItemSlot, PoseName> = {
  weapon: 'strike',
  head: 'aim',
  chest: 'guard',
  gloves: 'guard',
  boots: 'stride',
  lanyard: 'idle',
};

/** Bones that carry a slot. */
export function bonesOf(slot: ItemSlot): string[] {
  return BONES.filter((b) => b.slot === slot).map((b) => b.id);
}
