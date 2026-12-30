import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  applyReducedMotionAttr,
  applyUiSkin,
  DEFAULT_UI_SKIN,
  getActiveUiSkin,
  listUiSkins,
  registerUiSkin,
  resolveSkinId,
} from '../../../src/game/contracts/skinRegistry';
import { createHud, createHudStore } from '../../../src/game/hud';
import { listOptionsTabs, registerOptionsTab } from '../../../src/game/hud/settings';
import type { HudIntents, HudState } from '../../../src/game/hud/state';

const ROOT = resolve(import.meta.dirname, '../../..');

class StubClassList {
  private readonly set = new Set<string>();
  contains(cls: string): boolean {
    return this.set.has(cls);
  }
  add(...classes: string[]): void {
    for (const c of classes) this.set.add(c);
  }
  remove(...classes: string[]): void {
    for (const c of classes) this.set.delete(c);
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
  nodeName: string;
  nodeType = 1;
  namespaceURI: string | null = 'http://www.w3.org/1999/xhtml';
  ownerDocument: unknown = null;
  id = '';
  type = '';
  value = '';
  checked = false;
  tabIndex = -1;
  classList = new StubClassList();
  private _text = '';
  hidden = false;
  disabled = false;
  isConnected = true;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  parentNode: StubElement | null = null;
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();
  private listeners = new Map<string, Set<(e: unknown) => void>>();

  dataset: Record<string, string> = new Proxy(
    {},
    {
      get: (_target, prop: string) => {
        const attrName = `data-${prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
        return this.attrs.get(attrName);
      },
      set: (_target, prop: string, val: string) => {
        const attrName = `data-${prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
        this.attrs.set(attrName, String(val));
        return true;
      },
    },
  );

  style = {
    getPropertyValue: (k: string) => this.styles.get(k) ?? '',
    setProperty: (k: string, v: string) => {
      this.styles.set(k, v);
    },
    removeProperty: (k: string) => {
      this.styles.delete(k);
    },
  };

  constructor(
    tag: string,
    ownerDocument: unknown = null,
    ns: string | null = 'http://www.w3.org/1999/xhtml',
  ) {
    this.tagName = ns === 'http://www.w3.org/2000/svg' ? tag : tag.toUpperCase();
    this.nodeName = this.tagName;
    this.namespaceURI = ns;
    this.ownerDocument = ownerDocument;
  }

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }

  set textContent(val: string) {
    this.children = [];
    this._text = String(val ?? '');
  }

  get childNodes(): StubElement[] {
    return this.children;
  }

  get firstChild(): StubElement | null {
    return this.children[0] ?? null;
  }

  get nextSibling(): StubElement | null {
    if (!this.parentElement) return null;
    const idx = this.parentElement.children.indexOf(this);
    return idx >= 0 ? (this.parentElement.children[idx + 1] ?? null) : null;
  }

  compareDocumentPosition(other: StubElement): number {
    if (this === other) return 0;
    if (this.parentElement && this.parentElement === other.parentElement) {
      const a = this.parentElement.children.indexOf(this);
      const b = this.parentElement.children.indexOf(other);
      return a < b ? 4 : 2;
    }
    return 4;
  }

  getClientRects() {
    return this.hidden ? [] : [{ width: 10, height: 10 }];
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, right: 480, bottom: 480, width: 480, height: 480 };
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
    this.attrs.set(name, String(value));
    if (name === 'id') this.id = String(value);
    if (name === 'hidden') this.hidden = true;
    if (name === 'disabled') this.disabled = true;
    if (name === 'class') this.className = String(value);
    if (name === 'value') this.value = String(value);
  }

  setAttributeNS(_ns: string | null, name: string, value: string): void {
    this.setAttribute(name, value);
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
    if (name === 'disabled') this.disabled = false;
  }

  removeAttributeNS(_ns: string | null, name: string): void {
    this.removeAttribute(name);
  }

