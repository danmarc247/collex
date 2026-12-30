/** What a panel does besides coming in from its edge: its blocks follow each other, once. */
import './menuMotion.css';
import { arrive, canMove, settle } from './play';
import { MENU_MOTION } from './tokens';
import { settleCounts } from './value';

/** Wrappers without a look of their own: their children are the blocks. */
const WRAPPERS =
  '.dlg-body, .menu-buttons, .ucs-sheet, .slc-body, .wm-grid, .hub-bounty-body, .stash-body, .cbp-body, .twp-body';
/** Its children stand in the panel as if it were not there. */
const isBare = (el: Element): boolean => el.matches(WRAPPERS) || getComputedStyle(el).display === 'contents';
const HEADERS =
  'header, .dlg-header, .stash-header, .cbp-header, .hub-bounty-header, .twp-header, .slc-header';

function blocksOf(root: Element): HTMLElement[] {
  return Array.from(root.children).flatMap((el) => {
    if (!(el instanceof HTMLElement) || el.hidden || el.matches(HEADERS)) return [];
    return isBare(el) ? blocksOf(el) : [el];
  });
}

/** Call when a panel is shown. The panel is complete and usable; the blocks only travel their last pixels. */
export function enterPanel(root: HTMLElement | null | undefined): void {
  if (!root || !canMove(root)) return;
  leavePanel(root);
  // Blocks past the last step do not move: they are far down and mostly out of sight.
  blocksOf(root)
    .slice(0, MENU_MOTION.steps + 1)
    .forEach((el, i) => {
      arrive(el, 0, MENU_MOTION.nudge, i * MENU_MOTION.step, 'enter');
    });
}

/** Call when a panel is hidden: every movement ends in its final state and no helper element stays. */
export function leavePanel(root: HTMLElement | null | undefined): void {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  settleCounts(root);
  settle(root);
  for (const el of root.querySelectorAll('.mm-mark, .mm-ghost')) el.remove();
  for (const el of root.querySelectorAll('.mm-tint')) el.classList.remove('mm-tint');
}
