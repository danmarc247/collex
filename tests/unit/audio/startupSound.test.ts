import { afterEach, expect, test, vi } from 'vitest';
import { startLoaderSound, takeLoaderContext } from '../../../src/engine/audio/startup';

afterEach(() => vi.unstubAllGlobals());

function stub() {
  const close = vi.fn(async () => {});
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'suspended';
      close = close;
    },
  );
  vi.stubGlobal('window', { addEventListener: () => {} });
  return { close, levels: new Promise<never>(() => {}) };
}

// Scenario: Boot stops early
test('a boot that stops before the engine took the context closes it', () => {
  const { close, levels } = stub();
  const stop = startLoaderSound(levels);
  stop();
  expect(close).toHaveBeenCalledTimes(1);
  expect(takeLoaderContext()).toBeUndefined();
});

test('a context the engine took stays open', () => {
  const { close, levels } = stub();
  const stop = startLoaderSound(levels);
  expect(takeLoaderContext()).toBeDefined();
  stop();
  expect(close).not.toHaveBeenCalled();
});
