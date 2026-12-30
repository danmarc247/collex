/** Draws a comparison: the four combat values first, then single stats, then conditional bonuses. */

import './comparison.css';
import { fmtSigned1 } from '../character/characterMath';
import { h } from '../dom';
import { fmtDelta, STAT_LABELS, STR } from '../strings';
import type { ItemComparison, ValueChange } from './comparison';

/** Changes smaller than what one decimal shows are no change. */
const direction = (delta: number): 'up' | 'down' | 'same' =>
  Math.abs(delta) < 0.05 ? 'same' : delta > 0 ? 'up' : 'down';
const ARROW = { up: '▲', down: '▼', same: '=' } as const;

function valueCell(v: ValueChange): HTMLElement {
  const dir = direction(v.delta);
  return h(
    'div',
    { class: `ucs-cmp-value is-${dir}`, 'data-cmp-value': v.key, 'data-delta-dir': dir },
    h('span', { class: 'ucs-cmp-label', text: v.label }),
    h('span', { class: 'ucs-cmp-after', text: v.afterText }),
    h('span', {
      class: 'ucs-cmp-delta',
      text: `${ARROW[dir]} ${dir === 'same' ? '0' : fmtSigned1(v.delta)}`,
    }),
  );
}

export function renderComparison(c: ItemComparison): HTMLElement {
  const box = h('div', { class: 'ucs-deltas', 'data-testid': 'comparison-deltas' });
  box.append(
    h(
      'div',
      { class: 'ucs-cmp-values', role: 'group', 'aria-label': 'After equipping' },
      ...c.values.map(valueCell),
    ),
  );
  // Prices and broken interactions come first and are never folded away.
  for (const [tag, texts] of [
    ['GAIN', c.relics.gained],
    ['COST', c.relics.costs],
    ['DRAWBACK', c.drawbacks],
    ['LOST', c.lost],
  ] as const)
    for (const text of texts)
      box.append(
        h(
          'div',
          { class: 'ucs-cmp-price', 'data-cmp-price': tag.toLowerCase() },
          h('span', { class: 'ucs-cmp-tag', text: tag }),
          h('span', { text }),
        ),
      );
  if (c.stats.length === 0) box.append(h('div', { class: 'tt-nochange', text: STR.inventory.noChange }));
  for (const { stat, delta } of c.stats) {
    const isUp = delta > 0;
    box.append(
      h(
        'div',
        {
          class: `ucs-delta-row ${isUp ? 'is-up' : 'is-down'}`,
          'data-delta-stat': stat,
          'data-delta-dir': isUp ? 'up' : 'down',
        },
        h('span', { 'aria-hidden': 'true', text: isUp ? '▲' : '▼' }),
        h('span', { text: fmtDelta(delta) }),
        h('span', { text: STAT_LABELS[stat] }),
      ),
    );
  }
  if (c.conditional.length === 0) return box;
  const extras = h('details', { class: 'ucs-extras' });
  const changes = c.conditional.filter((v) => v.skill);
  const gainedCount = changes.filter((v) => v.gained).length;
  const summary = changes.length
    ? `Skills +${gainedCount} / −${changes.length - gainedCount}`
    : 'Effects outside totals';
  extras.append(
    h('summary', {
      text:
        summary +
        (changes.length && changes.length < c.conditional.length ? ' · Effects outside totals' : ''),
    }),
  );
  box.append(extras);
  for (const { text, gained } of c.conditional) {
    extras.append(
      h(
        'div',
        { class: 'ucs-cmp-conditional', 'data-cmp-conditional': gained ? 'gained' : 'lost' },
        h('span', { class: 'ucs-cmp-tag', text: gained ? 'GAIN' : 'LOSS' }),
        h('span', { text }),
      ),
    );
  }
  return box;
}
