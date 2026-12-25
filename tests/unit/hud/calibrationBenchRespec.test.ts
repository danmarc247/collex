import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  createCharacterInSlot,
  createEmptyRoster,
  getActiveSlot,
  loadRoster,
  type RosterStorageLike,
  saveRoster,
  updateActiveSlotChassisProfile,
} from '../../../src/game/contracts/rosterStorage';
import {
  CALIBRATION_BENCH_STYLE_TESTID,
  computeCalibrationRespecCost,
  createCalibrationBenchPanel,
} from '../../../src/game/hud/stations/calibrationBench';
import { CHASSIS_PROFILE_IDS, CHASSIS_PROFILES } from '../../../src/sim/systems/chassisProfiles';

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

class MiniClassList {
  private readonly set = new Set<string>();
  contains(cls: string): boolean {
    return this.set.has(cls);
  }
  add(...tokens: string[]): void {
    for (const t of tokens) if (t) this.set.add(t);
  }
  remove(...tokens: string[]): void {
    for (const t of tokens) this.set.delete(t);
  }
  toggle(cls: string, force?: boolean): boolean {
    const next = force ?? !this.set.has(cls);
    if (next) this.set.add(cls);
    else this.set.delete(cls);
    return next;
  }
  toString(): string {
    return [...this.set].join(' ');
  }
}

class MiniElement {
  readonly tagName: string;
  readonly children: MiniElement[] = [];
  readonly attrs = new Map<string, string>();
  readonly styleStore = new Map<string, string>();
  readonly classList = new MiniClassList();
  readonly style = {
    getPropertyValue: (p: string) => this.styleStore.get(p) ?? '',
    setProperty: (p: string, v: string) => {
      this.styleStore.set(p, v);
    },
    removeProperty: (p: string) => {
      this.styleStore.delete(p);
    },
  };
  parentNode: MiniElement | null = null;
  parentElement: MiniElement | null = null;
  hidden = false;
  disabled = false;
  tabIndex = -1;
  private _text = '';
  private listeners = new Map<string, Set<(e: unknown) => void>>();

  constructor(
    tag: string,
    private readonly doc: { activeElement: MiniElement | null; body: MiniElement; head: MiniElement },
  ) {
    this.tagName = tag.toUpperCase();
  }

  get className(): string {
    return this.classList.toString();
  }

  set className(value: string) {
    this.attrs.set('class', value);
    for (const c of value.split(/\s+/).filter(Boolean)) this.classList.add(c);
  }

  get textContent(): string {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }

  set textContent(value: string) {
    this._text = String(value ?? '');
    this.children.length = 0;
  }

  setAttribute(name: string, value: string): void {
    this.attrs.set(name, value);
    if (name === 'class') this.className = value;
    if (name === 'hidden') this.hidden = true;
    if (name === 'disabled') this.disabled = true;
    if (name === 'tabindex') this.tabIndex = Number(value);
  }

