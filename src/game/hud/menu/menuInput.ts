import type { MenuAction } from '../../../engine/menuPad';
import { focusables } from '../dom';

export function menuInput(root: HTMLElement | null, action: MenuAction, back: () => void) {
  if (!root || root.hidden) return;
  if (action === 'back') {
    back();
    return;
  }
  const list = focusables(root).filter(
    (e) => !e.closest('[inert]') && e.getClientRects().length > 0 && !e.matches(':disabled'),
  );
  if (!list.length) return;
  const index = list.indexOf(document.activeElement as HTMLElement);
  if (action === 'activate') {
    list[index]?.click();
    return;
  }
  const delta = action === 'next' ? 1 : -1;
  const target = list[index < 0 ? 0 : (index + delta + list.length) % list.length];
  target?.focus();
}
