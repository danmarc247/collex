import { afterEach, describe, expect, test, vi } from 'vitest';
import type { HudIntents } from '../../../src/game/hud/state';
import { createUi, DENIAL_FEEDBACK_MS, triggerDenialFeedback } from '../../../src/game/hud/ui';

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
  toString(): string {
    return [...this.set].join(' ');
  }
}

class StubElement {
  tagName: string;
  classList = new StubClassList();
  textContent = '';
  hidden = false;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();
  private listeners = new Map<string, Array<(e: unknown) => void>>();

  style = {
    getPropertyValue: (k: string) => this.styles.get(k) ?? '',
    setProperty: (k: string, v: string) => {
      this.styles.set(k, v);
    },
    removeProperty: (k: string) => {
      this.styles.delete(k);
    },
  };

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  set className(value: string) {
    this.attrs.set('class', value);
    this.classList = new StubClassList();
    for (const cls of value.split(/\s+/).filter(Boolean)) this.classList.toggle(cls, true);
  }

  get className(): string {
    return this.classList.toString();
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name === 'hidden') this.hidden = true;
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
    if (name === 'hidden') this.hidden = false;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') {
        this.textContent += n;
      } else {
        n.parentElement = this;
        this.children.push(n);
      }
    }
  }

  closest(selector: string): StubElement | null {
    const requiredClasses = selector.split('.').filter(Boolean);
    let cur: StubElement | null = this;
    while (cur) {
      if (requiredClasses.length > 0 && requiredClasses.every((c) => cur?.classList.contains(c))) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  }

  addEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  click(): void {
    for (const fn of this.listeners.get('click') ?? []) {
      fn({ type: 'click', target: this, currentTarget: this });
    }
  }

  dispatchHover(): void {
    for (const fn of this.listeners.get('mouseenter') ?? []) {
      fn({ type: 'mouseenter', target: this, currentTarget: this });
    }
  }
}

interface DomTestEnv {
  hudRoot: StubElement;
  rafSpy: ReturnType<typeof vi.fn>;
  flushRaf: (timestampMs: number) => void;
}

function installDom(opts: { search?: string; prefersReducedMotion?: boolean } = {}): DomTestEnv {
  const body = new StubElement('body');
  const hudRoot = new StubElement('div');
  hudRoot.className = 'hud';
  body.append(hudRoot);

  const doc = {
    body,
    createElement: (tag: string) => new StubElement(tag),
    querySelector: (selector: string) => {
      if (selector === '.hud.reduced-motion' && hudRoot.classList.contains('reduced-motion')) {
        return hudRoot;
      }
      return null;
    },
  };

  let nextRafId = 1;
  const rafCallbacks = new Map<number, (ts: number) => void>();
  const rafSpy = vi.fn((cb: (ts: number) => void) => {
    const id = nextRafId++;
    rafCallbacks.set(id, cb);
    return id;
  });
  const cancelRafSpy = vi.fn((id: number) => {
    rafCallbacks.delete(id);
  });

  const win = {
    location: { search: opts.search ?? '' },
    matchMedia: (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' ? Boolean(opts.prefersReducedMotion) : false,
    }),
  };

  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', win);
  vi.stubGlobal('requestAnimationFrame', rafSpy);
  vi.stubGlobal('cancelAnimationFrame', cancelRafSpy);

  return {
    hudRoot,
    rafSpy,
    flushRaf(timestampMs: number) {
      const pending = [...rafCallbacks.entries()];
      rafCallbacks.clear();
      for (const [, cb] of pending) cb(timestampMs);
    },
  };
}

