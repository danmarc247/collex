/**
 * Six slot cards: slot, tier shape + pips + tier name (never colour alone), item level and calibration,
 * and one row per affix with a range bar from its lowest to highest roll and a mark at the rolled value.
 * Cards are buttons so keyboard and gamepad focus reach them; focus and hover report the slot.
 */

import type { Item, ItemSlot } from '../../../sim/items';
import { ITEM_SLOTS, TIER_NAMES } from '../../../sim/items';
import { h } from '../dom';
import { tierPips, tierShape } from '../icons';
import { tierCss } from '../itemview';
import { fmtNum, STAT_LABELS, STR } from '../strings';
import { affixRange } from './characterMath';
import { select } from './d3Adapter';

export interface ItemCards {
  readonly el: HTMLElement;
  update(equipped: Record<ItemSlot, Item | null>): void;
}

function rangeBar(min: number, max: number, t: number, paradox: boolean): HTMLElement {
  const bar = h('span', { class: `cs-range${paradox ? ' paradox' : ''}`, 'aria-hidden': 'true' });
  bar.append(
    h('span', { class: 'cs-range-min', text: fmtNum(min) }),
    h(
      'span',
      { class: 'cs-range-track' },
      h('span', { class: 'cs-range-fill', style: `width:${(t * 100).toFixed(1)}%` }),
      h('span', { class: 'cs-range-mark', style: `left:${(t * 100).toFixed(1)}%` }),
    ),
    h('span', { class: 'cs-range-max', text: fmtNum(max) }),
  );
  bar.dataset.t = t.toFixed(3);
  return bar;
}

export function createItemCards(onFocus: (slot: ItemSlot | null) => void): ItemCards {
  const el = h('div', { class: 'cs-cards', role: 'group', 'aria-label': STR.inventory.equipped });
  const signatures = new Map<ItemSlot, string>();
  const slots = select(el)
    .selectAll<HTMLButtonElement, ItemSlot>('button.cs-card')
    .data(ITEM_SLOTS, (slot) => slot)
    .join('button')
    .attr('type', 'button')
    .attr('class', 'cs-card')
    .attr('data-key', (slot) => `cs:slot:${slot}`)
    .attr('data-slot', (slot) => slot)
    .attr('data-testid', (slot) => `cs-card-${slot}`)
    .each(function (slot) {
      this.addEventListener('mouseenter', () => onFocus(slot));
      this.addEventListener('focus', () => onFocus(slot));
      this.addEventListener('mouseleave', () => {
        if (document.activeElement !== this) onFocus(null);
      });
      this.addEventListener('blur', () => onFocus(null));
    });
  return {
    el,
    update(eq) {
      slots.each(function (slot, idx) {
        const it = eq[slot];
        // Numeric rolls can change in place without changing the item id or affix count.
        const next = it ? JSON.stringify([it.name, it.tier, it.level, it.calibration, it.affixes]) : '-';
        if (signatures.get(slot) === next) return;
        signatures.set(slot, next);
        this.classList.toggle('empty', !it);
        this.style.removeProperty('--tier');
        const head = h(
          'span',
          { class: 'cs-card-head' },
          h('span', { class: 'cs-card-idx', text: String(idx + 1).padStart(2, '0') }),
          h('span', { class: 'cs-card-slot', text: STR.slots[slot].toUpperCase() }),
        );
        this.replaceChildren(head);
        if (!it) {
          this.append(
            h('span', { class: 'cs-card-name muted', text: STR.inventory.emptySlot.toUpperCase() }),
          );
          this.setAttribute('aria-label', `${STR.slots[slot]}: ${STR.inventory.emptySlot}`);
        } else {
          const color = tierCss(it);
          this.style.setProperty('--tier', color);
          const tier = h('span', { class: 'cs-tier', 'data-tier': it.tier });
          tier.append(
            tierShape(it.tier, color),
            h('span', { class: 'cs-tier-pips', 'aria-hidden': 'true', text: tierPips(it.tier) }),
            h('span', { class: 'cs-tier-name', text: `T${it.tier} ${TIER_NAMES[it.tier].toUpperCase()}` }),
          );
          head.append(tier);
          this.append(h('span', { class: 'cs-card-name', text: it.name }));
          this.append(
            h('span', {
              class: 'cs-card-meta',
              text: `ILVL ${String(it.level).padStart(2, '0')}${it.calibration > 0 ? ` · CAL +${it.calibration}` : ''}`,
            }),
          );
          const rows = h('span', { class: 'cs-affixes' });
          const spoken: string[] = [];
          for (const a of it.affixes) {
            const r = affixRange(a, it.level);
            const row = h('span', { class: `cs-affix${a.paradox ? ' paradox' : ''}` });
            row.append(
              h('span', {
                class: 'cs-affix-name',
                text: a.paradox ? `${STAT_LABELS[a.stat]} · PARADOX` : STAT_LABELS[a.stat],
              }),
              h('span', { class: 'cs-affix-val', text: `+${fmtNum(a.value)}` }),
            );
            if (r.known) row.append(rangeBar(r.min, r.max, r.t, r.paradox));
            rows.append(row);
            spoken.push(
              `${STAT_LABELS[a.stat]} +${fmtNum(a.value)}${r.known ? `, range ${fmtNum(r.min)} to ${fmtNum(r.max)}` : ''}${a.paradox ? ', paradox' : ''}`,
            );
          }
          this.append(rows);
          this.setAttribute(
            'aria-label',
            `${STR.slots[slot]}: ${it.name}, tier ${it.tier} ${TIER_NAMES[it.tier]}, item level ${it.level}. ${spoken.join('. ')}`,
          );
        }
      });
    },
  };
}
