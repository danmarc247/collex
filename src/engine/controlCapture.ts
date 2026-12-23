import { bindableKey } from './bindings';

export function connectedPad(): Gamepad | undefined {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
  for (const pad of navigator.getGamepads()) if (pad?.connected) return pad;
}

/** Start is reserved for Pause. A button already down when capture starts must be released first. */
export function padMask(pad = connectedPad()): number {
  if (pad?.mapping !== 'standard') return 0;
  let mask = 0;
  for (let i = 0; i < 16; i++) {
    const b = pad.buttons[i];
    if (b && (b.pressed || b.value > 0.35)) mask |= 1 << i;
  }
  return mask;
}

export function captureControl(pad: boolean, done: (code: string | number | null) => void): () => void {
  const listeners = new AbortController();
  let previous = padMask();
  let frame = 0;
  const stop = () => {
    clearTimeout(timeout);
    if (frame) cancelAnimationFrame(frame);
    listeners.abort();
  };
  const finish = (code: string | number | null) => {
    stop();
    done(code);
  };
  function key(event: KeyboardEvent) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    if (event.code === 'Escape' || event.key === 'Escape') finish(null);
    else if (!pad && bindableKey(event.code)) finish(event.code);
  }
  function mouse(event: PointerEvent) {
    if (event.button !== 3 && event.button !== 4) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!pad) finish(`Mouse${event.button}`);
  }
  function poll() {
    const now = padMask();
    const pressed = now & ~previous & ~(1 << 9);
    previous = now;
    if (pressed) finish(31 - Math.clz32(pressed & -pressed));
    else frame = requestAnimationFrame(poll);
  }
  const timeout = setTimeout(() => finish(null), 8000);
  window.addEventListener('keydown', key, { capture: true, signal: listeners.signal });
  window.addEventListener('pointerdown', mouse, { capture: true, signal: listeners.signal });
  if (pad) frame = requestAnimationFrame(poll);
  return stop;
}
