/**
 * HUD of the Collapse (design bible, section 8: "All UI text ... collapses into a single
 * flashing white cursor"; section 9: the empty title with one prompt).
 *
 * - The cursor: while the sequence runs, every HUD text is hidden (index.ts hides the play layer)
 *   and this one blinking `>` stays. Hidden again for the black hold.
 * - The new take: after the black hold, the title screen shows only `[START NEW TAKE]`. No logo,
 *   no settings, no continue.
 */
import { createDialog } from './dialog';
import { h, setHidden } from './dom';
import type { Part } from './part';
import type { HudIntents } from './state';
import { STR } from './strings';
import type { Ui } from './ui';

export function createCollapseCursor(): Part {
  const el = h('div', {
    class: 'collapse-cursor',
    hidden: true,
    'aria-hidden': 'true',
    'data-testid': 'collapse-cursor',
    text: STR.collapse.cursor,
  });
  return {
    el,
    update(s) {
      setHidden(el, !(s.collapse === 'cursor' && (s.flow === 'playing' || s.flow === 'paused')));
    },
  };
}

export function createNewTake(ui: Ui, intents: HudIntents) {
  const dialog = createDialog({
    title: STR.collapse.label,
    testid: 'new-take-screen',
    cls: 'dlg-screen dlg-new-take',
    labelId: 'dlg-new-take',
  });
  // The title stays for screen readers only; the screen shows the one prompt.
  dialog.header.classList.add('sr-only');
  dialog.body.append(
    ui.button(STR.collapse.newTake, () => intents.flow('newTake'), {
      key: 'collapse:new-take',
      testid: 'new-take',
      cls: 'btn-new-take',
    }),
  );
  return dialog;
}
