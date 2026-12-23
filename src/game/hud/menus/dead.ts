/** Death screen with the numbers of the run. */

import { createDialog } from '../dialog';
import { h, setText } from '../dom';
import type { HudIntents, HudState } from '../state';
import { STR } from '../strings';
import type { Ui } from '../ui';
import { applyStyles } from './applyStyles';
import { createDeathRecap } from './deathRecap';
import { bindMenuKeyboard, scrollByKeys } from './keyboard';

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
  const best: HTMLElement[] = [];
  const rows: [string, string][] = [
    ['kills', STR.dead.kills],
    ['depth', STR.dead.depth],
    ['best', STR.dead.best],
    ['place', STR.dead.place],
    ['streak', STR.dead.streak],
  ];
  for (const [k, label] of rows) {
    const dd = h('dd');
    const dt = h('dt', { text: label });
    vals[k] = dd;
    if (k === 'best') best.push(dt, dd);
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
  redeploy.dataset.autofocus = '';
  // Below the scrolling text, so that the way on is always in sight.
  dialog.el.append(
    h('div', { class: 'menu-buttons', role: 'group', 'aria-label': 'Redeploy menu' }, redeploy),
  );
  bindMenuKeyboard(dialog.el);
  return {
    dialog,
    update(s: HudState) {
      recap.update(s.deathRecap ?? null);
      cost.hidden = !s.deathCost;
      setText(cost, s.deathCost ? `Lost: ${s.deathCost} Scrip` : '');
      setText(vals.kills as HTMLElement, String(s.kills));
      setText(vals.depth as HTMLElement, String(s.depth));
      // The best depth counts only the endless Stacks: beside the floor of a Zone it would read as wrong.
      for (const el of best) el.hidden = s.scene !== 'stacks';
      setText(vals.best as HTMLElement, String(s.telemetry.bestDepth));
      setText(vals.place as HTMLElement, s.place);
      setText(vals.streak as HTMLElement, String(s.streak));
    },
  };
}
