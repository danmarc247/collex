/** Text of the events that show as a line at the bottom of the screen. */

import { TIER_NAMES } from '../../sim/items';
import type { SimEvent } from '../../sim/world/events';
import { UNNAMED_BOSS_NAME } from '../contracts/bossHudState';
import { bossDisplayName } from '../contracts/bossName';

export function noticeLine(
  e: Extract<SimEvent, { type: 'bark' | 'rarityUnlock' | 'zoneFinds' }>,
  tilesetId: string | undefined,
): [string, string] {
  if (e.type === 'zoneFinds')
    return [
      'Zone cleared',
      `${e.count} ${e.count === 1 ? 'item' : 'items'} dropped · Best ${TIER_NAMES[e.best]}`,
    ];
  if (e.type === 'bark') {
    // The simulation names the kind of a boss; the player knows it by the name in the boss bar.
    const boss = e.speaker === 'understudy';
    return [boss ? bossDisplayName(undefined, tilesetId, UNNAMED_BOSS_NAME) : e.speaker, e.line];
  }
  return ['New rarity', `${TIER_NAMES[e.tier]} items can drop from now on.`];
}
