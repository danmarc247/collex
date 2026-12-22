import { afterEach, describe, expect, test, vi } from 'vitest';
import { initialHudState } from '../../../src/game/hud';
import { createTitle, isFreshOperativeSlot } from '../../../src/game/hud/menus';
import { createPrologueBanner, type PrologueBannerHudState } from '../../../src/game/hud/prologueBanner';
import type { HudIntents } from '../../../src/game/hud/state';
import { createUi } from '../../../src/game/hud/ui';
import {
  createCharacterInSlot,
  loadRoster,
  MAX_CHARACTER_SLOTS,
  type RosterStorageLike,
  saveRoster,
} from '../../../src/game/rosterStorage';

class MiniClassList {
  private set = new Set<string>();
  constructor(private readonly onChange: (value: string) => void) {}

  sync(cls: string): void {
    this.set = new Set(cls.split(/\s+/).filter(Boolean));
  }

  add(...tokens: string[]): void {
    for (const token of tokens) if (token) this.set.add(token);
    this.onChange(this.toString());
  }

  remove(...tokens: string[]): void {
    for (const token of tokens) this.set.delete(token);
    this.onChange(this.toString());
  }

  toggle(token: string, force?: boolean): boolean {
    const next = force ?? !this.set.has(token);
    if (next) this.set.add(token);
    else this.set.delete(token);
    this.onChange(this.toString());
    return next;
  }

  contains(token: string): boolean {
    return this.set.has(token);
  }

  toString(): string {
    return Array.from(this.set).join(' ');
  }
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
  readonly classList: MiniClassList;
  parentNode: MiniElement | null = null;
  hidden = false;
  disabled = false;
  value = '';
  tabIndex = -1;
  private _className = '';
  private _text = '';
  private _innerHTML = '';
  private listeners = new Map<string, Set<(e: unknown) => void>>();

  constructor(
    tag: string,
    private readonly doc: MiniDoc,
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
    this.classList = new MiniClassList((cls) => {
      this._className = cls;
    });
  }

  get className(): string {
    return this._className;
  }

