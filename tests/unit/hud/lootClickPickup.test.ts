import { afterEach, describe, expect, test, vi } from 'vitest';
import { createLoot } from '../../../src/game/hud/floats';
import { createHud, createHudStore, initialHudState } from '../../../src/game/hud/index';
import type { HudIntents } from '../../../src/game/hud/state';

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

interface StubEvent {
  type: string;
  bubbles: boolean;
  defaultPrevented: boolean;
  propagationStopped: boolean;
  target: unknown;
  preventDefault(): void;
  stopPropagation(): void;
}

function makeEvent(type: string, bubbles = true): StubEvent {
  const ev: StubEvent = {
    type,
    bubbles,
    defaultPrevented: false,
    propagationStopped: false,
    target: null,
    preventDefault() {
      ev.defaultPrevented = true;
    },
    stopPropagation() {
      ev.propagationStopped = true;
    },
  };
  return ev;
}

class StubElement {
  tagName: string;
  nodeName: string;
  nodeType = 1;
  namespaceURI: string | null = 'http://www.w3.org/1999/xhtml';
  ownerDocument: unknown = null;
  id = '';
  type = '';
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
  private listeners = new Map<string, Set<(e: StubEvent) => void>>();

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

  addEventListener(type: string, cb: (e: StubEvent) => void): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(cb);
  }

  removeEventListener(type: string, cb: (e: StubEvent) => void): void {
    this.listeners.get(type)?.delete(cb);
  }

  dispatchEvent(ev: StubEvent): boolean {
    if (!ev.target) ev.target = this;
    let cur: StubElement | null = this;
    while (cur) {
      for (const cb of [...(cur.listeners.get(ev.type) ?? [])]) {
        cb(ev);
      }
      if (!ev.bubbles || ev.propagationStopped) break;
      cur = cur.parentElement;
    }
    return !ev.defaultPrevented;
  }

  click(): void {
    this.dispatchEvent(makeEvent('click', true));
  }

  getContext(kind: string): Record<string, unknown> | null {
    if (kind !== '2d') return null;
    const noop = () => {};
    return new Proxy(
      {
        createRadialGradient: () => ({ addColorStop: noop }),
        createLinearGradient: () => ({ addColorStop: noop }),
        measureText: () => ({ width: 0 }),
      } as Record<string, unknown>,
      {
        get: (target, prop: string) => (prop in target ? target[prop] : noop),
      },
    );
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
    head: null as unknown as StubElement,
    body: null as unknown as StubElement,
    activeElement: null as unknown as StubElement,
    createElement: (tag: string) => new StubElement(tag, doc),
    createElementNS: (ns: string, tag: string) => new StubElement(tag, doc, ns),
    querySelector: (selector: string) => doc.body.querySelector(selector),
    querySelectorAll: (selector: string) => doc.body.querySelectorAll(selector),
  });
  const head = new StubElement('head', doc);
  const body = new StubElement('body', doc);
  doc.head = head;
  doc.body = body;
  doc.activeElement = body;
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('HTMLElement', StubElement);
  vi.stubGlobal('Element', StubElement);
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  return { head, body, doc };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Clickable loot labels (PT-01)', () => {
  test('clicking a rendered .loot label invokes onPickup with dropEntityId and world coords and stops propagation', () => {
    const { body, doc } = installDom();
    const onPickup = vi.fn();
    const part = createLoot(onPickup);

    const parent = new StubElement('div', doc);
    const parentClick = vi.fn();
    const parentPointerDown = vi.fn();
    parent.addEventListener('click', parentClick);
    parent.addEventListener('pointerdown', parentPointerDown);
    parent.append(part.el as unknown as StubElement);
    body.append(parent);

    const state = initialHudState();
    state.loot = [{ id: 42, x: 320, y: 240, name: 'Arc Baton', tier: 3, worldX: 12.5, worldZ: -4.25 }];
    part.update(state);

    const label = parent.querySelector('[data-testid=loot-label]');
    expect(label).not.toBeNull();
    expect(label?.classList.contains('loot')).toBe(true);
    expect(label?.getAttribute('data-drop-id')).toBe('42');
    expect(label?.textContent).toContain('Arc Baton');
    expect(label?.textContent).toContain('[E]');
    state.settings = { ...state.settings, bindings: { ...state.settings.bindings, interact: ['KeyR'] } };
    part.update(state);
    expect(label?.textContent).toContain('[R]');

    const pdEvent = makeEvent('pointerdown', true);
    label?.dispatchEvent(pdEvent);
    expect(pdEvent.propagationStopped).toBe(true);
    expect(parentPointerDown).not.toHaveBeenCalled();

    const clickEvent = makeEvent('click', true);
    label?.dispatchEvent(clickEvent);
    expect(clickEvent.propagationStopped).toBe(true);
    expect(parentClick).not.toHaveBeenCalled();
    expect(onPickup).toHaveBeenCalledTimes(1);
    expect(onPickup).toHaveBeenCalledWith(42, 12.5, -4.25);
  });

  test('pooled .loot nodes emit the latest dropEntityId after node reuse', () => {
    const { body } = installDom();
    const onPickup = vi.fn();
    const part = createLoot(onPickup);
    body.append(part.el as unknown as StubElement);

    const state = initialHudState();
    state.loot = [{ id: 101, x: 100, y: 100, name: 'Rig Vest', tier: 2, worldX: 1, worldZ: 2 }];
    part.update(state);

    // Replace with a different drop so the pooled node is recycled
    state.loot = [{ id: 202, x: 150, y: 120, name: 'Optic Hood', tier: 4, worldX: 8, worldZ: 9 }];
    part.update(state);

    const label = (part.el as unknown as StubElement).querySelector('[data-testid=loot-label]');
    expect(label?.getAttribute('data-drop-id')).toBe('202');
    label?.click();
    expect(onPickup).toHaveBeenCalledTimes(1);
    expect(onPickup).toHaveBeenCalledWith(202, 8, 9);
  });

  test('createLoot() works safely when called without an onPickup callback', () => {
    const { body } = installDom();
    const part = createLoot();
    body.append(part.el as unknown as StubElement);

    const state = initialHudState();
    state.loot = [{ id: 7, x: 50, y: 60, name: 'Scrap Boots', tier: 1 }];
    part.update(state);

    const label = (part.el as unknown as StubElement).querySelector('[data-testid=loot-label]');
    expect(label).not.toBeNull();
    expect(() => label?.click()).not.toThrow();
  });

  test('createHud routes loot click to intents.pickupDrop when provided, otherwise falls back to pickup_item command', () => {
    const { body, doc } = installDom();

    // Case 1: intents.pickupDrop provided
    const host1 = new StubElement('div', doc);
    body.append(host1);
    const pickupDrop = vi.fn();
    const command1 = vi.fn();
    const intents1: HudIntents = {
      command: command1,
      flow: vi.fn(),
      openStation: vi.fn(),
      toggleInventory: vi.fn(),
      settings: vi.fn(),
      uiSound: vi.fn(),
      pickupDrop,
    };
    const store1 = createHudStore();
    const hud1 = createHud(host1 as unknown as HTMLElement, store1, intents1);
    try {
      store1.setState({
        flow: 'playing',
        loot: [{ id: 55, x: 200, y: 180, name: 'Cue Core', tier: 4, worldX: 3.5, worldZ: 7.5 }],
      });
      const label = host1.querySelector('[data-testid=loot-label]');
      expect(label).not.toBeNull();
      label?.click();
      expect(pickupDrop).toHaveBeenCalledWith(55, 3.5, 7.5);
      expect(command1).not.toHaveBeenCalled();
    } finally {
      hud1.dispose();
    }

    // Case 2: intents.pickupDrop omitted -> fallback to command({ type: 'pickup_item', dropEntityId })
    const host2 = new StubElement('div', doc);
    body.append(host2);
    const command2 = vi.fn();
    const intents2: HudIntents = {
      command: command2,
      flow: vi.fn(),
      openStation: vi.fn(),
      toggleInventory: vi.fn(),
      settings: vi.fn(),
      uiSound: vi.fn(),
    };
    const store2 = createHudStore();
    const hud2 = createHud(host2 as unknown as HTMLElement, store2, intents2);
    try {
      store2.setState({
        flow: 'playing',
        loot: [{ id: 88, x: 210, y: 190, name: 'Lens Gem', tier: 3 }],
      });
      const label = host2.querySelector('[data-testid=loot-label]');
      expect(label).not.toBeNull();
      label?.click();
      expect(command2).toHaveBeenCalledWith({ type: 'pickup_item', dropEntityId: 88 });
    } finally {
      hud2.dispose();
    }
  });
});
