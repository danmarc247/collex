import { isInsideNode } from './focusTargets';

/**
 * Tells a deliberate click beside a window from the tail of a press that began before the window was open.
 * The game acts when the button goes down, the browser sends `click` when it comes up: a click on a
 * vendor would open the panel and close it again on release. A drag that starts inside the window and
 * ends beside it is no dismissal either.
 */
export function createOutsidePress(isOpen: () => unknown, signal?: AbortSignal) {
  /** What was open when the button went down beside it; null for a press that may not dismiss. */
  let pressed: { readonly open: unknown; readonly target: EventTarget | null } | null = null;
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener(
      'pointerdown',
      (e) => {
        pressed = { open: isOpen(), target: e.target };
      },
      { capture: true, ...(signal && { signal }) },
    );
  }
  return {
    /** Whether this click may close the window. Clicks from the keyboard and scripts have no press. */
    dismisses(e: Event, windowEl: HTMLElement | null): boolean {
      if (!((e as UIEvent).detail > 0)) return true;
      return pressed !== null && pressed.open === isOpen() && !isInsideNode(windowEl, pressed.target);
    },
  };
}
