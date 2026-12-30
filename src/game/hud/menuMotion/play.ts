/** Starts and ends the movements of the menus. Every one runs on the compositor and ends by itself. */
import { isReducedMotion } from '../../../engine/reducedMotion';
import { MENU_MOTION } from './tokens';

/** Every root that opens and closes as one panel. */
export const PANELS =
  '.dlg, .story-dlg, .slc-dialog, .stash-panel, .hub-bounty-panel, .telemetry-wall-panel, .calibration-bench-panel, .minimap-overlay';

const PREFIX = 'mm:';
let started = 0;

/** How many movements were started since load (test hook: 0 means nothing ever moved). */
export const menuMotionStarted = (): number => started;

export const panelOf = (el: Element): HTMLElement | null => el.closest?.<HTMLElement>(PANELS) ?? null;

const own = (root: Element): Animation[] =>
  typeof root.getAnimations === 'function'
    ? root.getAnimations({ subtree: true }).filter((a) => a.id.startsWith(PREFIX))
    : [];

/** False with reduced motion, in test mode, and in the small DOM stubs of the unit tests. */
export const canMove = (el: Element): boolean =>
  typeof el.animate === 'function' && el.isConnected && !isReducedMotion(el);

export interface PlayOptions {
  readonly ms?: number;
  readonly delay?: number;
  readonly pseudo?: '::after';
  readonly ease?: 'linear';
  /** Runs when the movement ends or is stopped. */
  readonly done?: () => void;
}

/** Plays `frames` on `el`; a movement of the same name on the same element is replaced. */
export function play(
  el: HTMLElement,
  name: string,
  frames: Keyframe[],
  { ms = MENU_MOTION.answer, delay = 0, pseudo, ease, done }: PlayOptions = {},
): Animation | null {
  if (!canMove(el)) {
    done?.();
    return null;
  }
  const id = PREFIX + name;
  for (const a of el.getAnimations(pseudo ? { subtree: true } : undefined)) {
    const effect = a.effect as KeyframeEffect | null;
    if (a.id === id && effect?.target === el) a.cancel();
  }
  const a = el.animate(frames, {
    id,
    duration: ms,
    delay,
    easing: ease ?? MENU_MOTION.ease,
    fill: 'backwards',
    ...(pseudo ? { pseudoElement: pseudo } : {}),
  });
  started++;
  if (done) a.onfinish = a.oncancel = done;
  return a;
}

/** `el` appears from `x`/`y` pixels away and ends where it stands. */
export function arrive(el: HTMLElement, x: number, y: number, delay = 0, name = 'arrive'): void {
  play(el, name, [{ opacity: 0, translate: `${x}px ${y}px`, offset: 0 }], { delay });
}

/** True while the opening of the panel around `el` still runs: its content needs no second movement. */
export function isEntering(el: Element): boolean {
  const panel = panelOf(el);
  return panel !== null && own(panel).some((a) => a.id === `${PREFIX}enter`);
}

/** Ends every movement in `root` at its final state. */
export function settle(root: Element): void {
  for (const a of own(root)) a.cancel();
}
