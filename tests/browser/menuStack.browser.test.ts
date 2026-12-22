import { expect, test, vi } from 'vitest';
import { createFlow } from '../../src/game/flow';
import { createLoop } from '../../src/game/game/loop';
import { createHud, createHudStore } from '../../src/game/hud';

test('pause and settings freeze the real-time loop until the last screen leaves', () => {
  const flow = createFlow(true);
  const store = createHudStore();
  store.setState({ flow: flow.state });
  const unsubscribe = flow.subscribe((state) => store.setState({ flow: state }));
  const host = document.createElement('div');
  document.body.append(host);
  const hud = createHud(host, store, {
    flow: (action) => {
      if (action === 'pause') flow.send({ type: 'PAUSE' });
      if (action === 'resume') flow.send({ type: 'RESUME' });
    },
    command: vi.fn(),
    settings: vi.fn(),
    uiSound: vi.fn(),
    toggleInventory: vi.fn(),
    openStation: vi.fn(),
  });
  const root = host.querySelector<HTMLElement>('[data-testid=hud-root]');
  if (!root) throw new Error('Missing HUD root');
  const esc = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
  const run = vi.fn(),
    present = vi.fn();
  const loop = createLoop({
    flow,
    hud,
    input: { pressed: () => false, endFrame() {} },
    viewport: { adapt: () => false, pause() {} },
    levels: { built: true },
    steps: { run },
    present,
    feedback: { holds: () => false },
    playerInput: { read() {}, takeLatched() {} },
    terminal: { captured: false },
    autoplay: { enabled: false },
    saving: { played() {} },
    disposed: () => false,
    onFatal: (error: unknown) => {
      throw error;
    },
  } as unknown as Parameters<typeof createLoop>[0]);
  // Advance only the loop's RAF callback, keeping the browser's own animation queue intact.
  let next: FrameRequestCallback;
  let now = performance.now();
  function schedule(f: () => void) {
    const mock = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      next = cb;
      return 1;
    });
    try {
      f();
    } finally {
      mock.mockRestore();
    }
  }
  const frame = () => {
    now += 17;
    schedule(() => next(now));
  };
  try {
    esc();
    expect(flow.state).toBe('paused');
    host.querySelector<HTMLButtonElement>('[data-testid=pause-settings]')?.click();
    expect(root.dataset.menuStack).toBe('pause settings');
    schedule(loop.start);
    for (let i = 0; i < 60; i++) frame();
    expect(present).toHaveBeenCalledTimes(60);
    expect(run).not.toHaveBeenCalled();
    esc();
    expect(root.dataset.menuStack).toBe('pause');
    frame();
    expect(run).not.toHaveBeenCalled();
    esc();
    expect(flow.state).toBe('playing');
    expect(root.dataset.menuStack).toBe('');
    frame();
    expect(run).toHaveBeenCalledOnce();
  } finally {
    unsubscribe();
    hud.dispose();
    host.remove();
  }
});
