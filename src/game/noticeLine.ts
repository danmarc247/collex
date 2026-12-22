/** Text of the events that show as a line at the bottom of the screen. */
import type { SimEvent } from '../sim/events';
import { TIER_NAMES } from '../sim/items';

export function noticeLine(e: Extract<SimEvent, { type: 'bark' | 'rarityUnlock' }>): [string, string] {
  if (e.type === 'bark') return [e.speaker, e.line];
  return ['New rarity', `${TIER_NAMES[e.tier]} items can drop from now on.`];
}
