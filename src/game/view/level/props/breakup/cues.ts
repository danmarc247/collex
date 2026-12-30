/** What the effects show of a break: written by the pieces, read by the effects view in the same picture. */
import type { PieceMaterial } from './piece';

export type BreakCue =
  /** A piece hits the floor. */
  | { type: 'land'; x: number; z: number; weight: number; speed: number; material: PieceMaterial }
  /** A torn cable spits. */
  | { type: 'spark'; x: number; y: number; z: number }
  /** Pressure leaves a vessel, towards `angle`. */
  | { type: 'steam'; x: number; y: number; z: number; angle: number }
  /** A lamp that goes out, 1 bright to 0 dark. */
  | { type: 'lamp'; x: number; y: number; z: number; level: number };

export interface BreakupLink {
  readonly cues: BreakCue[];
  /** Whether an attack warning lies within `reach` metres of a place. Set by the effects view. */
  warned?: (x: number, z: number, reach: number) => boolean;
}
