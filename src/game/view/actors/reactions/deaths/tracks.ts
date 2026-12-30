/**
 * The falls as held poses with the step at which each is reached. A body accelerates into the floor and stops
 * dead there: `drop` speeds up, `snap` is there at once and lingers.
 */
import { BUCKLE } from './buckle';
import { COLLAPSE_TRACKS } from './collapse';
import type { Fall } from './pick';
import { THROWN_TRACKS } from './thrown';
import type { Track } from './track';

export type { Key, Track } from './track';

export const TRACKS: Readonly<Record<Fall, Track>> = {
  ...THROWN_TRACKS,
  ...COLLAPSE_TRACKS,
};

/** The track of a fall. The most common body has one of its own. */
export const trackOf = (fall: Fall, role: string): Track =>
  role === 'standin' && fall === 'cut' ? BUCKLE : TRACKS[fall];
