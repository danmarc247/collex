import { afterEach, describe, expect, test, vi } from 'vitest';
import { createTitle } from '../../../src/game/hud/menus';
import type { HudIntents } from '../../../src/game/hud/state';
import { createUi } from '../../../src/game/hud/ui';
import {
  ACCOUNT_LEDGER_STORAGE_KEY,
  createCharacterInSlot,
  createEmptyAccountLedger,
  exportRosterBackupJson,
  importRosterBackupJson,
  loadAccountLedger,
  loadRoster,
  ROSTER_BACKUP_VERSION,
  ROSTER_STORAGE_KEY,
  type RosterStorageLike,
  resetAccountLedger,
  resetRoster,
  saveAccountLedger,
  saveRoster,
} from '../../../src/game/rosterStorage';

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
    const visit = (node: MiniElement) => {
      for (const child of node.children) {
        if (matchesSimple(child, sel)) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function matchesSimple(el: MiniElement, sel: string): boolean {
  const testidMatch = sel.match(/^\[data-testid=(?:"([^"]+)"|([^\]]+))\]$/);
  if (testidMatch) return el.getAttribute('data-testid') === (testidMatch[1] ?? testidMatch[2]);
  if (sel === '[hidden]') return el.hidden;
  if (sel.startsWith('.')) return el.classList.contains(sel.slice(1));
  if (sel === 'button') return el.tagName === 'BUTTON';
  if (sel === 'textarea') return el.tagName === 'TEXTAREA';
  return false;
}

function installMiniDom(storage: RosterStorageLike) {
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
    createElement: (tag: string) => new MiniElement(tag, docState),
    querySelector: (sel: string) => docState.body.querySelector(sel),
    querySelectorAll: (sel: string) => docState.body.querySelectorAll(sel),
  };

  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', {
    location: { search: '?test=1' },
    localStorage: storage,
    matchMedia: () => ({ matches: true }),
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal('localStorage', storage);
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

describe('SharedAccountLedger persistence', () => {
  test('loads empty ledger safely when storage is missing, corrupt, or invalid schema', () => {
    expect(loadAccountLedger()).toEqual(createEmptyAccountLedger());

    const storage = createMemoryStorage();
    expect(loadAccountLedger(storage)).toEqual({
      sharedScrip: 0,
      sharedTape: 0,
      sharedRedactions: 0,
      unlockedCodexIds: [],
    });

    storage.setItem(ACCOUNT_LEDGER_STORAGE_KEY, '{corrupt json');
    expect(loadAccountLedger(storage)).toEqual(createEmptyAccountLedger());

    storage.setItem(
      ACCOUNT_LEDGER_STORAGE_KEY,
      JSON.stringify({ sharedScrip: -50, sharedTape: 'bad', sharedRedactions: 0, unlockedCodexIds: [] }),
    );
    expect(loadAccountLedger(storage)).toEqual(createEmptyAccountLedger());

    const throwingStorage: RosterStorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(() => loadAccountLedger(throwingStorage)).not.toThrow();
    expect(() => saveAccountLedger(createEmptyAccountLedger(), throwingStorage)).not.toThrow();
  });

  test('saves, normalizes, reloads, and resets SharedAccountLedger under collex.account.ledger.v1', () => {
    const storage = createMemoryStorage();
    const saved = saveAccountLedger(
      {
        sharedScrip: 420,
        sharedTape: 18,
        sharedRedactions: 3,
        unlockedCodexIds: ['codex_outpost_04', '  codex_outpost_04 ', 'codex_relay_01'],
      },
      storage,
    );

    expect(storage.store.has(ACCOUNT_LEDGER_STORAGE_KEY)).toBe(true);
    expect(saved).toEqual({
      sharedScrip: 420,
      sharedTape: 18,
      sharedRedactions: 3,
      unlockedCodexIds: ['codex_outpost_04', 'codex_relay_01'],
    });

    const reloaded = loadAccountLedger(storage);
    expect(reloaded).toEqual(saved);

    const reset = resetAccountLedger(storage);
    expect(reset).toEqual(createEmptyAccountLedger());
    expect(loadAccountLedger(storage)).toEqual(createEmptyAccountLedger());
  });
});

describe('exportRosterBackupJson & importRosterBackupJson', () => {
  test('round-trips all 6 independent slots and shared account ledger cleanly', () => {
    const sourceStorage = createMemoryStorage();
    let roster = loadRoster(sourceStorage);
    roster = createCharacterInSlot(roster, 0, {
      callsign: 'ALPHA-01',
      chassisProfile: 'vanguard_breacher',
      unitLevel: 4,
      sectorClearedCount: 2,
    });
    roster = createCharacterInSlot(roster, 3, {
      callsign: 'VOLT-04',
      chassisProfile: 'arc_technician',
      unitLevel: 7,
      sectorClearedCount: 5,
    });
    roster = createCharacterInSlot(roster, 5, {
      callsign: 'OPTIC-06',
      chassisProfile: 'optic_marksman',
      unitLevel: 2,
      sectorClearedCount: 1,
    });
    saveRoster(roster, sourceStorage);
    saveAccountLedger(
      {
        sharedScrip: 1250,
        sharedTape: 44,
        sharedRedactions: 9,
        unlockedCodexIds: ['codex_zone_0', 'codex_sector_1'],
      },
      sourceStorage,
    );

    const backupJson = exportRosterBackupJson(sourceStorage);
    const parsedRaw = JSON.parse(backupJson) as { version: number; roster: unknown; ledger: unknown };
    expect(parsedRaw.version).toBe(ROSTER_BACKUP_VERSION);

    const targetStorage = createMemoryStorage();
    const restored = importRosterBackupJson(backupJson, targetStorage);

    expect(restored.version).toBe(ROSTER_BACKUP_VERSION);
    expect(restored.roster.activeSlotIndex).toBe(5);
    expect(restored.roster.slots[0]?.callsign).toBe('ALPHA-01');
    expect(restored.roster.slots[3]?.callsign).toBe('VOLT-04');
    expect(restored.roster.slots[5]?.callsign).toBe('OPTIC-06');
    expect(restored.ledger).toEqual({
      sharedScrip: 1250,
      sharedTape: 44,
      sharedRedactions: 9,
      unlockedCodexIds: ['codex_zone_0', 'codex_sector_1'],
    });

    // Persisted into target storage
    expect(loadRoster(targetStorage).slots[3]?.chassisProfile).toBe('arc_technician');
    expect(loadAccountLedger(targetStorage).sharedScrip).toBe(1250);
  });

  test('rejects malformed JSON and invalid schemas without mutating existing roster or ledger', () => {
    const storage = createMemoryStorage();
    const initialRoster = saveRoster(
      createCharacterInSlot(loadRoster(storage), 1, {
        callsign: 'SAFE-02',
        chassisProfile: 'vanguard_breacher',
        unitLevel: 5,
        sectorClearedCount: 3,
      }),
      storage,
    );
    const initialLedger = saveAccountLedger(
      {
        sharedScrip: 777,
        sharedTape: 12,
        sharedRedactions: 2,
        unlockedCodexIds: ['codex_keep'],
      },
      storage,
    );
    const rosterBefore = storage.getItem(ROSTER_STORAGE_KEY);
    const ledgerBefore = storage.getItem(ACCOUNT_LEDGER_STORAGE_KEY);

    expect(() => importRosterBackupJson('{broken json!!!', storage)).toThrow(/invalid/i);
    expect(() =>
      importRosterBackupJson(
        JSON.stringify({ version: 99, roster: initialRoster, ledger: initialLedger }),
        storage,
      ),
    ).toThrow(/incompatible/i);
    expect(() =>
      importRosterBackupJson(
        JSON.stringify({
          version: 1,
          roster: initialRoster,
          ledger: { sharedScrip: -1, sharedTape: 0, sharedRedactions: 0, unlockedCodexIds: [] },
        }),
        storage,
      ),
    ).toThrow(/incompatible/i);

    // Existing persisted state must be completely untouched
    expect(storage.getItem(ROSTER_STORAGE_KEY)).toBe(rosterBefore);
    expect(storage.getItem(ACCOUNT_LEDGER_STORAGE_KEY)).toBe(ledgerBefore);
    expect(loadRoster(storage).slots[1]?.callsign).toBe('SAFE-02');
    expect(loadAccountLedger(storage).sharedScrip).toBe(777);
  });
});

describe('createTitle roster backup/restore controls', () => {
  test('renders EXPORT BACKUP and IMPORT BACKUP buttons and restores valid backup without cluttering hero CTA', () => {
    const storage = createMemoryStorage();
    // Prepare a backup payload with a progressed operative and shared ledger
    const prepRoster = createCharacterInSlot(loadRoster(storage), 0, {
      callsign: 'RESTORE-01',
      chassisProfile: 'optic_marksman',
      unitLevel: 6,
      sectorClearedCount: 4,
    });
    saveRoster(prepRoster, storage);
    saveAccountLedger(
      {
        sharedScrip: 900,
        sharedTape: 25,
        sharedRedactions: 4,
        unlockedCodexIds: ['codex_alpha'],
      },
      storage,
    );
    const backupJson = exportRosterBackupJson(storage);

    // Wipe storage back to empty before opening Title screen
    resetRoster(storage);
    resetAccountLedger(storage);

    const doc = installMiniDom(storage);
    const intents = makeIntents();
    const ui = createUi(intents);
    const title = createTitle(ui, intents, vi.fn());
    const el = title.el as unknown as MiniElement;
    doc.body.append(el);

    const exportBtn = el.querySelector('[data-testid=roster-export-json]');
    const importBtn = el.querySelector('[data-testid=roster-import-json]');
    const startBtn = el.querySelector('[data-testid=title-start]');

    expect(exportBtn?.textContent).toBe('EXPORT BACKUP');
    expect(importBtn?.textContent).toBe('IMPORT BACKUP');
    expect(startBtn?.textContent).toBe('NEW GAME // ZONE 0 PROLOGUE');

    // Click EXPORT BACKUP -> reveals backup panel with serialized JSON
    exportBtn?.click();
    expect(el.querySelector('[data-testid=roster-backup-panel]')).not.toBeNull();
    const exportTextarea = el.querySelector('[data-testid=roster-backup-textarea]');
    expect(exportTextarea?.value).toContain('"version": 1');

    // Switch to IMPORT BACKUP -> reject invalid JSON first, then restore valid backup
    importBtn?.click();
    const importTextarea = el.querySelector('[data-testid=roster-backup-textarea]');
    expect(importTextarea).not.toBeNull();
    if (importTextarea) {
      importTextarea.value = '{corrupt';
      importTextarea.dispatchEvent({ type: 'input' });
    }
    el.querySelector('[data-testid=roster-import-confirm]')?.click();
    expect(el.querySelector('[data-testid=roster-backup-status]')?.textContent).toBe('INVALID BACKUP JSON');

    const retryTextarea = el.querySelector('[data-testid=roster-backup-textarea]');
    if (retryTextarea) {
      retryTextarea.value = backupJson;
      retryTextarea.dispatchEvent({ type: 'input' });
    }
    el.querySelector('[data-testid=roster-import-confirm]')?.click();

    expect(el.querySelector('[data-testid=roster-backup-status]')?.textContent).toBe('BACKUP RESTORED');
    expect(el.querySelector('[data-testid=roster-slot-0]')?.getAttribute('data-occupied')).toBe('true');
    expect(el.querySelector('[data-testid=roster-active-summary]')?.textContent).toContain('RESTORE-01');
    expect(startBtn?.textContent).toBe('CONTINUE // OUTPOST-04');
    expect(loadAccountLedger(storage).sharedScrip).toBe(900);
  });
});
