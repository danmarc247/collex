/** Short texts and the rarity colour of an item cell. */

import type { Item, Tier } from '../../../sim/items';
import type { BagFilter } from '../character/bagLogic';

export const BAG_FILTER_LABELS: Record<BagFilter, string> = {
  ALL: 'ALL',
  GEAR: 'GEAR',
  AUGMENTATIONS: 'AUGMENTATIONS',
  JUNK: 'JUNK',
};

const RARITY_TOKEN_BY_TIER: Record<Tier, string> = {
  1: 'var(--ui-rarity-common, #d4d7de)',
  2: 'var(--ui-rarity-uncommon, #4ade80)',
  3: 'var(--ui-rarity-rare, #38bdf8)',
  4: 'var(--ui-rarity-epic, #c084fc)',
  5: 'var(--ui-rarity-legendary, #ffb347)',
  6: 'var(--ui-rarity-paradox, #ff2442)',
};

export function rarityVar(tier: Tier): string {
  return RARITY_TOKEN_BY_TIER[tier] ?? RARITY_TOKEN_BY_TIER[1];
}

export function socketPipsText(item: Item): string {
  if (!item.sockets) return '';
  const lensPip = item.sockets.lens ? '●' : '○';
  const cuePip = item.sockets.cue ? '●' : '○';
  return `${lensPip}${cuePip}`;
}

export function shortName(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length === 1) return name.slice(0, 7);
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}
