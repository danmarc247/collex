import { afterEach, describe, expect, test, vi } from 'vitest';
import { createZonePreloadOverlay } from '../../../src/game/overlays/zonePreloadOverlay';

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

  contains(token: string): boolean {
    return this.set.has(token);
  }

  toString(): string {
    return Array.from(this.set).join(' ');
  }
}

class StubElement {
  readonly tagName: string;
  readonly children: StubElement[] = [];
  readonly attrs = new Map<string, string>();
  readonly style: Record<string, string> = {};
  readonly classList: StubClassList;
  parentNode: StubElement | null = null;
  hidden = false;
  private _className = '';
  private _text = '';

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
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

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name === 'class') this.className = value;
  }

  getAttribute(name: string): string | null {
    if (name === 'class') return this._className || null;
    return this.attrs.get(name) ?? null;
  }

  replaceChildren(...nodes: (StubElement | string)[]): void {
    this.textContent = '';
    for (const node of nodes) {
      if (node instanceof StubElement) this.append(node);
      else {
        const text = new StubElement('#text');
        text.textContent = node;
        this.append(text);
      }
    }
  }

  append(...nodes: StubElement[]): void {
    for (const node of nodes) {
      node.remove();
      node.parentNode = this;
      this.children.push(node);
    }
  }

  remove(): void {
    if (!this.parentNode) return;
    const idx = this.parentNode.children.indexOf(this);
    if (idx >= 0) this.parentNode.children.splice(idx, 1);
    this.parentNode = null;
  }

  closest(selector: string): StubElement | null {
    let cur: StubElement | null = this;
    while (cur) {
      if (matchesSimpleSelector(cur, selector)) return cur;
      cur = cur.parentNode;
    }
    return null;
  }

  querySelector(selector: string): StubElement | null {
    for (const child of this.children) {
      if (matchesSimpleSelector(child, selector)) return child;
      const found = child.querySelector(selector);
      if (found) return found;
    }
    return null;
  }

  querySelectorAll(selector: string): StubElement[] {
    const out: StubElement[] = [];
    for (const child of this.children) {
      if (matchesSimpleSelector(child, selector)) out.push(child);
      out.push(...child.querySelectorAll(selector));
    }
    return out;
  }
}

function matchesSimpleSelector(el: StubElement, selector: string): boolean {
  const trimmed = selector.trim();
  const attrMatch = /^\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]$/.exec(trimmed);
  if (attrMatch) {
    const [, attrName, attrVal] = attrMatch;
    if (!attrName) return false;
    const actual = el.getAttribute(attrName);
    return attrVal === undefined ? actual !== null : actual === attrVal;
  }
  if (trimmed.startsWith('.')) {
    const classes = trimmed.slice(1).split('.').filter(Boolean);
    return classes.every((cls) => el.classList.contains(cls));
  }
  return el.tagName === trimmed.toUpperCase();
}

