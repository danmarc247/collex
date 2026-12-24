import type { Rng } from '../core';
import {
  type DropContext,
  type DropRoll,
  generateItem,
  type InventoryState,
  rollDrops,
  rollTier,
} from '../items';

/** What one kill drops, outside the Foundry table. */
export function rollKillDrops(rng: Rng, inv: InventoryState, ctx: DropContext, boss: boolean): DropRoll[] {
  const rolls = rollDrops(rng, inv, ctx);
  if (boss) rerollBossItems(rng, inv, rolls, ctx);
  return rolls;
}

/** A boss always drops an item, and its items use the better boss shares. Changes `rolls`. */
function rerollBossItems(rng: Rng, inv: InventoryState, rolls: DropRoll[], ctx: DropContext): void {
  const bossItem = () => {
    const tier = rollTier(rng, {
      level: ctx.characterLevel,
      elite: ctx.elite,
      friction: ctx.friction,
      boss: true,
    });
    return generateItem(rng, inv, { level: ctx.level, tier, friction: ctx.friction });
  };
  let sawItem = false;
  for (const roll of rolls) {
    if (roll.what !== 'item') continue;
    sawItem = true;
    roll.item = bossItem();
    roll.tier = roll.item.tier;
  }
  if (sawItem) return;
  const item = bossItem();
  rolls.push({ what: 'item', amount: 1, tier: item.tier, item });
}