  appendChild<T extends StubElement>(child: T): T {
    if (child.parentElement) child.remove();
    child.parentElement = this;
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  insertBefore<T extends StubElement>(child: T, ref: StubElement | null): T {
    if (!ref) return this.appendChild(child);
    if (child.parentElement) child.remove();
    const idx = this.children.indexOf(ref);
    if (idx < 0) return this.appendChild(child);
    child.parentElement = this;
    child.parentNode = this;
    this.children.splice(idx, 0, child);
    return child;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') this._text += n;
      else this.appendChild(n);
    }
  }

  replaceChildren(...nodes: (StubElement | string)[]): void {
    for (const child of [...this.children]) {
      child.parentElement = null;
      child.parentNode = null;
    }
    this.children = [];
    this._text = '';
    this.append(...nodes);
  }

  removeChild(child: StubElement): StubElement {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentElement = null;
      child.parentNode = null;
    }
    return child;
  }

  remove(): void {
    this.parentElement?.removeChild(this);
  }

  contains(target: unknown): boolean {
    if (target === this) return true;
    return this.children.some((c) => c.contains(target));
  }

  addEventListener(type: string, cb: (e: unknown) => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(cb);
  }

  removeEventListener(type: string, cb: (e: unknown) => void): void {
    this.listeners.get(type)?.delete(cb);
  }

  click(): void {
    for (const cb of [...(this.listeners.get('click') ?? [])]) cb({ target: this, preventDefault() {} });
  }

  getContext(): Record<string, unknown> | null {
    const noop = () => {};
    return new Proxy({ measureText: () => ({ width: 0 }) } as Record<string, unknown>, {
      get: (target, prop: string) => (prop in target ? target[prop] : noop),
    });
  }

  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): StubElement[] {
    const out: StubElement[] = [];
    const visit = (el: StubElement): void => {
      for (const child of el.children) {
        if (selector.startsWith('.')) {
          const cls = selector.slice(1).split(/[\s>]+/)[0] ?? '';
          if (child.classList.contains(cls)) out.push(child);
        } else if (selector.startsWith('[data-testid=')) {
          const id = selector.slice('[data-testid='.length, -1).replaceAll('"', '').replaceAll("'", '');
          if (child.getAttribute('data-testid') === id) out.push(child);
        } else if (child.tagName === selector.toUpperCase()) {
          out.push(child);
        }
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function installDom() {
  const win = Object.assign(new EventTarget(), {
    location: { search: '?test=1' },
    innerWidth: 1280,
    innerHeight: 720,
    HTMLElement: StubElement,
  });
  const doc = Object.assign(new EventTarget(), {
    documentElement: null as unknown as StubElement,
    head: null as unknown as StubElement,
    body: null as unknown as StubElement,
    activeElement: null as unknown as StubElement,
    createElement: (tag: string) => new StubElement(tag, doc),
    createElementNS: (ns: string, tag: string) => new StubElement(tag, doc, ns),
    querySelector: (selector: string) => doc.body.querySelector(selector),
    querySelectorAll: (selector: string) => doc.body.querySelectorAll(selector),
  });
  const html = new StubElement('html', doc);
  const head = new StubElement('head', doc);
  const body = new StubElement('body', doc);
  doc.documentElement = html;
  doc.head = head;
  doc.body = body;
  doc.activeElement = body;
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('HTMLElement', StubElement);
  vi.stubGlobal('Element', StubElement);
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  return { html, head, body, doc, win };
}

function makeIntents(): HudIntents {
  return {
    command: vi.fn(),
    flow: vi.fn(),
    openStation: vi.fn(),
    toggleInventory: vi.fn(),
    settings: vi.fn(),
    uiSound: vi.fn(),
  };
}

afterEach(() => {
  applyUiSkin(DEFAULT_UI_SKIN);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Semantic UI Skin Token Contract (S-01)', () => {
  test('skinTokens.css defines industrial-noir, high-contrast-telemetry, reduced-motion collapse, and legacy aliases', () => {
    const css = readFileSync(resolve(ROOT, 'src/game/hud/skinTokens.css'), 'utf8');
    expect(css).toContain('[data-ui-skin="industrial-noir"]');
    expect(css).toContain('[data-ui-skin="high-contrast-telemetry"]');
    expect(css).toContain('[data-reduced-motion="true"]');
    expect(css).toContain('--ui-motion-fast: 0ms;');
    expect(css).toContain('--ui-motion-normal: 0ms;');
    expect(css).toContain('--ui-motion-slow: 0ms;');

    for (const token of [
      '--ui-surface-base',
      '--ui-surface-panel',
      '--ui-surface-elevated',
      '--ui-surface-scrim',
      '--ui-border-subtle',
      '--ui-border-strong',
      '--ui-border-focus',
      '--ui-font-display',
      '--ui-font-body',
      '--ui-font-mono',
      '--ui-font-min',
      '--ui-hud-scale',
      '--ui-ink',
      '--ui-ink-muted',
      '--ui-accent-primary',
      '--ui-accent-secondary',
      '--ui-accent-warn',
      '--ui-accent-danger',
      '--ui-rarity-common',
      '--ui-rarity-legendary',
      '--ui-status-hp',
      '--ui-status-energy',
      '--ui-status-xp',
    ]) {
      expect(css).toContain(`${token}:`);
    }

    // Legacy .hud aliases point to semantic --ui-* tokens
    expect(css).toContain('--night: var(--ui-surface-base);');
    expect(css).toContain('--cyan: var(--ui-accent-primary);');
    expect(css).toContain('--ink: var(--ui-ink);');
  });
});

describe('Runtime Skin Registry (S-02)', () => {
  test('lists built-in skins, registers custom skins with CSS overrides, and falls back safely on unknown ids', () => {
    const { html, doc } = installDom();
    const d = doc as unknown as Document;

    const builtinIds = listUiSkins().map((s) => s.id);
    expect(builtinIds).toContain('industrial-noir');
    expect(builtinIds).toContain('high-contrast-telemetry');

    // Switch to built-in high-contrast skin
    expect(applyUiSkin('high-contrast-telemetry', d)).toBe('high-contrast-telemetry');
    expect(html.dataset.uiSkin).toBe('high-contrast-telemetry');
    expect(getActiveUiSkin(d)).toBe('high-contrast-telemetry');

    // Register custom skin with CSS custom property overrides
    const unregister = registerUiSkin({
      id: 'amber-phosphor',
      label: 'Amber Phosphor',
      description: 'CRT amber test theme',
      tokens: {
        '--ui-accent-primary': '#ffb000',
        '--ui-surface-base': '#0a0700',
      },
    });
    expect(listUiSkins().some((s) => s.id === 'amber-phosphor')).toBe(true);

    expect(applyUiSkin('amber-phosphor', d)).toBe('amber-phosphor');
    expect(html.dataset.uiSkin).toBe('amber-phosphor');
    expect(html.style.getPropertyValue('--ui-accent-primary')).toBe('#ffb000');
    expect(html.style.getPropertyValue('--ui-surface-base')).toBe('#0a0700');

    // Applying an unknown id falls back to industrial-noir and clears custom tokens
    expect(resolveSkinId('does-not-exist')).toBe('industrial-noir');
    expect(applyUiSkin('does-not-exist', d)).toBe('industrial-noir');
    expect(html.dataset.uiSkin).toBe('industrial-noir');
    expect(html.style.getPropertyValue('--ui-accent-primary')).toBe('');

    // Re-applying and unregistering reverts cleanly to default
    applyUiSkin('amber-phosphor', d);
    unregister();
    expect(listUiSkins().some((s) => s.id === 'amber-phosphor')).toBe(false);
    expect(getActiveUiSkin(d)).toBe('industrial-noir');

    // Reduced motion attribute sync
    applyReducedMotionAttr(true, d);
    expect(html.dataset.reducedMotion).toBe('true');
    applyReducedMotionAttr(false, d);
    expect(html.dataset.reducedMotion).toBe('false');
  });
});

describe('HUD Slot Registry & Options Tab Extension Registry (S-03, S-04)', () => {
  test('external widget and options tab register, receive state updates, and dispose cleanly', () => {
    const { body, doc } = installDom();
    const host = new StubElement('div', doc);
    body.append(host);

    const store = createHudStore();
    const hud = createHud(host as unknown as HTMLElement, store, makeIntents());

    const builtins = hud.listWidgets();
    expect(builtins.map(({ id }) => id)).toEqual([
      'play.currencies',
      'play.streak',
      'play.place',
      'play.contract',
      'play.clearance',
      'play.boss',
      'play.prologue',
      'play.partner',
      'play.level-up',
      'play.combo-hint',
      'play.slow-notice',
      'play.proving',
      'play.trial',
      'play.point',
      'play.inspector',
      'play.status',
      'play.action-combat',
    ]);
    const widgetEl = new StubElement('div', doc);
    widgetEl.setAttribute('data-testid', 'custom-telemetry-widget');
    const widgetUpdate = vi.fn();
    const widgetDispose = vi.fn();

    const unregisterWidget = hud.registerWidget({
      id: 'custom-telemetry',
      slot: 'br',
      order: 10,
      el: widgetEl as unknown as HTMLElement,
      update: widgetUpdate,
      dispose: widgetDispose,
    });

    const tabUpdate = vi.fn();
    const tabDispose = vi.fn();
    const unregisterTab = registerOptionsTab({
      id: 'telemetry-ext',
      label: 'Telemetry Ext',
      order: 50,
      mount(container) {
        const marker = new StubElement('div', doc);
        marker.setAttribute('data-testid', 'custom-tab-content');
        container.append(marker as unknown as Node);
        return { update: tabUpdate, dispose: tabDispose };
      },
    });

    try {
      expect(hud.listWidgets()).toEqual([
        ...builtins.slice(0, -1),
        { id: 'custom-telemetry', slot: 'br', order: 10 },
        builtins.at(-1),
      ]);
      expect(host.querySelector('[data-testid=custom-telemetry-widget]')).not.toBeNull();
      expect(listOptionsTabs().some((t) => t.id === 'telemetry-ext')).toBe(true);
      expect(host.querySelector('[data-testid=options-tab-telemetry-ext]')).not.toBeNull();
      expect(host.querySelector('[data-testid=custom-tab-content]')).not.toBeNull();

      // Store update propagates to widget, clamps hudScale, and toggles compactHud
      store.setState(
        (prev): HudState => ({
          ...prev,
          flow: 'playing',
          settings: {
            ...prev.settings,
            hudScale: 1.5, // should clamp to 1.3
            compactHud: true,
            minimapOpacity: 0.5,
            uiSkin: 'high-contrast-telemetry',
          },
        }),
      );

      expect(widgetUpdate).toHaveBeenCalled();
      expect(tabUpdate).toHaveBeenCalled();

      const hudRoot = host.querySelector('[data-testid=hud-root]');
      expect(hudRoot?.style.getPropertyValue('--hud-scale')).toBe('1.3');
      expect(hudRoot?.getAttribute('data-hud-compact')).toBe('true');
      expect(hudRoot?.style.getPropertyValue('--ui-minimap-opacity')).toBe('0.5');
      expect(hudRoot?.getAttribute('data-ui-skin')).toBe('high-contrast-telemetry');

      // Scale below 0.85 clamps to 0.85
      store.setState(
        (prev): HudState => ({
          ...prev,
          settings: { ...prev.settings, hudScale: 0.5, compactHud: false },
        }),
      );
      expect(hudRoot?.style.getPropertyValue('--hud-scale')).toBe('0.85');
      expect(hudRoot?.getAttribute('data-hud-compact')).toBe('false');

      // Clean disposal of widget and custom tab
      unregisterWidget();
      expect(widgetDispose).toHaveBeenCalledTimes(1);
      expect(hud.listWidgets()).toEqual(builtins);
      expect(host.querySelector('[data-testid=custom-telemetry-widget]')).toBeNull();

      unregisterTab();
      expect(tabDispose).toHaveBeenCalledTimes(1);
      expect(host.querySelector('[data-testid=options-tab-telemetry-ext]')).toBeNull();
      expect(host.querySelector('[data-testid=options-panel-telemetry-ext]')).toBeNull();
    } finally {
      unregisterTab();
      hud.dispose();
    }
  });
});
