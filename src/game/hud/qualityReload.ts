/** The note under the quality setting: a new quality needs a reload, and the button does it. */
import { h, setHidden } from './dom';
import { STR } from './strings';
import type { Ui } from './ui';

/** Leaving the page saves the character (`storage/leaveSave.ts`), so a plain reload loses nothing. */
export function createQualityReload(ui: Ui, reload = () => globalThis.location.reload()) {
  /** The quality this page started with. */
  let running: string | null = null;
  const el = h(
    'div',
    { class: 'set-row', 'data-testid': 'quality-reload', role: 'status', hidden: true },
    h('span', { text: STR.settings.qualityReload.note }),
    ui.button(STR.settings.qualityReload.button, reload, {
      key: 'set:quality-reload',
      testid: 'quality-reload-button',
      cls: 'btn-small',
    }),
  );
  return {
    el,
    update(quality: string): void {
      running ??= quality;
      setHidden(el, quality === running);
    },
  };
}
