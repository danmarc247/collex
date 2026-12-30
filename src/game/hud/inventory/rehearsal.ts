/**
 * Paints a closed panel once, practically invisible, so that its first opening is not the first time the browser
 * works out its styles, decodes its pictures and compiles the programs for its gradients (together over 300 ms).
 * The panel stays `hidden` and `inert`: for focus, clicks and `isOpen()` nothing happens.
 */
import './rehearsal.css';

/** Frames the panel stays up: one to lay out, one to paint, one for pictures that were still being decoded. */
export const REHEARSAL_FRAMES = 3;

export function createRehearsal(el: HTMLElement) {
  let frame = 0;
  let running = false;
  let left = 0;

  function end(state: 'done' | null): void {
    if (typeof globalThis.cancelAnimationFrame === 'function') globalThis.cancelAnimationFrame(frame);
    if (running) el.removeAttribute('inert');
    running = false;
    if (state) el.setAttribute('data-rehearsal', state);
    else el.removeAttribute('data-rehearsal');
  }

  return {
    /** Starts with the next frame: the panel may not be in the page yet. Called again, it runs on for as long. */
    start(): void {
      if (typeof globalThis.requestAnimationFrame !== 'function') return;
      left = REHEARSAL_FRAMES;
      if (running) return;
      running = true;
      const step = () => {
        if (!running) return;
        if (!el.isConnected || !el.hidden) return end(null);
        if (el.dataset.rehearsal !== 'on') {
          el.setAttribute('inert', '');
          el.setAttribute('data-rehearsal', 'on');
        }
        if (left-- === 0) return end('done');
        frame = globalThis.requestAnimationFrame(step);
      };
      frame = globalThis.requestAnimationFrame(step);
    },
    /** Call before the panel opens, and when it goes away. */
    stop: () => end(null),
  };
}
