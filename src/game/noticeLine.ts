/** Text of the events that show as a line at the bottom of the screen. */

import { TIER_NAMES } from '../sim/items';
import type { SimEvent } from '../sim/world/events';

export function noticeLine(e: Extract<SimEvent, { type: 'bark' | 'rarityUnlock' }>): [string, string] {
  if (e.type === 'bark') return [e.speaker, e.line];
  return ['New rarity', `${TIER_NAMES[e.tier]} items can drop from now on.`];
}
