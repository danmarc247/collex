import { expect, test, vi } from 'vitest';
import { installCrashPath } from '../../../src/game/boot/crashPath';
import { createPendingHooks } from '../../../src/game/boot/pendingHooks';

test('a replaced boot session stops counting faults on both global error channels', () => {
  const page = new EventTarget();
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal('window', page);
  try {
    const hooks = createPendingHooks();
    hooks.ready = true;
    const life = new AbortController();
    installCrashPath(hooks, vi.fn(), life.signal);
    const fault = () => {
      page.dispatchEvent(new Event('error'));
      page.dispatchEvent(new Event('unhandledrejection'));
    };
    fault();
    expect(hooks.faults).toBe(2);
    life.abort();
    fault();
    expect(hooks.faults).toBe(2);
  } finally {
    warning.mockRestore();
    vi.unstubAllGlobals();
  }
});

// Scenario: Second error
// Scenario: First error stays
test('a second error leaves the message of the first in the hook', () => {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', { getElementById: () => null });
  try {
    const hooks = createPendingHooks();
    const stop = vi.fn();
    const fail = installCrashPath(hooks, stop, new AbortController().signal);
    fail(new Error('the first'));
    fail(new TypeError('the second'));
    expect(hooks.error).toBe('Error: the first');
    expect(stop).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllGlobals();
  }
});
