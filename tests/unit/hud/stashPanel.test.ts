import { afterEach, describe, expect, test, vi } from 'vitest';
import { createStashPanel, type StashPanelViewModel } from '../../../src/game/hud/stashPanel';
import {
  createEmptyLoadouts,
  LOADOUT_PRESET_COUNT,
  type LoadoutPreset,
  saveLoadoutPreset,
} from '../../../src/sim/economy/loadouts';
import {
  bulkScrapUnlockedTier1,
  createEmptyStash,
  quickPrepSummary,
  STASH_SLOTS_PER_TAB,
  STASH_TABS,
  type StashItem,
} from '../../../src/sim/economy/stash';
import { generateItem, starterInventory, TIER_COLORS } from '../../../src/sim/items';
import { createRng } from '../../../src/sim/rng';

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

class StubEvent {
  type: string;
  key = '';
  shiftKey = false;
  defaultPrevented = false;
  propagationStopped = false;
  target: StubElement | null = null;

  constructor(type: string, init: { key?: string; shiftKey?: boolean; target?: StubElement | null } = {}) {
    this.type = type;
    this.key = init.key ?? '';
    this.shiftKey = init.shiftKey ?? false;
    this.target = init.target ?? null;
  }

  preventDefault(): void {
    this.defaultPrevented = true;
  }

  stopPropagation(): void {
    this.propagationStopped = true;
  }
}

