/** Item presentation: tier badge, totals, comparison and the tooltip body. Pure sim helpers only. */
import { describeItem, TIER_COLORS, TIER_NAMES } from '../../sim/items/index';
import type { Item, StatKey, Stats } from '../../sim/items/types';
import { STAT_KEYS } from '../../sim/items/types';
import { h } from './dom';
import { cssColor, tierPips, tierShape } from './icons';
import { itemIcon } from './itemIcons';
import { fmtDelta, STAT_LABELS, STR } from './strings';

export function itemSig(it: Item): string {
  return `${it.id}.${it.calibration}.${it.affixes.length}.${it.sockets?.lens?.id ?? 0}.${it.sockets?.cue?.id ?? 0}`;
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

/** Sum of base stats, affixes and socketed gems of one item (calibration not applied). */
export function itemTotals(item: Item): Stats {
  const out: Stats = {};
  const add = (k: StatKey, v: number) => {
    out[k] = (out[k] ?? 0) + v;
  };
  for (const k of STAT_KEYS) {
    const v = item.stats[k];
    if (v !== undefined) add(k, v);
  }
  for (const a of item.affixes) add(a.stat, a.value);
  if (item.sockets) {
    for (const gem of [item.sockets.lens, item.sockets.cue]) {
      if (!gem) continue;
      for (const k of STAT_KEYS) {
        const v = gem.stats[k];
        if (v !== undefined) add(k, v);
      }
    }
  }
  return out;
}

export interface Delta {
  stat: StatKey;
  delta: number;
}

/** Differences `item - other` (other may be null), only non-zero, in STAT_KEYS order. */
export function compareStats(item: Item, other: Item | null): Delta[] {
  const a = itemTotals(item);
  const b = other ? itemTotals(other) : {};
  const out: Delta[] = [];
  for (const k of STAT_KEYS) {
    const d = (a[k] ?? 0) - (b[k] ?? 0);
    if (Math.abs(d) > 1e-9) out.push({ stat: k, delta: d });
  }
  return out;
}

/** Tooltip body for an item; `equipped` is the item in the same slot, if any and different. */
export function tooltipBody(item: Item, equipped: Item | null): HTMLElement {
  const d = describeItem(item);
  const root = h('div', { class: 'tooltip-body' });
  root.append(
    h('div', { class: 'tt-head' }, itemIcon(item, 48), h('div', { class: 'tt-title', text: d.title })),
  );
  root.append(tierBadge(item));
  const ul = h('ul', { class: 'tt-lines' });
  for (const line of d.lines) ul.append(h('li', { text: line }));
  root.append(ul);
  if (d.flavor) root.append(h('p', { class: 'tt-flavor', text: d.flavor }));
  if (equipped && equipped.id !== item.id) {
    const cmp = h('div', { class: 'tt-compare' });
    cmp.append(h('div', { class: 'tt-compare-head', text: STR.inventory.comparison }));
    const deltas = compareStats(item, equipped);
    if (deltas.length === 0) cmp.append(h('div', { class: 'tt-nochange', text: STR.inventory.noChange }));
    for (const { stat, delta } of deltas) {
      const row = h('div', { class: `tt-delta ${delta > 0 ? 'up' : 'down'}` });
      row.append(h('span', { class: 'tt-delta-arrow', 'aria-hidden': 'true', text: delta > 0 ? '▲' : '▼' }));
      row.append(h('span', { class: 'tt-delta-val', text: fmtDelta(delta) }));
      row.append(h('span', { class: 'tt-delta-stat', text: STAT_LABELS[stat] }));
      cmp.append(row);
    }
    root.append(cmp);
  }
  return root;
}
