import { animate } from 'motion';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  animatePanelIn,
  animateScalar,
  cancelPanelMotion,
  LOG_EASE,
  panelMotionStarted,
  rollCounter,
} from '../../../src/engine/motion';

const rafBridge = vi.hoisted(() => {
  let onRaf: ((cb: FrameRequestCallback) => number) | null = null;
  let onCancel: ((id: number) => void) | null = null;
  if (typeof globalThis.requestAnimationFrame === 'undefined') {
    globalThis.requestAnimationFrame = (cb: FrameRequestCallback): number => (onRaf ? onRaf(cb) : 0);
    globalThis.cancelAnimationFrame = (id: number): void => {
      onCancel?.(id);
    };
  }
  return {
    set(raf: ((cb: FrameRequestCallback) => number) | null, cancel: ((id: number) => void) | null) {
      onRaf = raf;
      onCancel = cancel;
    },
  };
});

vi.mock('motion', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion')>();
  return {
    ...actual,
    animate: vi.fn(actual.animate),
  };
});

class StubClassList {
  private readonly set = new Set<string>();
  contains(cls: string): boolean {
    return this.set.has(cls);
  }
  toggle(cls: string, force?: boolean): boolean {
    const on = force ?? !this.set.has(cls);
    if (on) this.set.add(cls);
    else this.set.delete(cls);
    return on;
  }
}

class StubElement {
  tagName: string;
  classList = new StubClassList();
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  textContent: string | null = '';
  private readonly styles = new Map<string, string>();

  style = {
    getPropertyValue: (k: string) => this.styles.get(k) ?? '',
    setProperty: (k: string, v: string) => {
      this.styles.set(k, v);
    },
    removeProperty: (k: string) => {
      this.styles.delete(k);
    },
  };

  constructor(tag: string, className = '') {
    this.tagName = tag.toUpperCase();
    for (const cls of className.split(/\s+/).filter(Boolean)) {
      this.classList.toggle(cls, true);
    }
  }

  append(...nodes: StubElement[]): void {
    for (const node of nodes) {
      node.parentElement = this;
      this.children.push(node);
    }
  }

  closest(selector: string): StubElement | null {
    const classes = selector
      .split('.')
      .map((s) => s.trim())
      .filter(Boolean);
    let cur: StubElement | null = this;
    while (cur) {
      if (classes.length > 0 && classes.every((c) => cur?.classList.contains(c))) return cur;
      cur = cur.parentElement;
    }
    return null;
  }
}

function installDom(
  opts: { search?: string; prefersReducedMotion?: boolean; hudReducedMotion?: boolean } = {},
) {
  const hud = new StubElement('div', opts.hudReducedMotion ? 'hud reduced-motion' : 'hud');
  const win = {
    location: { search: opts.search ?? '' },
    matchMedia: (query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? Boolean(opts.prefersReducedMotion) : false,
    }),
  };
  const doc = {
    querySelector: (selector: string) => (selector === '.hud.reduced-motion' ? hud.closest(selector) : null),
  };

  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  return { hud };
}

function installFakeRaf() {
  const callbacks = new Map<number, FrameRequestCallback>();
  let nextId = 1;
  let nowMs = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
  rafBridge.set(
    (cb: FrameRequestCallback) => {
      const id = nextId++;
      callbacks.set(id, cb);
      return id;
    },
    (id: number) => {
      callbacks.delete(id);
    },
  );
  return {
    async flushFrame(stepMs: number) {
      nowMs += stepMs;
      const pending = [...callbacks.values()];
      callbacks.clear();
      for (const cb of pending) cb(nowMs);
      await Promise.resolve();
    },
    pendingCount() {
      return callbacks.size;
    },
  };
}

const animateMock = vi.mocked(animate);

