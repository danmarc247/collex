/** Colour of an item tier in the interface. The skins define the values (spec ui-color-roles). */
import type { Tier } from '../../sim/items';

const TIER_ROLE: Readonly<Record<Tier, string>> = {
  1: 'var(--ui-rarity-common)',
  2: 'var(--ui-rarity-uncommon)',
  3: 'var(--ui-rarity-rare)',
  4: 'var(--ui-rarity-epic)',
  5: 'var(--ui-rarity-legendary)',
  6: 'var(--ui-rarity-artifact)',
};

export function tierVar(tier: Tier): string {
  return TIER_ROLE[tier] ?? TIER_ROLE[1];
}
