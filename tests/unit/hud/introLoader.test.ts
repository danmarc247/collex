import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { getOutpostBootLines } from '../../../src/game/hud/bootLines';
import { createTitle } from '../../../src/game/hud/menus/title';
import type { HudIntents } from '../../../src/game/hud/state';
import { createUi } from '../../../src/game/hud/ui';
import { startIntroLoader } from '../../../src/game/overlays/introLoader';

const BANNED_TERMS =
  /\b(director|understudy|greenroom|soundstage|stage|film|movie|cinema|auditorium|curtain|encore|marquee|spotlight|rehearsal|performer|audience|script|take|cut|act|scene|drama|theat(?:er|re)|gaffer|neon|arcade)\b/i;

class StubClassList {
  private set = new Set<string>();
  constructor(private readonly onSync: (cls: string) => void) {}

  syncFromString(cls: string): void {
    this.set = new Set(cls.split(/\s+/).filter(Boolean));
  }

  add(...tokens: string[]): void {
    for (const t of tokens) if (t) this.set.add(t);
    this.onSync(this.toString());
  }

  remove(...tokens: string[]): void {
    for (const t of tokens) this.set.delete(t);
    this.onSync(this.toString());
  }

  toggle(token: string, force?: boolean): boolean {
    const next = force ?? !this.set.has(token);
    if (next) this.set.add(token);
    else this.set.delete(token);
    this.onSync(this.toString());
    return next;
  }

  contains(token: string): boolean {
    return this.set.has(token);
  }

  toString(): string {
    return Array.from(this.set).join(' ');
  }
}

interface StubDoc {
  activeElement: StubElement | null;
  body: StubElement;
  createElementNS(ns: string, tag: string): StubElement;
  createElement(tag: string): StubElement;
  querySelector(sel: string): StubElement | null;
  querySelectorAll(sel: string): StubElement[];
}

class StubElement {
  readonly tagName: string;
  readonly children: StubElement[] = [];
  readonly attrs = new Map<string, string>();
  readonly dataset: Record<string, string> = {};
  readonly style: Record<string, string> & {
    setProperty: (p: string, v: string) => void;
    getPropertyValue: (p: string) => string;
    removeProperty: (p: string) => void;
  };
  readonly classList: StubClassList;
  parentNode: StubElement | null = null;
  hidden = false;
  disabled = false;
  width = 0;
  height = 0;
  tabIndex = -1;
  private _className = '';
  private _text = '';
  private _innerHTML = '';
  private listeners = new Map<string, Set<(e: unknown) => void>>();

  constructor(
    tag: string,
    private readonly doc: StubDoc,
  ) {
    this.tagName = tag.toUpperCase();
    const styleStore: Record<string, string> = {};
    this.style = Object.assign(styleStore, {
      setProperty: (p: string, v: string) => {
        styleStore[p] = v;
      },
      getPropertyValue: (p: string) => styleStore[p] ?? '',
      removeProperty: (p: string) => {
        delete styleStore[p];
      },
    });
    this.classList = new StubClassList((cls) => {
      this._className = cls;
    });
  }

  get className(): string {
    return this._className;
  }

