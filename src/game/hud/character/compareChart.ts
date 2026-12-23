/**
 * Compare chart: for the hovered or focused bag item, one row per stat that would change if it were
 * equipped, with an up or down marker, the signed delta and a diverging bar from zero. Bars are scaled
 * per row against the larger of the before and after values, so mixed units stay comparable as "share
 * of change"; the exact number is always printed.
 */
import type { Item, Stats } from '../../../sim/items';
import { h } from '../dom';
import { fmtDelta, STAT_LABELS, STR } from '../strings';
import type { StatDelta } from './characterMath';
import { scaleLinear, select } from './d3Adapter';

export interface CompareChart {
  readonly el: HTMLElement;
  update(item: Item | null, deltas: StatDelta[], before: Stats): void;
}

export function createCompareChart(): CompareChart {
  const el = h('section', { class: 'cs-compare', 'data-testid': 'cs-compare', 'aria-live': 'polite' });
  const head = h('h4', { class: 'cs-h', text: 'SWAP DELTA' });
  const sub = h('p', { class: 'cs-compare-sub muted' });
  const list = h('div', { class: 'cs-compare-rows', role: 'list' });
  el.append(head, sub, list);
  const cells = new WeakMap<HTMLDivElement, { arrow: HTMLElement; value: HTMLElement; fill: HTMLElement }>();
  const root = select(list);
  const x = scaleLinear().domain([-1, 1]).range([0, 100]).clamp(true);

  return {
    el,
    update(item, deltas, before) {
      el.classList.toggle('empty', !item);
      sub.textContent = item
        ? deltas.length === 0
          ? `${item.name}: ${STR.inventory.noChange}`
          : `${item.name} → ${STR.slots[item.kind as keyof typeof STR.slots] ?? item.kind}`
        : 'Hover or focus a cargo item to see what it changes.';
      const rows = item ? deltas : [];
      root
        .selectAll<HTMLDivElement, StatDelta>('div.cs-cmp-row')
        .data(rows, (d) => d.stat)
        .join((enter) => {
          const r = enter.append('div').attr('class', 'cs-cmp-row').attr('role', 'listitem');
          r.each(function (d) {
            const arrow = h('span', { class: 'cs-cmp-arrow', 'aria-hidden': 'true' });
            const value = h('span', { class: 'cs-cmp-val' });
            const stat = h('span', { class: 'cs-cmp-stat', text: STAT_LABELS[d.stat] });
            const bar = h('span', { class: 'cs-cmp-bar', 'aria-hidden': 'true' });
            const fill = h('span', { class: 'cs-cmp-fill' });
            bar.append(h('span', { class: 'cs-cmp-zero' }), fill);
            this.append(arrow, value, stat, bar);
            cells.set(this, { arrow, value, fill });
          });
          return r;
        })
        .attr('class', (d) => `cs-cmp-row ${d.delta > 0 ? 'up' : 'down'}`)
        .attr('data-stat', (d) => d.stat)
        .each(function (d) {
          const cell = cells.get(this);
          if (!cell) throw new Error('Missing comparison row');
          cell.arrow.textContent = d.delta > 0 ? '▲' : '▼';
          cell.value.textContent = fmtDelta(d.delta);
          const b = before[d.stat] ?? 0;
          const ref = Math.max(Math.abs(b), Math.abs(b + d.delta), 1e-9);
          const share = d.delta / ref;
          const a = x(Math.min(0, share));
          const z = x(Math.max(0, share));
          cell.fill.style.left = `${a}%`;
          cell.fill.style.width = `${Math.max(1, z - a)}%`;
        });
    },
  };
}
