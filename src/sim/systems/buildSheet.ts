import { type InventoryState, type ItemSlot, STAT_KEYS, type Stats, sheet } from '../items';
import { type ChassisProfileId, computeChassisProfileModifiers } from './chassisProfiles';
import {
  createPassiveSkillsState,
  type PassiveGrantItemLike,
  recomputePassiveUnlocks,
} from './survivalPassives';

/**
 * The full stat sheet of a build: equipment, chassis profile and the passives its level and items
 * unlock. Equals `sim.p.stats` outside the short after-dodge window, so screens can show the numbers
 * combat uses, also for a build that is only being previewed.
 */
export function buildSheet(
  equipped: InventoryState['equipped'],
  level: number,
  profileId: ChassisProfileId,
): Stats {
  const stats = sheet(equipped);
  const chassis = computeChassisProfileModifiers(profileId, level).stats;
  for (const key of STAT_KEYS) {
    const bonus = chassis[key];
    if (bonus) stats[key] = (stats[key] ?? 0) + bonus;
  }
  recomputePassiveUnlocks(createPassiveSkillsState(), {
    equipped: equipped as unknown as Partial<Record<ItemSlot, PassiveGrantItemLike | null>>,
    level,
    targetStats: stats,
  });
  return stats;
}
