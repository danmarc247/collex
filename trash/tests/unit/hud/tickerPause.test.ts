import { afterEach, describe, expect, test, vi } from 'vitest';
import { createTicker, type Ticker } from '../../../src/game/hud/character/ticker';
import { createXpRing } from '../../../src/game/hud/character/xpRing';

interface StubDomEnv {
  root: HTMLElement;
  setHidden(hidden: boolean): void;
  flushFrame(now: number): void;
  pendingCount(): number;
  cancelSpy: ReturnType<typeof vi.fn>;
  rafSpy: ReturnType<typeof vi.fn>;
}

class StubClassList {
  private readonly classes = new Set<string>();
  onMutate?: () => void;

  add(...tokens: string[]): void {
    for (const token of tokens) {
      if (!token) continue;
      this.classes.add(token);
      this.onMutate?.();
    }
  }

  remove(...tokens: string[]): void {
    for (const token of tokens) {
      if (!token) continue;
      this.classes.delete(token);
      this.onMutate?.();
    }
  }

  toggle(token: string, force?: boolean): boolean {
    const next = force ?? !this.classes.has(token);
    if (next) {
      this.classes.add(token);
    } else {
      this.classes.delete(token);
    }
    this.onMutate?.();
    return next;
  }

  contains(token: string): boolean {
    return this.classes.has(token);
  }
}

class StubSvgElement {
  readonly tagName: string;
  readonly namespaceURI: string;
  readonly ownerDocument: unknown;
  readonly attributes = new Map<string, string>();
  readonly children: StubSvgElement[] = [];
  readonly classList = new StubClassList();
  readonly dataset: Record<string, string>;
  parentNode: StubSvgElement | null = null;
  private text = '';
  onWrite?: (op: string) => void;

  constructor(tag: string, namespaceURI: string, ownerDocument: unknown, onWrite?: (op: string) => void) {
    this.tagName = tag;
    this.namespaceURI = namespaceURI;
    this.ownerDocument = ownerDocument;
    this.onWrite = onWrite;
    this.classList.onMutate = () => this.onWrite?.('classList');
    const backing: Record<string, string> = {};
    this.dataset = new Proxy(backing, {
      set: (target, prop, value) => {
        this.onWrite?.(`dataset:${String(prop)}`);
        target[String(prop)] = String(value);
        return true;
      },
    });
  }

  get textContent(): string {
    return this.text;
  }

  set textContent(value: string) {
    this.onWrite?.('textContent');
    this.text = value;
  }

