/** Home, End and arrow keys in vertical menus. */

function menuButtonsIn(root: HTMLElement): HTMLButtonElement[] {
  return Array.from(root.querySelectorAll<HTMLButtonElement>('button')).filter(
    (btn) => !btn.disabled && !btn.hidden && !btn.closest('[hidden]'),
  );
}

/**
 * Full keyboard navigation for vertical menus: Home/End jump to ends, and ArrowDown/ArrowUp
 * cycle cleanly if the parent dialog handler did not already claim the event.
 */
export function bindMenuKeyboard(dialogEl: HTMLElement): void {
  dialogEl.addEventListener('keydown', (e) => {
    if (
      (e.target as HTMLElement | null)?.tagName === 'INPUT' ||
      (e.target as HTMLElement | null)?.tagName === 'TEXTAREA'
    )
      return;
    const buttons = menuButtonsIn(dialogEl);
    if (buttons.length === 0) return;

    if (e.key === 'Home') {
      buttons[0]?.focus({ preventScroll: true });
      e.preventDefault();
      return;
    }
    if (e.key === 'End') {
      buttons[buttons.length - 1]?.focus({ preventScroll: true });
      e.preventDefault();
      return;
    }
    if (e.defaultPrevented) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const nextIdx =
        idx < 0 ? (step > 0 ? 0 : buttons.length - 1) : (idx + step + buttons.length) % buttons.length;
      buttons[nextIdx]?.focus({ preventScroll: true });
      e.preventDefault();
    }
  });
}

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End']);

/** Lets Tab reach text that scrolls in a small window; the browser scrolls it, the menu keeps out. */
export function scrollByKeys(text: HTMLElement, label: string): void {
  text.tabIndex = 0;
  text.setAttribute('role', 'region');
  text.setAttribute('aria-label', label);
  text.addEventListener('keydown', (e) => {
    if (e.target === text && SCROLL_KEYS.has(e.key)) e.stopPropagation();
  });
}
