/** Ranges, caps and intervals of the copy from the simulation to the HUD. */
import { MAX_NAMEPLATE_RANGE_M } from '../contracts/floats';

export const HUD_SYNC = {
  /** Enemies and drops farther than this from the player are left off the minimap, metres. */
  minimapRange: 26,
  maxFloats: 24,
  /** Candidate cap for projected enemy nameplates before floats.ts priority-culls to 12. */
  maxEnemyBars: 24,
  /** Enemy nameplates are projected within this distance, metres (matches MAX_NAMEPLATE_RANGE_M). */
  enemyBarRange: MAX_NAMEPLATE_RANGE_M,
  maxLootLabels: 14,
  /** Loot labels are shown within this distance, metres. */
  lootLabelRange: 14,
  floatLifetime: 0.9,
  maxBarks: 40,
  /** The room a boss takes in the picture, metres: the tallest is 4 m (view/actors/bossSpecs.ts). */
  bossBody: { height: 4, halfWidth: 1.1 },
  /** Interval (seconds) between full minimap dot/pack/threat rescans when idle. */
  minimapScanInterval: 0.045,
} as const;
