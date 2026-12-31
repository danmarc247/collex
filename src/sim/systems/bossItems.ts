import { createRng, deriveSeed, type Rng } from '../core';
import {
  type DropContext,
  type DropRoll,
  generateItem,
  type InventoryState,
  ITEM_SLOTS,
  type ItemSlot,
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
      campaignEliteSource: 'campaign_elite',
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

/** Change only one ordinary roll, without advancing the shared loot stream or item IDs. */
export function focusBossReward(
  inv: InventoryState,
  rolls: DropRoll[],
  seed: number,
  friction: number,
): void {
  const reward = rolls.find(
    ({ item }) => item && item.tier <= 3 && ITEM_SLOTS.some((slot) => slot === item.kind),
  );
  const old = reward?.item;
  if (!reward || !old) return;
  let kind: ItemSlot | undefined;
  let weakest = old.level;
  for (const slot of ITEM_SLOTS) {
    let best = inv.equipped[slot]?.level ?? 0;
    for (const item of inv.items) if (item.kind === slot) best = Math.max(best, item.level);
    if (best < weakest) {
      kind = slot;
      weakest = best;
      if (best === 0) break;
    }
  }
  if (!kind) return;
  const wc = inv.equipped.weapon?.weaponClass;
  const weaponClass = kind === 'weapon' && wc && wc !== 'proptool' ? wc : undefined;
  if (kind === old.kind && (!weaponClass || old.weaponClass === weaponClass)) return;
  reward.item = generateItem(
    createRng(deriveSeed(seed, `boss-slot:${old.id}`)),
    { nextId: old.id },
    {
      level: old.level,
      tier: old.tier,
      kind,
      friction,
      ...(weaponClass ? { weaponClass } : {}),
    },
  );
}

/** Preserve natural upgrades and reuse the low roll's ID, slot and level. */
export function ensureGrade(
  inv: InventoryState,
  rolls: DropRoll[],
  seed: number,
  friction: number,
  level: number,
  minimum: 2 | 3 | 4 | 5,
) {
  const gear = rolls.filter((r) => r.item && ITEM_SLOTS.some((slot) => slot === r.item?.kind));
  if (gear.some((r) => r.tier === minimum || (minimum < 5 && r.tier > minimum))) return;
  const low =
    gear.filter((r) => r.tier < minimum).sort((a, b) => a.tier - b.tier)[0] ??
    rolls.find((r) => r.item && r.item.kind !== 'prop' && r.tier <= 3);
  const old = low?.item;
  const item = generateItem(
    createRng(deriveSeed(seed, `grade:${old?.id ?? inv.nextId}`)),
    old ? { nextId: old.id } : inv,
    {
      tier: minimum,
      level: Math.min(level, old?.level ?? level),
      friction,
      kind: low && gear.includes(low) ? (old?.kind as ItemSlot) : undefined,
      weaponClass: old?.weaponClass ?? undefined,
    },
  );
  if (low) {
    low.item = item;
    low.tier = item.tier;
  } else rolls.push({ what: 'item', amount: 1, tier: item.tier, item });
}
