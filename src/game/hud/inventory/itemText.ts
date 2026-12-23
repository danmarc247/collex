/** Short texts and the rarity colour of an item cell. */

import type { Item } from '../../../sim/items';
import type { BagFilter } from '../character/bagLogic';

export const BAG_FILTER_LABELS: Record<BagFilter, string> = {
  ALL: 'ALL',
  GEAR: 'GEAR',
  AUGMENTATIONS: 'AUGMENTATIONS',
  JUNK: 'JUNK',
};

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
