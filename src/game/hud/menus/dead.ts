/** Death screen with the numbers of the run. */

import { createDialog } from '../dialog';
import { h, setText } from '../dom';
import type { HudIntents, HudState } from '../state';
import { STR } from '../strings';
import type { Ui } from '../ui';
import { applyStyles } from './applyStyles';
import { bindMenuKeyboard } from './keyboard';

export function createDead(ui: Ui, intents: HudIntents) {
  const dialog = createDialog({
    title: STR.dead.heading,
    testid: 'dead-screen',
    cls: 'dlg-screen dlg-small dlg-dead',
    labelId: 'dlg-dead',
  });
  applyStyles(dialog.el, {
    background: '#000000',
    boxShadow: 'none',
  });
  const stats = h('dl', { class: 'run-stats', 'data-testid': 'death-stats' });
  const vals: Record<string, HTMLElement> = {};
  const rows: [string, string][] = [
    ['kills', STR.dead.kills],
    ['depth', STR.dead.depth],
    ['best', STR.dead.best],
    ['place', STR.dead.place],
    ['streak', STR.dead.streak],
  ];
  for (const [k, label] of rows) {
    const dd = h('dd');
    vals[k] = dd;
    stats.append(h('dt', { text: label }), dd);
  }
  dialog.body.append(
    h('p', { class: 'dead-line', text: STR.dead.line }),
    stats,
    h(
      'div',
      { class: 'menu-buttons', role: 'group', 'aria-label': 'Redeploy menu' },
      ui.button(STR.dead.newTake, () => intents.flow('respawn'), {
        key: 'dead:respawn',
        testid: 'death-respawn',
        cls: 'btn-big',
      }),
    ),
  );
  bindMenuKeyboard(dialog.el);
  return {
    dialog,
    update(s: HudState) {
      setText(vals.kills as HTMLElement, String(s.kills));
      setText(vals.depth as HTMLElement, String(s.depth));
      setText(vals.best as HTMLElement, String(s.telemetry.bestDepth));
      setText(vals.place as HTMLElement, s.place);
      setText(vals.streak as HTMLElement, String(s.streak));
    },
  };
}
