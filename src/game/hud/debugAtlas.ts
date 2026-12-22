/**
 * The debug view as the HUD sees it: its button and its dialog. What is inside comes from
 * ./debug/console.ts and is loaded when the view is first opened, because players never open it.
 */
import { BUILD_LABEL } from '../../build';
import type { createDebugConsole } from './debug/console';
import type { DebugStoreCreator } from './debug/types';
import { debugViewAvailable } from './debugAccess';
import { createDialog } from './dialog';
import { h } from './dom';
import type { HudIntents, HudState } from './state';

export function createDebugAtlas(intents?: HudIntents, createStore?: DebugStoreCreator) {
  const dialog = createDialog({
    title: `COLLEX // DEBUG SANDBOX & ATLAS (${BUILD_LABEL})`,
    testid: 'debug-atlas',
    cls: 'dlg-debug',
    labelId: 'dlg-debug-title',
  });
  dialog.setOpen(false);

  let open = false;
  let disposed = false;
  let lastState: HudState | null = null;
  let view: ReturnType<typeof createDebugConsole> | null = null;
  let loading = false;

  async function load(): Promise<void> {
    if (loading) return;
    loading = true;
    const status = h('div', { class: 'muted small mono', role: 'status', text: 'LOADING...' });
    dialog.body.append(status);
    try {
      const { createDebugConsole } = await import('./debug/console');
      if (disposed) return;
      status.remove();
      view = createDebugConsole({ dialog, intents, createStore, close: () => setOpen(false) });
      if (lastState) view.update(lastState);
      if (open) view.setOpen(true);
    } catch (err) {
      status.remove();
      loading = false; // the next opening tries again
      console.error('The debug view failed to load', err);
    }
  }

  function setOpen(next: boolean): void {
    open = next;
    dialog.setOpen(next);
    if (view) view.setOpen(next);
    else if (next) void load();
  }

  // Unobtrusive top-left [DBG] trigger button, for development only.
  const triggerBtn = h('button', {
    type: 'button',
    class: 'dbg-trigger',
    text: 'DBG [TAB]',
    title: 'Toggle Debug Sandbox & World Atlas [Tab] (Esc to close)',
    'data-testid': 'debug-trigger',
  });
  if (!debugViewAvailable()) triggerBtn.hidden = true;
  triggerBtn.addEventListener('click', () => setOpen(!open));

  return {
    dialog,
    triggerBtn,
    isOpen: () => open,
    setOpen,
    update(s: HudState) {
      lastState = s;
      view?.update(s);
    },
    dispose() {
      disposed = true;
      view?.dispose();
    },
  };
}
