/** One way to weigh the same finds: a tier table, a calibration of everything worn, and enemies to match. */
import {
  BASE_BY_ID,
  type InventoryState,
  type Item,
  type ItemSlot,
  scaledBaseStats,
  type Tier,
} from '../../../../../src/sim/items';
import { TIER_STAT_MULT, type TierTable } from '../../../../../src/sim/items/tuning';
import { improves, isGear } from '../../campaign/gear';
import { type EnemyFactors, SAME_ENEMIES } from './bossTrial';
import type { DropLog } from './dropLog';

export interface Arm {
  readonly id: string;
  readonly table: TierTable;
  enemies(level: number): EnemyFactors;
}

/** What is measured. To try another table, add an arm here; the finds, bosses and pickup rule stay the same. */
export const ARMS: readonly Arm[] = [{ id: 'current', table: TIER_STAT_MULT, enemies: () => SAME_ENEMIES }];

export type Equipped = InventoryState['equipped'];
export const CALIBRATIONS = [0, 7, 15] as const;

/** The item as the game would have made it with this table. Affixes, sockets and value do not depend on it. */
export function underTable(item: Item, table: TierTable): Item {
  const base = BASE_BY_ID.get(item.base);
  if (!base || !isGear(item)) return item;
  return { ...item, stats: scaledBaseStats(base, item.level, item.tier, table) };
}

export interface Loadout {
  readonly zone: string;
  readonly equipped: Equipped;
  readonly drops: number;
  readonly upgrades: number;
  /** Upgrades by the rarity of the find. */
  readonly byTier: Readonly<Record<Tier, { drops: number; upgrades: number }>>;
}

/**
 * Picks up every find in order and puts on what is better, with everything worn at `calibration`.
 * A find has no calibration of its own: that is the choice a player with an improved kit faces.
 */
export function wearFinds(log: DropLog, table: TierTable, calibration: number): Loadout[] {
  const wear = (item: Item): Item => ({ ...underTable(item, table), calibration });
  const equipped: Equipped = {
    weapon: wear(log.starter),
    head: null,
    chest: null,
    gloves: null,
    boots: null,
    lanyard: null,
  };
  return log.zones.map(({ zone, drops }) => {
    const byTier = Object.fromEntries(
      [1, 2, 3, 4, 5, 6].map((t) => [t, { drops: 0, upgrades: 0 }]),
    ) as Record<Tier, { drops: number; upgrades: number }>;
    // The last find belongs to the boss, so it is worn from the next zone on.
    let atBoss: Equipped = { ...equipped };
    let upgrades = 0;
    drops.forEach(({ level, item }, i) => {
      if (i === drops.length - 1) atBoss = { ...equipped };
      const found = underTable(item, table);
      byTier[item.tier].drops++;
      if (!improves(equipped, found, level, log.weapon)) return;
      upgrades++;
      byTier[item.tier].upgrades++;
      equipped[found.kind as ItemSlot] = wear(item);
    });
    return { zone, equipped: atBoss, drops: drops.length, upgrades, byTier };
  });
}
