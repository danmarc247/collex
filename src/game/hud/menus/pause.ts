/** Pause screen. */

import { BUILD_LABEL } from '../../../build';
import { createDialog } from '../dialog';
import { h, setAttr, setHidden, setText } from '../dom';
import { idleWave } from '../menuMotion/idleWave';
import { createRecentLines } from '../recentLines';
import type { HudIntents, HudState } from '../state';
import { STR } from '../strings';
import type { Ui } from '../ui';
import { applyStyles, bindMenuKeyboard } from './keyboard';

export function createPause(
  ui: Ui,
  intents: HudIntents,
  openSettings: () => void,
  controlsHelp: HTMLElement,
  notice?: HTMLElement,
  openGuide?: () => void,
) {
  const dialog = createDialog({
    title: STR.pause.heading,
    testid: 'pause-screen',
    cls: 'dlg-screen dlg-pause',
    labelId: 'dlg-pause',
  });
  applyStyles(dialog.el, {
    background: 'var(--ui-surface-base)',
    boxShadow: 'none',
  });
  dialog.header.append(idleWave());
  const guideBadge = h('span', { class: 'pause-guide-badge', hidden: true });
  const guideBtn = ui.button('FIELD GUIDE', () => openGuide?.(), {
    key: 'pause:guide',
    testid: 'pause-guide-btn',
    sound: 'open',
  });
  guideBtn.append(guideBadge);
  const outpost = ui.button(
    STR.pause.outpost,
    () => {
      intents.command({ type: 'travel', to: 'hub' });
      intents.flow('resume');
    },
    { key: 'pause:outpost', testid: 'pause-greenroom' },
  );
  const skipPrologue = ui.button(
    'SKIP PROLOGUE',
    () => {
      document.querySelector<HTMLButtonElement>('[data-testid="prologue-skip"]')?.click();
      intents.flow('resume');
    },
    { key: 'pause:skip-prologue', testid: 'pause-skip-prologue' },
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
      skipPrologue,
      guideBtn,
    ),
    ...(notice ? [notice] : []),
    recent.el,
    h('h3', { text: STR.pause.controls }),
    controlsHelp,
    h('p', { class: 'build-label', text: BUILD_LABEL }),
  );
  bindMenuKeyboard(dialog.el);
  return Object.assign(dialog, {
    guideBtn,
    setGuideUnread(count: number) {
      setHidden(guideBadge, count <= 0);
      setAttr(guideBtn, 'data-unread-guide', count > 0 ? String(count) : null);
      if (count > 0) setText(guideBadge, String(count));
    },
    /** The way to the outpost stays hidden until the tutorial is over. */
    update(s: Pick<HudState, 'prologue' | 'barks'>, open: boolean) {
      const inPrologue = Boolean(s.prologue?.active && !s.prologue.prologueCompleted);
      setHidden(outpost, inPrologue);
      setHidden(skipPrologue, !inPrologue);
      recent.update(s.barks, open);
      dialog.setOpen(open);
    },
  });
}
