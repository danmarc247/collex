/** Every number of the partner calls. Steps are 1/60 s, distances metres. */
export const PARTNER = {
  /** Finished replays with one operator after which they get no faster. */
  maxRank: 4,
  /** Steps between two looks for a new call. A running call is checked every step. */
  lookEvery: 6,
  flank: {
    near: 5,
    far: 15,
    farPerRank: 1.5,
    /** Angle from the hero's facing beyond which a group counts as coming from outside the view. */
    offFacing: (80 * Math.PI) / 180,
    /** A called group nearer to the facing than this has been seen. */
    inView: (45 * Math.PI) / 180,
    members: 2,
    looks: 3,
    lasts: 240,
    gap: 480,
  },
  cast: {
    range: 16,
    after: 12,
    afterPerRank: 3,
    gap: 240,
  },
  last: {
    from: 8,
    fromPerRank: 1,
    /** Nobody nearer than this when the call begins, and none nearer than `near` while it lasts (m). */
    clear: 16,
    near: 10,
    gap: 480,
    /** How far ahead on the way the mark lies, in cells. */
    ahead: 6,
    /** Steps between two looks for the way. */
    routeEvery: 30,
  },
} as const;
