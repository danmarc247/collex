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
