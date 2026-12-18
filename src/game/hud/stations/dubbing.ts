/** Dubbing Booth: pick an item, then REROLL any of its affixes. */
import type { Item } from '../../../sim/items/types';
import { ITEM_SLOTS } from '../../../sim/items/types';
import { h } from '../dom';
import { fmtNum, STAT_LABELS, STR } from '../strings';
import { type StationCtx, section } from './common';

export function buildDubbing(c: StationCtx): HTMLElement[] {
  const { s, ui, intents, local } = c;
  const pool: Item[] = [];
  for (const slot of ITEM_SLOTS) {
    const it = s.equipped[slot];
    if (it) pool.push(it);
  }
  pool.push(...s.items);
  const withAffixes = pool.filter((i) => i.affixes.length > 0);
  if (withAffixes.length === 0) return [h('p', { class: 'muted', text: STR.dubbing.noItems })];
  const ul = h('ul', { class: 'rows', 'aria-label': STR.dubbing.pick });
  for (const it of withAffixes) {
    const on = local.dubId === it.id;
    const b = ui.button(
      on ? `✓ ${it.name}` : it.name,
      () => {
        local.dubId = it.id;
        c.refresh();
      },
      { key: `dub:${it.id}`, cls: `btn-pick${on ? ' btn-on' : ''}`, sound: 'tab' },
    );
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    ul.append(h('li', { class: 'row' }, b));
  }
  const out = [section(STR.dubbing.pick, ul)];
  const chosen = withAffixes.find((i) => i.id === local.dubId);
  if (chosen) {
    const list = h('ul', { class: 'rows', 'data-testid': 'dubbing-affixes' });
    chosen.affixes.forEach((a, i) => {
      const label = h(
        'div',
        { class: 'row-main' },
        h('span', {
          class: 'row-name',
          text: `${STAT_LABELS[a.stat]} ${a.value >= 0 ? '+' : '-'}${fmtNum(Math.abs(a.value))}`,
        }),
        a.paradox ? h('span', { class: 'row-extra', text: 'PARADOX' }) : null,
      );
      const btn = ui.button(
        `${STR.dubbing.reroll} ${i + 1}`,
        () => intents.command({ type: 'reroll', itemId: chosen.id, affixIndex: i }),
        { key: `dub:rr:${i}`, testid: `reroll-${i}` },
      );
      list.append(h('li', { class: 'row' }, label, h('div', { class: 'row-actions' }, btn)));
    });
    out.push(section(STR.dubbing.affixes, list));
  }
  return out;
}
