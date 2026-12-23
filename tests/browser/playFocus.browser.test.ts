import { expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createInput, standKeys } from '../../src/engine/input';
import { secondStandKey, watchFirefoxMenu } from '../../src/game/standKeyHint';

test('Tab and dodge leave HUD buttons alone in play, while menus retain keyboard activation', async () => {
  const canvas = document.createElement('canvas');
  const first = document.createElement('button');
  const zoom = document.createElement('button');
  zoom.textContent = 'Zoom out';
  const click = vi.fn();
  zoom.addEventListener('click', click);
  document.body.append(canvas, first, zoom);
  let playing = true;
  const input = createInput(canvas, undefined, { playing: () => playing });
  try {
    first.focus();
    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).not.toBe(zoom);
    zoom.focus();
    await userEvent.keyboard(' ');
    expect(input.pressed('dodge')).toBe(true);
    expect(document.activeElement).not.toBe(zoom);
    expect(click).not.toHaveBeenCalled();
    playing = false;
    first.focus();
    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).toBe(zoom);
    await userEvent.keyboard(' ');
    expect(click).toHaveBeenCalledOnce();
  } finally {
    input.dispose();
    canvas.remove();
    first.remove();
    zoom.remove();
  }
});

test('Firefox stand hint names a working alternative to Shift without taking over the pointer', async () => {
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  const input = createInput(canvas);
  const show = vi.fn();
  const stop = watchFirefoxMenu({
    userAgent: 'Firefox/162.0',
    storage: { getItem: () => null, setItem: vi.fn() },
    playing: () => true,
    key: () => secondStandKey(standKeys(input.getBindings())),
    show,
  });
  try {
    canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 2, shiftKey: true, bubbles: true }));
    expect(show).toHaveBeenCalledExactlyOnceWith('R');
    window.dispatchEvent(new PointerEvent('pointermove', { buttons: 0 }));
    expect(input.rightHeld).toBe(false);
    input.endFrame();
    const menu = vi.fn((event: Event) => event.defaultPrevented);
    canvas.addEventListener('contextmenu', menu);
    await userEvent.keyboard('{r>}');
    expect(input.shiftHeld).toBe(true);
    await userEvent.click(canvas, { button: 'right' });
    expect(menu).toHaveReturnedWith(true);
    expect(input.moveClick).toBe(true);
    expect(input.rightHeld).toBe(false);
    await userEvent.keyboard('{/r}');
    expect(input.shiftHeld).toBe(false);
  } finally {
    stop();
    input.dispose();
    canvas.remove();
  }
});
