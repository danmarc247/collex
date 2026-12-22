import { afterEach, describe, expect, test, vi } from 'vitest';
import { createInput, DEFAULT_BINDINGS, mergeBindings } from '../../../src/engine/input';
import { initialHudState } from '../../../src/game/hud';
import { computeReboundKeybinds, createSettings } from '../../../src/game/hud/settings';
import { applyUiSkin, DEFAULT_UI_SKIN } from '../../../src/game/hud/skinRegistry';
import { DEFAULT_SETTINGS, type HudIntents, type Settings } from '../../../src/game/hud/state';
import { createUi } from '../../../src/game/hud/ui';
import {
  applyBootUiOptions,
  loadUiOptionsSync,
  storeUiOptionsSync,
  UI_OPTIONS_STORAGE_KEY,
} from '../../../src/game/storage';

class MemoryStorage implements Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  private readonly map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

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
  nodeName: string;
  nodeType = 1;
  id = '';
  type = '';
  value = '';
  checked = false;
  hidden = false;
  disabled = false;
  isConnected = true;
  classList = new StubClassList();
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  parentNode: StubElement | null = null;
  private _text = '';
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();
  private listeners = new Map<string, Set<(e: unknown) => void>>();

  dataset: Record<string, string> = new Proxy(
    {},
    {
      get: (_t, prop: string) =>
        this.attrs.get(`data-${prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`),
      set: (_t, prop: string, val: string) => {
        this.attrs.set(`data-${prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`, String(val));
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

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
    this.nodeName = this.tagName;
  }

  get textContent(): string {
    return this.children.length === 0
      ? this._text
      : this._text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v: string) {
    this.children = [];
    this._text = String(v ?? '');
  }

  set className(v: string) {
    this.attrs.set('class', v);
    this.classList = new StubClassList();
    for (const c of v.split(/\s+/).filter(Boolean)) this.classList.toggle(c, true);
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, String(value));
    if (name === 'id') this.id = String(value);
    if (name === 'hidden') this.hidden = true;
    if (name === 'class') this.className = String(value);
    if (name === 'value') this.value = String(value);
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

  appendChild<T extends StubElement>(child: T): T {
    if (child.parentElement) child.remove();
    child.parentElement = this;
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  insertBefore<T extends StubElement>(child: T, ref: StubElement | null): T {
    if (!ref) return this.appendChild(child);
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
    return target === this || this.children.some((c) => c.contains(target));
  }
  focus(): void {}
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 1280, height: 720, right: 1280, bottom: 720 };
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
  dispatch(type: string, ev: Record<string, unknown> = {}): void {
    const event = { target: this, preventDefault() {}, stopPropagation() {}, ...ev };
    for (const cb of [...(this.listeners.get(type) ?? [])]) cb(event);
  }
  click(): void {
    this.dispatch('click');
  }
  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  querySelectorAll(selector: string): StubElement[] {
    const out: StubElement[] = [];
    const visit = (el: StubElement): void => {
      for (const child of el.children) {
        if (selector.startsWith('[data-testid=')) {
          const id = selector.slice('[data-testid='.length, -1).replaceAll('"', '').replaceAll("'", '');
          if (child.getAttribute('data-testid') === id) out.push(child);
        } else if (selector.startsWith('.')) {
          if (child.classList.contains(selector.slice(1))) out.push(child);
        }
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function installDom() {
  const winListeners = new Map<string, Set<(e: unknown) => void>>();
  const win = {
    location: { search: '?test=1' },
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener(type: string, cb: (e: unknown) => void) {
      let set = winListeners.get(type);
      if (!set) {
        set = new Set();
        winListeners.set(type, set);
      }
      set.add(cb);
    },
    removeEventListener(type: string, cb: (e: unknown) => void) {
      winListeners.get(type)?.delete(cb);
    },
    dispatch(type: string, ev: Record<string, unknown>) {
      const event = { preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {}, ...ev };
      for (const cb of [...(winListeners.get(type) ?? [])]) cb(event);
    },
  };
  const html = new StubElement('html');
  const body = new StubElement('body');
  const doc = {
    documentElement: html,
    body,
    activeElement: body,
    createElement: (tag: string) => new StubElement(tag),
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('HTMLElement', StubElement);
  return { win, doc, html, body };
}

afterEach(() => {
  applyUiSkin(DEFAULT_UI_SKIN);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('UI Options localStorage Persistence & Boot Application (S-08)', () => {
  test('persists valid options under collex.uiOptions.v1 and restores them identically', () => {
    const { html, doc } = installDom();
    const storage = new MemoryStorage();

    const custom: Settings = {
      ...DEFAULT_SETTINGS,
      uiSkin: 'high-contrast-telemetry',
      hudScale: 1.15,
      textScale: 1.15,
      compactHud: true,
      minimapOpacity: 0.6,
      autoPickupScrip: false,
      music: 0.4,
      muted: true,
      reducedMotion: true,
      bindings: mergeBindings({ dodge: ['KeyV', 'ShiftLeft'] }),
    };

    expect(storeUiOptionsSync(custom, storage)).toBe(true);
    const loaded = loadUiOptionsSync(storage);
    expect(loaded).toEqual(custom);

    // Pre-first-frame boot application sets skin, scale, and reducedMotion on <html>
    const booted = applyBootUiOptions(storage, doc as unknown as Document);
    expect(booted.uiSkin).toBe('high-contrast-telemetry');
    expect(html.dataset.uiSkin).toBe('high-contrast-telemetry');
    expect(html.dataset.reducedMotion).toBe('true');
    expect(html.style.getPropertyValue('--hud-scale')).toBe('1.15');
    expect(html.style.getPropertyValue('--ui-hud-scale')).toBe('1.15');
  });

  test('falls back safely to DEFAULT_SETTINGS with industrial-noir on malformed or invalid payloads', () => {
    const storage = new MemoryStorage();
    storage.setItem(UI_OPTIONS_STORAGE_KEY, '{not valid json!!!');
    expect(loadUiOptionsSync(storage)).toEqual(DEFAULT_SETTINGS);

    storage.setItem(UI_OPTIONS_STORAGE_KEY, JSON.stringify({ master: 99, hudScale: 5, quality: 'bogus' }));
    expect(loadUiOptionsSync(storage)).toEqual(DEFAULT_SETTINGS);

    // Unknown skin id in valid payload normalizes safely to industrial-noir
    storage.setItem(
      UI_OPTIONS_STORAGE_KEY,
      JSON.stringify({ ...DEFAULT_SETTINGS, uiSkin: 'unknown-removed-theme' }),
    );
    expect(loadUiOptionsSync(storage).uiSkin).toBe('industrial-noir');
  });
});

describe('Tabbed Options Dialog & Live Keybind Rebinding (S-05, S-06, S-07)', () => {
  test('switches across 4 tabs with ARIA parity, cancels capture on Escape, rebinds with conflict resolution, and resets defaults', () => {
    const { win } = installDom();
    const patches: Partial<Settings>[] = [];
    const intents: HudIntents = {
      command: vi.fn(),
      flow: vi.fn(),
      openStation: vi.fn(),
      toggleInventory: vi.fn(),
      settings: (patch) => patches.push(patch),
      uiSound: vi.fn(),
    };
    const onClose = vi.fn();
    const ui = createUi(intents);
    const settingsDlg = createSettings(ui, intents, onClose);

    try {
      const state = initialHudState();
      settingsDlg.update(state);
      settingsDlg.setOpen(true);

      // 4 built-in tabs present with Display & Skin active initially
      expect(settingsDlg.listTabs().map((t) => t.id)).toEqual(['display', 'gameplay', 'audio', 'controls']);
      expect(settingsDlg.getActiveTab()).toBe('display');
      const displayTab = settingsDlg.dialog.el.querySelector(
        '[data-testid=options-tab-display]',
      ) as unknown as StubElement;
      const controlsTab = settingsDlg.dialog.el.querySelector(
        '[data-testid=options-tab-controls]',
      ) as unknown as StubElement;
      const displayPanel = settingsDlg.dialog.el.querySelector(
        '[data-testid=options-panel-display]',
      ) as unknown as StubElement;
      const controlsPanel = settingsDlg.dialog.el.querySelector(
        '[data-testid=options-panel-controls]',
      ) as unknown as StubElement;

      expect(displayTab.getAttribute('aria-selected')).toBe('true');
      expect(displayPanel.hidden).toBe(false);
      expect(controlsTab.getAttribute('aria-selected')).toBe('false');
      expect(controlsPanel.hidden).toBe(true);

      // Keyboard ArrowRight switches tablist to Gameplay
      const tablist = settingsDlg.dialog.el.querySelector(
        '[data-testid=options-tablist]',
      ) as unknown as StubElement;
      tablist.dispatch('keydown', { key: 'ArrowRight' });
      expect(settingsDlg.getActiveTab()).toBe('gameplay');

      // Clicking Controls tab activates Controls panel
      controlsTab.click();
      expect(settingsDlg.getActiveTab()).toBe('controls');
      expect(controlsTab.getAttribute('aria-selected')).toBe('true');
      expect(controlsPanel.hidden).toBe(false);
      expect(displayPanel.hidden).toBe(true);

      // Click dodge bind button -> enter capture mode -> Escape cancels without closing dialog
      const dodgeBtn = settingsDlg.dialog.el.querySelector(
        '[data-testid=bind-dodge]',
      ) as unknown as StubElement;
      dodgeBtn.click();
      expect(settingsDlg.isCapturingKeybind()).toBe(true);
      expect(dodgeBtn.getAttribute('data-capturing')).toBe('true');

      win.dispatch('keydown', { key: 'Escape', code: 'Escape' });
      expect(settingsDlg.isCapturingKeybind()).toBe(false);
      expect(onClose).not.toHaveBeenCalled();

      // Rebind dodge to KeyQ (conflicts with stim) -> deterministic swap
      dodgeBtn.click();
      win.dispatch('keydown', { key: 'q', code: 'KeyQ' });
      expect(settingsDlg.isCapturingKeybind()).toBe(true);
      expect(patches).toHaveLength(0);
      settingsDlg.dialog.el.querySelector<HTMLButtonElement>('[data-testid=bind-swap]')?.click();
      const lastPatch = patches.at(-1);
      expect(lastPatch?.bindings?.dodge?.[0]).toBe('KeyQ');
      expect(lastPatch?.bindings?.stim?.[0]).toBe('Space');

      // Reset Defaults clears custom keybinds
      const resetBtn = settingsDlg.dialog.el.querySelector(
        '[data-testid=controls-reset-defaults]',
      ) as unknown as StubElement;
      resetBtn.click();
      settingsDlg.dialog.el.querySelector<HTMLButtonElement>('[data-testid=bind-confirm]')?.click();
      expect(patches.at(-1)).toEqual({
        bindings: DEFAULT_BINDINGS,
        padBindings: DEFAULT_SETTINGS.padBindings,
      });
    } finally {
      settingsDlg.dispose();
    }
  });

  test('computeReboundKeybinds swaps duplicate keys cleanly and omits unchanged defaults', () => {
    const next = computeReboundKeybinds(undefined, 'stim', 'KeyF');
    expect(next.stim).toEqual(['KeyF']);
    expect(next.interact).toEqual(['KeyQ', 'KeyE']);
    expect(next.up).toBeUndefined();
  });

  test('input.setBindings applies live keybind changes on the next keypress without recreating input', () => {
    const { win } = installDom();
    const target = new StubElement('canvas');
    const input = createInput(target as unknown as HTMLElement);

    try {
      expect(input.getBindings().dodge).toEqual(DEFAULT_BINDINGS.dodge);

      // Live rebind dodge -> KeyV
      input.setBindings(mergeBindings({ dodge: ['KeyV'] }));
      expect(input.getBindings().dodge).toEqual(['KeyV']);

      win.dispatch('keydown', { code: 'KeyV', repeat: false, target });
      expect(input.held('dodge')).toBe(true);
      expect(input.pressed('dodge')).toBe(true);

      input.endFrame();
      expect(input.pressed('dodge')).toBe(false);
      expect(input.held('dodge')).toBe(true);

      win.dispatch('keyup', { code: 'KeyV', target });
      expect(input.held('dodge')).toBe(false);
    } finally {
      input.dispose();
    }
  });
});
