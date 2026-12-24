/** Pause screen. */

import { BUILD_LABEL } from '../../../build';
import { createDialog } from '../dialog';
import { h, setHidden } from '../dom';
import { createRecentLines } from '../recentLines';
import type { HudIntents, HudState } from '../state';
import { STR } from '../strings';
import type { Ui } from '../ui';
import { applyStyles } from './applyStyles';
import { bindMenuKeyboard } from './keyboard';

export function createPause(
  ui: Ui,
  intents: HudIntents,
  openSettings: () => void,
  controlsHelp: HTMLElement,
  notice?: HTMLElement,
) {
  const dialog = createDialog({
    title: STR.pause.heading,
    testid: 'pause-screen',
    cls: 'dlg-screen dlg-small',
    labelId: 'dlg-pause',
  });
  applyStyles(dialog.el, {
    background: 'var(--ui-surface-base)',
    boxShadow: 'none',
  });
  const outpost = ui.button(
    STR.pause.outpost,
    () => {
      intents.command({ type: 'travel', to: 'hub' });
      intents.flow('resume');
    },
    { key: 'pause:outpost', testid: 'pause-greenroom' },
  );
  const recent = createRecentLines();
  dialog.body.append(
    h(
      'div',
      { class: 'menu-buttons', role: 'group', 'aria-label': 'Pause menu' },
      ui.button(STR.pause.resume, () => intents.flow('resume'), {
        key: 'pause:resume',
        testid: 'pause-resume',
        cls: 'btn-big',
        sound: 'close',
      }),
      ui.button(STR.pause.settings, openSettings, {
        key: 'pause:settings',
        testid: 'pause-settings',
        sound: 'open',
      }),
      outpost,
    ),
    ...(notice ? [notice] : []),
    recent.el,
    h('h3', { text: STR.pause.controls }),
    controlsHelp,
    h('p', { class: 'build-label', text: BUILD_LABEL }),
  );
  bindMenuKeyboard(dialog.el);
  return Object.assign(dialog, {
    /** The way to the outpost stays hidden until the tutorial is over. */
    update(s: Pick<HudState, 'prologue' | 'barks'>, open: boolean) {
      setHidden(outpost, Boolean(s.prologue?.active && !s.prologue.prologueCompleted));
      recent.update(s.barks, open);
      dialog.setOpen(open);
    },
  });
}
