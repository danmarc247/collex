/**
 * Which walk or run clip an enemy moves with, and how fast it plays, so that a foot on the floor stays
 * where it is. Small figures take more steps than tall ones, so everything is compared by pace: the
 * ground speed as a figure of the player's height would feel it.
 */
import { BLEND, PLAYER_HEIGHT } from './tuning';

export interface Gait {
  readonly clip: string;
  /** Metres a second the planted foot moves back at normal playing speed, on a 1.7 m figure. Measured. */
  readonly ground: number;
  /** Used below this pace; the last gait has no end. */
  readonly upTo: number;
}

export interface GaitTable {
  readonly gaits: readonly [Gait, ...Gait[]];
  readonly minScale: number;
  readonly maxScale: number;
}

const LIMITS = {
  minScale: 0.55,
  /** The smallest swarms reach it: seven double steps a second, as a mouse makes them. */
  maxScale: 6,
} as const;

/** Figures on the lean skeleton (leanRig.ts), with feet of their own. */
export const LEAN_GAIT: GaitTable = {
  gaits: [
    { clip: 'Walking_A', ground: 1.13, upTo: 1.6 },
    { clip: 'Running_B', ground: 2.35, upTo: 3.2 },
    { clip: 'Running_A', ground: 3.9, upTo: Number.POSITIVE_INFINITY },
  ],
  ...LIMITS,
};

/** Kits on the short skeleton of the source files (STOCK_KITS in kits/table.ts): their boots are one piece with the shin and reach further on the same clips. */
export const KIT_GAIT: GaitTable = {
  gaits: [
    { clip: 'Walking_A', ground: 0.74, upTo: 1.4 },
    { clip: 'Running_B', ground: 2.3, upTo: 2.8 },
    { clip: 'Running_A', ground: 4.4, upTo: Number.POSITIVE_INFINITY },
  ],
  ...LIMITS,
};

/** On all fours (scripts/forge-hound-clips.mjs). */
export const HOUND_GAIT: GaitTable = {
  gaits: [
    { clip: 'Hound_Walk', ground: 0.38, upTo: 1 },
    { clip: 'Hound_Run', ground: 4.45, upTo: Number.POSITIVE_INFINITY },
  ],
  minScale: 0.55,
  maxScale: 2,
};

export const paceOf = (speed: number, height: number) => (speed * PLAYER_HEIGHT) / Math.max(0.5, height);

export function gaitAt(table: GaitTable, pace: number): Gait {
  for (const gait of table.gaits) if (pace < gait.upTo) return gait;
  return table.gaits[table.gaits.length - 1] ?? table.gaits[0];
}

/** Playing speed that keeps the planted foot still, before the limits of the table. */
export const wantedScale = (gait: Gait, pace: number) => pace / gait.ground;

export function playGait(
  rig: { play(clip: string, blend: number, timeScale: number): void },
  table: GaitTable,
  speed: number,
  height: number,
): void {
  const pace = paceOf(speed, height);
  const gait = gaitAt(table, pace);
  rig.play(
    gait.clip,
    BLEND.loco,
    Math.min(table.maxScale, Math.max(table.minScale, wantedScale(gait, pace))),
  );
}