  setAttribute(name: string, value: string): void {
    this.onWrite?.(`attr:${name}`);
    const str = String(value);
    this.attributes.set(name, str);
    if (name === 'class') {
      for (const c of str.split(/\s+/).filter(Boolean)) {
        this.classList.add(c);
      }
    }
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  removeAttribute(name: string): void {
    this.onWrite?.(`removeAttr:${name}`);
    this.attributes.delete(name);
  }

  appendChild(child: StubSvgElement): StubSvgElement {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  insertBefore(child: StubSvgElement, _ref: StubSvgElement | null): StubSvgElement {
    return this.appendChild(child);
  }

  querySelectorAll(selector: string): StubSvgElement[] {
    const out: StubSvgElement[] = [];
    const visit = (node: StubSvgElement) => {
      for (const child of node.children) {
        if (child.tagName === selector) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }

  closest(_selector: string): null {
    return null;
  }
}

function installStubEnv(initialHidden = false): StubDomEnv {
  let hidden = initialHidden;
  const listeners = new Map<string, Array<() => void>>();
  let nextRafId = 1;
  const rafQueue = new Map<number, (now: number) => void>();

  const rafSpy = vi.fn((cb: (now: number) => void) => {
    const id = nextRafId++;
    rafQueue.set(id, cb);
    return id;
  });
  const cancelSpy = vi.fn((id: number) => {
    rafQueue.delete(id);
  });

  const doc = {
    get hidden() {
      return hidden;
    },
    get visibilityState() {
      return hidden ? 'hidden' : 'visible';
    },
    addEventListener(type: string, fn: () => void) {
      const list = listeners.get(type) ?? [];
      list.push(fn);
      listeners.set(type, list);
    },
    removeEventListener(type: string, fn: () => void) {
      const list = listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    },
    querySelector: () => null,
    createElementNS: (ns: string, tag: string) => new StubSvgElement(tag, ns, doc),
  };

  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', {
    location: { search: '' },
    matchMedia: () => ({ matches: false }),
  });
  vi.stubGlobal('requestAnimationFrame', rafSpy);
  vi.stubGlobal('cancelAnimationFrame', cancelSpy);

  const root = {
    dataset: {} as Record<string, string>,
    closest: () => null,
  } as unknown as HTMLElement;

  return {
    root,
    setHidden(next: boolean) {
      hidden = next;
      for (const fn of listeners.get('visibilitychange') ?? []) fn();
    },
    flushFrame(now: number) {
      const entries = [...rafQueue.entries()];
      rafQueue.clear();
      for (const [, cb] of entries) cb(now);
    },
    pendingCount: () => rafQueue.size,
    cancelSpy,
    rafSpy,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('createTicker pause and visibilitychange lifecycle', () => {
  test('pauses active jobs on document visibilitychange hidden and resumes cleanly when visible', () => {
    const env = installStubEnv(false);
    const ticker = createTicker(env.root);
    ticker.setOpen(true);

    const applied: number[] = [];
    ticker.run(
      'xp',
      (t) => t,
      (v) => applied.push(v),
      400,
    );

    expect(ticker.pending()).toBe(true);
    expect(env.root.dataset.csAnim).toBe('1');
    expect(env.pendingCount()).toBe(1);

    // Frame 1 starts the job at t=0, Frame 2 advances 100ms (25% linear before easing).
    env.flushFrame(100);
    env.flushFrame(200);
    expect(applied).toHaveLength(2);
    expect(applied[0]).toBe(0);
    const pausedValue = applied[1] ?? -1;
    expect(pausedValue).toBeGreaterThan(0);
    expect(pausedValue).toBeLessThan(1);

    // Tab goes hidden: RAF must be cancelled without settling the job to 1.
    env.setHidden(true);
    expect(ticker.pending()).toBe(false);
    expect(env.root.dataset.csAnim).toBe('0');
    expect(env.pendingCount()).toBe(0);
    expect(env.cancelSpy).toHaveBeenCalledTimes(1);
    expect(applied).toHaveLength(2);

    // Tab becomes visible again much later (e.g. +5000ms): resumes without jumping to completion.
    env.setHidden(false);
    expect(ticker.pending()).toBe(true);
    expect(env.root.dataset.csAnim).toBe('1');
    expect(env.pendingCount()).toBe(1);

    env.flushFrame(5200);
    expect(applied).toHaveLength(3);
    expect(applied[2]).toBeCloseTo(pausedValue, 6);

    // Remaining 300ms finishes the 400ms tween smoothly.
    env.flushFrame(5500);
    expect(applied[3]).toBe(1);
    expect(ticker.pending()).toBe(false);
    expect(env.root.dataset.csAnim).toBe('0');
  });

  test('setPaused suspends RAF on tab switch and queues new jobs until unpaused', () => {
    const env = installStubEnv(false);
    const ticker = createTicker(env.root);
    ticker.setOpen(true);

    const a: number[] = [];
    const b: number[] = [];
    ticker.run(
      'a',
      (t) => t,
      (v) => a.push(v),
      200,
    );
    env.flushFrame(100);
    env.flushFrame(200); // 100ms / 200ms elapsed
    expect(ticker.pending()).toBe(true);

    ticker.setPaused(true);
    expect(ticker.pending()).toBe(false);
    expect(env.pendingCount()).toBe(0);

    // Queueing a new job while paused does not schedule RAF until unpaused.
    ticker.run(
      'b',
      (t) => t,
      (v) => b.push(v),
      200,
    );
    expect(ticker.pending()).toBe(false);
    expect(env.pendingCount()).toBe(0);
    expect(b).toHaveLength(0);

    // Visibility toggle while manually paused must remain paused.
    env.setHidden(true);
    env.setHidden(false);
    expect(ticker.pending()).toBe(false);

    // Resuming runs both jobs from their respective elapsed offsets.
    ticker.setPaused(false);
    expect(ticker.pending()).toBe(true);
    expect(env.pendingCount()).toBe(1);

    env.flushFrame(1000);
    expect(a.at(-1)).toBeGreaterThan(0);
    expect(a.at(-1)).toBeLessThan(1);
    expect(b.at(-1)).toBe(0);

    env.flushFrame(1100);
    expect(a.at(-1)).toBe(1);
    expect(b.at(-1)).toBeGreaterThan(0);
    expect(b.at(-1)).toBeLessThan(1);
    expect(ticker.pending()).toBe(true);

    env.flushFrame(1200);
    expect(b.at(-1)).toBe(1);
    expect(ticker.pending()).toBe(false);
  });

  test('does not schedule RAF when document is already hidden on creation', () => {
    const env = installStubEnv(true);
    const ticker = createTicker(env.root);
    ticker.setOpen(true);

    const applied: number[] = [];
    ticker.run(
      'k',
      (t) => t,
      (v) => applied.push(v),
      300,
    );
    expect(ticker.pending()).toBe(false);
    expect(env.rafSpy).not.toHaveBeenCalled();

    env.setHidden(false);
    expect(ticker.pending()).toBe(true);
    expect(env.rafSpy).toHaveBeenCalledTimes(1);
  });

  test('setOpen(false) settles paused jobs immediately at their end state', () => {
    const env = installStubEnv(false);
    const ticker = createTicker(env.root);
    ticker.setOpen(true);

    const applied: number[] = [];
    ticker.run(
      'k',
      (t) => t * 10,
      (v) => applied.push(v),
      300,
    );
    env.flushFrame(10);
    ticker.setPaused(true);
    expect(applied).toEqual([0]);

    ticker.setOpen(false);
    expect(applied).toEqual([0, 10]);
    expect(ticker.pending()).toBe(false);
  });
});

describe('createXpRing signature memoization', () => {
  test('skips all DOM/SVG writes and ticker runs when (level, xp, xpNext) is unchanged', () => {
    const writes: string[] = [];
    const doc = {
      hidden: false,
      visibilityState: 'visible',
      createElementNS: (ns: string, tag: string) =>
        new StubSvgElement(tag, ns, doc, (op) => writes.push(`${tag}:${op}`)),
    };
    vi.stubGlobal('document', doc);

    const runSpy = vi.fn();
    const ticker: Ticker = {
      run: runSpy,
      setOpen: vi.fn(),
      setPaused: vi.fn(),
      pending: () => false,
    };

    const ring = createXpRing(ticker);

    // Initial render writes text + initial arc/ticks.
    writes.length = 0;
    ring.update(3, 40, 100);
    expect(writes.length).toBeGreaterThan(0);
    expect(runSpy).not.toHaveBeenCalled();

    // Redundant identical calls perform zero DOM/SVG writes and zero ticker runs.
    writes.length = 0;
    for (let i = 0; i < 60; i++) {
      ring.update(3, 40, 100);
    }
    expect(writes).toEqual([]);
    expect(runSpy).not.toHaveBeenCalled();

    // Changed XP triggers text updates and a ticker tween.
    ring.update(3, 65, 100);
    expect(writes.length).toBeGreaterThan(0);
    expect(runSpy).toHaveBeenCalledTimes(1);

    // Subsequent identical calls for the new signature perform zero writes.
    writes.length = 0;
    ring.update(3, 65, 100);
    ring.update(3, 65, 100);
    expect(writes).toEqual([]);
    expect(runSpy).toHaveBeenCalledTimes(1);

    // Reverting to an earlier signature still updates because the last signature changed.
    ring.update(3, 40, 100);
    expect(writes.length).toBeGreaterThan(0);
    expect(runSpy).toHaveBeenCalledTimes(2);
  });
});
