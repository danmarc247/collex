/** Item presentation: tier badge, totals and comparison. Pure sim helpers only. */

import type { Item, StatKey, Stats } from '../../sim/items';
import { calibratedStats, isConditional, STAT_KEYS } from '../../sim/items';
import { TIER_COLORS, TIER_NAMES } from '../../sim/items/index';
import { h } from './dom';
import { cssColor, tierPips, tierShape } from './icons';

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

/** Unconditional contribution including calibration and socketed gems. */
export function itemTotals(item: Item): Stats {
  const out = calibratedStats(item);
  const add = (k: StatKey, v: number) => {
    out[k] = (out[k] ?? 0) + v;
  };
  for (const a of item.affixes) if (!isConditional(a.id)) add(a.stat, a.value);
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