function makeIntents() {
  const sounds: string[] = [];
  const intents = {
    command: vi.fn(),
    flow: vi.fn(),
    setting: vi.fn(),
    saveSettings: vi.fn(),
    storyChoice: vi.fn(),
    uiSound: (sound: string) => {
      sounds.push(sound);
    },
  } as unknown as HudIntents;
  return { intents, sounds };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ui.ts denial feedback', () => {
  test('enabled button calls onClick and sound without setting denial attributes', () => {
    vi.useFakeTimers();
    const env = installDom();
    const { intents, sounds } = makeIntents();
    const ui = createUi(intents);
    const onClick = vi.fn();

    const btn = ui.button('BUY', onClick, { sound: 'equip', key: 'buy-1', testid: 'buy-btn' });
    env.hudRoot.append(btn as unknown as StubElement);

    const stubBtn = btn as unknown as StubElement;
    stubBtn.dispatchHover();
    stubBtn.click();
    ui.sound('open');

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(sounds).toEqual(['hover', 'equip', 'open']);
    expect(btn.getAttribute('aria-disabled')).toBeNull();
    expect(btn.getAttribute('data-denied')).toBeNull();
    expect(btn.classList.contains('is-denied')).toBe(false);
    expect(stubBtn.style.getPropertyValue('transform')).toBe('');
    expect(env.rafSpy).not.toHaveBeenCalled();
  });

  test('aria-disabled button plays deny sound, sets data-denied + .is-denied + shake, and clears after 180ms', () => {
    vi.useFakeTimers();
    const env = installDom();
    const { intents, sounds } = makeIntents();
    const ui = createUi(intents);
    const onClick = vi.fn();

    const btn = ui.button('CRAFT', onClick, { disabled: true, testid: 'craft-btn' });
    const stubBtn = btn as unknown as StubElement;
    env.hudRoot.append(stubBtn);

    stubBtn.click();

    expect(onClick).not.toHaveBeenCalled();
    expect(sounds).toEqual(['deny']);
    expect(btn.getAttribute('aria-disabled')).toBe('true');
    expect(btn.getAttribute('data-denied')).toBe('true');
    expect(btn.classList.contains('is-denied')).toBe(true);
    expect(stubBtn.style.getPropertyValue('transform')).toMatch(/^translate3d\(-?\d+\.\d{2}px, 0, 0\)$/);
    expect(env.rafSpy).toHaveBeenCalledTimes(1);

    // Step animation frames before 180ms; visual denial attributes stay active until 180ms.
    env.flushRaf(16);
    expect(stubBtn.style.getPropertyValue('transform')).toMatch(/^translate3d\(-?\d+\.\d{2}px, 0, 0\)$/);

    vi.advanceTimersByTime(DENIAL_FEEDBACK_MS - 1);
    expect(btn.getAttribute('data-denied')).toBe('true');
    expect(btn.classList.contains('is-denied')).toBe(true);

    vi.advanceTimersByTime(1);
    expect(btn.getAttribute('data-denied')).toBeNull();
    expect(btn.classList.contains('is-denied')).toBe(false);
    expect(stubBtn.style.getPropertyValue('transform')).toBe('');
  });

  test('rapid repeated clicks reset the 180ms clear timer cleanly', () => {
    vi.useFakeTimers();
    const env = installDom();
    const { intents, sounds } = makeIntents();
    const ui = createUi(intents);
    const onClick = vi.fn();

    const btn = ui.button('PULL', onClick, { disabled: true });
    const stubBtn = btn as unknown as StubElement;
    env.hudRoot.append(stubBtn);

    stubBtn.click();
    vi.advanceTimersByTime(100);
    expect(btn.getAttribute('data-denied')).toBe('true');

    // Second click at t=100ms restarts the 180ms window (expires at t=280ms).
    stubBtn.click();
    expect(sounds).toEqual(['deny', 'deny']);

    vi.advanceTimersByTime(90); // t=190ms (past initial 180ms, still within 2nd click window)
    expect(btn.getAttribute('data-denied')).toBe('true');
    expect(btn.classList.contains('is-denied')).toBe(true);

    vi.advanceTimersByTime(90); // t=280ms
    expect(btn.getAttribute('data-denied')).toBeNull();
    expect(btn.classList.contains('is-denied')).toBe(false);
    expect(stubBtn.style.getPropertyValue('transform')).toBe('');
  });

  test('respects dynamic aria-disabled attribute mutations after button creation', () => {
    vi.useFakeTimers();
    const env = installDom();
    const { intents, sounds } = makeIntents();
    const ui = createUi(intents);
    const onClick = vi.fn();

    const btn = ui.button('EQUIP', onClick);
    const stubBtn = btn as unknown as StubElement;
    env.hudRoot.append(stubBtn);

    btn.setAttribute('aria-disabled', 'true');
    stubBtn.click();
    expect(onClick).not.toHaveBeenCalled();
    expect(sounds).toEqual(['deny']);
    expect(btn.getAttribute('data-denied')).toBe('true');
    expect(btn.classList.contains('is-denied')).toBe(true);

    vi.advanceTimersByTime(DENIAL_FEEDBACK_MS);
    expect(btn.getAttribute('data-denied')).toBeNull();
    expect(btn.classList.contains('is-denied')).toBe(false);

    // Enabling dynamically allows normal click execution.
    btn.setAttribute('aria-disabled', 'false');
    stubBtn.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(sounds).toEqual(['deny', 'click']);
    expect(btn.getAttribute('data-denied')).toBeNull();
  });

  test('reduced motion (?test=1, prefers-reduced-motion, .hud.reduced-motion) skips shake animation while still setting/clearing data-denied', () => {
    vi.useFakeTimers();

    for (const scenario of [
      { label: '?test=1', search: '?test=1', prefersReducedMotion: false, hudClass: false },
      { label: 'prefers-reduced-motion', search: '', prefersReducedMotion: true, hudClass: false },
      { label: '.hud.reduced-motion', search: '', prefersReducedMotion: false, hudClass: true },
    ]) {
      const env = installDom({
        search: scenario.search,
        prefersReducedMotion: scenario.prefersReducedMotion,
      });
      if (scenario.hudClass) env.hudRoot.classList.toggle('reduced-motion', true);

      const { intents, sounds } = makeIntents();
      const ui = createUi(intents);
      const onClick = vi.fn();

      const btn = ui.button(`LOCKED (${scenario.label})`, onClick, { disabled: true });
      const stubBtn = btn as unknown as StubElement;
      env.hudRoot.append(stubBtn);

      stubBtn.click();

      expect(onClick).not.toHaveBeenCalled();
      expect(sounds).toEqual(['deny']);
      expect(btn.getAttribute('data-denied')).toBe('true');
      expect(btn.classList.contains('is-denied')).toBe(true);
      expect(env.rafSpy).not.toHaveBeenCalled();
      expect(stubBtn.style.getPropertyValue('transform')).toBe('');

      vi.advanceTimersByTime(DENIAL_FEEDBACK_MS);
      expect(btn.getAttribute('data-denied')).toBeNull();
      expect(btn.classList.contains('is-denied')).toBe(false);
      expect(stubBtn.style.getPropertyValue('transform')).toBe('');
    }
  });

  test('triggerDenialFeedback works in headless/Node environments without window', () => {
    vi.useFakeTimers();
    const el = new StubElement('button') as unknown as HTMLElement;

    triggerDenialFeedback(el);
    expect(el.getAttribute('data-denied')).toBe('true');
    expect(el.classList.contains('is-denied')).toBe(true);

    vi.advanceTimersByTime(DENIAL_FEEDBACK_MS);
    expect(el.getAttribute('data-denied')).toBeNull();
    expect(el.classList.contains('is-denied')).toBe(false);
  });
});
