/**
 * Floating numbers and loot labels. Both change every frame, so they use pools of absolutely
 * positioned elements: nodes are created once per peak concurrent count, then reused.
 */

import { TIER_COLORS, TIER_NAMES } from '../../sim/items/index';
import type { Tier } from '../../sim/items/types';
import { complianceScale } from '../../sim/tuning';
import { h, setStyle, setText, toggleClass } from './dom';
import { cssColor, tierPips } from './icons';
import type { Part } from './part';
import type { FloatText, HudState, LootLabel } from './state';
import { labelsFor } from './strings';

/** Generic pool keyed by id. */
class Pool<T extends { id: number }> {
  private live = new Map<number, HTMLElement>();
  private free: HTMLElement[] = [];
  constructor(
    private host: HTMLElement,
    private make: () => HTMLElement,
    private patch: (el: HTMLElement, v: T, fresh: boolean) => void,
  ) {}
  sync(list: readonly T[]): void {
    // Release first so a frame full of new ids reuses the elements of the old ones.
    const ids = new Set<number>();
    for (const v of list) ids.add(v.id);
    for (const [id, el] of this.live) {
      if (ids.has(id)) continue;
      el.hidden = true;
      this.live.delete(id);
      this.free.push(el);
    }
    for (const v of list) {
      let el = this.live.get(v.id);
      let fresh = false;
      if (!el) {
        el = this.free.pop();
        if (!el) {
          el = this.make();
          this.host.append(el);
        }
        el.hidden = false;
        this.live.set(v.id, el);
        fresh = true;
      }
      this.patch(el, v, fresh);
    }
  }
}

export function createFloats(): Part {
  const el = h('div', { class: 'floats', 'aria-hidden': 'true' });
  let suffix = '';
  const pool = new Pool<FloatText>(
    el,
    () => h('div', { class: 'float' }),
    (node, f, fresh) => {
      const style = `float float-${f.style}`;
      if (node.className !== style) node.className = style;
      const dmg = f.style === 'hit' || f.style === 'crit' || f.style === 'hurt';
      setText(node, dmg ? f.text + suffix : f.text);
      setStyle(node, 'transform', `translate(${Math.round(f.x)}px, ${Math.round(f.y)}px)`);
      if (fresh) toggleClass(node, 'float-new', true);
    },
  );
  return {
    el,
    update(s: HudState) {
      suffix = labelsFor(s.decay).floatSuffix;
      pool.sync(s.floats);
    },
  };
}

export function createLoot(): Part {
  const el = h('div', { class: 'loot-labels', 'aria-hidden': 'true' });
  const pool = new Pool<LootLabel>(
    el,
    () => h('div', { class: 'loot' }, h('span', { class: 'loot-pips' }), h('span', { class: 'loot-name' })),
    (node, l) => {
      const tier = Math.max(1, Math.min(6, Math.round(l.tier))) as Tier;
      const color = cssColor(TIER_COLORS[tier]);
      const pips = node.firstChild as HTMLElement;
      const name = node.lastChild as HTMLElement;
      setText(pips, tierPips(tier).replaceAll('○', ''));
      setText(name, `${l.name} (${TIER_NAMES[tier]})`);
      setStyle(node, 'color', color);
      setStyle(node, 'transform', `translate(${Math.round(l.x)}px, ${Math.round(l.y)}px)`);
      setStyle(node, 'border-style', tier >= 4 ? 'double' : tier >= 2 ? 'solid' : 'dashed');
    },
  );
  return {
    el,
    update(s) {
      // Compliance brightens the loot labels continuously (the rulebook's presentation scale).
      setStyle(el, '--loot-glow', complianceScale(s.compliance).toFixed(2));
      pool.sync(s.loot);
    },
  };
}
