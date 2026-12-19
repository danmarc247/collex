/**
 * Floating numbers and loot labels. Both change every frame, so they use pools of absolutely
 * positioned elements: nodes are created once per peak concurrent count, then reused.
 */

import { TIER_COLORS, TIER_NAMES } from '../../sim/items/index';
import type { Tier } from '../../sim/items/types';
import { h, setStyle, setText, toggleClass } from './dom';
import { cssColor, tierPips } from './icons';
import type { Part } from './part';
import type { EnemyBar, FloatText, HudState, LootLabel } from './state';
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
  let prefix = '';
  const pool = new Pool<FloatText>(
    el,
    () => h('div', { class: 'float' }),
    (node, f, fresh) => {
      const style = `float float-${f.style}`;
      if (node.className !== style) node.className = style;
      const dmg = f.style === 'hit' || f.style === 'crit' || f.style === 'hurt';
      setText(node, dmg ? prefix + f.text : f.text);
      setStyle(node, 'transform', `translate(${Math.round(f.x)}px, ${Math.round(f.y)}px)`);
      if (fresh) toggleClass(node, 'float-new', true);
    },
  );
  return {
    el,
    update(s: HudState) {
      prefix = labelsFor(s.decay).floatPrefix;
      pool.sync(s.settings.combatText ? s.floats : []);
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
  return { el, update: (s) => pool.sync(s.loot) };
}

/** Floating enemy HP bars above damaged/elite enemies + top-center Boss HP bar. */
export function createEnemyBars(): Part {
  const el = h('div', { class: 'enemy-bars', 'aria-hidden': 'true' });
  const bossWrap = h('div', { class: 'boss-bar', hidden: true });
  const bossName = h('div', { class: 'boss-name' });
  const bossTrack = h('div', { class: 'boss-track' });
  const bossFill = h('div', { class: 'boss-fill' });
  bossTrack.append(bossFill);
  bossWrap.append(bossName, bossTrack);
  el.append(bossWrap);

  const poolHost = h('div', { class: 'enemy-bars-pool' });
  el.append(poolHost);

  const pool = new Pool<EnemyBar>(
    poolHost,
    () =>
      h(
        'div',
        { class: 'ebar' },
        h('div', { class: 'ebar-name' }),
        h('div', { class: 'ebar-track' }, h('div', { class: 'ebar-fill' })),
      ),
    (node, b) => {
      const cls = b.elite ? 'ebar ebar-elite' : 'ebar';
      if (node.className !== cls) node.className = cls;
      const nameEl = node.firstChild as HTMLElement;
      const fillEl = (node.lastChild as HTMLElement).firstChild as HTMLElement;
      setText(nameEl, b.elite ? b.name : '');
      nameEl.hidden = !b.elite;
      setStyle(fillEl, 'width', `${b.pct}%`);
      setStyle(node, 'transform', `translate(${Math.round(b.x)}px, ${Math.round(b.y)}px)`);
    },
  );

  return {
    el,
    update(s: HudState) {
      const list = s.enemyBars ?? [];
      const boss = list.find((b) => b.boss) ?? null;
      if (boss) {
        bossWrap.hidden = false;
        setText(bossName, boss.name);
        setStyle(bossFill, 'width', `${boss.pct}%`);
      } else {
        bossWrap.hidden = true;
      }
      pool.sync(list.filter((b) => !b.boss));
    },
  };
}
