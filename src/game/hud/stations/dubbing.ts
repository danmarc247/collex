/** The target console and the item recalibration service share this station. */
import type { Item } from '../../../sim/items';
import { ITEM_SLOTS } from '../../../sim/items';
import { PROVING_MODES } from '../../../sim/systems/provingBay/modes.data';
import { h } from '../dom';
import { rerollOffer } from '../prices';
import { PROVING_PRESET_LABELS } from '../provingReadout';
import { fmtNum, STAT_LABELS, STR } from '../strings';
import { offerButton, priceTags, refusalLine, type StationCtx, section } from './common';

export function buildDubbing(c: StationCtx): HTMLElement[] {
  const { s, ui, intents, local } = c;
  const out: HTMLElement[] = [];
  if (s.provingMode) {
    const choices = h('ul', { class: 'rows' });
    for (const mode of PROVING_MODES) {
      const on = mode === s.provingMode;
      const button = ui.button(
        on ? `✓ ${PROVING_PRESET_LABELS[mode]}` : PROVING_PRESET_LABELS[mode],
        () => intents.command({ type: 'proving_mode', mode }),
        { key: `proving:${mode}`, cls: `btn-pick${on ? ' btn-on' : ''}`, sound: 'tab' },
      );
      button.setAttribute('aria-pressed', String(on));
      choices.append(h('li', { class: 'row' }, button));
    }
    out.push(section(STR.dubbing.targets, choices));
  }
  const pool: Item[] = [];
  for (const slot of ITEM_SLOTS) {
    const it = s.equipped[slot];
    if (it) pool.push(it);
  }
  pool.push(...s.items);
  const withAffixes = pool.filter((i) => i.affixes.length > 0);
  if (withAffixes.length === 0) return [...out, h('p', { class: 'muted', text: STR.dubbing.noItems })];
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
  out.push(section(STR.dubbing.pick, ul));
  const chosen = withAffixes.find((i) => i.id === local.dubId);
  if (chosen) {
    const list = h('ul', { class: 'rows', 'data-testid': 'dubbing-affixes' });
    const o = rerollOffer(s, chosen);
    chosen.affixes.forEach((a, i) => {
      const label = h(
        'div',
        { class: 'row-main' },
        h('span', {
          class: 'row-name',
          text: `${STAT_LABELS[a.stat]} ${a.value >= 0 ? '+' : '-'}${fmtNum(Math.abs(a.value))}`,
        }),
        a.paradox ? h('span', { class: 'row-extra', text: 'PARADOX' }) : null,
        refusalLine(o),
      );
      const btn = offerButton(
        c,
        `${STR.dubbing.reroll} ${i + 1}`,
        o,
        () => intents.command({ type: 'reroll', itemId: chosen.id, affixIndex: i }),
        { key: `dub:rr:${i}`, testid: `reroll-${i}` },
      );
      list.append(
        h('li', { class: 'row' }, label, h('div', { class: 'row-actions' }, ...priceTags(o.cost), btn)),
      );
    });
    out.push(section(STR.dubbing.affixes, list));
  }
  return out;
}
