import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  ACCOUNT_LEDGER_STORAGE_KEY,
  createCharacterInSlot,
  createEmptyRoster,
  DEFAULT_CHARACTER_CALLSIGN,
  deleteCharacterSlot,
  getActiveSlot,
  loadRoster,
  MAX_CHARACTER_SLOTS,
  ROSTER_SCHEMA_VERSION,
  ROSTER_STORAGE_KEY,
  type RosterStorageLike,
  resetRoster,
  saveRoster,
  selectActiveSlot,
  writeRosterBackupPart,
} from '../../../src/game/contracts/rosterStorage';
import { createTitle } from '../../../src/game/hud/menus/title';
import type { HudIntents } from '../../../src/game/hud/state';
import { createUi } from '../../../src/game/hud/ui';
import { parseSave } from '../../../src/sim/save';
import { CHASSIS_PROFILE_IDS } from '../../../src/sim/systems/chassisProfiles';

function createMemoryStorage(): RosterStorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

const BANNED_TERMS =
  /\b(director|understudy|greenroom|soundstage|stage|film|movie|cinema|auditorium|curtain|encore|marquee|spotlight|rehearsal|performer|audience|script|take|cut|act|scene|drama|theat(?:er|re)|gaffer|neon|arcade)\b/i;

class MiniElement {
  readonly tagName: string;
  readonly children: MiniElement[] = [];
  readonly attrs = new Map<string, string>();
  readonly dataset: Record<string, string> = {};
  readonly style: Record<string, string> & {
    setProperty: (p: string, v: string) => void;
    getPropertyValue: (p: string) => string;
    removeProperty: (p: string) => void;
  };
  readonly classList: {
    add: (...t: string[]) => void;
    remove: (...t: string[]) => void;
    toggle: (t: string, force?: boolean) => boolean;
    contains: (t: string) => boolean;
  };
  parentNode: MiniElement | null = null;
  hidden = false;
  disabled = false;
  value = '';
  tabIndex = -1;
  private _className = '';
  private _classes = new Set<string>();
  private _text = '';
  private _innerHTML = '';
  private listeners = new Map<string, Set<(e: unknown) => void>>();

  constructor(
    tag: string,
    private readonly doc: { activeElement: MiniElement | null; body: MiniElement },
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
    this.classList = {
      add: (...tokens: string[]) => {
        for (const t of tokens) if (t) this._classes.add(t);
        this._className = Array.from(this._classes).join(' ');
      },
      remove: (...tokens: string[]) => {
        for (const t of tokens) this._classes.delete(t);
        this._className = Array.from(this._classes).join(' ');
      },
      toggle: (token: string, force?: boolean) => {
        const next = force ?? !this._classes.has(token);
        if (next) this._classes.add(token);
        else this._classes.delete(token);
        this._className = Array.from(this._classes).join(' ');
        return next;
      },
      contains: (token: string) => this._classes.has(token),
    };
  }

  get className(): string {
    return this._className;
  }

