import { getEventListeners } from 'node:events';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createConversation } from '../../../src/game/hud/conversation';
import { bindBackdropDismiss, createDialog, createModalBackdrop } from '../../../src/game/hud/dialog';
import { h } from '../../../src/game/hud/dom';
import { DEFAULT_SETTINGS, type HudIntents, type HudState } from '../../../src/game/hud/state';
import { createUi } from '../../../src/game/hud/ui';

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
  id = '';
  classList = new StubClassList();
  textContent = '';
  hidden = false;
  disabled = false;
  isConnected = true;
  offsetParent: StubElement | null = null;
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

  constructor(
    tag: string,
    private readonly docRef: { activeElement: unknown; body: StubElement },
  ) {
    this.tagName = tag.toUpperCase();
    this.offsetParent = this.tagName === 'BODY' ? null : this;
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
    if (name === 'id') this.id = value;
    if (name === 'hidden') this.hidden = true;
    if (name === 'disabled') this.disabled = true;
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

  append(...nodes: (StubElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') {
        this.textContent += n;
      } else {
        n.parentElement = this;
        n.isConnected = this.isConnected;
        this.children.push(n);
      }
    }
  }

  replaceChildren(...nodes: (StubElement | string)[]): void {
    for (const child of this.children) {
      child.parentElement = null;
      child.isConnected = false;
    }
    this.children = [];
    this.textContent = '';
    this.append(...nodes);
  }

  remove(): void {
    if (this.parentElement) {
      this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
      this.parentElement = null;
    }
    this.isConnected = false;
  }

  contains(target: unknown): boolean {
    if (target === this) return true;
    for (const child of this.children) {
      if (child.contains(target)) return true;
    }
    return false;
  }

  closest(selector: string): StubElement | null {
    let cur: StubElement | null = this;
    while (cur) {
      if (matchesSimpleSelector(cur, selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  focus(): void {
    this.docRef.activeElement = this;
  }

  addEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  removeEventListener(type: string, fn: (e: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    this.listeners.set(
      type,
      list.filter((entry) => entry !== fn),
    );
  }

  listenerCount(type: string): number {
    return (this.listeners.get(type) ?? []).length;
  }

  dispatchEvent(evt: Event & { target?: unknown }): boolean {
    if (!evt.target) {
      Object.defineProperty(evt, 'target', { value: this, configurable: true });
    }
    for (const fn of [...(this.listeners.get(evt.type) ?? [])]) {
      fn(evt);
    }
    return !evt.defaultPrevented;
  }

  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): StubElement[] {
    const parts = selector
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const out: StubElement[] = [];
    const visit = (el: StubElement): void => {
      for (const child of el.children) {
        if (parts.some((p) => matchesSimpleSelector(child, p))) {
          out.push(child);
        }
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function matchesSimpleSelector(el: StubElement, selector: string): boolean {
  if (selector === '[hidden]') return el.hidden;
  if (selector.startsWith('.')) {
    const classes = selector.slice(1).split('.');
    return classes.every((c) => el.classList.contains(c));
  }
  if (selector.startsWith('[data-testid=')) {
    const id = selector.slice('[data-testid='.length, -1).replaceAll('"', '').replaceAll("'", '');
    return el.getAttribute('data-testid') === id;
  }
  if (selector.startsWith('button')) {
    if (el.tagName !== 'BUTTON') return false;
    if (selector.includes(':not([disabled])') && el.disabled) return false;
    if (selector.includes(':not([hidden])') && el.hidden) return false;
    return true;
  }
  if (selector.startsWith('select')) return el.tagName === 'SELECT' && !el.disabled;
  if (selector.startsWith('input')) return el.tagName === 'INPUT' && !el.disabled;
  if (selector === '[href]') return el.hasAttribute('href');
  if (selector.startsWith('[tabindex]'))
    return el.hasAttribute('tabindex') && el.getAttribute('tabindex') !== '-1';
  return el.tagName === selector.toUpperCase();
}

function installDom() {
  const win = Object.assign(new EventTarget(), {
    location: { search: '?test=1' },
    matchMedia: () => ({ matches: false }),
  });
  const docTarget = new EventTarget();
  const docState: { activeElement: unknown; body: StubElement } = {
    activeElement: null,
    body: null as unknown as StubElement,
  };
  const body = new StubElement('body', docState);
  docState.body = body;
  docState.activeElement = body;

  const doc = Object.assign(docTarget, {
    body,
    createElement: (tag: string) => new StubElement(tag, docState),
    querySelector: () => null,
  }) as EventTarget & {
    activeElement: unknown;
    body: StubElement;
    createElement: (tag: string) => StubElement;
    querySelector: () => null;
  };
  Object.defineProperty(doc, 'activeElement', {
    get: () => docState.activeElement,
    set: (el: unknown) => {
      docState.activeElement = el;
    },
    configurable: true,
  });

  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  return { win, doc, body };
}

function makeClickEvent(target: unknown, cancelable = true): Event {
  const evt = new Event('click', { cancelable });
  Object.defineProperty(evt, 'target', { value: target, configurable: true });
  return evt;
}

function makeKeyEvent(key: string, shiftKey = false): KeyboardEvent {
  const evt = new Event('keydown', { cancelable: true }) as KeyboardEvent & {
    key: string;
    shiftKey: boolean;
  };
  Object.defineProperty(evt, 'key', { value: key });
  Object.defineProperty(evt, 'shiftKey', { value: shiftKey });
  return evt;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('modal backdrop & dialog dismissal (src/game/hud/dialog.ts)', () => {
  test('createModalBackdrop mounts hidden backdrop, invokes onDismiss on direct click, and disposes cleanly', () => {
    const { body } = installDom();
    const onDismiss = vi.fn();
    const backdrop = createModalBackdrop(body as unknown as HTMLElement, { onDismiss });
    const el = backdrop.el as unknown as StubElement;

    expect(body.children).toContain(el);
    expect(el.classList.contains('dlg-backdrop')).toBe(true);
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.getAttribute('data-open')).toBe('false');
    expect(el.hidden).toBe(true);
    expect(backdrop.isOpen()).toBe(false);

    // Clicks while closed are ignored.
    el.dispatchEvent(makeClickEvent(el));
    expect(onDismiss).not.toHaveBeenCalled();

    backdrop.setOpen(true);
    expect(backdrop.isOpen()).toBe(true);
    expect(el.hidden).toBe(false);
    expect(el.getAttribute('data-open')).toBe('true');

    // Clicks targeting a child/external element do not dismiss.
    el.dispatchEvent(makeClickEvent(body));
    expect(onDismiss).not.toHaveBeenCalled();

    // Prevented click events do not dismiss.
    const prevented = makeClickEvent(el);
    prevented.preventDefault();
    el.dispatchEvent(prevented);
    expect(onDismiss).not.toHaveBeenCalled();

    // Direct backdrop click invokes onDismiss.
    el.dispatchEvent(makeClickEvent(el));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    // setOnDismiss swaps callback cleanly.
    const nextDismiss = vi.fn();
    backdrop.setOnDismiss(nextDismiss);
    el.dispatchEvent(makeClickEvent(el));
    expect(nextDismiss).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);

    // dispose removes listeners and detaches element.
    backdrop.dispose();
    expect(backdrop.isOpen()).toBe(false);
    expect(el.hidden).toBe(true);
    expect(el.listenerCount('click')).toBe(0);
    expect(body.children).not.toContain(el);

    el.dispatchEvent(makeClickEvent(el));
    expect(nextDismiss).toHaveBeenCalledTimes(1);
  });

  test('bindBackdropDismiss handles outside clicks, ignores inner/ignored clicks, avoids double-firing, and removes listeners', () => {
    const { doc, body } = installDom();
    const addSpy = vi.spyOn(doc, 'addEventListener');

    const backdrop = createModalBackdrop(body as unknown as HTMLElement);
    backdrop.setOpen(true);
    const dialogEl = h('section', { hidden: false }, h('button', { type: 'button', text: 'Inner' }));
    const triggerBtn = h('button', { type: 'button', class: 'atlas-trigger', text: 'Map' });
    body.append(dialogEl as unknown as StubElement, triggerBtn as unknown as StubElement);

    const onDismiss = vi.fn();
    const dispose = bindBackdropDismiss(dialogEl, onDismiss, {
      isOpen: () => !dialogEl.hidden,
      backdropEl: backdrop.el,
      ignoreSelector: '.atlas-trigger',
    });

    expect(addSpy).toHaveBeenCalledWith('click', expect.any(Function), {
      capture: true,
      signal: expect.any(AbortSignal),
    });
    const registration = addSpy.mock.calls[0]?.[2] as AddEventListenerOptions;
    expect(registration.signal?.aborted).toBe(false);

    // Click inside dialog (self or descendant) does not dismiss.
    doc.dispatchEvent(makeClickEvent(dialogEl));
    doc.dispatchEvent(makeClickEvent((dialogEl as unknown as StubElement).children[0]));
    expect(onDismiss).not.toHaveBeenCalled();

    // Click matching ignoreSelector does not dismiss.
    doc.dispatchEvent(makeClickEvent(triggerBtn));
    expect(onDismiss).not.toHaveBeenCalled();

    // Click outside on body dismisses once.
    doc.dispatchEvent(makeClickEvent(body));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    // Same Event instance reaching both document and backdropEl fires onDismiss only once.
    const sharedEvt = makeClickEvent(backdrop.el);
    doc.dispatchEvent(sharedEvt);
    (backdrop.el as unknown as StubElement).dispatchEvent(sharedEvt);
    expect(onDismiss).toHaveBeenCalledTimes(2);

    // Direct backdrop click without document capture also dismisses.
    (backdrop.el as unknown as StubElement).dispatchEvent(makeClickEvent(backdrop.el));
    expect(onDismiss).toHaveBeenCalledTimes(3);

    // Calling dispose removes both document and backdrop listeners cleanly (idempotently).
    dispose();
    dispose();
    expect(registration.signal?.aborted).toBe(true);
    expect((backdrop.el as unknown as StubElement).listenerCount('click')).toBe(1);

    backdrop.dispose();
    expect((backdrop.el as unknown as StubElement).listenerCount('click')).toBe(0);

    doc.dispatchEvent(makeClickEvent(body));
    (backdrop.el as unknown as StubElement).dispatchEvent(makeClickEvent(backdrop.el));
    expect(onDismiss).toHaveBeenCalledTimes(3);
  });

  test('createDialog integrates onBackdropDismiss, focus capture/restoration, Tab trap, and Arrow traversal without leaking listeners', () => {
    const { doc, body } = installDom();

    const trigger = h('button', { type: 'button', text: 'Open Panel' });
    const btnA = h('button', { type: 'button', text: 'First' });
    const btnB = h('button', { type: 'button', text: 'Second' });
    body.append(trigger as unknown as StubElement);
    trigger.focus();

    const onBackdropDismiss = vi.fn();
    const dialog = createDialog({
      title: 'Test Panel',
      testid: 'test-panel',
      labelId: 'test-panel-title',
      onBackdropDismiss,
    });
    dialog.body.append(btnA, btnB);
    body.append(dialog.el as unknown as StubElement);

    // Closed dialog registers no document click listener.
    doc.dispatchEvent(makeClickEvent(body));
    expect(onBackdropDismiss).not.toHaveBeenCalled();

    // Opening captures trigger focus, focuses first button, and activates backdrop dismissal.
    dialog.setOpen(true);
    expect(dialog.isOpen()).toBe(true);
    expect(getEventListeners(doc, 'click')).toHaveLength(1);
    expect(doc.activeElement).toBe(btnA);

    // Inner click does not dismiss.
    doc.dispatchEvent(makeClickEvent(btnB));
    expect(onBackdropDismiss).not.toHaveBeenCalled();

    // ArrowDown and Tab wrap cleanly inside dialog.
    const downEvt = makeKeyEvent('ArrowDown');
    (dialog.el as unknown as StubElement).dispatchEvent(downEvt);
    expect(downEvt.defaultPrevented).toBe(true);
    expect(doc.activeElement).toBe(btnB);

    const tabEvt = makeKeyEvent('Tab');
    (dialog.el as unknown as StubElement).dispatchEvent(tabEvt);
    expect(tabEvt.defaultPrevented).toBe(true);
    expect(doc.activeElement).toBe(btnA);

    // Outside click triggers onBackdropDismiss.
    doc.dispatchEvent(makeClickEvent(body));
    expect(onBackdropDismiss).toHaveBeenCalledTimes(1);

    // Closing restores trigger focus and detaches document listener immediately.
    dialog.setOpen(false);
    expect(dialog.isOpen()).toBe(false);
    expect(doc.activeElement).toBe(trigger);
    expect(getEventListeners(doc, 'click')).toHaveLength(0);

    doc.dispatchEvent(makeClickEvent(body));
    expect(onBackdropDismiss).toHaveBeenCalledTimes(1);

    // Reopening with setOnBackdropDismiss(null) disables outside click dismissal.
    dialog.setOpen(true);
    dialog.setOnBackdropDismiss(null);
    doc.dispatchEvent(makeClickEvent(body));
    expect(onBackdropDismiss).toHaveBeenCalledTimes(1);

    // dispose detaches keyboard and backdrop listeners.
    dialog.dispose();
    expect((dialog.el as unknown as StubElement).listenerCount('keydown')).toBe(0);
  });

  test('createConversation routes backdrop clicks through shared dialog helper and cleans up listeners', () => {
    const { doc, body } = installDom();
    const backdrop = createModalBackdrop(body as unknown as HTMLElement);
    backdrop.setOpen(true);

    const chosen: number[] = [];
    const sounds: string[] = [];
    const intents: HudIntents = {
      command: () => {},
      flow: () => {},
      openStation: () => {},
      toggleInventory: () => {},
      settings: () => {},
      chooseStory: (idx) => chosen.push(idx),
      uiSound: (s) => sounds.push(s),
    };
    const part = createConversation(createUi(intents), intents, { backdropEl: backdrop.el });
    const convEl = part.el as unknown as StubElement;
    body.append(convEl);

    const state: HudState = {
      flow: 'playing',
      scene: 'hub',
      place: 'OUTPOST-04',
      depth: 0,
      hp: 100,
      hpMax: 100,
      energy: 100,
      energyMax: 100,
      dodgeCooling: false,
      dodgeCooldownPct: 0,
      compliance: 0,
      friction: 0,
      streak: 0,
      stims: 1,
      currencies: { scrip: 0, tape: 0, redactions: 0 },
      kills: 0,
      items: [],
      equipped: { weapon: null, head: null, chest: null, gloves: null, boots: null, lanyard: null },
      sheet: {},
      prompt: null,
      openStation: null,
      stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
      telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 0, bestDepth: 0 },
      map: { w: 0, h: 0, tiles: [], rev: 0 },
      me: { x: 0, z: 0, angle: 0 },
      azimuth: 0,
      dots: [],
      barks: [],
      conversation: {
        lines: [{ speaker: 'k04', line: 'Channel open.' }],
        choices: [],
      },
      collapsePhase: 'idle',
      floats: [],
      loot: [],
      decay: 0,
      settings: { ...DEFAULT_SETTINGS },
      fps: 0,
    };

    part.update(state);
    expect(part.isOpen()).toBe(true);
    expect(getEventListeners(doc, 'click')).toHaveLength(1);
    expect((backdrop.el as unknown as StubElement).listenerCount('click')).toBe(2);

    // Direct backdrop click dismisses conversation and detaches both document and backdrop listeners.
    (backdrop.el as unknown as StubElement).dispatchEvent(makeClickEvent(backdrop.el));
    expect(part.isOpen()).toBe(false);
    expect(convEl.hidden).toBe(true);
    expect(chosen).toEqual([0]);
    expect(sounds).toContain('close');
    expect(getEventListeners(doc, 'click')).toHaveLength(0);
    expect((backdrop.el as unknown as StubElement).listenerCount('click')).toBe(1);

    part.dispose?.();
    backdrop.dispose();
    expect((backdrop.el as unknown as StubElement).listenerCount('click')).toBe(0);
  });
});
