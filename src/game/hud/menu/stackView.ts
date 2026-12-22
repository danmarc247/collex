import type { Dialog, ModalBackdrop } from '../dialog';
import { focusFirst, setAttr } from '../dom';
import type { FlowName } from '../state';
import { clear, escapeAction, pop, push, type Root, replace, type ScreenId, type Stack } from './stack';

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
