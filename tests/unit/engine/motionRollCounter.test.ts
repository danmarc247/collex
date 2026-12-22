import gsap from 'gsap';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  animatePanelIn,
  animateScalar,
  cancelPanelMotion,
  LOG_EASE,
  panelMotionStarted,
  rollCounter,
} from '../../../src/engine/motion';
import { createHudStore } from '../../../src/game/hud';
import { createSim, destroySim } from '../../../src/sim/create';
import { toSave } from '../../../src/sim/save';

vi.mock('gsap', () => ({
  default: {
    fromTo: vi.fn(),
    to: vi.fn(),
  },
}));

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

const fromToMock = vi.mocked(gsap.fromTo);
const toMock = vi.mocked(gsap.to);

afterEach(() => {
  fromToMock.mockReset();
  toMock.mockReset();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('motion.ts exports & animatePanelIn (GSAP-backed)', () => {
  test('preserves existing exports and tunes animatePanelIn to 180 ms expo.out with rapid cancellation', () => {
    expect(LOG_EASE).toEqual([0.16, 1, 0.3, 1]);
    expect(typeof panelMotionStarted).toBe('function');
    expect(typeof cancelPanelMotion).toBe('function');
    expect(typeof animatePanelIn).toBe('function');
    expect(typeof animateScalar).toBe('function');
    expect(typeof rollCounter).toBe('function');

    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const panel = new StubElement('div', 'dlg-body');
    hud.append(panel);

    const killFirst = vi.fn();
    const killSecond = vi.fn();
    fromToMock
      .mockReturnValueOnce({ kill: killFirst } as never)
      .mockReturnValueOnce({ kill: killSecond } as never);

    const before = panelMotionStarted();
    animatePanelIn(panel as unknown as HTMLElement);
    expect(panelMotionStarted()).toBe(before + 1);
    expect(fromToMock).toHaveBeenCalledTimes(1);
    expect(fromToMock.mock.calls[0]?.[0]).toBe(panel);
    expect(fromToMock.mock.calls[0]?.[2]).toMatchObject({ duration: 0.18, ease: 'expo.out' });

    // Re-opening rapidly kills the prior entrance before starting the next.
    animatePanelIn(panel as unknown as HTMLElement);
    expect(killFirst).toHaveBeenCalledTimes(1);
    expect(panelMotionStarted()).toBe(before + 2);
    expect(fromToMock).toHaveBeenCalledTimes(2);

    cancelPanelMotion(panel as unknown as HTMLElement);
    expect(killSecond).toHaveBeenCalledTimes(1);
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
      expect(fromToMock).not.toHaveBeenCalled();
      fromToMock.mockReset();
      vi.unstubAllGlobals();
    }
  });
});

describe('rollCounter (GSAP-backed)', () => {
  test('drives el.textContent via animateScalar (default 0.22 s expo.out) and custom formatter', () => {
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const el = new StubElement('span', 'cur-val');
    hud.append(el);

    const killFn = vi.fn();
    let capturedProxy: { value: number } | undefined;
    let onUpdate: (() => void) | undefined;
    let onComplete: (() => void) | undefined;
    toMock.mockImplementationOnce((target, vars) => {
      capturedProxy = target as { value: number };
      onUpdate = (vars as { onUpdate?: () => void }).onUpdate;
      onComplete = (vars as { onComplete?: () => void }).onComplete;
      return { kill: killFn } as never;
    });

    const sim = createSim({ seed: 7, scene: 'hub' });
    const store = createHudStore();
    store.setState({ currencies: { ...store.getState().currencies, scrip: 110 } });
    const snapshot = structuredClone(store.getState());
    const saved = toSave(sim);
    const handle = rollCounter(el as unknown as HTMLElement, 10, store.getState().currencies.scrip, {
      format: (v) => `$${Math.round(v)}`,
    });

    expect(toMock).toHaveBeenCalledTimes(1);
    expect(capturedProxy?.value).toBe(10);
    expect(toMock.mock.calls[0]?.[1]).toMatchObject({
      value: 110,
      duration: 0.22,
      ease: 'expo.out',
    });

    if (capturedProxy) capturedProxy.value = 60;
    onUpdate?.();
    expect(el.textContent).toBe('$60');
    expect(store.getState()).toEqual(snapshot);
    expect(toSave(sim)).toEqual(saved);

    if (capturedProxy) capturedProxy.value = 110;
    onComplete?.();
    expect(el.textContent).toBe('$110');
    expect(store.getState()).toEqual(snapshot);
    expect(toSave(sim)).toEqual(saved);
    destroySim(sim);
    handle.stop();
  });

  test('cancels any prior active roll on the same element via WeakMap without affecting other elements', () => {
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const elA = new StubElement('span', 'cur-val');
    const elB = new StubElement('span', 'cur-val');
    hud.append(elA, elB);

    const captured: Array<{ proxy: { value: number }; onUpdate: () => void }> = [];
    const killA1 = vi.fn();
    const killA2 = vi.fn();
    const killB1 = vi.fn();

    toMock.mockImplementation((target, vars) => {
      const proxy = target as { value: number };
      const onUpdate = (vars as { onUpdate?: () => void }).onUpdate ?? (() => {});
      captured.push({ proxy, onUpdate });
      const index = captured.length;
      return {
        kill: index === 1 ? killA1 : index === 2 ? killB1 : killA2,
      } as never;
    });

    rollCounter(elA as unknown as HTMLElement, 0, 100);
    rollCounter(elB as unknown as HTMLElement, 0, 50);

    // Mid-flight update on both elements works independently.
    if (captured[0]) {
      captured[0].proxy.value = 40;
      captured[0].onUpdate();
    }
    if (captured[1]) {
      captured[1].proxy.value = 25;
      captured[1].onUpdate();
    }
    expect(elA.textContent).toBe('40');
    expect(elB.textContent).toBe('25');

    // Rolling elA again must kill roll A1 while leaving elB untouched.
    rollCounter(elA as unknown as HTMLElement, 40, 200, { durationS: 0.16 });
    expect(killA1).toHaveBeenCalledTimes(1);
    expect(killB1).not.toHaveBeenCalled();

    // Even if an old callback were invoked after stop, it cannot overwrite elA.
    if (captured[2]) {
      captured[2].proxy.value = 120;
      captured[2].onUpdate();
    }
    expect(elA.textContent).toBe('120');
    if (captured[0]) {
      captured[0].proxy.value = 99;
      captured[0].onUpdate();
    }
    expect(elA.textContent).toBe('120');

    if (captured[1]) {
      captured[1].proxy.value = 50;
      captured[1].onUpdate();
    }
    expect(elB.textContent).toBe('50');
  });

  test('calling stop() on the returned handle kills the underlying GSAP tween', () => {
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const el = new StubElement('span', 'bar-num');
    hud.append(el);

    const killFn = vi.fn();
    let proxy: { value: number } | undefined;
    let onUpdate: (() => void) | undefined;
    toMock.mockImplementationOnce((target, vars) => {
      proxy = target as { value: number };
      onUpdate = (vars as { onUpdate?: () => void }).onUpdate;
      return { kill: killFn } as never;
    });

    const handle = rollCounter(el as unknown as HTMLElement, 0, 100);
    if (proxy) proxy.value = 55;
    onUpdate?.();
    expect(el.textContent).toBe('55');

    handle.stop();
    expect(killFn).toHaveBeenCalledTimes(1);

    if (proxy) proxy.value = 100;
    onUpdate?.();
    expect(el.textContent).toBe('55');
  });

  test('snaps immediately to format(to) and cancels prior roll when instant is true', () => {
    const { hud } = installDom({ search: '', prefersReducedMotion: false });
    const el = new StubElement('span', 'cur-val');
    hud.append(el);

    const killPrior = vi.fn();
    toMock.mockReturnValueOnce({ kill: killPrior } as never);

    rollCounter(el as unknown as HTMLElement, 0, 100);
    expect(toMock).toHaveBeenCalledTimes(1);

    rollCounter(el as unknown as HTMLElement, 0, 250, {
      instant: true,
      format: (v) => `${Math.round(v)} SCR`,
    });

    expect(killPrior).toHaveBeenCalledTimes(1);
    expect(toMock).toHaveBeenCalledTimes(1);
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

      expect(toMock).not.toHaveBeenCalled();
      expect(el.textContent).toBe('99 XP');
      toMock.mockReset();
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
    expect(toMock).not.toHaveBeenCalled();
  });
});
