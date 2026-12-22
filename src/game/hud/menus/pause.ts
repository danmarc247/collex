/** Pause screen. */

import { BUILD_LABEL } from '../../../build';
import { createDialog } from '../dialog';
import { h } from '../dom';
import type { HudIntents } from '../state';
import { STR } from '../strings';
import type { Ui } from '../ui';
import { applyStyles } from './applyStyles';
import { bindMenuKeyboard } from './keyboard';

export function createPause(
  ui: Ui,
  intents: HudIntents,
  openSettings: () => void,
  controlsHelp: HTMLElement,
) {
  const dialog = createDialog({
    title: STR.pause.heading,
    testid: 'pause-screen',
    cls: 'dlg-screen dlg-small',
    labelId: 'dlg-pause',
  });
  applyStyles(dialog.el, {
    background: '#000000',
    boxShadow: 'none',
  });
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
      ui.button(
        STR.pause.outpost,
        () => {
          intents.command({ type: 'travel', to: 'hub' });
          intents.flow('resume');
        },
        { key: 'pause:outpost', testid: 'pause-greenroom' },
      ),
    ),
    h('h3', { text: STR.pause.controls }),
    controlsHelp,
    h('p', { class: 'build-label', text: BUILD_LABEL }),
  );
  bindMenuKeyboard(dialog.el);
  return dialog;
}
