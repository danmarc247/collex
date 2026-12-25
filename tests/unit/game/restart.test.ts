import { afterEach, expect, test, vi } from 'vitest';

const reloadAndStart = vi.hoisted(() => vi.fn(async (_save: Promise<void>) => {}));
vi.mock('../../../src/game/game/characterSession', async (original) => ({
  ...(await original<object>()),
  reloadAndStart,
}));

import { createFlowIntents } from '../../../src/game/game/intents/flow';

afterEach(() => reloadAndStart.mockClear());

function restart(testMode: boolean) {
  const saved = Promise.resolve();
  const persist = vi.fn(() => saved);
  createFlowIntents({ testMode, saving: { persist } } as unknown as Parameters<
    typeof createFlowIntents
  >[0]).restart();
  return { saved, persist };
}

test('a restart saves first and goes on with the same character', () => {
  const { saved, persist } = restart(false);
  expect(persist).toHaveBeenCalledOnce();
  expect(reloadAndStart.mock.calls[0]?.[0]).toBe(saved);
});

test('test mode never reloads', () => {
  const { persist } = restart(true);
  expect(persist).not.toHaveBeenCalled();
  expect(reloadAndStart).not.toHaveBeenCalled();
});
