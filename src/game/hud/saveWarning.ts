import { isSavingBroken, onSaveHealth } from '../storage/saveHealth';
import { h } from './dom';
import './saveNotice.css';

/** Shows a warning at the top of the HUD while saves cannot be written. Returns the function that removes it. */
export function mountSaveWarning(root: HTMLElement): () => void {
  // The live region stays; only its text comes and goes, so that screen readers announce it.
  const el = h('div', { class: 'save-warning', role: 'alert', 'data-testid': 'save-warning' });
  const show = (failing: boolean) => {
    el.textContent = failing ? 'PROGRESS IS NOT BEING SAVED // STORAGE FULL OR BLOCKED' : '';
    el.hidden = !failing;
  };
  show(isSavingBroken());
  // Above the place name and the boss bar, which move down for it.
  (root.querySelector('.zone-tc') ?? root).prepend(el);
  const off = onSaveHealth(show);
  return () => {
    off();
    el.remove();
  };
}
