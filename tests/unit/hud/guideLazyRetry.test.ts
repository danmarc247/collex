import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const mockState = vi.hoisted(() => ({
  failNextCreate: true,
  createSpy: vi.fn(),
}));

vi.mock('../../../src/game/hud/guide/panel', () => ({
  createGuidePanel() {
    mockState.createSpy();
    if (mockState.failNextCreate) {
      mockState.failNextCreate = false;
      throw new Error('transient guide panel load failure');
    }
    const el = document.createElement('section');
    return {
      el,
      open: vi.fn(),
      close: vi.fn(),
      update: vi.fn(),
      isOpen: () => false,
      dispose: vi.fn(),
    };
  },
}));

import { createGuideController } from '../../../src/game/hud/guide/toast';
import { createOverlayController } from '../../../src/game/hud/overlayMachine';

class StubEl {
  tagName: string;
  children: (StubEl | string)[] = [];
  parentNode: StubEl | null = null;
  attrs = new Map<string, string>();
  classListSet = new Set<string>();
  listeners = new Map<string, Array<(e: unknown) => void>>();
  hidden = false;
  checked = false;
  tabIndex = 0;
  dataset: Record<string, string> = {};
  private _text = '';

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  get className(): string {
    return Array.from(this.classListSet).join(' ');
  }

  set className(val: string) {
    this.classListSet = new Set(val.split(/\s+/).filter(Boolean));
  }

  classList = {
    add: (...cls: string[]) => {
      for (const c of cls) if (c) this.classListSet.add(c);
    },
    remove: (...cls: string[]) => {
      for (const c of cls) this.classListSet.delete(c);
    },
    contains: (c: string) => this.classListSet.has(c),
    toggle: (c: string, force?: boolean) => {
      const next = force ?? !this.classListSet.has(c);
      if (next) this.classListSet.add(c);
      else this.classListSet.delete(c);
      return next;
    },
  };

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join('');
  }

  set textContent(v: string) {
    this._text = String(v);
    this.children = [];
  }

  setAttribute(k: string, v: string): void {
    this.attrs.set(k, String(v));
    if (k === 'hidden') this.hidden = true;
    if (k === 'class') this.className = v;
  }

  getAttribute(k: string): string | null {
    return this.attrs.get(k) ?? null;
  }

  hasAttribute(k: string): boolean {
    return this.attrs.has(k);
  }

  removeAttribute(k: string): void {
    this.attrs.delete(k);
    if (k === 'hidden') this.hidden = false;
  }

  append(...nodes: (StubEl | string)[]): void {
    for (const node of nodes) {
      if (typeof node === 'string') {
        this.children.push(node);
      } else if (node) {
        node.parentNode = this;
        this.children.push(node);
      }
    }
  }

  replaceChildren(...nodes: (StubEl | string)[]): void {
    this.children = [];
    this._text = '';
    this.append(...nodes);
  }

  remove(): void {
    if (!this.parentNode) return;
    this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
    this.parentNode = null;
  }

  addEventListener(type: string, fn: (e: unknown) => void, opts?: { signal?: AbortSignal }): void {
    if (opts?.signal?.aborted) return;
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
    opts?.signal?.addEventListener('abort', () => this.removeEventListener(type, fn));
  }

  removeEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type);
    if (!list) return;
    this.listeners.set(
      type,
      list.filter((f) => f !== fn),
    );
  }

  focus(): void {}

  querySelectorAll(): StubEl[] {
    return [];
  }

  querySelector(): StubEl | null {
    return null;
  }
}

describe('Field Guide lazy loader transient failure recovery', () => {
  const prevDoc = globalThis.document;
  const prevWindow = globalThis.window;

  beforeEach(() => {
    mockState.failNextCreate = true;
    mockState.createSpy.mockClear();
    (globalThis as unknown as { document: unknown }).document = {
      activeElement: null,
      body: new StubEl('body'),
      createElement: (tag: string) => new StubEl(tag),
    };
    (globalThis as unknown as { window: unknown }).window = {
      location: { search: '' },
    };
  });

  afterEach(() => {
    (globalThis as unknown as { document: unknown }).document = prevDoc;
    (globalThis as unknown as { window: unknown }).window = prevWindow;
  });

  test('does not emit unhandledRejection on transient load failure and retries cleanly on next open', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);

    const hostEl = new StubEl('div');
    const dockGuideBtn = new StubEl('button');
    const overlay = createOverlayController();
    const ac = new AbortController();

    const ctrl = createGuideController({
      hostEl: hostEl as unknown as HTMLElement,
      overlay,
      ui: { sound: () => {} },
      signal: ac.signal,
      dockGuideBtn: dockGuideBtn as unknown as HTMLElement,
      onUnreadChange: () => {},
      rerender: () => {},
      testMode: true,
    });

    try {
      // First attempt fails transiently.
      overlay.send({ type: 'TOGGLE_GUIDE', open: true });
      ctrl.setOpen(true);
      await new Promise((resolve) => setTimeout(resolve, 20));

      expect(unhandled).toEqual([]);
      expect(mockState.createSpy).toHaveBeenCalledTimes(1);
      expect(ctrl.getDialogEl()).toBeNull();
      expect(overlay.isOpen('guide')).toBe(false);

      // Second attempt must NOT be wedged on the rejected promise; it retries and mounts cleanly!
      overlay.send({ type: 'TOGGLE_GUIDE', open: true });
      ctrl.setOpen(true);
      await new Promise((resolve) => setTimeout(resolve, 20));

      expect(unhandled).toEqual([]);
      expect(mockState.createSpy).toHaveBeenCalledTimes(2);
      expect(ctrl.getDialogEl()).not.toBeNull();
    } finally {
      process.off('unhandledRejection', onUnhandled);
      ctrl.dispose();
      overlay.dispose();
      ac.abort();
    }
  });
});