  getAttribute(name: string): string | null {
    if (name === 'class') return this.className || null;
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
        node.remove();
        node.parentNode = this;
        node.parentElement = this;
        this.children.push(node);
      }
    }
  }

  remove(): void {
    if (!this.parentNode) return;
    const idx = this.parentNode.children.indexOf(this);
    if (idx >= 0) this.parentNode.children.splice(idx, 1);
    this.parentNode = null;
    this.parentElement = null;
  }

  focus(): void {
    this.doc.activeElement = this;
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
    shiftKey?: boolean;
    preventDefault?: () => void;
    stopPropagation?: () => void;
  }): void {
    const e = {
      ...evt,
      preventDefault: evt.preventDefault ?? (() => {}),
      stopPropagation: evt.stopPropagation ?? (() => {}),
    };
    for (const fn of this.listeners.get(evt.type) ?? []) fn(e);
  }

  click(): void {
    this.dispatchEvent({ type: 'click' });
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
        if (parts.some((p) => matchesSimple(child, p))) out.push(child);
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
  const testidMatch = sel.match(/^\[data-testid=(?:"([^"]+)"|([^\]]+))\]$/);
  if (testidMatch) return el.getAttribute('data-testid') === (testidMatch[1] ?? testidMatch[2]);
  if (sel.startsWith('.')) {
    return sel
      .slice(1)
      .split('.')
      .every((c) => el.classList.contains(c));
  }
  if (sel.startsWith('#')) return el.getAttribute('id') === sel.slice(1);
  if (sel === 'button') return el.tagName === 'BUTTON';
  return false;
}

function installMiniDom(storage?: RosterStorageLike) {
  const docState: { activeElement: MiniElement | null; body: MiniElement; head: MiniElement } = {
    activeElement: null,
    body: null as unknown as MiniElement,
    head: null as unknown as MiniElement,
  };
  docState.body = new MiniElement('body', docState);
  docState.head = new MiniElement('head', docState);
  const doc = {
    get activeElement() {
      return docState.activeElement;
    },
    body: docState.body,
    head: docState.head,
    createElement: (tag: string) => new MiniElement(tag, docState),
    querySelector: (sel: string) => docState.body.querySelector(sel) ?? docState.head.querySelector(sel),
    querySelectorAll: (sel: string) => [
      ...docState.body.querySelectorAll(sel),
      ...docState.head.querySelectorAll(sel),
    ],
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

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Dr. Maren Solis Calibration Bench respec cost & roster sync', () => {
  test('respec is FREE up to Unit Level 10 and charges 40 + (unitLevel - 10) * 15 Scrip above Level 10', () => {
    for (const lvl of [0, 1, 5, 6, 10]) {
      const cost = computeCalibrationRespecCost(lvl);
      expect(cost.free).toBe(true);
      expect(cost.scrip).toBe(0);
      expect(cost.badgeText).toBe('FREE (<= LV 10)');
    }

    expect(computeCalibrationRespecCost(11)).toEqual({
      unitLevel: 11,
      scrip: 55,
      free: false,
      badgeText: '55 SCRIP',
    });
    expect(computeCalibrationRespecCost(12)).toEqual({
      unitLevel: 12,
      scrip: 70,
      free: false,
      badgeText: '70 SCRIP',
    });
    expect(computeCalibrationRespecCost(16)).toEqual({
      unitLevel: 16,
      scrip: 130,
      free: false,
      badgeText: '130 SCRIP',
    });
    expect(computeCalibrationRespecCost(20)).toEqual({
      unitLevel: 20,
      scrip: 190,
      free: false,
      badgeText: '190 SCRIP',
    });
  });

  test('updateActiveSlotChassisProfile persists active slot profile change immediately without touching other fields', () => {
    const storage = createMemoryStorage();
    let roster = createCharacterInSlot(createEmptyRoster(), 1, {
      callsign: 'K-04',
      chassisProfile: 'vanguard_breacher',
      unitLevel: 12,
      sectorClearedCount: 2,
      lastPlayedAt: '2026-12-20T10:00:00.000Z',
    });
    roster = createCharacterInSlot(roster, 3, {
      callsign: 'OBS-3',
      chassisProfile: 'optic_marksman',
      unitLevel: 4,
    });
    // Select slot 1 as active
    roster = { ...roster, activeSlotIndex: 1 };
    saveRoster(roster, storage);

    const updated = updateActiveSlotChassisProfile('arc_technician', storage);
    expect(getActiveSlot(updated)?.chassisProfile).toBe('arc_technician');
    expect(getActiveSlot(updated)?.callsign).toBe('K-04');
    expect(getActiveSlot(updated)?.unitLevel).toBe(12);
    expect(getActiveSlot(updated)?.sectorClearedCount).toBe(2);

    // Reload directly from storage to confirm immediate persistence
    const reloaded = loadRoster(storage);
    expect(reloaded.activeSlotIndex).toBe(1);
    expect(getActiveSlot(reloaded)?.chassisProfile).toBe('arc_technician');
    expect(reloaded.slots[3]?.chassisProfile).toBe('optic_marksman');
  });

  test('updateActiveSlotChassisProfile works with global localStorage and safely no-ops on empty roster', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);

    const emptyResult = updateActiveSlotChassisProfile('optic_marksman');
    expect(getActiveSlot(emptyResult)).toBeNull();

    const seeded = createCharacterInSlot(loadRoster(), 0, {
      callsign: 'K-04',
      chassisProfile: 'vanguard_breacher',
      unitLevel: 8,
    });
    saveRoster(seeded);

    updateActiveSlotChassisProfile('optic_marksman');
    expect(getActiveSlot(loadRoster())?.chassisProfile).toBe('optic_marksman');
  });
});

