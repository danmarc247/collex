import { TIER_COLORS, TIER_NAMES, type Tier } from '../../sim/items';
import { setAttr, setStyle, setText } from './dom';
import { cssColor, tierPips, tierShape } from './icons';
import type { LootLabel } from './state';

export interface LootNodeRefs {
  pips: HTMLElement;
  name: HTMLElement;
  id: number;
  worldX?: number;
  worldZ?: number;
  shapeTier?: Tier;
}

/** A pooled button can switch between full and compact while its item stays on the ground. */
export function paintLootLabel(node: HTMLElement, r: LootNodeRefs, l: LootLabel) {
  const tier = Math.max(1, Math.min(6, Math.round(l.tier))) as Tier;
  const color = cssColor(TIER_COLORS[tier]);
  r.id = l.id;
  r.worldX = l.worldX;
  r.worldZ = l.worldZ;
  if (l.compact) {
    if (r.shapeTier !== tier) r.pips.replaceChildren(tierShape(tier, color));
    r.shapeTier = tier;
    setText(r.name, l.name);
  } else {
    r.shapeTier = undefined;
    setText(r.pips, tierPips(tier).replaceAll('○', ''));
    setText(r.name, `${l.name} (${TIER_NAMES[tier]})`);
  }
  setAttr(node, 'data-drop-id', String(l.id));
  setStyle(node, 'color', color);
  setStyle(node, 'transform', `var(--loot-placement, translate(${Math.round(l.x)}px, ${Math.round(l.y)}px))`);
  setStyle(node, 'border-style', tier >= 4 ? 'double' : tier >= 2 ? 'solid' : 'dashed');
}