class StubElement {
  tagName: string;
  id = '';
  classList = new StubClassList();
  private _text = '';
  hidden = false;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  focused = false;
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();
  private listeners = new Map<string, Array<(e: StubEvent) => void>>();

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
  }

  get textContent(): string {
    return this._text + this.children.map((c) => c.textContent).join('');
  }

  set textContent(value: string) {
    this._text = value;
    this.children = [];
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
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
    if (name === 'id') this.id = '';
    if (name === 'hidden') this.hidden = false;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') {
        this._text += n;
      } else {
        n.parentElement = this;
        this.children.push(n);
      }
    }
  }

  remove(): void {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx >= 0) this.parentElement.children.splice(idx, 1);
    this.parentElement = null;
  }

  addEventListener(type: string, fn: (e: StubEvent) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  dispatchEvent(e: StubEvent): void {
    const list = this.listeners.get(e.type) ?? [];
    for (const fn of list) fn(e);
  }

  click(): void {
    if (this.hasAttribute('disabled')) return;
    this.dispatchEvent(new StubEvent('click', { target: this }));
  }

  focus(): void {
    this.focused = true;
    activeElementRef.current = this;
  }

  contains(other: StubElement | null): boolean {
    let cur = other;
    while (cur) {
      if (cur === this) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  closest(selector: string): StubElement | null {
    let cur: StubElement | null = this;
    while (cur) {
      if (selector === '[hidden]' && cur.hidden) return cur;
      if (selector.startsWith('.') && cur.classList.contains(selector.slice(1))) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): StubElement[] {
    const parts = selector.split(',').map((s) => s.trim());
    const out: StubElement[] = [];
    const matchesPart = (el: StubElement, part: string): boolean => {
      if (part.startsWith('.')) {
        const cls = part.slice(1).split(/[\s:>]+/)[0] ?? '';
        return el.classList.contains(cls);
      }
      if (part.startsWith('[data-testid=')) {
        const id = part.slice('[data-testid='.length, -1).replaceAll('"', '').replaceAll("'", '');
        return el.getAttribute('data-testid') === id;
      }
      if (part.startsWith('button')) {
        if (el.tagName !== 'BUTTON') return false;
        if (part.includes(':not([disabled])') && el.hasAttribute('disabled')) return false;
        return true;
      }
      if (part === '[href]') return el.hasAttribute('href');
      if (part.startsWith('[tabindex]')) return el.hasAttribute('tabindex');
      return el.tagName === part.toUpperCase();
    };
    const visit = (el: StubElement): void => {
      for (const child of el.children) {
        if (parts.some((p) => matchesPart(child, p))) out.push(child);
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

const activeElementRef: { current: StubElement | null } = { current: null };

function installDom(withHead = true) {
  const head = withHead ? new StubElement('head') : undefined;
  const body = new StubElement('body');
  activeElementRef.current = body;
  const doc = {
    head,
    body,
    get activeElement() {
      return activeElementRef.current;
    },
    createElement: (tag: string) => new StubElement(tag),
    querySelectorAll: (selector: string) => body.querySelectorAll(selector),
  };
  vi.stubGlobal('document', doc);
  return { doc, head, body };
}

function makeStashItem(
  id: number,
  opts: { tier?: 1 | 2 | 3 | 4 | 5 | 6; name?: string; locked?: boolean } = {},
): StashItem {
  const rng = createRng(100 + id);
  const item = generateItem(
    rng,
    { nextId: id },
    {
      level: 3,
      tier: opts.tier ?? 2,
      kind: 'weapon',
    },
  ) as StashItem;
  if (opts.name) item.name = opts.name;
  if (opts.locked !== undefined) item.locked = opts.locked;
  return item;
}

function makeBaseViewModel(): StashPanelViewModel {
  const rng = createRng(7);
  const inv = starterInventory(rng);
  inv.currencies.scrip = 250;
  inv.stims = 2;
  inv.items = [];

  const t1UnlockedA = makeStashItem(50, { tier: 1, name: 'Scrap Pipe A', locked: false });
  t1UnlockedA.value = 10;
  const t1UnlockedB = makeStashItem(51, { tier: 1, name: 'Scrap Pipe B', locked: false });
  t1UnlockedA.junk = true;
  t1UnlockedB.junk = true;
  t1UnlockedB.value = 14;
  const t1Locked = makeStashItem(52, { tier: 1, name: 'Heirloom Wrench', locked: true });
  t1Locked.value = 25;
  inv.items.push(t1UnlockedA, t1UnlockedB, t1Locked);

  const stash = createEmptyStash();
  const tab0 = stash.tabs[0];
  const tab1 = stash.tabs[1];
  const tab2 = stash.tabs[2];
  if (tab0) {
    tab0[0] = makeStashItem(101, { tier: 5, name: 'Auteur Halberd', locked: true });
    tab0[4] = makeStashItem(102, { tier: 2, name: 'Field Baton', locked: false });
  }
  if (tab1) {
    tab1[2] = makeStashItem(201, { tier: 4, name: 'Violet Lens Rig', locked: false });
  }
  if (tab2) {
    tab2[39] = makeStashItem(301, { tier: 6, name: 'Unredacted Core', locked: true });
  }

  const presets: (LoadoutPreset | null)[] = createEmptyLoadouts();
  saveLoadoutPreset(presets, 0, inv, {
    name: 'BREACHER RIG',
    skills: ['overdrive', 'flash_cut', null, 'vent'],
  });

  const quickPrep = quickPrepSummary(inv, { level: 3, activeAilments: ['burn'] });
  const bulkScrap = bulkScrapUnlockedTier1(inv, { dryRun: true });

  return {
    stash,
    presets,
    quickPrep,
    bulkScrap,
    scrip: inv.currencies.scrip,
  };
}

function asStub(el: unknown): StubElement {
  return el as StubElement;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('createStashPanel', () => {
  test('mounts accessible dialog shell, scoped style with >= 12px typography floor, and toggles visibility', () => {
    const { head, body } = installDom(true);
    const panel = createStashPanel({}, body as unknown as HTMLElement);
    const rootEl = asStub(panel.el);

    expect(rootEl.getAttribute('role')).toBe('dialog');
    expect(rootEl.getAttribute('aria-modal')).toBe('true');
    expect(rootEl.getAttribute('aria-labelledby')).toBe('stash-panel-title');
    expect(rootEl.hidden).toBe(true);
    expect(panel.isVisible()).toBe(false);

    // Scoped <style> mounted once in <head> with >= 12px typography floor
    const styles = head?.querySelectorAll('[data-testid="stash-panel-style"]') ?? [];
    expect(styles).toHaveLength(1);
    const cssText = styles[0]?.textContent ?? '';
    const fontSizeMatches = [...cssText.matchAll(/font-size:\s*([0-9.]+)px/g)];
    expect(fontSizeMatches.length).toBeGreaterThan(0);
    for (const match of fontSizeMatches) {
      expect(Number(match[1])).toBeGreaterThanOrEqual(12);
    }

    // Creating a second panel does not duplicate <style>
    const panel2 = createStashPanel({}, body as unknown as HTMLElement);
    expect(head?.querySelectorAll('[data-testid="stash-panel-style"]') ?? []).toHaveLength(1);

    panel.setVisible(true);
    expect(panel.isVisible()).toBe(true);
    expect(rootEl.hidden).toBe(false);
    expect(rootEl.getAttribute('data-visible')).toBe('true');
    expect(rootEl.getAttribute('aria-hidden')).toBe('false');

    panel.setVisible(false);
    expect(panel.isVisible()).toBe(false);
    expect(rootEl.hidden).toBe(true);
    expect(rootEl.getAttribute('aria-hidden')).toBe('true');

    // Disposing first keeps style while second panel remains; disposing second cleans up style
    panel.dispose();
    expect(head?.querySelectorAll('[data-testid="stash-panel-style"]') ?? []).toHaveLength(1);
    panel2.dispose();
    expect(head?.querySelectorAll('[data-testid="stash-panel-style"]') ?? []).toHaveLength(0);
  });

  test('renders 3 stash tabs and 40-slot grid with tier bars, item names, lock badges, and withdraw callbacks', () => {
    const { body } = installDom(true);
    const onSelectTab = vi.fn();
    const onWithdraw = vi.fn();
    const panel = createStashPanel({ onSelectTab, onWithdraw }, body as unknown as HTMLElement);
    const vm = makeBaseViewModel();

    panel.update(vm);
    const rootEl = asStub(panel.el);

    expect(asStub(rootEl.querySelector('[data-testid="stash-scrip"]')).textContent).toBe('SCRIP: 250');

    // 3 tab buttons: TAB 1, TAB 2, TAB 3
    for (let t = 0; t < STASH_TABS; t++) {
      const tabBtn = asStub(rootEl.querySelector(`[data-testid="stash-tab-${t}"]`));
      expect(tabBtn.textContent).toBe(`TAB ${t + 1}`);
      expect(tabBtn.getAttribute('role')).toBe('tab');
      expect(tabBtn.getAttribute('aria-selected')).toBe(t === 0 ? 'true' : 'false');
    }

    // 40 slots rendered for Tab 1
    const slots = asStub(rootEl.querySelector('[data-testid="stash-grid"]')).querySelectorAll('.stash-slot');
    expect(slots).toHaveLength(STASH_SLOTS_PER_TAB);
    expect(asStub(rootEl.querySelector('[data-testid="stash-occupancy"]')).textContent).toBe('2 / 40 SLOTS');

    // Slot 0: Tier 5 locked item
    const slot0 = asStub(rootEl.querySelector('[data-testid="stash-slot-0"]'));
    const tierBar0 = asStub(rootEl.querySelector('[data-testid="stash-slot-tier-bar-0"]'));
    const name0 = asStub(rootEl.querySelector('[data-testid="stash-slot-name-0"]'));
    const lock0 = asStub(rootEl.querySelector('[data-testid="stash-slot-lock-0"]'));
    const expectedT5Color = `#${(TIER_COLORS[5] & 0xffffff).toString(16).padStart(6, '0')}`;
    expect(tierBar0.style.getPropertyValue('background')).toBe(expectedT5Color);
    expect(name0.textContent).toBe('Auteur Halberd');
    expect(lock0.hidden).toBe(false);
    expect(lock0.textContent).toBe('LOCKED');
    expect(slot0.hasAttribute('disabled')).toBe(false);

    // Slot 4: Tier 2 unlocked item
    const slot4 = asStub(rootEl.querySelector('[data-testid="stash-slot-4"]'));
    const name4 = asStub(rootEl.querySelector('[data-testid="stash-slot-name-4"]'));
    const lock4 = asStub(rootEl.querySelector('[data-testid="stash-slot-lock-4"]'));
    expect(name4.textContent).toBe('Field Baton');
    expect(lock4.hidden).toBe(true);

    // Clicking occupied slots emits onWithdraw(tab, slot); empty slots do not
    slot0.click();
    slot4.click();
    const emptySlot1 = asStub(rootEl.querySelector('[data-testid="stash-slot-1"]'));
    expect(emptySlot1.hasAttribute('disabled')).toBe(true);
    emptySlot1.click();
    expect(onWithdraw).toHaveBeenCalledTimes(2);
    expect(onWithdraw).toHaveBeenNthCalledWith(1, 0, 0);
    expect(onWithdraw).toHaveBeenNthCalledWith(2, 0, 4);

    // Switch to TAB 2 and withdraw from slot 2
    const tab2Btn = asStub(rootEl.querySelector('[data-testid="stash-tab-1"]'));
    tab2Btn.click();
    expect(onSelectTab).toHaveBeenCalledWith(1);
    expect(tab2Btn.getAttribute('aria-selected')).toBe('true');
    expect(asStub(rootEl.querySelector('[data-testid="stash-slot-name-2"]')).textContent).toBe(
      'Violet Lens Rig',
    );
    asStub(rootEl.querySelector('[data-testid="stash-slot-2"]')).click();
    expect(onWithdraw).toHaveBeenLastCalledWith(1, 2);

    // Keyboard ArrowRight from TAB 2 moves to TAB 3 and renders slot 39
    tab2Btn.dispatchEvent(new StubEvent('keydown', { key: 'ArrowRight', target: tab2Btn }));
    expect(onSelectTab).toHaveBeenLastCalledWith(2);
    expect(asStub(rootEl.querySelector('[data-testid="stash-tab-2"]')).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(asStub(rootEl.querySelector('[data-testid="stash-slot-name-39"]')).textContent).toBe(
      'Unredacted Core',
    );
  });

  test('renders 3 loadout preset rows (PRESET 1..3) and emits SAVE / APPLY callbacks', () => {
    const { body } = installDom(true);
    const onSaveLoadout = vi.fn();
    const onApplyLoadout = vi.fn();
    const panel = createStashPanel({ onSaveLoadout, onApplyLoadout }, body as unknown as HTMLElement);
    const vm = makeBaseViewModel();

    panel.update(vm);
    const rootEl = asStub(panel.el);

    for (let i = 0; i < LOADOUT_PRESET_COUNT; i++) {
      expect(asStub(rootEl.querySelector(`[data-testid="loadout-label-${i}"]`)).textContent).toBe(
        `PRESET ${i + 1}`,
      );
    }

    expect(asStub(rootEl.querySelector('[data-testid="loadout-name-0"]')).textContent).toBe('BREACHER RIG');
    expect(asStub(rootEl.querySelector('[data-testid="loadout-summary-0"]')).textContent).toContain(
      '3 SKILLS',
    );
    expect(asStub(rootEl.querySelector('[data-testid="loadout-name-1"]')).textContent).toBe('EMPTY SLOT');

    // APPLY enabled for preset 0, aria-disabled for empty presets 1 & 2
    const apply0 = asStub(rootEl.querySelector('[data-testid="loadout-apply-0"]'));
    const apply1 = asStub(rootEl.querySelector('[data-testid="loadout-apply-1"]'));
    expect(apply0.getAttribute('aria-disabled')).toBe('false');
    expect(apply1.getAttribute('aria-disabled')).toBe('true');

    apply0.click();
    apply1.click();
    expect(onApplyLoadout).toHaveBeenCalledTimes(1);
    expect(onApplyLoadout).toHaveBeenCalledWith(0);

    // SAVE works for all slots including empty slots
    asStub(rootEl.querySelector('[data-testid="loadout-save-0"]')).click();
    asStub(rootEl.querySelector('[data-testid="loadout-save-2"]')).click();
    expect(onSaveLoadout).toHaveBeenNthCalledWith(1, 0);
    expect(onSaveLoadout).toHaveBeenNthCalledWith(2, 2);
  });

  test('renders Quick-Prep REFILL & CLEANSE affordability and BULK-SCRAP T1 JUNK preview', () => {
    const { body } = installDom(true);
    const onQuickPrep = vi.fn();
    const onBulkScrap = vi.fn();
    const panel = createStashPanel({ onQuickPrep, onBulkScrap }, body as unknown as HTMLElement);
    const vm = makeBaseViewModel();

    // Affordable state
    panel.update(vm);
    const rootEl = asStub(panel.el);
    const quickPrepBtn = asStub(rootEl.querySelector('[data-testid="quick-prep-btn"]'));
    const quickPrepCost = asStub(rootEl.querySelector('[data-testid="quick-prep-cost"]'));
    const bulkScrapBtn = asStub(rootEl.querySelector('[data-testid="bulk-scrap-btn"]'));
    const bulkScrapPreview = asStub(rootEl.querySelector('[data-testid="bulk-scrap-preview"]'));
    const bulkScrapLocked = asStub(rootEl.querySelector('[data-testid="bulk-scrap-locked"]'));

    expect(quickPrepBtn.textContent).toContain('REFILL & CLEANSE');
    expect(quickPrepCost.textContent).toBe(`COST: ${vm.quickPrep.totalCost} SCRIP`);
    expect(quickPrepBtn.getAttribute('aria-disabled')).toBe('false');

    quickPrepBtn.click();
    expect(onQuickPrep).toHaveBeenCalledTimes(1);

    expect(bulkScrapBtn.textContent).toContain('BULK-SCRAP T1 JUNK');
    expect(bulkScrapPreview.textContent).toBe('+24 SCRIP (2 ITEMS)');
    expect(bulkScrapLocked.textContent).toBe('1 LOCKED PROTECTED');

    // Scrapping cannot be undone: the first press only asks.
    bulkScrapBtn.click();
    expect(onBulkScrap).not.toHaveBeenCalled();
    expect(asStub(rootEl.querySelector('[data-testid="bulk-scrap-label"]')).textContent).toBe(
      'PRESS AGAIN TO SCRAP',
    );
    bulkScrapBtn.click();
    expect(onBulkScrap).toHaveBeenCalledTimes(1);
    bulkScrapBtn.click();
    panel.update({ ...vm, bulkScrap: { scrappedIds: [50, 52], scripTally: 24 } });
    bulkScrapBtn.click();
    expect(onBulkScrap).toHaveBeenCalledTimes(1);
    panel.update({ ...vm, bulkScrap: { scrappedIds: [50, 52], scripTally: 25 } });
    bulkScrapBtn.click();
    expect(onBulkScrap).toHaveBeenCalledTimes(1);

    // Unaffordable state sets aria-disabled="true" and blocks onQuickPrep()
    const unaffordableVm: StashPanelViewModel = {
      ...vm,
      scrip: 5,
      quickPrep: {
        ...vm.quickPrep,
        currentScrip: 5,
        canAfford: false,
      },
    };
    panel.update(unaffordableVm);
    expect(quickPrepBtn.getAttribute('aria-disabled')).toBe('true');
    expect(quickPrepBtn.classList.contains('is-unaffordable')).toBe(true);
    quickPrepBtn.click();
    expect(onQuickPrep).toHaveBeenCalledTimes(1);
  });

  test('emits onClose on Close button click and Escape key without mutating inputs', () => {
    const { body } = installDom(true);
    const onClose = vi.fn();
    const panel = createStashPanel({ onClose }, body as unknown as HTMLElement);
    const vm = makeBaseViewModel();
    const beforeSnapshot = JSON.stringify(vm);

    panel.update(vm);
    panel.setVisible(true);

    const rootEl = asStub(panel.el);
    asStub(rootEl.querySelector('[data-testid="stash-close-btn"]')).click();
    expect(onClose).toHaveBeenCalledTimes(1);

    const escEvent = new StubEvent('keydown', { key: 'Escape', target: rootEl });
    rootEl.dispatchEvent(escEvent);
    expect(escEvent.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(2);

    // Read-only guarantee: view model untouched
    expect(JSON.stringify(vm)).toBe(beforeSnapshot);

    // Disposing suppresses subsequent callbacks
    panel.dispose();
    asStub(rootEl.querySelector('[data-testid="stash-close-btn"]')).click();
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  test('renders optional statusMessage, nothingToPrep label, ArrowLeft wrap, and Tab focus trap', () => {
    const { body } = installDom(true);
    const onSelectTab = vi.fn();
    const panel = createStashPanel({ onSelectTab }, body as unknown as HTMLElement);
    const base = makeBaseViewModel();
    const vm: StashPanelViewModel = {
      ...base,
      statusMessage: 'WITHDREW AUTEUR HALBERD TO INVENTORY',
      quickPrep: {
        ...base.quickPrep,
        stimsNeeded: 0,
        activeAilments: [],
        totalCost: 0,
        nothingToPrep: true,
        canAfford: true,
      },
      bulkScrap: {
        scripPreview: 0,
        scrappedCount: 0,
        lockedProtectedCount: 2,
      },
    };

    panel.update(vm);
    panel.setVisible(true);
    const rootEl = asStub(panel.el);

    const statusLine = asStub(rootEl.querySelector('[data-testid="stash-status-line"]'));
    expect(statusLine.hidden).toBe(false);
    expect(statusLine.textContent).toBe('WITHDREW AUTEUR HALBERD TO INVENTORY');
    expect(asStub(rootEl.querySelector('[data-testid="quick-prep-detail"]')).textContent).toBe(
      'STIMS FULL · 0 AILMENTS',
    );
    expect(asStub(rootEl.querySelector('[data-testid="bulk-scrap-locked"]')).textContent).toBe(
      '2 LOCKED PROTECTED',
    );

    // ArrowLeft from TAB 1 wraps to TAB 3
    const tab0 = asStub(rootEl.querySelector('[data-testid="stash-tab-0"]'));
    tab0.dispatchEvent(new StubEvent('keydown', { key: 'ArrowLeft', target: tab0 }));
    expect(onSelectTab).toHaveBeenLastCalledWith(2);

    // Tab focus trap keeps focus inside dialog
    const closeBtn = asStub(rootEl.querySelector('[data-testid="stash-close-btn"]'));
    closeBtn.focus();
    const shiftTab = new StubEvent('keydown', { key: 'Tab', shiftKey: true, target: closeBtn });
    rootEl.dispatchEvent(shiftTab);
    expect(shiftTab.defaultPrevented).toBe(true);
  });
});

test('recovery shelf requests the current item by id and hides after collection', () => {
  const { body } = installDom();
  const onRecover = vi.fn();
  const panel = createStashPanel({ onRecover }, body as unknown as HTMLElement);
  const root = asStub(panel.el);
  const vm = makeBaseViewModel();
  panel.update({ ...vm, recovery: [makeStashItem(321, { tier: 4 })] });
  const shelf = asStub(root.querySelector('[data-testid="recovery-shelf"]'));
  expect(shelf.hidden).toBe(false);
  const slot = asStub(root.querySelector('[data-testid="recovery-slot-0"]'));
  slot.click();
  expect(onRecover).toHaveBeenCalledWith(321);
  panel.update(vm);
  expect(shelf.hidden).toBe(true);
  slot.click();
  expect(onRecover).toHaveBeenCalledTimes(1);
  panel.dispose();
});
