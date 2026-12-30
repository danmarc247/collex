/** What a swap of equipment gains in rules, and what those rules cost. The effects it ends: `lostInteractions`. */
import { EFFECT_TEXT } from './flavor';
import { itemEffects } from './stats';
import type { EffectId, InventoryState } from './types';

/** The price of an effect, for those that take something in return. */
export const EFFECT_COST: Partial<Record<EffectId, string>> = {
  dead_channel: '30 % less damage per hit. The way back sets off no other relic.',
  borrowed_skin: '2 affixes, not 3 or 4. No ailment on you, no decoy.',
  negative_space: '6 energy per strike. Strikes you cannot pay for do not count.',
  fault_memory: '2 affixes, not 3 or 4. No detonation, no repeat.',
};

export interface RelicSwap {
  readonly gained: readonly string[];
  readonly costs: readonly string[];
}

/** An effect that something else already worn supplies is neither a gain nor a new cost. */
export function relicSwap(now: InventoryState['equipped'], next: InventoryState['equipped']): RelicSwap {
  const had = new Set(itemEffects(now));
  const fresh = itemEffects(next).filter((id) => !had.has(id));
  return {
    gained: fresh.map((id) => EFFECT_TEXT[id] ?? id),
    costs: fresh.flatMap((id) => EFFECT_COST[id] ?? []),
  };
}