  set className(val: string) {
    this._className = val;
    this.classList.sync(val);
    this.attrs.set('class', val);
  }

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }

  set textContent(val: string) {
    this._text = String(val ?? '');
    this.children.length = 0;
  }

  get innerHTML(): string {
    return this._innerHTML;
  }

  set innerHTML(val: string) {
    this._innerHTML = val;
  }

  get isConnected(): boolean {
    let cur: MiniElement | null = this;
    while (cur) {
      if (cur === this.doc.body) return true;
      cur = cur.parentNode;
    }
    return false;
  }

  setAttribute(name: string, val: string): void {
    this.attrs.set(name, String(val));
    if (name === 'class') this.className = String(val);
    if (name === 'hidden') this.hidden = true;
    if (name === 'disabled') this.disabled = true;
    if (name === 'value') this.value = String(val);
    if (name.startsWith('data-')) {
      const key = name.slice(5).replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
      this.dataset[key] = String(val);
    }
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

  append(...nodes: (MiniElement | string)[]): void {
    for (const node of nodes) {
      if (typeof node === 'string') {
        this._text += node;
      } else {
        if (node.parentNode) node.remove();
        node.parentNode = this;
        this.children.push(node);
      }
    }
  }

  replaceChildren(...nodes: (MiniElement | string)[]): void {
    for (const child of this.children) child.parentNode = null;
    this.children.length = 0;
    this._text = '';
    this.append(...nodes);
  }

  remove(): void {
    if (!this.parentNode) return;
    const idx = this.parentNode.children.indexOf(this);
    if (idx >= 0) this.parentNode.children.splice(idx, 1);
    this.parentNode = null;
  }

  contains(other: unknown): boolean {
    if (other === this) return true;
    return this.children.some((c) => c.contains(other));
  }

  focus(): void {
    this.doc.activeElement = this;
  }

  closest(selector: string): MiniElement | null {
    let cur: MiniElement | null = this;
    while (cur) {
      if (matchesSimpleSelector(cur, selector)) return cur;
      cur = cur.parentNode;
    }
    return null;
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

  dispatchEvent(ev: { type: string; [key: string]: unknown }): boolean {
    for (const cb of [...(this.listeners.get(ev.type) ?? [])]) {
      cb(ev);
    }
    return true;
  }

  click(): void {
    this.dispatchEvent({ type: 'click', target: this });
  }

  querySelector(selector: string): MiniElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): MiniElement[] {
    const out: MiniElement[] = [];
    const visit = (node: MiniElement): void => {
      for (const child of node.children) {
        if (matchesSimpleSelector(child, selector)) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function matchesSimpleSelector(el: MiniElement, selector: string): boolean {
  const parts = selector
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const part of parts) {
    if (part === '[hidden]') {
      if (el.hidden || el.hasAttribute('hidden')) return true;
    } else if (part.startsWith('[data-testid=')) {
      const id = part.slice('[data-testid='.length, -1).replaceAll('"', '').replaceAll("'", '');
      if (el.getAttribute('data-testid') === id) return true;
    } else if (part.startsWith('.')) {
      if (el.classList.contains(part.slice(1))) return true;
    } else if (el.tagName === part.toUpperCase()) {
      return true;
    }
  }
  return false;
}

interface MiniDoc {
  body: MiniElement;
  activeElement: MiniElement | null;
  createElement(tag: string): MiniElement;
}

function createMemoryStorage(): RosterStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function installDom(opts: { search?: string; storage?: RosterStorageLike } = {}) {
  const storage = opts.storage ?? createMemoryStorage();
  const doc: MiniDoc = {
    body: null as unknown as MiniElement,
    activeElement: null,
    createElement(tag: string) {
      return new MiniElement(tag, doc);
    },
  };
  doc.body = new MiniElement('body', doc);
  doc.activeElement = doc.body;

  const win = {
    location: { search: opts.search ?? '' },
    localStorage: storage,
    matchMedia: () => ({ matches: false }),
    HTMLElement: MiniElement,
  };

  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('HTMLElement', MiniElement);
  vi.stubGlobal('Element', MiniElement);
  return { doc, win, storage };
}

function makeIntents(startPrologue?: () => void): HudIntents & { startPrologue?: () => void } {
  return {
    command: vi.fn(),
    flow: vi.fn(),
    openStation: vi.fn(),
    toggleInventory: vi.fn(),
    settings: vi.fn(),
    uiSound: vi.fn(),
    ...(startPrologue ? { startPrologue } : {}),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Title Menu layout & Prologue-aware primary CTA', () => {
  test('renders spacious 720px translucent campaign title screen with roster visually before launch CTA and fresh Lv 1 prologue CTA', () => {
    const { doc } = installDom();
    const startPrologue = vi.fn();
    const intents = makeIntents(startPrologue);
    const ui = createUi(intents);
    const title = createTitle(ui, intents, vi.fn());
    const el = title.el as unknown as MiniElement;
    doc.body.append(el);

    expect(el.style.maxWidth).toBe('720px');
    expect(el.style.padding).toBe('24px 28px');
    expect(el.style.backgroundColor).toBe('rgba(5, 6, 8, 0.92)');

    // Header copy & testids preserved
    expect(el.querySelector('[data-testid=title-outpost-badge]')?.textContent).toBe(
      'OUTPOST-04 // PROJECTION SANCTUARY',
    );
    expect(el.querySelector('[data-testid=title-campaign-subtitle]')?.textContent).toBe(
      'CAMPAIGN // THE LEGEND TO COME',
    );
    expect(el.querySelector('[data-testid=build-label]')).not.toBeNull();

    // Roster is visually placed BEFORE launch buttons via flex order
    const rosterEl = el.querySelector('[data-testid=title-roster]');
    const menuButtonsEl = el.querySelector('.menu-buttons');
    expect(rosterEl?.style.order).toBe('1');
    expect(menuButtonsEl?.style.order).toBe('2');

    // All 6 roster slots exist
    for (let i = 0; i < MAX_CHARACTER_SLOTS; i++) {
      expect(el.querySelector(`[data-testid=roster-slot-${i}]`)).not.toBeNull();
      expect(el.querySelector(`[data-testid=roster-create-${i}]`)).not.toBeNull();
    }

    // Fresh / empty roster shows NEW GAME // ZONE 0 PROLOGUE
    const startBtn = el.querySelector('[data-testid=title-start]');
    const deployBtn = el.querySelector('[data-testid=title-deploy]');
    const settingsBtn = el.querySelector('[data-testid=title-settings]');
    expect(startBtn?.textContent).toBe('NEW GAME // ZONE 0 PROLOGUE');
    expect(startBtn?.getAttribute('data-launch-mode')).toBe('prologue');
    expect(deployBtn?.textContent).toBe('SKIP TO SECTOR I');
    expect(settingsBtn?.textContent).toBe('SETTINGS');

    // Clicking title-start calls startPrologue when provided
    startBtn?.click();
    expect(startPrologue).toHaveBeenCalledTimes(1);
    expect(intents.flow).not.toHaveBeenCalled();

    // Create a fresh Lv 1 unit in slot 0 -> still shows NEW GAME // ZONE 0 PROLOGUE
    el.querySelector('[data-testid=roster-create-0]')?.click();
    expect(el.querySelector('[data-testid=class-guide]')?.textContent).toContain('stagger');
    el.querySelector('[data-testid=roster-profile-arc_technician]')?.click();
    expect(el.querySelector('[data-testid=class-guide]')?.textContent).toContain('Dodge');
    el.querySelector('[data-testid=roster-profile-vanguard_breacher]')?.click();
    el.querySelector('[data-testid=roster-create-confirm]')?.click();
    expect(startBtn?.textContent).toBe('NEW GAME // ZONE 0 PROLOGUE');
    expect(startBtn?.getAttribute('data-launch-mode')).toBe('prologue');
  });

  test('falls back to intents.flow("start") on fresh slot when startPrologue is not provided', () => {
    const { doc } = installDom();
    const intents = makeIntents();
    const ui = createUi(intents);
    const title = createTitle(ui, intents, vi.fn());
    const el = title.el as unknown as MiniElement;
    doc.body.append(el);

    const startBtn = el.querySelector('[data-testid=title-start]');
    expect(startBtn?.textContent).toBe('NEW GAME // ZONE 0 PROLOGUE');
    startBtn?.click();
    expect(intents.flow).toHaveBeenCalledWith('start');
  });

  test('shows CONTINUE // OUTPOST-04 for progressed slots and updates live when switching slots', () => {
    const storage = createMemoryStorage();
    let roster = loadRoster(storage);
    // Slot 0: fresh Lv 1, 0 clears
    roster = createCharacterInSlot(roster, 0, {
      callsign: 'ROOKIE-01',
      chassisProfile: 'vanguard_breacher',
      unitLevel: 1,
      sectorClearedCount: 0,
    });
    // Slot 1: progressed (Lv 3, 2 sectors cleared) — becomes active slot
    roster = createCharacterInSlot(roster, 1, {
      callsign: 'VETERAN-02',
      chassisProfile: 'arc_technician',
      unitLevel: 3,
      sectorClearedCount: 2,
    });
    saveRoster(roster, storage);

    const { doc } = installDom({ storage });
    const startPrologue = vi.fn();
    const intents = makeIntents(startPrologue);
    const ui = createUi(intents);
    const title = createTitle(ui, intents, vi.fn());
    const el = title.el as unknown as MiniElement;
    doc.body.append(el);

    const startBtn = el.querySelector('[data-testid=title-start]');
    expect(startBtn?.textContent).toBe('CONTINUE // OUTPOST-04');
    expect(startBtn?.getAttribute('data-launch-mode')).toBe('continue');

    // Progressed slot launches via intents.flow('start'), not startPrologue
    startBtn?.click();
    expect(intents.flow).toHaveBeenCalledWith('start');
    expect(startPrologue).not.toHaveBeenCalled();

    // Selecting fresh slot 0 updates CTA back to NEW GAME // ZONE 0 PROLOGUE
    el.querySelector('[data-testid=roster-select-0]')?.click();
    expect(startBtn?.textContent).toBe('NEW GAME // ZONE 0 PROLOGUE');
    expect(startBtn?.getAttribute('data-launch-mode')).toBe('prologue');

    // Selecting progressed slot 1 switches CTA back to CONTINUE // OUTPOST-04
    el.querySelector('[data-testid=roster-select-1]')?.click();
    expect(startBtn?.textContent).toBe('CONTINUE // OUTPOST-04');
    expect(startBtn?.getAttribute('data-launch-mode')).toBe('continue');
  });

  test('isFreshOperativeSlot distinguishes fresh Lv 1 slots from progressed slots', () => {
    expect(isFreshOperativeSlot(null)).toBe(true);
    expect(
      isFreshOperativeSlot({
        slotIndex: 0,
        id: 'u1',
        callsign: 'K-04',
        chassisProfile: 'vanguard_breacher',
        unitLevel: 1,
        sectorClearedCount: 0,
        lastPlayedAt: '2026-12-20T00:00:00Z',
        saveData: null,
      }),
    ).toBe(true);
    expect(
      isFreshOperativeSlot({
        slotIndex: 0,
        id: 'u2',
        callsign: 'K-04',
        chassisProfile: 'vanguard_breacher',
        unitLevel: 2,
        sectorClearedCount: 0,
        lastPlayedAt: '2026-12-20T00:00:00Z',
        saveData: null,
      }),
    ).toBe(false);
    expect(
      isFreshOperativeSlot({
        slotIndex: 0,
        id: 'u3',
        callsign: 'K-04',
        chassisProfile: 'vanguard_breacher',
        unitLevel: 1,
        sectorClearedCount: 1,
        lastPlayedAt: '2026-12-20T00:00:00Z',
        saveData: null,
      }),
    ).toBe(false);
  });
});

describe('createPrologueBanner live onboarding HUD widget', () => {
  function baseState(prologue: PrologueBannerHudState['prologue']): PrologueBannerHudState {
    return {
      ...initialHudState(),
      flow: 'playing',
      prologue,
    };
  }

  test('renders all prologue beats with step label, headline, cyan progress bar, and skip callback', () => {
    const { doc } = installDom({ search: '' });
    const onSkip = vi.fn();
    const banner = createPrologueBanner(onSkip);
    const el = banner.el as unknown as MiniElement;
    doc.body.append(el);

    // Breathing room styles so banner never crowds the top header
    expect(el.style.marginTop).toBe('14px');
    expect(el.style.padding).toBe('12px 18px');

    // Initially hidden before update
    expect(el.hidden).toBe(true);

    // Beat 1: MOVE
    banner.update(
      baseState({
        active: true,
        step: 'move',
        distanceMovedMeters: 2,
        dashesTriggered: 0,
        hostilesDefeated: 0,
        prologueCompleted: false,
      }),
    );
    expect(el.hidden).toBe(false);
    expect(el.getAttribute('data-active')).toBe('true');
    expect(el.getAttribute('data-step')).toBe('move');
    expect(el.querySelector('[data-testid=prologue-step]')?.textContent).toBe(
      'SECTOR I · ZONE 0 // STEP 1 OF 4',
    );
    expect(el.querySelector('[data-testid=prologue-headline]')?.textContent).toBe(
      'MOVE FORWARD — WASD or Left-Click',
    );
    expect(el.querySelector('[data-testid=prologue-progress-fill]')?.style.width).toBe('13%');

    // Beat 2: DASH
    banner.update(
      baseState({
        active: true,
        step: 'dash',
        distanceMovedMeters: 4,
        dashesTriggered: 0,
        hostilesDefeated: 0,
        prologueCompleted: false,
      }),
    );
    expect(el.querySelector('[data-testid=prologue-step]')?.textContent).toBe(
      'SECTOR I · ZONE 0 // STEP 2 OF 4',
    );
    expect(el.querySelector('[data-testid=prologue-headline]')?.textContent).toBe(
      'DASH — Press Space to Evade',
    );
    expect(el.querySelector('[data-testid=prologue-progress-fill]')?.style.width).toBe('25%');

    // Beat 3: COMBAT (0/3 -> 2/3)
    banner.update(
      baseState({
        active: true,
        step: 'combat',
        hostilesDefeated: 0,
        prologueCompleted: false,
      }),
    );
    expect(el.querySelector('[data-testid=prologue-step]')?.textContent).toBe(
      'SECTOR I · ZONE 0 // STEP 3 OF 4',
    );
    expect(el.querySelector('[data-testid=prologue-headline]')?.textContent).toBe(
      'ATTACK — Click hostiles to fight (0/3)',
    );
    expect(el.querySelector('[data-testid=prologue-progress-fill]')?.style.width).toBe('50%');

    banner.update(
      baseState({
        active: true,
        step: 'combat',
        hostilesDefeated: 2,
        prologueCompleted: false,
      }),
    );
    expect(el.querySelector('[data-testid=prologue-headline]')?.textContent).toBe(
      'ATTACK — Click hostiles to fight (2/3)',
    );
    expect(el.querySelector('[data-testid=prologue-progress-fill]')?.style.width).toBe('67%');

    // Beat 4: GEAR pickup & equip
    banner.update(
      baseState({
        active: true,
        step: 'pickup_and_equip',
        hostilesDefeated: 3,
        sampleItemSpawned: true,
        sampleItemPickedUp: false,
        sampleItemEquipped: false,
        prologueCompleted: false,
      }),
    );
    expect(el.querySelector('[data-testid=prologue-headline]')?.textContent).toContain('pick it up');
    banner.update(
      baseState({
        active: true,
        step: 'pickup_and_equip',
        hostilesDefeated: 3,
        sampleItemSpawned: true,
        sampleItemPickedUp: true,
        sampleItemEquipped: false,
        prologueCompleted: false,
      }),
    );
    expect(el.querySelector('[data-testid=prologue-step]')?.textContent).toBe(
      'SECTOR I · ZONE 0 // STEP 4 OF 4',
    );
    expect(el.querySelector('[data-testid=prologue-headline]')?.textContent).toBe(
      'EQUIP — Open inventory [I] and click the white gear',
    );
    expect(el.querySelector('[data-testid=prologue-progress-fill]')?.style.width).toBe('87%');

    // Final beat: ENTER OUTPOST-04
    banner.update(
      baseState({
        active: true,
        step: 'enter_hub',
        hostilesDefeated: 3,
        outpostGateOpen: true,
        prologueCompleted: false,
      }),
    );
    expect(el.querySelector('[data-testid=prologue-step]')?.textContent).toBe(
      'SECTOR I · ZONE 0 // FINAL OBJECTIVE',
    );
    expect(el.querySelector('[data-testid=prologue-headline]')?.textContent).toBe(
      'EXIT — Press [E] at the Gate to Outpost-04',
    );
    expect(el.getAttribute('data-on-route')).toBe('false');

    // On the way to the place of the next step: the route line instead of the prompt
    for (const [step, reached] of [
      ['dash', 0],
      ['combat', 1],
      ['enter_hub', 2],
    ] as const) {
      const prologue = { active: true, step, hostilesDefeated: 0, prologueCompleted: false };
      banner.update(baseState({ ...prologue, placesReached: reached }));
      expect(el.getAttribute('data-on-route')).toBe('true');
      expect(el.querySelector('[data-testid=prologue-headline]')?.textContent).toBe(
        'FOLLOW THE CYAN MARKERS',
      );
      banner.update(baseState({ ...prologue, placesReached: reached + 1 }));
      expect(el.getAttribute('data-on-route')).toBe('false');
    }
    expect(el.querySelector('[data-testid=prologue-progress-fill]')?.style.width).toBe('100%');

    // Skip button fires callback
    const skipBtn = el.querySelector('[data-testid=prologue-skip]');
    expect(skipBtn?.textContent).toBe('[SKIP TUTORIAL]');
    skipBtn?.click();
    expect(onSkip).toHaveBeenCalledTimes(1);

    // Hides immediately when prologueCompleted === true
    banner.update(
      baseState({
        active: true,
        step: 'complete',
        hostilesDefeated: 3,
        prologueCompleted: true,
      }),
    );
    expect(el.hidden).toBe(true);
    expect(el.getAttribute('data-active')).toBe('false');

    banner.dispose();
    expect(doc.body.children).toHaveLength(0);
  });

  test('stays hidden when prologue.active is false or in ?test=1 mode', () => {
    const { doc, win } = installDom({ search: '' });
    const banner = createPrologueBanner();
    const el = banner.el as unknown as MiniElement;
    doc.body.append(el);

    // Inactive prologue -> hidden
    banner.update(
      baseState({
        active: false,
        step: 'move',
        hostilesDefeated: 0,
        prologueCompleted: false,
      }),
    );
    expect(el.hidden).toBe(true);

    // Active prologue in normal mode -> visible
    banner.update(
      baseState({
        active: true,
        step: 'move',
        hostilesDefeated: 0,
        prologueCompleted: false,
      }),
    );
    expect(el.hidden).toBe(false);

    // Switch to ?test=1 -> hidden even when active and incomplete
    win.location.search = '?test=1';
    banner.update(
      baseState({
        active: true,
        step: 'move',
        hostilesDefeated: 0,
        prologueCompleted: false,
      }),
    );
    expect(el.hidden).toBe(true);
    banner.dispose();
  });
});
