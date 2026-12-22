/** The part of the death screen that says what killed the player. */
import { h } from '../dom';
import type { DeathRecapState } from '../state';
import { STR } from '../strings';
import './deathRecap.css';

export function createDeathRecap() {
  const el = h('div', { class: 'death-recap', id: 'death-recap', 'data-testid': 'death-recap' });
  el.hidden = true;
  let shown: DeathRecapState | null = null;
  return {
    el,
    update(recap: DeathRecapState | null) {
      if (recap === shown) return;
      shown = recap;
      el.hidden = recap === null;
      if (!recap) return el.replaceChildren();
      const rows = h('dl', { class: 'run-stats' });
      for (const row of recap.rows)
        rows.append(h('dt', { text: row.name }), h('dd', { text: STR.dead.rowValue(row.amount, row.share) }));
      el.replaceChildren(
        h('p', { class: 'death-recap-blow', text: recap.sentence }),
        h('p', { class: 'death-recap-head', text: STR.dead.recapHeading }),
        rows,
        h('p', { class: 'death-recap-hint', text: recap.hint }),
      );
    },
  };
}