describe('createCalibrationBenchPanel HUD', () => {
  test('renders all 3 Chassis Profiles, current-level bonuses, Lv 16+ keystone previews, and zero forbidden "class" terminology', () => {
    const doc = installMiniDom();
    const panel = createCalibrationBenchPanel({
      root: doc.body as unknown as HTMLElement,
      visible: true,
    });

    panel.update({
      activeProfileId: 'vanguard_breacher',
      unitLevel: 8,
      scrip: 200,
    });

    const panelEl = panel.el as unknown as MiniElement;
    expect(panelEl.getAttribute('role')).toBe('dialog');
    expect(panelEl.getAttribute('aria-modal')).toBe('true');
    expect(panelEl.textContent).toContain('DR. MAREN SOLIS');
    expect(panelEl.textContent).toContain('CALIBRATION BENCH // CHASSIS PROFILES');

    // Never use "class" or "classes" in player-facing text
    expect(panelEl.textContent).not.toMatch(/\bclass(es)?\b/i);

    for (const profileId of CHASSIS_PROFILE_IDS) {
      const def = CHASSIS_PROFILES[profileId];
      const card = panelEl.querySelector(`[data-testid=calibration-profile-${profileId}]`);
      expect(card).not.toBeNull();
      expect(card?.textContent).toContain(def.name);

      // Lv 8 unlocks Mid Perk, and Lv 16+ Keystone preview is always visible
      expect(card?.textContent).toContain(def.midPerk.name);
      const keystone = panelEl.querySelector(`[data-testid=calibration-keystone-${profileId}]`);
      expect(keystone).not.toBeNull();
      expect(keystone?.textContent).toContain(def.endgameKeystone.name);
      expect(keystone?.getAttribute('data-unlocked')).toBe('false');
    }

    // At Lv 8, fee is FREE (<= LV 10)
    const costBadge = panelEl.querySelector('[data-testid=calibration-cost-badge]');
    expect(costBadge?.textContent).toBe('FREE (<= LV 10)');
    expect(costBadge?.getAttribute('data-free')).toBe('true');

    // At Lv 16+, keystones mark unlocked and fee updates to 130 SCRIP
    panel.update({
      activeProfileId: 'vanguard_breacher',
      unitLevel: 16,
      scrip: 130,
    });
    expect(panelEl.querySelector('[data-testid=calibration-cost-badge]')?.textContent).toBe('130 SCRIP');
    expect(
      panelEl
        .querySelector('[data-testid=calibration-keystone-optic_marksman]')
        ?.getAttribute('data-unlocked'),
    ).toBe('true');
    expect(panelEl.textContent).not.toMatch(/\bclass(es)?\b/i);

    panel.dispose();
  });

  test('disables APPLY RECONFIGURATION when target equals active profile or Scrip is insufficient, and applies + syncs roster when valid', () => {
    const storage = createMemoryStorage();
    const doc = installMiniDom(storage);
    saveRoster(
      createCharacterInSlot(createEmptyRoster(), 0, {
        callsign: 'K-04',
        chassisProfile: 'vanguard_breacher',
        unitLevel: 12,
      }),
      storage,
    );

    const onApply = vi.fn();
    const onClose = vi.fn();
    const panel = createCalibrationBenchPanel({
      root: doc.body as unknown as HTMLElement,
      visible: true,
      storage,
      onApplyReconfiguration: onApply,
      onClose,
    });

    // Level 12 => 40 + (12 - 10)*15 = 70 SCRIP
    panel.update({
      activeProfileId: 'vanguard_breacher',
      unitLevel: 12,
      scrip: 50,
    });

    const panelEl = panel.el as unknown as MiniElement;
    const applyBtn = panelEl.querySelector('[data-testid=calibration-apply-btn]');
    expect(applyBtn).not.toBeNull();
    // Initially active profile is selected -> disabled
    expect(applyBtn?.disabled).toBe(true);
    expect(applyBtn?.getAttribute('aria-disabled')).toBe('true');

    // Select Arc Technician while Scrip is only 50 (< 70) -> still disabled
    panelEl.querySelector('[data-testid=calibration-profile-arc_technician]')?.click();
    expect(panel.getSelectedProfileId()).toBe('arc_technician');
    expect(applyBtn?.disabled).toBe(true);
    expect(applyBtn?.getAttribute('aria-disabled')).toBe('true');
    expect(panelEl.querySelector('[data-testid=calibration-cost-badge]')?.textContent).toBe('70 SCRIP');

    applyBtn?.click();
    expect(onApply).not.toHaveBeenCalled();
    expect(getActiveSlot(loadRoster(storage))?.chassisProfile).toBe('vanguard_breacher');

    // Grant 100 Scrip -> now affordable (70 <= 100) and enabled
    panel.update({
      activeProfileId: 'vanguard_breacher',
      unitLevel: 12,
      scrip: 100,
    });
    expect(applyBtn?.disabled).toBe(false);
    expect(applyBtn?.getAttribute('aria-disabled')).toBe('false');

    applyBtn?.click();
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith({
      previousProfileId: 'vanguard_breacher',
      nextProfileId: 'arc_technician',
      unitLevel: 12,
      scripCost: 70,
      free: false,
    });
    expect(getActiveSlot(loadRoster(storage))?.chassisProfile).toBe('arc_technician');
    expect(panelEl.querySelector('[data-testid=calibration-scrip]')?.textContent).toBe('SCRIP: 30');
    expect(panelEl.querySelector('[data-testid=calibration-active-profile]')?.textContent).toContain(
      'Arc Technician',
    );
    // After reconfiguration completes, target === active -> disabled again
    expect(applyBtn?.disabled).toBe(true);

    // Escape closes panel
    panelEl.dispatchEvent({ type: 'keydown', key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    panel.dispose();
    expect(doc.head.querySelector(`[data-testid=${CALIBRATION_BENCH_STYLE_TESTID}]`)).toBeNull();
  });

  test('free reconfiguration at Unit Level 10 succeeds with 0 Scrip and syncs Optic Marksman to rosterStorage', () => {
    const storage = createMemoryStorage();
    const doc = installMiniDom(storage);
    saveRoster(
      createCharacterInSlot(createEmptyRoster(), 2, {
        callsign: 'K-04',
        chassisProfile: 'arc_technician',
        unitLevel: 10,
      }),
      storage,
    );

    const onApply = vi.fn();
    const panel = createCalibrationBenchPanel({
      root: doc.body as unknown as HTMLElement,
      visible: true,
      storage,
      onApplyReconfiguration: onApply,
    });

    panel.update({
      activeProfileId: 'arc_technician',
      unitLevel: 10,
      scrip: 0,
    });

    const panelEl = panel.el as unknown as MiniElement;
    expect(panelEl.querySelector('[data-testid=calibration-cost-badge]')?.textContent).toBe(
      'FREE (<= LV 10)',
    );

    panelEl.querySelector('[data-testid=calibration-profile-optic_marksman]')?.click();
    const applyBtn = panelEl.querySelector('[data-testid=calibration-apply-btn]');
    expect(applyBtn?.disabled).toBe(false);

    applyBtn?.click();
    expect(onApply).toHaveBeenCalledWith({
      previousProfileId: 'arc_technician',
      nextProfileId: 'optic_marksman',
      unitLevel: 10,
      scripCost: 0,
      free: true,
    });
    expect(getActiveSlot(loadRoster(storage))?.chassisProfile).toBe('optic_marksman');

    panel.dispose();
  });
});
