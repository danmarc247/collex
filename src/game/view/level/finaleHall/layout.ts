/**
 * Measures of the daylight backdrop of the last arena (ref-71): a ring of split concrete slabs with
 * round openings, and a painted view of water, shore and sky behind it. It stands outside the
 * walkable floor, behind the black curb that is left of the walls, so it changes nothing in the fight.
 */
import type { Level } from '../../../../sim/level';
import { FINALE_CHAIR } from '../../../../sim/level/wetRoomFinale';

/** Distances from the chair and heights, in metres. The floor ends at 19 m, the level grid at 22.3 m. */
export const HALL = {
  centre: FINALE_CHAIR,
  /** Visible height of the walls here: a curb, so that they do not cover the openings. */
  curb: 0.5,
  /** Behind this distance the wall tops lie below the floor and leave the slabs free. */
  curbEnd: 20.3,
  ground: -2,
  slab: 20.6,
  thickness: 0.7,
  /** Pairs of slabs around the chair. Every other pair has the round opening. */
  pairs: 16,
  width: 7.6,
  split: 0.5,
  heights: [8.6, 7.4, 9.2, 7.8],
  /** Round opening: height of its centre, its radius, and the ring slot around it. */
  opening: { y: 3.3, radius: 1.75, slotIn: 2.25, slotOut: 2.6 },
  view: 22.2,
  /** Lower than every slab: seen from above, only black shows over their tops. */
  viewTop: 6.4,
} as const;

/** The hand-built arena itself. Test floors may share its tileset, but not its measures. */
export const isFinaleArena = (level: Pick<Level, 'zoneId'>): boolean => level.zoneId === 'wet_room_finale';
