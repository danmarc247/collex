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