  set className(v: string) {
    this._className = v;
    this._classes = new Set(v.split(/\s+/).filter(Boolean));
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
    let cur: MiniElement | null = this;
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
    if (name === 'value') this.value = value;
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

  removeAttribute(name: string): void {
    this.attrs.delete(name);
    if (name === 'hidden') this.hidden = false;
  }

  append(...nodes: (MiniElement | string)[]): void {
    for (const node of nodes) {
      if (typeof node === 'string') {
        const span = new MiniElement('span', this.doc);
        span.textContent = node;
        this.append(span);
      } else {
        node.remove();
        node.parentNode = this;
        this.children.push(node);
      }
    }
  }

  replaceChildren(...nodes: (MiniElement | string)[]): void {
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

  dispatchEvent(evt: { type: string; key?: string; preventDefault?: () => void }): void {
    const e = { ...evt, preventDefault: evt.preventDefault ?? (() => {}) };
    for (const fn of this.listeners.get(evt.type) ?? []) fn(e);
  }

  click(): void {
    this.dispatchEvent({ type: 'click' });
  }

  contains(other: MiniElement | null): boolean {
    let cur = other;
    while (cur) {
      if (cur === this) return true;
      cur = cur.parentNode;
    }
    return false;
  }

  closest(sel: string): MiniElement | null {
    let cur: MiniElement | null = this;
    while (cur) {
      if (matchesSimple(cur, sel)) return cur;
      cur = cur.parentNode;
    }
    return null;
  }

  querySelector(sel: string): MiniElement | null {
    return this.querySelectorAll(sel)[0] ?? null;
  }

  querySelectorAll(sel: string): MiniElement[] {
    const out: MiniElement[] = [];
    const parts = sel
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const visit = (node: MiniElement) => {
      for (const child of node.children) {
        if (parts.some((p) => matchesChain(child, p))) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function matchesSimple(el: MiniElement, sel: string): boolean {
  if (sel === '[hidden]') return el.hidden;
  if (sel === '[href]') return el.hasAttribute('href');
  if (sel === '[tabindex]:not([tabindex="-1"])') {
    return el.hasAttribute('tabindex') && el.getAttribute('tabindex') !== '-1';
  }
  if (sel === 'button:not([disabled])') return el.tagName === 'BUTTON' && !el.disabled;
  if (sel === 'input:not([disabled])') return el.tagName === 'INPUT' && !el.disabled;
  if (sel === 'select:not([disabled])') return el.tagName === 'SELECT' && !el.disabled;
  if (sel === '[data-key]') return el.hasAttribute('data-key');
  const testidMatch = sel.match(/^\[data-testid=(?:"([^"]+)"|([^\]]+))\]$/);
  if (testidMatch) return el.getAttribute('data-testid') === (testidMatch[1] ?? testidMatch[2]);
  if (sel.startsWith('.'))
    return sel
      .slice(1)
      .split('.')
      .every((c) => el.classList.contains(c));
  if (sel.startsWith('#')) return el.getAttribute('id') === sel.slice(1);
  if (sel === 'button') return el.tagName === 'BUTTON';
  return false;
}

function matchesChain(el: MiniElement, chain: string): boolean {
  const tokens = chain.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
  const last = tokens[tokens.length - 1] ?? '';
  if (!matchesSimple(el, last)) return false;
  if (tokens.length === 1) return true;
  let ancestor = el.parentNode;
  let idx = tokens.length - 2;
  while (ancestor && idx >= 0) {
    if (matchesSimple(ancestor, tokens[idx] ?? '')) idx--;
    ancestor = ancestor.parentNode;
  }
  return idx < 0;
}

function installMiniDom(storage?: RosterStorageLike) {
  const docState: { activeElement: MiniElement | null; body: MiniElement } = {
    activeElement: null,
    body: null as unknown as MiniElement,
  };
  docState.body = new MiniElement('body', docState);
  const doc = {
    get activeElement() {
      return docState.activeElement;
    },
    body: docState.body,
    createElementNS: (_ns: string, tag: string) => new MiniElement(tag, docState),
    createElement: (tag: string) => new MiniElement(tag, docState),
    querySelector: (sel: string) => docState.body.querySelector(sel),
    querySelectorAll: (sel: string) => docState.body.querySelectorAll(sel),
  };

  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', {
    location: { search: '?test=1' },
    matchMedia: () => ({ matches: true }),
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  if (storage) {
    vi.stubGlobal('localStorage', storage);
  }
  return doc;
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
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('rosterStorage', () => {
  test('a partial window never invokes the Node localStorage getter', () => {
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', undefined);
    const read = vi.fn(() => undefined);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: read });
    expect(loadRoster().activeSlotIndex).toBeNull();
    expect(read).not.toHaveBeenCalled();
  });

  test('Node/SSR safe: loadRoster returns 6 empty slots when localStorage is unavailable', () => {
    const roster = loadRoster();
    expect(MAX_CHARACTER_SLOTS).toBe(6);
    expect(roster.schemaVersion).toBe(ROSTER_SCHEMA_VERSION);
    expect(roster.activeSlotIndex).toBeNull();
    expect(roster.slots).toHaveLength(6);
    expect(roster.slots.every((s) => s === null)).toBe(true);
    expect(getActiveSlot(roster)).toBeNull();
  });

  test('resilient to corrupt JSON, wrong schemaVersion, and throwing storage', () => {
    const storage = createMemoryStorage();
    storage.setItem(ROSTER_STORAGE_KEY, '{not valid json!!!');
    const fromCorrupt = loadRoster(storage);
    expect(fromCorrupt.slots).toHaveLength(6);
    expect(fromCorrupt.slots.every((s) => s === null)).toBe(true);
    expect(fromCorrupt.schemaWarning).toBeTruthy();

    storage.setItem(
      ROSTER_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 999, activeSlotIndex: 0, slots: [] }),
    );
    const fromVersionMismatch = loadRoster(storage);
    expect(fromVersionMismatch.slots).toHaveLength(6);
    expect(fromVersionMismatch.activeSlotIndex).toBeNull();
    expect(fromVersionMismatch.schemaWarning).toBeTruthy();

    const reset = resetRoster(storage);
    expect(reset.schemaWarning).toBeUndefined();
    expect(loadRoster(storage).schemaWarning).toBeUndefined();

    const throwingStorage: RosterStorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(() => loadRoster(throwingStorage)).not.toThrow();
    expect(() => saveRoster(createEmptyRoster(), throwingStorage)).not.toThrow();
  });

  test('pure CRUD lifecycle: create, persist, select, delete, and getActiveSlot across all 6 slots', () => {
    const storage = createMemoryStorage();
    const initial = loadRoster(storage);

    const afterCreate0 = createCharacterInSlot(initial, 0, {
      chassisProfile: 'vanguard_breacher',
      lastPlayedAt: '2026-12-20T12:00:00.000Z',
    });
    // Pure: initial must remain unchanged
    expect(initial.slots[0]).toBeNull();
    expect(initial.activeSlotIndex).toBeNull();

    const slot0 = afterCreate0.slots[0];
    expect(slot0).not.toBeNull();
    expect(slot0?.slotIndex).toBe(0);
    expect(slot0?.id).toBe('slot_1');
    expect(slot0?.callsign).toBe(DEFAULT_CHARACTER_CALLSIGN);
    expect(slot0?.chassisProfile).toBe('vanguard_breacher');
    expect(slot0?.unitLevel).toBe(1);
    expect(slot0?.sectorClearedCount).toBe(0);
    expect(slot0?.saveData).not.toBeNull();
    expect(parseSave(slot0?.saveData)).not.toBeNull();
    expect(afterCreate0.activeSlotIndex).toBe(0);
    expect(getActiveSlot(afterCreate0)?.id).toBe('slot_1');

    const afterCreate4 = createCharacterInSlot(afterCreate0, 4, {
      callsign: '  VEX-12  ',
      chassisProfile: 'arc_technician',
      unitLevel: 7,
      sectorClearedCount: 3,
      lastPlayedAt: '2026-12-20T12:30:00.000Z',
    });
    expect(afterCreate4.activeSlotIndex).toBe(4);
    expect(afterCreate4.slots[4]?.callsign).toBe('VEX-12');
    expect(afterCreate4.slots[4]?.chassisProfile).toBe('arc_technician');
    expect(afterCreate4.slots[4]?.unitLevel).toBe(7);
    expect(afterCreate4.slots[4]?.sectorClearedCount).toBe(3);

    const afterCreate5 = createCharacterInSlot(afterCreate4, 5, {
      callsign: 'OPTIC-09',
      chassisProfile: 'optic_marksman',
    });

    // Save & reload from collex.roster.v1
    saveRoster(afterCreate5, storage);
    expect(storage.store.has(ROSTER_STORAGE_KEY)).toBe(true);
    const reloaded = loadRoster(storage);
    expect(reloaded.activeSlotIndex).toBe(5);
    expect(reloaded.slots[0]?.callsign).toBe('K-04');
    expect(reloaded.slots[4]?.callsign).toBe('VEX-12');
    expect(reloaded.slots[5]?.chassisProfile).toBe('optic_marksman');

    // Select an occupied slot vs empty slot
    const selected0 = selectActiveSlot(reloaded, 0);
    expect(selected0.activeSlotIndex).toBe(0);
    expect(getActiveSlot(selected0)?.slotIndex).toBe(0);
    expect(selectActiveSlot(selected0, 2).activeSlotIndex).toBe(0);

    // Delete active slot falls back to first remaining occupied slot
    const afterDelete0 = deleteCharacterSlot(selected0, 0);
    expect(afterDelete0.slots[0]).toBeNull();
    expect(afterDelete0.activeSlotIndex).toBe(4);
    expect(getActiveSlot(afterDelete0)?.callsign).toBe('VEX-12');

    // Delete remaining slots -> activeSlotIndex becomes null
    const emptyAgain = deleteCharacterSlot(deleteCharacterSlot(afterDelete0, 4), 5);
    expect(emptyAgain.activeSlotIndex).toBeNull();
    expect(getActiveSlot(emptyAgain)).toBeNull();
  });

  test('enforces slot bounds, and prevents overwrite of occupied slot', () => {
    let roster = createEmptyRoster();
    expect(() => createCharacterInSlot(roster, -1)).toThrow(RangeError);
    expect(() => createCharacterInSlot(roster, 6)).toThrow(RangeError);

    roster = createCharacterInSlot(roster, 2, {
      callsign: 'NODE-03',
      chassisProfile: 'optic_marksman',
    });
    expect(() => createCharacterInSlot(roster, 2)).toThrow(/occupied/i);
  });

  test('global localStorage integration works transparently when storage argument is omitted', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);

    const created = createCharacterInSlot(loadRoster(), 1, {
      callsign: 'K-04',
      chassisProfile: 'vanguard_breacher',
    });
    saveRoster(created);

    const loaded = loadRoster();
    expect(loaded.activeSlotIndex).toBe(1);
    expect(getActiveSlot(loaded)?.callsign).toBe('K-04');
  });
});

describe('title screen 6-slot roster UI in menus.ts', () => {
  test('renders 6 slots, creates/selects/deletes units, preserves button selectors and zero banned/endless copy', () => {
    const storage = createMemoryStorage();
    const doc = installMiniDom(storage);
    const intents = makeIntents();
    const ui = createUi(intents);
    const title = createTitle(ui, intents, vi.fn());
    doc.body.append(title.el as unknown as MiniElement);

    const titleEl = title.el as unknown as MiniElement;
    // Preserves existing boot/title selectors & initial focus
    title.setOpen(true);
    const deployBtn = titleEl.querySelector('[data-testid=title-deploy]');
    const startBtn = titleEl.querySelector('[data-testid=title-start]');
    const settingsBtn = titleEl.querySelector('[data-testid=title-settings]');
    expect(deployBtn).toBeNull();
    expect(startBtn).toBeNull();
    expect(settingsBtn).not.toBeNull();
    expect(doc.activeElement).toBe(titleEl.querySelector('[data-testid=roster-create-0]'));

    // Campaign branding preserved, zero Endless entries, zero banned terms
    expect(titleEl.textContent).toContain('CAMPAIGN // THE LEGEND TO COME');
    expect(titleEl.textContent).not.toMatch(/endless/i);
    expect(titleEl.textContent).not.toMatch(BANNED_TERMS);

    // 6 slot cards rendered
    for (let i = 0; i < MAX_CHARACTER_SLOTS; i++) {
      const card = titleEl.querySelector(`[data-testid=roster-slot-${i}]`);
      expect(card).not.toBeNull();
      expect(card?.getAttribute('data-occupied')).toBe('false');
      expect(titleEl.querySelector(`[data-testid=roster-create-${i}]`)?.textContent).toBe('+ NEW CHARACTER');
    }

    // Create unit in slot 2 with custom callsign & arc_technician profile
    titleEl.querySelector('[data-testid=roster-create-2]')?.click();
    expect(titleEl.querySelector('[data-testid=roster-creator]')).not.toBeNull();
    const input = titleEl.querySelector('[data-testid=roster-callsign-input]');
    expect(input).not.toBeNull();
    if (input) {
      input.value = 'UNIT-07';
      input.dispatchEvent({ type: 'input' });
    }
    titleEl.querySelector(`[data-testid=roster-profile-${CHASSIS_PROFILE_IDS[1]}]`)?.click();
    titleEl.querySelector('[data-testid=roster-create-confirm]')?.click();

    expect(titleEl.querySelector('[data-testid=roster-slot-2]')?.getAttribute('data-occupied')).toBe('true');
    expect(titleEl.querySelector('[data-testid=roster-slot-2]')?.getAttribute('data-selected')).toBe('true');
    expect(titleEl.querySelector('[data-testid=roster-active-summary]')?.textContent).toContain('UNIT-07');
    expect(titleEl.querySelector('[data-testid=roster-active-summary]')?.textContent).not.toContain(
      'Arc Technician',
    );
    expect(loadRoster(storage).slots[2]?.chassisProfile).toBe('arc_technician');
    expect(titleEl.textContent).not.toMatch(BANNED_TERMS);
    expect(titleEl.textContent).not.toMatch(/endless/i);

    // Create second unit in slot 0 and switch selection back to slot 2
    titleEl.querySelector('[data-testid=roster-create-0]')?.click();
    titleEl.querySelector('[data-testid=roster-create-confirm]')?.click();
    expect(titleEl.querySelector('[data-testid=roster-slot-0]')?.getAttribute('data-selected')).toBe('true');

    titleEl.querySelector('[data-testid=roster-select-2]')?.click();
    expect(titleEl.querySelector('[data-testid=roster-slot-2]')?.getAttribute('data-selected')).toBe('true');
    expect(loadRoster(storage).activeSlotIndex).toBe(2);

    // Delete flow with confirmation (cancel then confirm)
    titleEl.querySelector('[data-testid=roster-delete-2]')?.click();
    expect(titleEl.querySelector('[data-testid=roster-delete-confirm-2]')).not.toBeNull();
    titleEl.querySelector('[data-testid=roster-delete-cancel-2]')?.click();
    expect(titleEl.querySelector('[data-testid=roster-slot-2]')?.getAttribute('data-occupied')).toBe('true');

    titleEl.querySelector('[data-testid=roster-delete-2]')?.click();
    titleEl.querySelector('[data-testid=roster-delete-confirm-2]')?.click();
    expect(titleEl.querySelector('[data-testid=roster-slot-2]')?.getAttribute('data-occupied')).toBe('false');
    expect(loadRoster(storage).slots[2]).toBeNull();
    expect(loadRoster(storage).activeSlotIndex).toBe(0);
  });
});

test('A backup that does not fit leaves roster and ledger as they were', () => {
  const store = new Map<string, string>();
  let full = false;
  const storage: RosterStorageLike = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      if (full && k === ACCOUNT_LEDGER_STORAGE_KEY) throw new DOMException('full', 'QuotaExceededError');
      store.set(k, v);
    },
    removeItem: (k) => void store.delete(k),
  };
  saveRoster(createCharacterInSlot(createEmptyRoster(), 0, { id: 'mine' }), storage);
  const before = new Map(store);
  full = true;
  const part = {
    roster: createCharacterInSlot(createEmptyRoster(), 2, { id: 'theirs' }),
    ledger: { sharedScrip: 5, sharedTape: 0, sharedRedactions: 0, unlockedCodexIds: [] },
  };
  expect(writeRosterBackupPart(part, storage)).toBe(false);
  expect(store).toEqual(before);
  full = false;
  expect(writeRosterBackupPart(part, storage)).toBe(true);
  expect(loadRoster(storage).slots[2]?.id).toBe('theirs');
});