afterEach(() => {
  rafBridge.set(null, null);
  animateMock.mockClear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('motion.ts exports & animatePanelIn', () => {
  test('preserves existing exports and tunes animatePanelIn to 180 ms LOG_EASE with rapid cancellation', () => {
    expect(LOG_EASE).toEqual([0.16, 1, 0.3, 1]);
    expect(typeof panelMotionStarted).toBe('function');
    expect(typeof cancelPanelMotion).toBe('function');
    expect(typeof animatePanelIn).toBe('function');
    expect(typeof animateScalar).toBe('function');
    expect(typeof rollCounter).toBe('function');

    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const panel = new StubElement('div', 'dlg-body');
    hud.append(panel);

    const stopFirst = vi.fn();
    const stopSecond = vi.fn();
    animateMock
      .mockReturnValueOnce({ stop: stopFirst, finished: Promise.resolve() } as never)
      .mockReturnValueOnce({ stop: stopSecond, finished: Promise.resolve() } as never);

    const before = panelMotionStarted();
    animatePanelIn(panel as unknown as HTMLElement);
    expect(panelMotionStarted()).toBe(before + 1);
    expect(animateMock).toHaveBeenCalledTimes(1);
    expect(animateMock.mock.calls[0]?.[0]).toBe(panel);
    expect(animateMock.mock.calls[0]?.[2]).toEqual({ duration: 0.18, ease: LOG_EASE });

    // Re-opening rapidly stops the prior entrance before starting the next.
    animatePanelIn(panel as unknown as HTMLElement);
    expect(stopFirst).toHaveBeenCalledTimes(1);
    expect(panelMotionStarted()).toBe(before + 2);
    expect(animateMock).toHaveBeenCalledTimes(2);
    expect(animateMock.mock.calls[1]?.[2]).toEqual({ duration: 0.18, ease: LOG_EASE });

    cancelPanelMotion(panel as unknown as HTMLElement);
    expect(stopSecond).toHaveBeenCalledTimes(1);
  });

  test('animatePanelIn skips animation in ?test=1, OS reduced motion, and .hud.reduced-motion', () => {
    for (const opts of [
      { search: '?test=1', prefersReducedMotion: false, hudReducedMotion: false },
      { search: '', prefersReducedMotion: true, hudReducedMotion: false },
      { search: '', prefersReducedMotion: false, hudReducedMotion: true },
    ]) {
      const { hud } = installDom(opts);
      const panel = new StubElement('div', 'dlg-body');
      hud.append(panel);

      const before = panelMotionStarted();
      animatePanelIn(panel as unknown as HTMLElement);

      expect(panelMotionStarted()).toBe(before);
      expect(animateMock).not.toHaveBeenCalled();
      animateMock.mockClear();
      vi.unstubAllGlobals();
    }
  });
});

describe('rollCounter', () => {
  test('drives el.textContent via animateScalar (default 0.22 s LOG_EASE) and custom formatter', async () => {
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const raf = installFakeRaf();
    const el = new StubElement('span', 'cur-val');
    hud.append(el);

    const handle = rollCounter(el as unknown as HTMLElement, 10, 110, {
      format: (v) => `$${Math.round(v)}`,
    });

    expect(animateMock).toHaveBeenCalledTimes(1);
    expect(animateMock.mock.calls[0]?.[0]).toBe(10);
    expect(animateMock.mock.calls[0]?.[1]).toBe(110);
    expect(animateMock.mock.calls[0]?.[2]).toMatchObject({
      duration: 0.22,
      ease: LOG_EASE,
    });

    const seen: string[] = [];
    for (let step = 0; step <= 20; step++) {
      await raf.flushFrame(20);
      if (el.textContent) seen.push(el.textContent);
      if (el.textContent === '$110') break;
    }

    expect(seen.length).toBeGreaterThan(1);
    expect(el.textContent).toBe('$110');
    handle.stop();
  });

  test('cancels any prior active roll on the same element via WeakMap without affecting other elements', () => {
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    installFakeRaf();
    const elA = new StubElement('span', 'cur-val');
    const elB = new StubElement('span', 'cur-val');
    hud.append(elA, elB);

    const capturedCallbacks: Array<(value: number) => void> = [];
    const stopA1 = vi.fn();
    const stopA2 = vi.fn();
    const stopB1 = vi.fn();

    animateMock.mockImplementation((_from, _to, options) => {
      const cb = (options as { onUpdate?: (v: number) => void } | undefined)?.onUpdate;
      if (cb) capturedCallbacks.push(cb);
      const index = capturedCallbacks.length;
      return {
        stop: index === 1 ? stopA1 : index === 2 ? stopB1 : stopA2,
      } as never;
    });

    rollCounter(elA as unknown as HTMLElement, 0, 100);
    rollCounter(elB as unknown as HTMLElement, 0, 50);

    // Mid-flight update on both elements works independently.
    capturedCallbacks[0]?.(40);
    capturedCallbacks[1]?.(25);
    expect(elA.textContent).toBe('40');
    expect(elB.textContent).toBe('25');

    // Rolling elA again must cancel roll A1 while leaving elB untouched.
    rollCounter(elA as unknown as HTMLElement, 40, 200, { durationS: 0.16 });
    expect(stopA1).toHaveBeenCalledTimes(1);
    expect(stopB1).not.toHaveBeenCalled();

    // Even if an old callback were invoked after stop, it cannot overwrite elA.
    capturedCallbacks[2]?.(120);
    expect(elA.textContent).toBe('120');
    capturedCallbacks[0]?.(99);
    expect(elA.textContent).toBe('120');

    capturedCallbacks[1]?.(50);
    expect(elB.textContent).toBe('50');
  });

  test('calling stop() on the returned handle stops the underlying scalar animation', () => {
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const el = new StubElement('span', 'bar-num');
    hud.append(el);

    const stopFn = vi.fn();
    let onUpdate: ((v: number) => void) | undefined;
    animateMock.mockImplementationOnce((_from, _to, options) => {
      onUpdate = (options as { onUpdate?: (v: number) => void } | undefined)?.onUpdate;
      return { stop: stopFn } as never;
    });

    const handle = rollCounter(el as unknown as HTMLElement, 0, 100);
    onUpdate?.(55);
    expect(el.textContent).toBe('55');

    handle.stop();
    expect(stopFn).toHaveBeenCalledTimes(1);

    onUpdate?.(100);
    expect(el.textContent).toBe('55');
  });

  test('snaps immediately to format(to) and cancels prior roll when instant is true', () => {
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const el = new StubElement('span', 'cur-val');
    hud.append(el);

    const stopPrior = vi.fn();
    animateMock.mockReturnValueOnce({ stop: stopPrior } as never);

    rollCounter(el as unknown as HTMLElement, 0, 100);
    expect(animateMock).toHaveBeenCalledTimes(1);

    rollCounter(el as unknown as HTMLElement, 0, 250, {
      instant: true,
      format: (v) => `${Math.round(v)} SCR`,
    });

    expect(stopPrior).toHaveBeenCalledTimes(1);
    expect(animateMock).toHaveBeenCalledTimes(1);
    expect(el.textContent).toBe('250 SCR');
  });

  test('snaps immediately in ?test=1, OS reduced motion, .hud.reduced-motion, and no-op ranges', () => {
    for (const opts of [
      { search: '?test=1', prefersReducedMotion: false, hudReducedMotion: false },
      { search: '', prefersReducedMotion: true, hudReducedMotion: false },
      { search: '', prefersReducedMotion: false, hudReducedMotion: true },
    ]) {
      const { hud } = installDom(opts);
      const el = new StubElement('span', 'cur-val');
      hud.append(el);

      rollCounter(el as unknown as HTMLElement, 10, 99, {
        format: (v) => `${v} XP`,
      });

      expect(animateMock).not.toHaveBeenCalled();
      expect(el.textContent).toBe('99 XP');
      animateMock.mockClear();
      vi.unstubAllGlobals();
    }

    // Equal from/to or non-positive durationS snaps without animating even in normal mode.
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const el = new StubElement('span', 'cur-val');
    hud.append(el);

    rollCounter(el as unknown as HTMLElement, 42, 42);
    expect(el.textContent).toBe('42');
    rollCounter(el as unknown as HTMLElement, 10, 75, { durationS: 0 });
    expect(el.textContent).toBe('75');
    expect(animateMock).not.toHaveBeenCalled();
  });
});
