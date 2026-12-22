import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  createTelemetryWallPanel,
  TELEMETRY_WALL_BOSS_NAME,
  TELEMETRY_WALL_BOSS_NAMES,
} from '../../../src/game/hud/telemetryWallPanel';
import { createSim, destroySim } from '../../../src/sim/create';
import {
  aggregateTelemetryWall,
  clearOperatorDebrief,
  createDebriefTracker,
  formatTicksAsShiftDuration,
  HUB_OPERATOR_DIRECTORY,
  HUB_OPERATOR_IDS,
  recordExtractionRun,
  SECTOR_01_ZONE_DIRECTORY,
  SECTOR_01_ZONE_IDS,
  snapshotDebriefBeacons,
  syncDebriefsFromProgress,
} from '../../../src/sim/npc/hubProgression';
import { parseSave, toSave } from '../../../src/sim/save';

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

type Listener = (event: unknown) => void;

class StubElement {
  tagName: string;
  classList = new StubClassList();
  textContent = '';
  hidden = false;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  focused = false;
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();
  private listeners = new Map<string, Set<Listener>>();
  private ownerDoc: { activeElement: StubElement | null } | null = null;

  style = {
    getPropertyValue: (k: string) => this.styles.get(k) ?? '',
    setProperty: (k: string, v: string) => {
      this.styles.set(k, v);
    },
    removeProperty: (k: string) => {
      this.styles.delete(k);
    },
  };

  constructor(tag: string, ownerDoc: { activeElement: StubElement | null } | null = null) {
    this.tagName = tag.toUpperCase();
    this.ownerDoc = ownerDoc;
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
    if (name === 'hidden') this.hidden = false;
  }

  append(...nodes: (StubElement | string)[]): void {
    for (const n of nodes) {
      if (typeof n === 'string') {
        this.textContent += n;
      } else {
        n.parentElement = this;
        this.children.push(n);
      }
    }
  }

  removeChild(child: StubElement): StubElement {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentElement = null;
    }
    return child;
  }

  remove(): void {
    this.parentElement?.removeChild(this);
  }

  contains(target: StubElement | null): boolean {
    if (!target) return false;
    if (target === this) return true;
    return this.children.some((c) => c.contains(target));
  }

  closest(selector: string): StubElement | null {
    if (selector === '[hidden]') {
      let cur: StubElement | null = this;
      while (cur) {
        if (cur.hidden) return cur;
        cur = cur.parentElement;
      }
    }
    return null;
  }

  focus(): void {
    this.focused = true;
    if (this.ownerDoc) {
      this.ownerDoc.activeElement = this;
    }
  }

  addEventListener(type: string, fn: Listener): void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn);
  }

  removeEventListener(type: string, fn: Listener): void {
    this.listeners.get(type)?.delete(fn);
  }

  dispatchEvent(event: Record<string, unknown>): void {
    const type = String(event.type ?? '');
    const listeners = this.listeners.get(type);
    if (!listeners) return;
    for (const fn of listeners) {
      fn(event);
    }
  }

  click(): void {
    this.dispatchEvent({ type: 'click', preventDefault: () => {}, stopPropagation: () => {} });
  }

  querySelector(selector: string): StubElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  querySelectorAll(selector: string): StubElement[] {
    const out: StubElement[] = [];
    const matchSingle = (node: StubElement, part: string): boolean => {
      if (part.startsWith('.')) {
        return node.classList.contains(part.slice(1));
      }
      if (part.startsWith('[data-testid=')) {
        const id = part.slice('[data-testid='.length, -1).replaceAll('"', '').replaceAll("'", '');
        return node.getAttribute('data-testid') === id;
      }
      if (part.startsWith('button')) {
        return node.tagName === 'BUTTON' && !node.hasAttribute('disabled');
      }
      return node.tagName === part.toUpperCase();
    };
    const parts = selector
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const visit = (el: StubElement): void => {
      for (const child of el.children) {
        if (parts.some((p) => matchSingle(child, p))) {
          out.push(child);
        }
        visit(child);
      }
    };
    visit(this);
    return out;
  }
}

function collectAllText(el: StubElement): string {
  const parts: string[] = [];
  if (el.textContent) parts.push(el.textContent);
  for (const child of el.children) {
    parts.push(collectAllText(child));
  }
  return parts.join(' ');
}

