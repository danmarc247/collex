import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  ACCOUNT_LEDGER_STORAGE_KEY,
  loadAccountLedger,
  type RosterStorageLike,
} from '../../../src/game/contracts/rosterStorage';
import { GUIDE_ARTICLES } from '../../../src/game/hud/guide/articles';
import { createGuidePanel } from '../../../src/game/hud/guide/panel';
import { createGuideController, createGuideUnlockToast } from '../../../src/game/hud/guide/toast';
import { initialHudState } from '../../../src/game/hud/index';
import { createOverlayController } from '../../../src/game/hud/overlayMachine';
import type { HudState } from '../../../src/game/hud/state';
import type { GuideArticleId } from '../../../src/sim/systems/guideProgress';

class FakeEl {
  tagName: string;
  children: (FakeEl | string)[] = [];
  parentNode: FakeEl | null = null;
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

  get isConnected(): boolean {
    return this.parentNode !== null;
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

  append(...nodes: (FakeEl | string)[]): void {
    for (const node of nodes) {
      if (typeof node === 'string') {
        this.children.push(node);
      } else if (node) {
        node.parentNode = this;
        this.children.push(node);
      }
    }
  }

  replaceChildren(...nodes: (FakeEl | string)[]): void {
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

  dispatch(type: string, event: Record<string, unknown> = {}): void {
    for (const fn of [...(this.listeners.get(type) ?? [])]) {
      fn({ target: this, preventDefault() {}, ...event });
    }
  }

  click(): void {
    this.dispatch('click');
  }

  focus(): void {}

  contains(other: unknown): boolean {
    if (other === this) return true;
    for (const child of this.children) {
      if (typeof child !== 'string' && child.contains(other)) return true;
    }
    return false;
  }

  querySelectorAll<T = FakeEl>(selector: string): T[] {
    const results: FakeEl[] = [];
    const visit = (node: FakeEl) => {
      for (const child of node.children) {
        if (typeof child === 'string') continue;
        if (matchesSimpleSelector(child, selector)) results.push(child);
        visit(child);
      }
    };
    visit(this);
    return results as unknown as T[];
  }

  querySelector<T = FakeEl>(selector: string): T | null {
    return this.querySelectorAll<T>(selector)[0] ?? null;
  }
}

function matchesSimpleSelector(el: FakeEl, selector: string): boolean {
  const s = selector.trim();
  const attrMatch = /^\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]$/.exec(s);
  if (attrMatch?.[1]) {
    const attr = attrMatch[1];
    const expected = attrMatch[2];
    if (!el.hasAttribute(attr)) return false;
    return expected === undefined || el.getAttribute(attr) === expected;
  }
  if (s.startsWith('.')) {
    return el.classListSet.has(s.slice(1));
  }
  return el.tagName === s.toUpperCase();
}

function createMemoryStorage(): RosterStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, val) => {
      map.set(key, val);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function makeHudState(overrides: Partial<HudState> = {}): HudState {
  return {
    ...initialHudState(),
    flow: 'playing',
    scene: 'tenement',
    onboardingStage: 0,
    ...overrides,
  };
}

describe('Progressive Field Guide HUD (Collex-tw1x.4)', () => {
  const prevDoc = globalThis.document;
  const prevWindow = globalThis.window;

  beforeEach(() => {
    vi.useFakeTimers();
    (globalThis as unknown as { document: unknown }).document = {
      activeElement: null,
      body: new FakeEl('body'),
      createElement: (tag: string) => new FakeEl(tag),
    };
    (globalThis as unknown as { window: unknown }).window = {
      location: { search: '' },
    };
  });

  afterEach(() => {
    vi.useRealTimers();
    (globalThis as unknown as { document: unknown }).document = prevDoc;
    (globalThis as unknown as { window: unknown }).window = prevWindow;
  });

  // Scenario: Field Guide overlay tracks unread entries, supports show-all, and suppresses pills in test mode
  test('Field Guide overlay tracks unread entries, supports show-all, and suppresses pills in test mode', async () => {
    expect(GUIDE_ARTICLES).toHaveLength(8);

    // 1. Panel: only unlocked articles appear by default; Show all reveals locked entries; internal links navigate & mark seen
    const unlocked = new Set<GuideArticleId>(['controls-and-ui', 'combat']);
    const seen = new Set<GuideArticleId>(['controls-and-ui']);
    const markedSeen: GuideArticleId[] = [];
    const panel = createGuidePanel({
      onClose: () => {},
      onMarkSeen: (id) => {
        seen.add(id);
        markedSeen.push(id);
      },
    });
    const root = panel.el as unknown as FakeEl;

    panel.open({ unlockedIds: unlocked, seenIds: seen, testMode: false }, 'controls-and-ui');
    expect(panel.isOpen()).toBe(true);
    expect(root.getAttribute('data-testid')).toBe('guide-dialog');

    // Only 2 unlocked TOC items appear by default
    const tocButtonsBefore = root.querySelectorAll<FakeEl>('.guide-toc-item');
    expect(tocButtonsBefore).toHaveLength(2);
    const combatBtn = root.querySelector<FakeEl>('[data-testid="guide-toc-combat"]');
    expect(combatBtn?.getAttribute('data-unread')).toBe('true');

    // Toggle "Show all entries" -> reveals all 8 articles with locked tags
    const showAll = root.querySelector<FakeEl>('[data-testid="guide-show-all"]');
    expect(showAll).not.toBeNull();
    if (showAll) {
      showAll.checked = true;
      showAll.dispatch('change');
    }
    const tocButtonsAfter = root.querySelectorAll<FakeEl>('.guide-toc-item');
    expect(tocButtonsAfter).toHaveLength(8);
    const lockedEntry = root.querySelector<FakeEl>('[data-testid="guide-toc-augmentations"]');
    expect(lockedEntry?.getAttribute('data-locked')).toBe('true');

    // Clicking an unread unlocked article marks it seen and clears its unread dot
    combatBtn?.click();
    expect(markedSeen).toContain('combat');
    expect(root.querySelector<FakeEl>('[data-testid="guide-toc-combat"]')?.getAttribute('data-unread')).toBe(
      'false',
    );
    // Combat article renders its WebP illustration
    const img = root.querySelector<FakeEl>('.guide-img');
    expect(img).not.toBeNull();

    // Clicking an internal Markdown link navigates directly inside the Field Guide
    unlocked.add('augmentations');
    panel.update({ unlockedIds: unlocked, seenIds: seen, testMode: false });
    const internalLink = root.querySelector<FakeEl>('[data-guide-target="augmentations"]');
    expect(internalLink).not.toBeNull();
    internalLink?.click();
    expect(root.querySelector<FakeEl>('[data-testid="guide-article"]')?.getAttribute('data-article-id')).toBe(
      'augmentations',
    );
    expect(markedSeen).toContain('augmentations');
    panel.dispose();

    // 2. Controller: normal play unlocks, increments unread count, persists to account ledger, shows toast, clicking opens guide
    const storage = createMemoryStorage();
    const hostEl = new FakeEl('div');
    const dockGuideBtn = new FakeEl('button');
    const dockBadge = new FakeEl('span');
    dockBadge.className = 'dock-badge';
    dockGuideBtn.append(dockBadge);
    const overlay = createOverlayController();
    const ac = new AbortController();
    let reportedUnread = -1;

    const ctrl = createGuideController({
      hostEl: hostEl as unknown as HTMLElement,
      overlay,
      ui: { sound: () => {} },
      signal: ac.signal,
      dockGuideBtn: dockGuideBtn as unknown as HTMLElement,
      onUnreadChange: (count) => {
        reportedUnread = count;
      },
      rerender: () => {},
      testMode: false,
      storage,
    });

    // Stage 0 initial update unlocks only controls-and-ui -> dock button stays hidden (< 2 entries)
    ctrl.update(makeHudState({ onboardingStage: 0, kills: 0, itemCount: 0 } as Partial<HudState>));
    expect(ctrl.getUnlockedIds()).toEqual(['controls-and-ui']);
    expect(ctrl.getUnreadCount()).toBe(1);
    expect(reportedUnread).toBe(1);
    expect(dockGuideBtn.hidden).toBe(true);

    // Unlocking combat during play shows the non-modal toast pill and unhides dock button (>= 2 entries)
    ctrl.update(makeHudState({ onboardingStage: 0, kills: 1 }));
    expect(ctrl.getUnlockedIds()).toEqual(['controls-and-ui', 'combat']);
    expect(ctrl.getUnreadCount()).toBe(2);
    expect(dockGuideBtn.hidden).toBe(false);
    expect(dockGuideBtn.getAttribute('data-unread-guide')).toBe('2');

    const toastEl = ctrl.toastEl as unknown as FakeEl;
    expect(toastEl.hidden).toBe(false);
    expect(toastEl.getAttribute('role')).toBe('status');
    expect(toastEl.getAttribute('aria-live')).toBe('polite');
    expect(toastEl.textContent).toBe('NEW GUIDE ENTRY · Combat');

    // Persisted to SharedAccountLedger.unlockedCodexIds
    const persisted = loadAccountLedger(storage);
    expect(persisted.unlockedCodexIds).toContain('guide:unlocked:controls-and-ui');
    expect(persisted.unlockedCodexIds).toContain('guide:unlocked:combat');
    expect(storage.getItem(ACCOUNT_LEDGER_STORAGE_KEY)).toContain('guide:unlocked:combat');

    // Clicking the toast pill opens the guide overlay directly to Combat and marks it seen
    toastEl.click();
    expect(overlay.isOpen('guide')).toBe(true);
    ctrl.setOpen(true);
    await vi.runAllTimersAsync();
    expect(ctrl.getUnreadCount()).toBe(1);
    expect(loadAccountLedger(storage).unlockedCodexIds).toContain('guide:seen:combat');
    expect(
      ctrl.getDialogEl()?.querySelector?.('[data-testid="guide-article"]')?.getAttribute('data-article-id'),
    ).toBe('combat');

    ctrl.update(makeHudState({ scene: 'hub', training: 25, onboardingStage: 3 }));
    expect(ctrl.getUnlockedIds()).toContain('enemy-affixes-and-scaling');
    ctrl.update(makeHudState({ scene: 'hub', training: 0, onboardingStage: 1 }));
    expect(ctrl.getUnlockedIds()).not.toContain('enemy-affixes-and-scaling');
    expect(ctrl.getUnlockedIds()).not.toContain('chassis-profiles');
    expect(ctrl.getUnlockedIds()).not.toContain('augmentations');
    expect(toastEl.hidden).toBe(true);
    ctrl.dispose();
    overlay.dispose();
    ac.abort();

    // 3. ?test=1 (testMode: true) suppresses toast pills and keeps unread count at 0
    const testHost = new FakeEl('div');
    const testDockBtn = new FakeEl('button');
    const testOverlay = createOverlayController();
    const testAc = new AbortController();
    let testUnread = -1;

    const testCtrl = createGuideController({
      hostEl: testHost as unknown as HTMLElement,
      overlay: testOverlay,
      ui: { sound: () => {} },
      signal: testAc.signal,
      dockGuideBtn: testDockBtn as unknown as HTMLElement,
      onUnreadChange: (count) => {
        testUnread = count;
      },
      rerender: () => {},
      testMode: true,
      storage: createMemoryStorage(),
    });

    testCtrl.update(makeHudState({ onboardingStage: 3, kills: 5 }));
    expect(testCtrl.getUnreadCount()).toBe(0);
    expect(testUnread).toBe(0);
    expect((testCtrl.toastEl as unknown as FakeEl).hidden).toBe(true);
    expect(testDockBtn.getAttribute('data-unread-guide')).toBeNull();

    testCtrl.dispose();
    testOverlay.dispose();
    testAc.abort();
  });

  test('non-modal unlock toast auto-dismisses after duration and cleans up timer on dispose', () => {
    const opened: GuideArticleId[] = [];
    const toast = createGuideUnlockToast({
      onOpenArticle: (id) => opened.push(id),
      durationMs: 5000,
    });

    toast.show('items-and-rarities', { reducedMotion: true });
    expect(toast.isVisible()).toBe(true);
    expect((toast.el as unknown as FakeEl).textContent).toBe('NEW GUIDE ENTRY · Items and rarities');

    vi.advanceTimersByTime(5000);
    expect(toast.isVisible()).toBe(false);

    toast.show('outpost-services');
    toast.dispose();
    expect(toast.isVisible()).toBe(false);
    expect(opened).toEqual([]);
  });
});
