/** Death screen with the numbers of the run and what killed the player. */

import './deathRecap.css';
import { createDialog } from '../dialog';
import { h, setText } from '../dom';
import type { DeathRecapState, HudIntents, HudState } from '../state';
import { STR } from '../strings';
import type { Ui } from '../ui';
import { applyStyles, bindMenuKeyboard, scrollByKeys } from './keyboard';

function createDeathRecap() {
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

export function createDead(ui: Ui, intents: HudIntents) {
  const dialog = createDialog({
    title: STR.dead.heading,
    testid: 'dead-screen',
    cls: 'dlg-screen dlg-small dlg-dead',
    labelId: 'dlg-dead',
  });
  applyStyles(dialog.el, {
    background: 'var(--ui-surface-base)',
    boxShadow: 'none',
  });
  const stats = h('dl', { class: 'run-stats', 'data-testid': 'death-stats' });
  const vals: Record<string, HTMLElement> = {};
  const rows: [string, string][] = [
    ['kills', STR.dead.kills],
    ['depth', STR.dead.depth],
    ['place', STR.dead.place],
  ];
  for (const [k, label] of rows) {
    const dd = h('dd');
    const dt = h('dt', { text: label });
    vals[k] = dd;
    stats.append(dt, dd);
  }
  const cost = h('p', { 'data-testid': 'death-cost', hidden: true });
  const recap = createDeathRecap();
  // Read out together with the heading when the dialog opens.
  dialog.el.setAttribute('aria-describedby', recap.el.id);
  dialog.body.append(h('p', { class: 'dead-line', text: STR.dead.line }), recap.el, cost, stats);
  scrollByKeys(dialog.body, STR.dead.recapLabel);
  const redeploy = ui.button(STR.dead.newTake, () => intents.flow('respawn'), {
    key: 'dead:respawn',
    testid: 'death-respawn',
    cls: 'btn-big',
  });
  const home = ui.button(STR.returnOutpost, () => intents.flow('respawnHub'), {
    key: 'dead:home',
    testid: 'death-return',
  });
  redeploy.dataset.autofocus = '';
  // Below the scrolling text, so that the way on is always in sight.
  dialog.el.append(
    h('div', { class: 'menu-buttons', role: 'group', 'aria-label': 'Redeploy menu' }, redeploy, home),
  );
  bindMenuKeyboard(dialog.el);
  return {
    dialog,
    update(s: HudState) {
      home.hidden = s.onboardingStage === 0;
      recap.update(s.deathRecap ?? null);
      cost.hidden = !s.deathCost;
      setText(cost, s.deathCost ? `Lost: ${s.deathCost} Scrip` : '');
      setText(vals.kills as HTMLElement, String(s.kills));
      setText(vals.depth as HTMLElement, String(s.depth));
      setText(vals.place as HTMLElement, s.place);
    },
  };
}