function installDom(withHead = true) {
  const docState: { activeElement: StubElement | null } = { activeElement: null };
  const head = withHead ? new StubElement('head', docState) : undefined;
  const body = new StubElement('body', docState);
  const doc = {
    head,
    body,
    get activeElement() {
      return docState.activeElement;
    },
    createElement: (tag: string) => new StubElement(tag, docState),
    querySelectorAll: (selector: string) => body.querySelectorAll(selector),
  };
  vi.stubGlobal('document', doc);
  return { doc, head, body };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Outpost-04 Telemetry & Trophy Wall HUD Panel (src/game/hud/telemetryWallPanel.ts)', () => {
  test('mounts accessible Swiss-brutalist dialog with >= 12px CSS floor and grounded sci-fi copy', () => {
    const { head, body } = installDom(true);
    const root = body as unknown as HTMLElement;

    const panelA = createTelemetryWallPanel({ onClose: () => {}, root });
    const panelB = createTelemetryWallPanel({ onClose: () => {}, root });
    const el = panelA.el as unknown as StubElement;

    expect(body.children).toContain(el);
    expect(el.getAttribute('role')).toBe('dialog');
    expect(el.getAttribute('aria-modal')).toBe('true');
    const titleId = el.getAttribute('aria-labelledby');
    expect(titleId).toBeTruthy();
    expect(el.querySelector('[data-testid=telemetry-wall-title]')?.getAttribute('id')).toBe(titleId);

    // Starts hidden by default
    expect(el.hidden).toBe(true);
    expect(el.getAttribute('data-visible')).toBe('false');
    expect(el.getAttribute('aria-hidden')).toBe('true');

    // Scoped <style> mounted once in document.head
    const styles = head?.querySelectorAll('[data-testid=telemetry-wall-style]') ?? [];
    expect(styles).toHaveLength(1);
    expect(el.querySelectorAll('style')).toHaveLength(0);

    const cssText = styles[0]?.textContent ?? '';
    expect(cssText).toContain('border-radius: 0');
    const fontSizes = [...cssText.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
    expect(fontSizes.length).toBeGreaterThan(0);
    for (const px of fontSizes) {
      expect(px).toBeGreaterThanOrEqual(12);
    }

    // Grounded hard sci-fi copy: zero theatrical / film-set terms
    const combinedText = `${collectAllText(el)} ${cssText}`.toLowerCase();
    const forbiddenTerms = [
      'stage',
      'studio',
      'director',
      'rehearsal',
      'backdrop',
      'spotlight',
      'curtain',
      'cinema',
      'theater',
      'theatre',
      'wardrobe',
    ];
    for (const term of forbiddenTerms) {
      expect(combinedText).not.toContain(term);
    }

    // Style cleanup ref-counting on dispose
    panelA.dispose();
    expect(head?.querySelectorAll('[data-testid=telemetry-wall-style]') ?? []).toHaveLength(1);
    panelB.dispose();
    expect(head?.querySelectorAll('[data-testid=telemetry-wall-style]') ?? []).toHaveLength(0);
  });

  test('falls back to document.body when document.head and root are absent', () => {
    const { body } = installDom(false);
    const panel = createTelemetryWallPanel({ onClose: () => {} });
    const styleNodes = body.querySelectorAll('[data-testid=telemetry-wall-style]');
    expect(styleNodes).toHaveLength(1);
    panel.dispose();
    expect(body.querySelectorAll('[data-testid=telemetry-wall-style]')).toHaveLength(0);
  });

  test('renders 3-zone Sector 01 clearance matrix from 0/3 through 3/3 with cleared and locked badges', () => {
    const { body } = installDom();
    const panel = createTelemetryWallPanel({ onClose: () => {}, root: body as unknown as HTMLElement });
    const el = panel.el as unknown as StubElement;

    const summary = () => el.querySelector('[data-testid=telemetry-wall-wings-summary]')?.textContent;
    const zoneEl = (id: (typeof SECTOR_01_ZONE_IDS)[number]) =>
      el.querySelector(`[data-testid=telemetry-wall-zone-${id}]`);
    const zoneBadge = (id: (typeof SECTOR_01_ZONE_IDS)[number]) =>
      el.querySelector(`[data-testid=telemetry-wall-zone-badge-${id}]`)?.textContent;

    // 0/3 default
    panel.update(aggregateTelemetryWall({ zonesCleared: 0 }));
    expect(summary()).toBe('0/3 CLEARED');
    for (const id of SECTOR_01_ZONE_IDS) {
      expect(zoneEl(id)?.getAttribute('data-cleared')).toBe('false');
      expect(zoneBadge(id)).toBe('[--] LOCKED');
      expect(collectAllText(zoneEl(id) as StubElement)).toContain(SECTOR_01_ZONE_DIRECTORY[id].label);
    }

    // 2/3 non-contiguous explicit zone clears
    panel.update(
      aggregateTelemetryWall({
        clearedZoneIds: ['corroded_noir', 'cyanotype_vault'],
      }),
    );
    expect(summary()).toBe('2/3 CLEARED');
    expect(zoneEl('corroded_noir')?.getAttribute('data-cleared')).toBe('true');
    expect(zoneBadge('corroded_noir')).toBe('[OK] CLEARED');
    expect(zoneEl('subdeck_media')?.getAttribute('data-cleared')).toBe('false');
    expect(zoneBadge('subdeck_media')).toBe('[--] LOCKED');
    expect(zoneEl('cyanotype_vault')?.getAttribute('data-cleared')).toBe('true');
    expect(zoneBadge('cyanotype_vault')).toBe('[OK] CLEARED');

    // 3/3 full clear
    panel.update(aggregateTelemetryWall({ zonesCleared: 3 }));
    expect(summary()).toBe('3/3 CLEARED');
    for (const id of SECTOR_01_ZONE_IDS) {
      expect(zoneEl(id)?.getAttribute('data-cleared')).toBe('true');
      expect(zoneEl(id)?.classList.contains('is-cleared')).toBe(true);
      expect(zoneBadge(id)).toBe('[OK] CLEARED');
    }

    panel.dispose();
  });

  test('renders neutralized rares, Sector 01 3 canonical Zone Boss plaques, and fastest extraction duration', () => {
    const { body } = installDom();
    const panel = createTelemetryWallPanel({ onClose: () => {}, root: body as unknown as HTMLElement });
    const el = panel.el as unknown as StubElement;

    const raresText = () => el.querySelector('[data-testid=telemetry-wall-rares]')?.textContent;
    const bossName = () => el.querySelector('[data-testid=telemetry-wall-boss-name]')?.textContent;
    const bossStatus = () => el.querySelector('[data-testid=telemetry-wall-boss-status]')?.textContent;
    const bossPlaque = () => el.querySelector('[data-testid=telemetry-wall-boss-plaque]');
    const zoneBossStatus = (id: (typeof SECTOR_01_ZONE_IDS)[number]) =>
      el.querySelector(`[data-testid=telemetry-wall-boss-status-${id}]`)?.textContent;
    const durationText = () =>
      el.querySelector('[data-testid=telemetry-wall-extraction-duration]')?.textContent;
    const ticksText = () => el.querySelector('[data-testid=telemetry-wall-extraction-ticks]')?.textContent;

    // Initial empty wall
    const emptyWall = aggregateTelemetryWall({});
    panel.update(emptyWall);
    expect(raresText()).toBe('00');
    expect(TELEMETRY_WALL_BOSS_NAMES).toEqual([
      'THE RORSCHACH AUDITOR',
      'DECK-05 SOVEREIGN',
      'PRUSSIAN ARCHITECT',
    ]);
    expect(bossName()).toBe(TELEMETRY_WALL_BOSS_NAME);
    expect(bossName()).toContain('THE RORSCHACH AUDITOR');
    expect(bossName()).toContain('DECK-05 SOVEREIGN');
    expect(bossName()).toContain('PRUSSIAN ARCHITECT');
    expect(collectAllText(el)).not.toContain('VULC-9');
    expect(bossStatus()).toBe('PENDING');
    expect(bossPlaque()?.getAttribute('data-defeated')).toBe('false');
    expect(bossPlaque()?.classList.contains('is-pending')).toBe(true);
    for (const id of SECTOR_01_ZONE_IDS) {
      expect(zoneBossStatus(id)).toBe('PENDING');
    }
    expect(durationText()).toBe('--:--.--');
    expect(ticksText()).toBe('NO EXTRACTION LOGGED');

    // Record run with rare kills, fastest extraction, and Sector 01 Zone Boss defeat
    const updatedWall = recordExtractionRun(emptyWall, {
      clearedZoneId: 'cyanotype_vault',
      raresNeutralizedDelta: 4,
      bossDefeated: true,
      extractionTicks: 10800, // 180s = 03:00.00
    });
    const wallSnapshotBefore = structuredClone(updatedWall);
    panel.update(updatedWall);
    expect(updatedWall).toEqual(wallSnapshotBefore);

    expect(raresText()).toBe('04');
    expect(bossStatus()).toBe('NEUTRALIZED');
    expect(bossPlaque()?.getAttribute('data-defeated')).toBe('true');
    expect(bossPlaque()?.classList.contains('is-neutralized')).toBe(true);
    for (const id of SECTOR_01_ZONE_IDS) {
      expect(zoneBossStatus(id)).toBe('NEUTRALIZED');
    }
    expect(durationText()).toBe(formatTicksAsShiftDuration(10800));
    expect(durationText()).toBe('03:00.00');
    expect(ticksText()).toBe('10800 TICKS');

    // Zero-tick extraction and null wall edge cases
    panel.update(aggregateTelemetryWall({ raresNeutralized: 12, fastestExtractionTicks: 0 }));
    expect(raresText()).toBe('12');
    expect(durationText()).toBe('00:00.00');
    expect(ticksText()).toBe('0 TICKS');

    panel.update(null);
    expect(raresText()).toBe('00');
    expect(bossStatus()).toBe('PENDING');
    expect(durationText()).toBe('--:--.--');

    panel.dispose();
  });

  test('renders operator debrief status for Pell, Solis, and Kroll with reactive ! unread markers', () => {
    const { body } = installDom();
    const panel = createTelemetryWallPanel({ onClose: () => {}, root: body as unknown as HTMLElement });
    const el = panel.el as unknown as StubElement;

    const rowEl = (id: (typeof HUB_OPERATOR_IDS)[number]) =>
      el.querySelector(`[data-testid=telemetry-wall-debrief-${id}]`);
    const markerEl = (id: (typeof HUB_OPERATOR_IDS)[number]) =>
      el.querySelector(`[data-testid=telemetry-wall-debrief-marker-${id}]`);
    const statusEl = (id: (typeof HUB_OPERATOR_IDS)[number]) =>
      el.querySelector(`[data-testid=telemetry-wall-debrief-status-${id}]`);
    const summaryText = () => el.querySelector('[data-testid=telemetry-wall-debrief-summary]')?.textContent;

    const wall = aggregateTelemetryWall({ wingsCleared: 1 });

    // 1. All clear initially
    let tracker = createDebriefTracker();
    panel.update(wall, snapshotDebriefBeacons(tracker));
    expect(summaryText()).toBe('ALL CHANNELS CLEAR');
    for (const id of HUB_OPERATOR_IDS) {
      expect(rowEl(id)).toBeTruthy();
      expect(collectAllText(rowEl(id) as StubElement)).toContain(HUB_OPERATOR_DIRECTORY[id].displayName);
      expect(rowEl(id)?.getAttribute('data-unread')).toBe('false');
      expect(markerEl(id)?.hidden).toBe(true);
      expect(statusEl(id)?.textContent).toBe('CLEAR');
    }

    // 2. Run 1 unlocks Pell + Solis debriefs
    tracker = syncDebriefsFromProgress(tracker, { runs: 1, deaths: 0, know: 10 });
    const snap1 = snapshotDebriefBeacons(tracker);
    panel.update(wall, snap1);

    expect(summaryText()).toBe('2 UNREAD');
    expect(rowEl('pell')?.getAttribute('data-unread')).toBe('true');
    expect(rowEl('pell')?.getAttribute('data-marker')).toBe('!');
    expect(markerEl('pell')?.hidden).toBe(false);
    expect(markerEl('pell')?.textContent).toBe('!');
    expect(statusEl('pell')?.textContent).toBe('1 UNREAD');

    expect(rowEl('solis')?.getAttribute('data-unread')).toBe('true');
    expect(markerEl('solis')?.hidden).toBe(false);
    expect(markerEl('solis')?.textContent).toBe('!');
    expect(statusEl('solis')?.textContent).toBe('1 UNREAD');

    expect(rowEl('kroll')?.getAttribute('data-unread')).toBe('false');
    expect(markerEl('kroll')?.hidden).toBe(true);
    expect(statusEl('kroll')?.textContent).toBe('CLEAR');

    // 3. Clearing Pell turns off Pell's ! marker while keeping Solis active; unlocking Kroll lights Kroll up
    tracker = clearOperatorDebrief(tracker, 'pell', { runIndex: 1 });
    tracker = syncDebriefsFromProgress(tracker, { runs: 2, deaths: 1, know: 30, wingsCleared: 3 });
    panel.update(wall, snapshotDebriefBeacons(tracker));

    expect(rowEl('pell')?.getAttribute('data-unread')).toBe('true'); // run 2 unlocked post_run_requisition_2
    tracker = clearOperatorDebrief(tracker, 'pell', { runIndex: 2 });
    panel.update(wall, snapshotDebriefBeacons(tracker));
    expect(rowEl('pell')?.getAttribute('data-unread')).toBe('false');
    expect(markerEl('pell')?.hidden).toBe(true);
    expect(rowEl('kroll')?.getAttribute('data-unread')).toBe('true');
    expect(markerEl('kroll')?.hidden).toBe(false);
    expect(markerEl('kroll')?.textContent).toBe('!');

    panel.dispose();
  });

  test('setVisible, close button click, Escape key, and dispose lifecycle behave cleanly', () => {
    const { doc, body } = installDom();
    const onClose = vi.fn();
    const panel = createTelemetryWallPanel({ onClose, root: body as unknown as HTMLElement });
    const el = panel.el as unknown as StubElement;
    const closeBtn = el.querySelector('[data-testid=telemetry-wall-close]') as StubElement;

    // Escape while hidden does nothing
    el.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault: vi.fn(), stopPropagation: vi.fn() });
    expect(onClose).not.toHaveBeenCalled();

    // Opening shows dialog and focuses close button
    panel.setVisible(true);
    expect(el.hidden).toBe(false);
    expect(el.getAttribute('data-visible')).toBe('true');
    expect(el.getAttribute('aria-hidden')).toBe('false');
    expect(el.style.getPropertyValue('display')).toBe('flex');
    expect(doc.activeElement).toBe(closeBtn);

    // Close button emits onClose
    closeBtn.click();
    expect(onClose).toHaveBeenCalledTimes(1);

    // Escape while visible emits onClose
    const preventDefault = vi.fn();
    const stopPropagation = vi.fn();
    el.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault, stopPropagation });
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(stopPropagation).toHaveBeenCalledTimes(1);

    // Hiding works cleanly without emitting onClose
    panel.setVisible(false);
    expect(el.hidden).toBe(true);
    expect(el.getAttribute('data-visible')).toBe('false');
    expect(el.style.getPropertyValue('display')).toBe('none');
    expect(onClose).toHaveBeenCalledTimes(2);

    // Dispose detaches and ignores subsequent events/calls
    panel.dispose();
    expect(body.children).not.toContain(el);
    closeBtn.click();
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(() => panel.update(aggregateTelemetryWall({ wingsCleared: 2 }))).not.toThrow();
    expect(() => panel.setVisible(true)).not.toThrow();
    expect(() => panel.dispose()).not.toThrow();
  });
});

test('saved zone clearance, boss plaque and best extraction survive a slower run', () => {
  const sim = createSim({ scene: 'hub', seed: 7 });
  const { body } = installDom();
  const panel = createTelemetryWallPanel({ onClose: () => {}, root: body as unknown as HTMLElement });
  try {
    const first = recordExtractionRun(aggregateTelemetryWall({}), {
      clearedZoneId: 'corroded_noir',
      bossDefeated: true,
      extractionTicks: 7200,
    });
    const wall = recordExtractionRun(first, { clearedZoneId: 'subdeck_media', extractionTicks: 8000 });
    const restored = parseSave(
      JSON.parse(JSON.stringify(toSave(sim, { telemetryWall: wall }))),
    )?.telemetryWall;
    if (!restored) throw new Error('lost telemetry');
    panel.update(restored);
    const el = panel.el as unknown as StubElement;
    const read = (key: string) => el.querySelector(`[data-testid=telemetry-wall-${key}]`)?.textContent;
    expect(read('wings-summary')).toBe('2/3 CLEARED');
    expect(read('boss-status')).toBe('NEUTRALIZED');
    expect(read('extraction-ticks')).toBe('7200 TICKS');
  } finally {
    panel.dispose();
    destroySim(sim);
  }
});
