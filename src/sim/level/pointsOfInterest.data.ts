/** Rules of the locked store and the rigged offer. */
export const POINT = {
  /** Trial Zones. The owner decides whether the trial spreads. */
  zones: ['subdeck_media', 'cyanotype_vault'] as readonly string[],
  /** Longest walk from the shortest path to the point, in metres. */
  maxDetour: 25,
  /** No wall may hide the point from this height upwards, in metres, where the floor allows it. */
  showFrom: 0.6,
  /** The ambush of an offer appears between these distances from it, in metres. */
  ambushFrom: 5,
  ambushReach: 12,
  /** Smallest pack that may guard a store or lie in ambush. */
  minPack: 2,
  /** Highest rarity either kind may hold. */
  maxTier: 3,
  /** Friction the offer costs. */
  friction: 10,
  /** The player can take the offer from this far, in metres. */
  reach: 2.2,
  /** The map shows the point within this distance, or in plain sight up to `sight`. */
  discover: 20,
  sight: 30,
} as const;
