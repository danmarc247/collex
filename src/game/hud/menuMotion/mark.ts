/** The selection mark: a thin frame that goes from the old item to the new one and ends on its border. */
import { arrive, canMove, isEntering, panelOf, play } from './play';
import { MENU_MOTION } from './tokens';

type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;
export interface Spot {
  readonly el: Element;
  readonly box: Box;
  readonly group: Element | null;
}

export const spotOf = (el: Element | null | undefined): Spot | null =>
  el?.isConnected && typeof el.getBoundingClientRect === 'function'
    ? { el, box: el.getBoundingClientRect(), group: el.parentElement }
    : null;

/** Where the mark starts: the old item as it lies now, and never outside the list both items are in. */
function startOf({ el, box, group }: Spot, to: HTMLElement): Box {
  const from = el.isConnected ? el.getBoundingClientRect() : box;
  if (!group || group !== to.parentElement) return from;
  const list = group.getBoundingClientRect();
  const clamp = (at: number, low: number, size: number) => Math.max(low, Math.min(at, low + size));
  return {
    left: clamp(from.left, list.left, Math.max(0, list.width - from.width)),
    top: clamp(from.top, list.top, Math.max(0, list.height - from.height)),
    width: from.width,
    height: from.height,
  };
}

/** The mark is only a picture: the state, the focus and the resting border of `to` are right before it moves. */
export function travel(spot: Spot | null, to: HTMLElement | null | undefined): void {
  const panel = to && panelOf(to);
  if (!spot?.box.width || !panel || !canMove(panel) || isEntering(panel)) return;
  const from = startOf(spot, to);
  const end = to.getBoundingClientRect();
  if (!end.width || (end.left === from.left && end.top === from.top)) return;
  panel.querySelector(':scope > .mm-mark')?.remove();
  const box = panel.getBoundingClientRect();
  // The interface scale zooms the panel: screen pixels are not its own pixels.
  const zoom = panel.offsetWidth ? box.width / panel.offsetWidth : 1;
  const mark = document.createElement('span');
  mark.className = 'mm-mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.style.left = `${(end.left - box.left) / zoom - panel.clientLeft + panel.scrollLeft}px`;
  mark.style.top = `${(end.top - box.top) / zoom - panel.clientTop + panel.scrollTop}px`;
  mark.style.width = `${end.width / zoom}px`;
  mark.style.height = `${end.height / zoom}px`;
  panel.append(mark);
  const x = (from.left - end.left) / zoom;
  const y = (from.top - end.top) / zoom;
  play(
    mark,
    'mark',
    [
      {
        translate: `${x}px ${y}px`,
        scale: `${from.width / end.width} ${from.height / end.height}`,
        opacity: 1,
      },
      { translate: '0px 0px', scale: '1 1', opacity: 1, offset: 0.8 },
      { translate: '0px 0px', scale: '1 1', opacity: 0 },
    ],
    { ms: MENU_MOTION.travel, done: () => mark.remove() },
  );
}

/** Another tab: the mark goes to it and its content slides in from the side the tab lies on. */
export function switchTab(from: Spot | null, to: HTMLElement | null | undefined, content: HTMLElement): void {
  if (!from || !to || isEntering(content)) return;
  const end = spotOf(to);
  if (!end?.box.width) return;
  travel(from, to);
  const start = startOf(from, to);
  const x = end.box.left - start.left;
  const y = end.box.top - start.top;
  const [dx, dy] = Math.abs(x) >= Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)];
  arrive(content, dx * MENU_MOTION.nudge, dy * MENU_MOTION.nudge, 0, 'tab');
}
