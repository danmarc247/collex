import type { Dialog } from '../dialog';
import { h } from '../dom';
import type { HudIntents } from '../state';
import type { Ui } from '../ui';

/** A direct game boot never downloads the title or its roster tools. */
export function createDeferredTitle(ui: Ui, intents: HudIntents, settings: () => void) {
  const el = h('div');
  el.style.display = 'contents';
  let menu: Dialog | undefined;
  let requested = false;
  let visible = false;
  let disposed = false;
  return {
    el,
    setOpen(open: boolean) {
      visible = open;
      if (menu) {
        menu.setOpen(open);
        return;
      }
      if (!open || requested) return;
      requested = true;
      void import('./title')
        .then(({ createTitle }) => {
          if (disposed) return;
          menu = createTitle(ui, intents, settings);
          el.append(menu.el);
          menu.setOpen(visible);
        })
        .catch(() => {
          if (disposed) return;
          el.append(ui.button('RELOAD MENU', () => location.reload()));
        });
    },
    dispose() {
      disposed = true;
      menu?.dispose();
    },
  };
}
