import { afterEach, expect, test, vi } from 'vitest';
import { hasWebGl2, NoGraphicsError } from '../../src/engine/graphicsSupport';
import { createEngine } from '../../src/engine/renderer';
import { installCrashPath } from '../../src/game/boot/crashPath';
import { createPendingHooks } from '../../src/game/boot/pendingHooks';
import { crashText } from '../../src/game/crashText';

afterEach(() => vi.restoreAllMocks());

// Scenario: No 3D graphics
test('without WebGPU and WebGL 2 the player reads what is missing (Collex-ll9n)', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const failure = await createEngine(document.createElement('canvas'), true).then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(failure).toBeInstanceOf(NoGraphicsError);
  expect(crashText(failure).title).toBe('This browser cannot show 3D graphics.');
  expect(crashText(failure).hint).toContain('hardware acceleration');
  const overlay = document.createElement('div');
  overlay.id = 'overlay';
  overlay.hidden = true;
  document.body.append(overlay);
  const life = new AbortController();
  try {
    installCrashPath(createPendingHooks(), () => {}, life.signal)(failure);
    expect(overlay.hidden).toBe(false);
    expect(overlay.textContent).toContain('This browser cannot show 3D graphics.');
    expect(overlay.textContent).toContain('hardware acceleration');
  } finally {
    life.abort();
    overlay.remove();
  }
});

test('a renderer failure in a browser that has WebGL 2 stays the general fault', async () => {
  expect(hasWebGl2()).toBe(true);
  const real = HTMLCanvasElement.prototype.getContext;
  const broken = document.createElement('canvas');
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
    ...args: unknown[]
  ) {
    return this === broken ? null : Reflect.apply(real, this, args);
  } as typeof real);
  const failure = await createEngine(broken, true).then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(failure).toBeInstanceOf(Error);
  expect(failure).not.toBeInstanceOf(NoGraphicsError);
  expect(crashText(failure).title).toBe('System fault detected.');
});
