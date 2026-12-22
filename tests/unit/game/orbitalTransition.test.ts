import { expect, test, vi } from 'vitest';
import { lazyTransition } from '../../../src/game/game/orbitalTransition';

test('only the latest request plays after a deferred import', async () => {
  const effect = { play: vi.fn(), stop: vi.fn(), setEnabled: vi.fn(), dispose: vi.fn() };
  const create = vi.fn(() => effect);
  const load = vi.fn(async () => create);
  const overlay = lazyTransition(load);
  expect(load).not.toHaveBeenCalled();
  overlay.play({ seed: 1 });
  overlay.stop();
  await Promise.resolve();
  expect(create).not.toHaveBeenCalled();
  overlay.play({ seed: 2 });
  overlay.play({ seed: 3 });
  await Promise.resolve();
  expect(create).toHaveBeenCalledOnce();
  expect(effect.play.mock.calls).toEqual([[{ seed: 3 }]]);
  overlay.dispose();
  expect(effect.dispose).toHaveBeenCalledOnce();
});
test('disposal and reduced flashing cancel a pending first play', async () => {
  const create = vi.fn();
  for (const cancel of ['dispose', 'setEnabled'] as const) {
    const overlay = lazyTransition(async () => create);
    overlay.play();
    if (cancel === 'dispose') overlay.dispose();
    else overlay.setEnabled(false);
    await Promise.resolve();
  }
  expect(create).not.toHaveBeenCalled();
});
