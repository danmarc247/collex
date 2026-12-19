/**
 * Compare chart: for the hovered or focused bag item, one row per stat that would change if it were
 * equipped, with an up or down marker, the signed delta and a diverging bar from zero. Bars are scaled
 * per row against the larger of the before and after values, so mixed units stay comparable as "share
 * of change"; the exact number is always printed.
 */
import { scaleLinear } from 'd3-scale';
import { select } from 'd3-selection';
import type { Item, Stats } from '../../../sim/items/types';
import { h } from '../dom';
import { fmtDelta, STAT_LABELS, STR } from '../strings';
import type { StatDelta } from './characterMath';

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
      select(list)
        .selectAll<HTMLDivElement, StatDelta>('div.cs-cmp-row')
        .data(rows, (d) => d.stat)
        .join((enter) => {
          const r = enter.append('div').attr('class', 'cs-cmp-row').attr('role', 'listitem');
          r.append('span').attr('class', 'cs-cmp-arrow').attr('aria-hidden', 'true');
          r.append('span').attr('class', 'cs-cmp-val');
          r.append('span').attr('class', 'cs-cmp-stat');
          const bar = r.append('span').attr('class', 'cs-cmp-bar').attr('aria-hidden', 'true');
          bar.append('span').attr('class', 'cs-cmp-zero');
          bar.append('span').attr('class', 'cs-cmp-fill');
          return r;
        })
        .attr('class', (d) => `cs-cmp-row ${d.delta > 0 ? 'up' : 'down'}`)
        .attr('data-stat', (d) => d.stat)
        .each(function (d) {
          const r = select(this);
          r.select('.cs-cmp-arrow').text(d.delta > 0 ? '▲' : '▼');
          r.select('.cs-cmp-val').text(fmtDelta(d.delta));
          r.select('.cs-cmp-stat').text(STAT_LABELS[d.stat]);
          const b = before[d.stat] ?? 0;
          const ref = Math.max(Math.abs(b), Math.abs(b + d.delta), 1e-9);
          const share = d.delta / ref;
          const a = x(Math.min(0, share));
          const z = x(Math.max(0, share));
          r.select<HTMLSpanElement>('.cs-cmp-fill')
            .style('left', `${a}%`)
            .style('width', `${Math.max(1, z - a)}%`);
        });
    },
  };
}
