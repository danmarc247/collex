/**
 * The whole picture breaks up for a moment: seven disturbances, one per kind of damage. Displacement only,
 * so nothing gets brighter. The strongest movement comes first; after a quarter second at most a quarter
 * of it is left, so attack marks can be read again. Pure timing here, the shader in `pictureBreakNode.ts`.
 */
export const BREAK_KINDS = [
  'melee',
  'shockwave',
  'laser',
  'projectile',
  'explosion',
  'hazard',
  'ailment',
] as const;
export type BreakKind = (typeof BREAK_KINDS)[number];

export const BREAK = {
  /** Seconds each one lasts. */
  length: {
    melee: 0.5,
    shockwave: 0.8,
    laser: 0.6,
    projectile: 0.5,
    explosion: 1,
    hazard: 0.8,
    ailment: 1,
  } satisfies Record<BreakKind, number>,
  /** Seconds between two starts, at least. */
  every: 1.5,
  /** Seconds at full strength, and until only `rest` of it is left. */
  hold: 0.1,
  calm: 0.24,
  rest: 0.24,
  /** Largest displacement, as a share of the picture. */
  reach: 0.12,
} as const;

/** Strength 0..1 at `age` seconds. */
export function breakStrength(kind: BreakKind, age: number): number {
  const end = BREAK.length[kind];
  if (age < 0 || age >= end - 1e-6) return 0;
  if (age <= BREAK.hold) return 1;
  if (age <= BREAK.calm) return 1 - ((age - BREAK.hold) / (BREAK.calm - BREAK.hold)) * (1 - BREAK.rest);
  return BREAK.rest * (1 - (age - BREAK.calm) / (end - BREAK.calm));
}

/** What the picture shows now. `kind` -1: nothing. */
export interface BreakFrame {
  kind: number;
  /** Displacement 0..1; 0 while only the rim is shown. */
  amount: number;
  /** The still, torn edge for calm settings, 0 or 1. */
  rim: number;
  age: number;
  seed: number;
}

export interface PictureBreak {
  readonly frame: Readonly<BreakFrame>;
  readonly starts: number;
  /** Ignored while the last start is less than `BREAK.every` ago. */
  start(kind: BreakKind, time: number): boolean;
  update(time: number, strength: number, calm: boolean): void;
}

export function createPictureBreak(): PictureBreak {
  const frame: BreakFrame = { kind: -1, amount: 0, rim: 0, age: 0, seed: 0 };
  let kind: BreakKind | null = null;
  let since = Number.NEGATIVE_INFINITY;
  let starts = 0;
  return {
    frame,
    get starts() {
      return starts;
    },
    start(next, time) {
      // A new level starts its clock again.
      if (time >= since && time - since < BREAK.every) return false;
      kind = next;
      since = time;
      starts++;
      return true;
    },
    update(time, strength, calm) {
      const age = time - since;
      const level = kind && strength > 0 ? breakStrength(kind, age) * strength : 0;
      if (!kind || level <= 0) {
        frame.kind = -1;
        frame.amount = frame.rim = 0;
        return;
      }
      frame.kind = BREAK_KINDS.indexOf(kind);
      frame.amount = calm ? 0 : level;
      frame.rim = calm ? 1 : 0;
      frame.age = calm ? 0 : age;
      frame.seed = calm ? 0 : starts % 61;
    },
  };
}
