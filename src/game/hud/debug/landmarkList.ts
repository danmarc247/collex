/** LIVE STATE: the landmark and each light wall of the level, as the level view reports them. */
import { gameBus } from '../../../engine/bus';
import { h } from '../dom';

export function landmarkList(): HTMLElement {
  let lines: readonly string[] = ['LANDMARK no level'];
  const off = gameBus.on('debug:landmarks', (next) => {
    lines = next;
  });
  gameBus.emit('debug:landmarks-query');
  off();
  return h(
    'ul',
    { class: 'dbg-roadmap mono', 'data-testid': 'dbg-landmarks' },
    ...lines.map((text) => h('li', { text })),
  );
}