  set className(v: string) {
    this._className = v;
    this.classList.syncFromString(v);
  }

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this.children.map((c) => c.textContent).join('');
  }

  set textContent(v: string) {
    this._text = v;
    this.children.length = 0;
  }

  get innerHTML(): string {
    return this._innerHTML;
  }

  set innerHTML(v: string) {
    this._innerHTML = v;
  }

  get isConnected(): boolean {
    let cur: StubElement | null = this;
    while (cur) {
      if (cur === this.doc.body) return true;
      cur = cur.parentNode;
    }
    return false;
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name === 'class') this.className = value;
    if (name === 'hidden') this.hidden = true;
    if (name.startsWith('data-')) {
      const camel = name.slice(5).replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
      this.dataset[camel] = value;
    }
  }

  getAttribute(name: string): string | null {
    if (name === 'class') return this._className || null;
    return this.attrs.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }

  getAttributeNames(): string[] {
    return Array.from(this.attrs.keys());
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
    if (name === 'hidden') this.hidden = false;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const node of nodes) {
      if (typeof node === 'string') {
        const span = this.doc.createElement('span');
        span.textContent = node;
        this.append(span);
      } else {
        node.remove();
        node.parentNode = this;
        this.children.push(node);
      }
    }
  }

  replaceChildren(...nodes: (StubElement | string)[]): void {
    for (const c of this.children) c.parentNode = null;
    this.children.length = 0;
    this.append(...nodes);
  }

  remove(): void {
    if (!this.parentNode) return;
    const idx = this.parentNode.children.indexOf(this);
    if (idx >= 0) this.parentNode.children.splice(idx, 1);
    this.parentNode = null;
  }

  focus(): void {
    this.doc.activeElement = this;
  }

  addEventListener(type: string, fn: (e: unknown) => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn);
  }

  removeEventListener(type: string, fn: (e: unknown) => void): void {
    this.listeners.get(type)?.delete(fn);
  }

  dispatchEvent(evt: {
    type: string;
    key?: string;
    defaultPrevented?: boolean;
    preventDefault?: () => void;
  }): void {
    if (!evt.preventDefault) {
      evt.defaultPrevented = false;
      evt.preventDefault = () => {
        evt.defaultPrevented = true;
      };
    }
    for (const fn of this.listeners.get(evt.type) ?? []) fn(evt);
  }

  getContext(): null {
    return null;
  }

  closest(sel: string): StubElement | null {
    let cur: StubElement | null = this;
    while (cur) {
      if (matchesSimpleSelector(cur, sel)) return cur;
      cur = cur.parentNode;
    }
    return null;
  }

  querySelector(sel: string): StubElement | null {
    return this.querySelectorAll(sel)[0] ?? null;
  }

  querySelectorAll(sel: string): StubElement[] {
    const out: StubElement[] = [];
    const parts = sel
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const visit = (node: StubElement) => {
      for (const child of node.children) {
        if (parts.some((p) => matchesSelectorChain(child, p))) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function matchesSimpleSelector(el: StubElement, sel: string): boolean {
  if (sel === '[hidden]') return el.hidden;
  if (sel === '[href]') return el.hasAttribute('href');
  if (sel === '[tabindex]:not([tabindex="-1"])') {
    return el.hasAttribute('tabindex') && el.getAttribute('tabindex') !== '-1';
  }
  if (sel === 'button:not([disabled])') return el.tagName === 'BUTTON' && !el.disabled;
  if (sel === 'input:not([disabled])') return el.tagName === 'INPUT' && !el.disabled;
  if (sel === 'select:not([disabled])') return el.tagName === 'SELECT' && !el.disabled;
  const testidMatch = sel.match(/^\[data-testid=(?:"([^"]+)"|([^\]]+))\]$/);
  if (testidMatch) return el.getAttribute('data-testid') === (testidMatch[1] ?? testidMatch[2]);
  if (sel.startsWith('.')) {
    const classes = sel.slice(1).split('.');
    return classes.every((c) => el.classList.contains(c));
  }
  if (sel.startsWith('#')) return el.getAttribute('id') === sel.slice(1);
  if (sel === 'button') return el.tagName === 'BUTTON';
  return false;
}

function matchesSelectorChain(el: StubElement, chain: string): boolean {
  const tokens = chain.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
  const last = tokens[tokens.length - 1] ?? '';
  if (last.includes('>') || tokens.includes('>')) {
    const segments = chain.split(/\s*>\s*/);
    const tail = segments[segments.length - 1] ?? '';
    const head = segments[segments.length - 2] ?? '';
    return matchesSimpleSelector(el, tail) && !!el.parentNode && matchesSimpleSelector(el.parentNode, head);
  }
  if (!matchesSimpleSelector(el, last)) return false;
  if (tokens.length === 1) return true;
  let ancestor = el.parentNode;
  let idx = tokens.length - 2;
  while (ancestor && idx >= 0) {
    if (matchesSimpleSelector(ancestor, tokens[idx] ?? '')) idx--;
    ancestor = ancestor.parentNode;
  }
  return idx < 0;
}

function installDom(opts: { search?: string; reducedMotion?: boolean } = {}) {
  const windowListeners = new Map<string, Set<(...args: unknown[]) => void>>();
  let doc!: StubDoc;
  const body = new StubElement('body', {
    get activeElement() {
      return doc.activeElement;
    },
    set activeElement(v) {
      doc.activeElement = v;
    },
    get body() {
      return body;
    },
    createElementNS: (_ns: string, tag: string) => new StubElement(tag, doc),
    createElement: (tag: string) => new StubElement(tag, doc),
    querySelector: (sel: string) => body.querySelector(sel),
    querySelectorAll: (sel: string) => body.querySelectorAll(sel),
  });
  doc = {
    activeElement: body,
    body,
    createElementNS: (_ns: string, tag: string) => new StubElement(tag, doc),
    createElement: (tag: string) => new StubElement(tag, doc),
    querySelector: (sel: string) => body.querySelector(sel),
    querySelectorAll: (sel: string) => body.querySelectorAll(sel),
  };
  let nextRaf = 1;
  const activeRafs = new Set<number>();
  const raf = vi.fn((_draw: FrameRequestCallback) => {
    const id = nextRaf++;
    activeRafs.add(id);
    return id;
  });
  const caf = vi.fn((id: number) => {
    activeRafs.delete(id);
  });

  const win = {
    location: { search: opts.search ?? '' },
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    matchMedia: (query: string) => ({
      matches: Boolean(opts.reducedMotion) && query.includes('prefers-reduced-motion'),
    }),
    addEventListener: (type: string, fn: (...args: unknown[]) => void, options?: AddEventListenerOptions) => {
      if (options?.signal?.aborted) return;
      let set = windowListeners.get(type);
      if (!set) {
        set = new Set();
        windowListeners.set(type, set);
      }
      set.add(fn);
      options?.signal?.addEventListener('abort', () => set.delete(fn), { once: true });
    },
    removeEventListener: (type: string, fn: (...args: unknown[]) => void) => {
      windowListeners.get(type)?.delete(fn);
    },
  };

  vi.stubGlobal('HTMLElement', StubElement);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', win);
  vi.stubGlobal('requestAnimationFrame', raf);
  vi.stubGlobal('cancelAnimationFrame', caf);

  return { doc, body, raf, caf, activeRafs, windowListeners };
}

function makeIntents(): HudIntents {
  return {
    command: vi.fn(),
    flow: vi.fn(),
    openStation: vi.fn(),
    toggleInventory: vi.fn(),
    settings: vi.fn(),
    uiSound: vi.fn(),
    chooseStory: vi.fn(),
    debugAction: vi.fn(() => ''),
  };
}

describe('Intro Loader & Outpost-04 Title Telemetry', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  test('getOutpostBootLines returns deterministic Outpost-04 telemetry with zero banned terms', () => {
    const first = getOutpostBootLines('projection_sanctuary', 'build 42');
    const second = getOutpostBootLines('projection_sanctuary', 'build 42');
    expect(first).toEqual(second);
    expect(first.length).toBeGreaterThanOrEqual(5);
    expect(first.some((line) => line.includes('OUTPOST-04'))).toBe(true);
    expect(first.some((line) => line.includes('PROJECTION_SANCTUARY'))).toBe(true);

    for (const line of first) {
      expect(line).not.toMatch(BANNED_TERMS);
    }
  });

  test('?test=1 and prefers-reduced-motion immediately skip the intro loader without mounting DOM or rAF', () => {
    for (const env of [
      { search: '?test=1', reducedMotion: false },
      { search: '', reducedMotion: true },
    ]) {
      const { doc, body, raf } = installDom(env);
      const loader = startIntroLoader(true);

      expect(doc.querySelectorAll('.intro-loader')).toHaveLength(0);
      expect(body.classList.contains('intro-active')).toBe(false);
      expect(raf).not.toHaveBeenCalled();

      loader.setProgress(50, 'CALIBRATING');
      loader.finish();
      loader.dispose();
      expect(doc.querySelectorAll('.intro-loader')).toHaveLength(0);
      vi.unstubAllGlobals();
    }
  });

  // Scenario: Calm loader
  test('with Reduce flashing the loader draws no glitch, without it the pattern shakes', async () => {
    for (const reduce of [true, false]) {
      const { raf } = installDom();
      const moves: [number, number][] = [];
      const ctx = new Proxy({} as Record<string, unknown>, {
        get: (target, key) =>
          key === 'translate'
            ? (x: number, y: number) => moves.push([x, y])
            : (target[String(key)] ?? (() => {})),
      });
      const getContext = vi.spyOn(StubElement.prototype, 'getContext').mockReturnValue(ctx as never);
      const loader = startIntroLoader(true, undefined, Promise.resolve(reduce));
      await Promise.resolve();
      await Promise.resolve();
      const t0 = performance.now();
      for (let ms = 100; ms < 1200; ms += 50) raf.mock.calls.at(-1)?.[0](t0 + ms);
      loader.dispose();
      getContext.mockRestore();
      vi.unstubAllGlobals();

      // The first move of each picture goes to the middle, plus the shake of the glitch.
      const shaken = moves.filter(([x, y]) => x > 0 && (x !== 640 || y !== 360));
      expect(moves.length).toBeGreaterThan(20);
      expect(shaken.length > 0).toBe(!reduce);
    }
  });

  test('active loader mounts stark #000000 framing, Bodoni Moda COLLEX mark, boot lines, and tears down cleanly on dispose', () => {
    vi.useFakeTimers();
    const { doc, body, raf, caf, windowListeners } = installDom();
    const dismiss = vi.fn();
    const loader = startIntroLoader(true, dismiss);

    const root = doc.querySelector('.intro-loader');
    expect(root).not.toBeNull();
    expect(root?.style.background).toBe('#000000');
    expect(root?.style.boxShadow).toBe('none');
    expect(body.classList.contains('intro-active')).toBe(true);
    expect(raf).toHaveBeenCalled();
    expect(windowListeners.get('resize')?.size ?? 0).toBe(1);

    const logo = root?.querySelector('.logo');
    expect(logo?.textContent).toBe('COLLEX');
    expect(logo?.style.fontFamily).toContain('Bodoni Moda');

    const bootLog = root?.querySelector('[data-testid=intro-boot-log]');
    expect(bootLog).not.toBeNull();
    expect(bootLog?.style.fontFamily).toContain('IBM Plex Mono');
    expect(bootLog?.textContent).toContain('OUTPOST-04');
    expect(bootLog?.textContent).not.toMatch(BANNED_TERMS);

    loader.setProgress(65, 'CALIBRATING ARRAY');
    expect(root?.querySelector('.intro-loader-stage')?.textContent).toBe('CALIBRATING ARRAY');

    loader.finish();
    expect(root?.querySelector('.intro-loader-stage')?.textContent).toBe('OUTPOST-04 // SIGNAL LOCKED');

    loader.dispose();
    loader.abort();
    loader.dispose();
    loader.finish();
    expect(dismiss).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);

    expect(doc.querySelectorAll('.intro-loader')).toHaveLength(0);
    expect(body.classList.contains('intro-active')).toBe(false);
    expect(caf).toHaveBeenCalled();
    expect(windowListeners.get('resize')?.size ?? 0).toBe(0);

    // Ensure pending finish timers were cleared and do not mutate DOM after dispose.
    vi.runAllTimers();
    expect(doc.querySelectorAll('.intro-loader')).toHaveLength(0);
  });

  test('Title screen renders #000000 void framing, Outpost-04 telemetry, zero banned terms, and full keyboard navigation', () => {
    const { doc, body } = installDom({ search: '?test=1' });
    const intents = makeIntents();
    const ui = createUi(intents);
    const title = createTitle(ui, intents, vi.fn());
    body.append(title.el as unknown as StubElement);

    expect((title.el as unknown as StubElement).style.background).toBe('var(--ui-surface-base)');
    expect((title.el as unknown as StubElement).style.boxShadow).toBe('none');

    const logo = (title.el as unknown as StubElement).querySelector('.logo');
    expect(logo?.textContent).toBe('COLLEX');
    expect(logo?.style.fontFamily).toContain('Bodoni Moda');

    const badge = (title.el as unknown as StubElement).querySelector('[data-testid=title-outpost-badge]');
    expect(badge?.textContent).toContain('OUTPOST-04');

    const campaign = (title.el as unknown as StubElement).querySelector(
      '[data-testid=title-campaign-subtitle]',
    );
    expect(campaign?.textContent).toBe('CAMPAIGN // THE LEGEND TO COME');
    expect(campaign?.style.fontFamily).toContain('IBM Plex Mono');
    expect(campaign?.style.fontSize).toBe('var(--fs-xs)');

    const telemetry = (title.el as unknown as StubElement).querySelector(
      '[data-testid=title-boot-telemetry]',
    );
    expect(telemetry?.textContent).toContain('OUTPOST-04');
    expect(telemetry?.textContent).toContain('PROJECTION_SANCTUARY');

    const visibleText = (title.el as unknown as StubElement).textContent;
    expect(visibleText).not.toMatch(BANNED_TERMS);
    expect(visibleText).not.toMatch(/endless/i);

    title.setOpen(true);
    const second = (title.el as unknown as StubElement).querySelector('[data-testid=roster-create-1]');
    const first = (title.el as unknown as StubElement).querySelector('[data-testid=roster-create-0]');
    const creditsBtn = (title.el as unknown as StubElement).querySelector('[data-testid=title-credits]');

    expect(doc.activeElement).toBe(first);

    const dispatchKey = (key: string) =>
      (title.el as unknown as StubElement).dispatchEvent({ type: 'keydown', key });

    dispatchKey('ArrowDown');
    expect(doc.activeElement).toBe(second);

    dispatchKey('End');
    expect(doc.activeElement).toBe(creditsBtn);

    dispatchKey('ArrowDown');
    expect(doc.activeElement).toBe(first);

    dispatchKey('ArrowUp');
    expect(doc.activeElement).toBe(creditsBtn);

    dispatchKey('Home');
    expect(doc.activeElement).toBe(first);
  });

  test('introLoader.ts source contains zero banned film-set or neon arcade terminology', () => {
    const src = readFileSync(
      resolve(import.meta.dirname, '../../../src/game/overlays/introLoader.ts'),
      'utf8',
    );
    // Allow only the existing CSS class token `intro-loader-stage` shared with hud.css.
    const withoutCssToken = src.replace(/intro-loader-stage/g, '');
    expect(withoutCssToken).not.toMatch(BANNED_TERMS);
  });
});
