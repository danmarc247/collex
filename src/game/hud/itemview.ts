/** Item presentation: signature, tier colour and tier badge. */

import { ITEM_SLOTS, type Item, type ItemSlot } from '../../sim/items';
import { TIER_NAMES } from '../../sim/items/index';
import { h } from './dom';
import { tierPips, tierShape } from './icons';
import { tierVar } from './rarity';

export function itemSig(it: Item): string {
  // IDs are local to a run. Replacing a snapshot can reuse one for different gear.
  let key = `${it.id}:${it.kind}:${it.base}:${it.weaponClass}:${it.name}:${it.tier}:${it.level}:${it.calibration}`;
  for (const stat in it.stats) key += `/${stat}=${it.stats[stat as keyof Item['stats']]}`;
  for (const a of it.affixes) key += `/${a.id}:${a.stat}=${a.value}:${a.paradox}`;
  if (it.skillChange) key += `/change=${it.skillChange.skill}:${it.skillChange.change}`;
  if (it.drawback) key += `/drawback=${it.drawback}`;
  if (it.reserveAction) key += '/reserve';
  if (it.overclock) key += `/overclock=${it.overclock}`;
  if (it.workshop) key += `/workshop=${JSON.stringify(it.workshop)}`;
  for (const id of it.grantedSkills ?? []) key += `/skill=${id}`;
  for (const effect of it.effects) key += `/${effect}`;
  if (it.sockets)
    key += `/lens:${it.sockets.lens ? itemSig(it.sockets.lens) : '-'}/cue:${it.sockets.cue ? itemSig(it.sockets.cue) : '-'}`;
  return key;
}

export function equipmentSig(equipped: Record<ItemSlot, Item | null>): string {
  let key = '';
  for (const slot of ITEM_SLOTS) {
    const item = equipped[slot];
    key += item ? itemSig(item) : '-';
    key += ',';
  }
  return key;
}

export function tierCss(item: Item): string {
  return tierVar(item.tier);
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
