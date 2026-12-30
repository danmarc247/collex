/** Menu stack reducer and DOM binding for flow roots and overlay panels. */

import type { Dialog, ModalBackdrop } from '../dialog';
import { focusFirst, setAttr } from '../dom';
import type { OverlayKind } from '../overlayMachine';
import type { FlowName } from '../state';

export type Root = 'pause' | 'title' | 'dead';
export type ScreenId =
  Root | OverlayKind | 'confirm' | 'confirm2' | 'stash' | 'bounty' | 'telemetry' | 'calibration';
export type Stack = readonly ScreenId[];

export const push = (stack: Stack, id: ScreenId): Stack =>
  stack.length >= 4 || stack.includes(id) ? stack : [...stack, id];
export const pop = (stack: Stack): Stack => stack.slice(0, -1);
export const clear = (stack: Stack): Stack => (stack.length ? [] : stack);
export const replace = (stack: Stack, id: ScreenId): Stack =>
  stack.includes(id) ? stack : push(pop(stack), id);

export function escapeAction(stack: Stack, repeat = false) {
  if (repeat) return 'ignore';
  switch (stack.at(-1)) {
    case 'title':
    case 'dead':
      return 'ignore';
    case 'pause':
      return 'resume';
    case undefined:
      return 'pause';
    default:
      return 'pop';
  }
}

/** Flow owns the root. The overlay controller selects mutually exclusive panels above it. */
export function createStackView(
  el: HTMLElement,
  roots: Record<Root, Pick<Dialog, 'el' | 'setOpen'>>,
  backdrop: ModalBackdrop,
) {
  let stack: Stack = [];
  let root: Root | undefined;
  let panel: ScreenId | undefined;
  return {
    get rootElement() {
      return root ? roots[root].el : null;
    },
    escape: (repeat: boolean) => escapeAction(stack, repeat),
    get empty() {
      return !stack.length;
    },
    sync(flow: FlowName, overlay: ScreenId | 'none') {
      const nextRoot = flow === 'playing' ? undefined : flow === 'paused' ? 'pause' : flow;
      const nextPanel = overlay === 'none' ? undefined : overlay;
      if (root === nextRoot && panel === nextPanel) return;
      // A panel plays its closing motion only when it goes back to what lies below. Once another one
      // opens, the first is gone at once: two panels never cross (`../screenMotion.css`).
      const opens = nextPanel ? nextPanel !== panel : nextRoot && nextRoot !== root;
      setAttr(el, 'data-screen-leave', opens ? 'off' : 'on');
      if (root !== nextRoot) {
        if (root) {
          setAttr(roots[root].el, 'inert', null);
          roots[root].setOpen(false);
        }
        root = nextRoot;
        stack = clear(stack);
        panel = undefined;
        if (root) {
          stack = push(stack, root);
          roots[root].setOpen(true);
        }
      }
      if (nextPanel !== panel) {
        stack = nextPanel ? (panel ? replace(stack, nextPanel) : push(stack, nextPanel)) : pop(stack);
        panel = nextPanel;
      }
      if (root) setAttr(roots[root].el, 'inert', panel ? '' : null);
      setAttr(el, 'data-menu-stack', stack.join(' '));
      backdrop.setOpen(stack.length > 0);
    },
    restore() {
      if (!root || panel) return;
      const target = roots[root].el;
      if (typeof target.closest === 'function' && !target.contains(document.activeElement))
        focusFirst(target);
    },
  };
}
