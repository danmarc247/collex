import { ACT5_STAT_CATALYST_CATALOG } from '../enemies/act5CollapseRoster/rewards.data';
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
  catalysts?: InventoryState['sovereignCatalysts'],
): Stats {
  const stats = equipmentSheet(equipped, catalysts);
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

export function equipmentSheet(
  equipped: InventoryState['equipped'],
  catalysts?: InventoryState['sovereignCatalysts'],
): Stats {
  const stats = sheet(equipped);
  if (!catalysts) return stats;
  for (const { stat, permanentBonus, minFriction } of ACT5_STAT_CATALYST_CATALOG) {
    if (minFriction === 0 || catalysts === 'friction') stats[stat] = (stats[stat] ?? 0) + permanentBonus;
  }
  return stats;
}
