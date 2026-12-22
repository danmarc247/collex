/** Item presentation: signature, tier colour and tier badge. */

import type { Item } from '../../sim/items';
import { TIER_COLORS, TIER_NAMES } from '../../sim/items/index';
import { h } from './dom';
import { cssColor, tierPips, tierShape } from './icons';

export function itemSig(it: Item): string {
  // Benches can reroll an affix in place, so its value is part of the signature.
  const affixes = it.affixes.map((a) => `${a.id}${a.value}`).join('/');
  return `${it.id}.${it.calibration}.${affixes}.${it.sockets?.lens?.id ?? 0}.${it.sockets?.cue?.id ?? 0}`;
}

export function tierCss(item: Item): string {
  return cssColor(TIER_COLORS[item.tier]);
}

export function tierName(item: Item): string {
  return TIER_NAMES[item.tier];
}

/** Badge: shape, pip text and tier name. Tier is always readable as text. */
export function tierBadge(item: Item): HTMLElement {
  const el = h('span', { class: 'tier-badge', 'data-tier': item.tier });
  el.style.color = tierCss(item);
  el.append(tierShape(item.tier, tierCss(item)));
  el.append(h('span', { class: 'tier-pips', 'aria-hidden': 'true', text: tierPips(item.tier) }));
  el.append(h('span', { class: 'tier-name', text: tierName(item) }));
  return el;
}
