import { setWallVisibility, WALL_VISIBILITY, wallVisibility } from '../../view/wallVisibility/mode';
import { h } from '../dom';

/** Steps through the wall trial (Collex-0dlg) while the game runs, so the variants compare in play. */
export function wallSwitch(log: (msg: string) => void): HTMLElement {
  const label = () => `WALLS: ${wallVisibility().toUpperCase()}`;
  const btn = h('button', {
    type: 'button',
    class: 'dbg-btn accent',
    text: label(),
    'data-testid': 'sandbox-walls',
  });
  btn.addEventListener('click', () => {
    const at = WALL_VISIBILITY.indexOf(wallVisibility());
    setWallVisibility(WALL_VISIBILITY[(at + 1) % WALL_VISIBILITY.length] ?? 'solid');
    btn.textContent = label();
    log(label());
  });
  return btn;
}