function installDomStub(opts?: { reducedMotion?: boolean; search?: string; withRaf?: boolean }) {
  const head = new StubElement('head');
  const body = new StubElement('body');
  const docEl = new StubElement('html');
  docEl.append(head, body);

  const doc = {
    head,
    body,
    documentElement: docEl,
    createElement: (tag: string) => new StubElement(tag),
    querySelector: (sel: string) => docEl.querySelector(sel),
    querySelectorAll: (sel: string) => docEl.querySelectorAll(sel),
  };

  const win = {
    location: { search: opts?.search ?? '' },
    matchMedia: (query: string) => ({
      matches: Boolean(opts?.reducedMotion && query.includes('prefers-reduced-motion')),
    }),
  };

  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', win);

  let rafCount = 0;
  let nextRafId = 1;
  const rafTimers = new Map<number, ReturnType<typeof setTimeout>>();

  if (opts?.withRaf === false) {
    vi.stubGlobal('requestAnimationFrame', undefined);
    vi.stubGlobal('cancelAnimationFrame', undefined);
  } else {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafCount += 1;
      const id = nextRafId++;
      const t = setTimeout(() => {
        rafTimers.delete(id);
        cb(16 * rafCount);
      }, 0);
      rafTimers.set(id, t);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      const t = rafTimers.get(id);
      if (t) {
        clearTimeout(t);
        rafTimers.delete(id);
      }
    });
  }

  return {
    doc,
    head,
    body,
    getRafCount: () => rafCount,
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('createZonePreloadOverlay', () => {
  test('disabled (enabled = false, test mode) is a zero-DOM instant no-op', async () => {
    const { doc, head, body, getRafCount } = installDomStub();
    const overlay = createZonePreloadOverlay(false);

    await overlay.show('SECTOR I // CORRODED NOIR', 'GENERATING SECTOR GEOMETRY');
    await overlay.setProgress(45, 'COMPILING MATERIALS & LIGHTING');
    overlay.finish();
    overlay.dispose();

    expect(doc.querySelector('[data-testid="zone-preload-overlay"]')).toBeNull();
    expect(body.children).toHaveLength(0);
    expect(head.children).toHaveLength(0);
    expect(getRafCount()).toBe(0);
  });

  test('enabled mounts overlay, updates destination/percent/status, fades on finish, and cleans up on dispose', async () => {
    vi.useFakeTimers();
    const { doc, head, body, getRafCount } = installDomStub();
    const overlay = createZonePreloadOverlay(true);

    const showPromise = overlay.show('OUTPOST-04 // PROJECTION SANCTUARY');
    await vi.runAllTimersAsync();
    await showPromise;

    const root = doc.querySelector('[data-testid="zone-preload-overlay"]');
    expect(root).not.toBeNull();
    expect(root?.style.background).toBe('var(--ui-surface-base)');
    expect(root?.style.zIndex).toBe('9500');
    expect(root?.getAttribute('data-state')).toBe('visible');
    expect(getRafCount()).toBe(2);

    const card = root?.querySelector('.zone-preload-card');
    expect(card?.style.border).toBe('1px solid var(--ui-border-subtle)');
    expect(card?.style.borderTop).toBe('2px solid var(--ui-danger-fill)');
    expect(card?.style.borderBottom).toBe('2px solid var(--ui-accent-primary)');

    const dest = root?.querySelector('[data-testid="zone-preload-destination"]');
    const pct = root?.querySelector('[data-testid="zone-preload-percent"]');
    const bar = root?.querySelector('[data-testid="zone-preload-bar"]');
    const status = root?.querySelector('[data-testid="zone-preload-status"]');

    expect(dest?.textContent).toBe('OUTPOST-04 // PROJECTION SANCTUARY');
    expect(pct?.textContent).toBe('012%');
    expect(bar?.style.width).toBe('12%');
    expect(status?.textContent).toBe('GENERATING SECTOR GEOMETRY');

    const progressPromise = overlay.setProgress(45, 'COMPILING MATERIALS & LIGHTING');
    await vi.runAllTimersAsync();
    await progressPromise;

    expect(getRafCount()).toBe(3);
    expect(pct?.textContent).toBe('045%');
    expect(bar?.style.width).toBe('45%');
    expect(root?.getAttribute('aria-valuenow')).toBe('45');
    expect(status?.textContent).toBe('COMPILING MATERIALS & LIGHTING');

    overlay.finish();
    expect(pct?.textContent).toBe('100%');
    expect(bar?.style.width).toBe('100%');
    expect(status?.textContent).toBe('DEPLOYMENT READY');
    expect(root?.classList.contains('is-fading')).toBe(true);
    expect(root?.getAttribute('data-state')).toBe('fading');
    expect(root?.hidden).toBe(false);

    await vi.advanceTimersByTimeAsync(220);
    expect(root?.hidden).toBe(true);
    expect(root?.style.display).toBe('none');
    expect(root?.getAttribute('data-state')).toBe('hidden');

    expect(head.querySelector('[data-zone-preload-style="true"]')).not.toBeNull();

    overlay.dispose();
    expect(doc.querySelector('[data-testid="zone-preload-overlay"]')).toBeNull();
    expect(head.querySelector('[data-zone-preload-style="true"]')).toBeNull();
    expect(body.children).toHaveLength(0);
  });

  test('hides immediately on finish when prefers-reduced-motion is active', async () => {
    vi.useFakeTimers();
    const { doc } = installDomStub({ reducedMotion: true });
    const overlay = createZonePreloadOverlay(true);

    const showPromise = overlay.show('SECTOR I // CORRODED NOIR', 'SYNCHRONIZING ENTITIES');
    await vi.runAllTimersAsync();
    await showPromise;

    const root = doc.querySelector('[data-testid="zone-preload-overlay"]');
    expect(root?.hidden).toBe(false);

    overlay.finish();
    expect(root?.hidden).toBe(true);
    expect(root?.style.display).toBe('none');
    expect(root?.getAttribute('data-state')).toBe('hidden');

    overlay.dispose();
  });

  test('falls back safely when requestAnimationFrame is unavailable and clamps percentages', async () => {
    const { doc } = installDomStub({ withRaf: false });
    const overlay = createZonePreloadOverlay(true);

    await overlay.show('SECTOR II // ASH FOUNDRY');
    await overlay.setProgress(-25);
    expect(doc.querySelector('[data-testid="zone-preload-percent"]')?.textContent).toBe('000%');

    await overlay.setProgress(180, 'SYNCHRONIZING ENTITIES');
    expect(doc.querySelector('[data-testid="zone-preload-percent"]')?.textContent).toBe('100%');
    expect(doc.querySelector('[data-testid="zone-preload-status"]')?.textContent).toBe(
      'SYNCHRONIZING ENTITIES',
    );

    overlay.dispose();
  });

  test('first show skips fade-in animation over black title void while subsequent travels fade in', async () => {
    vi.useFakeTimers();
    const { doc, getRafCount } = installDomStub();
    const animate = vi.fn(() => ({ finished: Promise.resolve() }));
    const overlay = createZonePreloadOverlay(true);

    // Attach animate mock onto created elements via createElement spy.
    const origCreate = doc.createElement;
    doc.createElement = (tag: string) => {
      const el = origCreate(tag) as StubElement & { animate?: typeof animate };
      el.animate = animate;
      return el;
    };

    const first = overlay.show('ZONE 0 // PROLOGUE CORRIDOR');
    await vi.runAllTimersAsync();
    await first;
    expect(animate).not.toHaveBeenCalled();
    expect(getRafCount()).toBe(1);

    const second = overlay.show('OUTPOST-04 // PROJECTION SANCTUARY');
    await vi.runAllTimersAsync();
    await second;
    expect(animate).toHaveBeenCalledTimes(1);

    overlay.dispose();
  });
});
