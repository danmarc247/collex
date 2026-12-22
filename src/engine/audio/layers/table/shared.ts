/** Used by several groups of the table. */

import { ZONES, type Zone } from '../../../../shared/worldVocab';

/** The same level in every zone. */
export const all = (g: number): Partial<Record<Zone, number>> =>
  Object.fromEntries(ZONES.map((z) => [z, g])) as Partial<Record<Zone, number>>;

/** Vowel formants (Hz) of the far voices. */
export const FORMANTS = [
  [700, 1220, 2600],
  [400, 2000, 2550],
  [300, 870, 2250],
  [640, 1190, 2390],
  [490, 1350, 1690],
];
