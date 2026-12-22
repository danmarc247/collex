import { afterEach, describe, expect, test, vi } from 'vitest';
import { externalTitle } from '../../../scripts/player-terminology.ts';
import {
  createSector1OverviewChecklist,
  createSectorClearanceHud,
  SECTOR_1_ZONE_IDS,
  type Sector1OverviewSnapshot,
} from '../../../src/game/hud/sectorClearanceHud';
import {
  BOSS_SUMMON_ALERT_TEXT,
  createSectorClearanceState,
  getSectorClearanceHudSnapshot,
  onHostileDefeated,
  onLocalBossDefeated,
  type SectorClearanceHudSnapshot,
  stepSectorClearance,
} from '../../../src/sim/systems/sectorClearance';
import { readModuleSource } from '../fixtures/moduleSource';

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
  classList = new StubClassList();
  textContent = '';
  hidden = false;
  children: StubElement[] = [];
  parentElement: StubElement | null = null;
  private attrs = new Map<string, string>();
  private styles = new Map<string, string>();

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

function installDom(withHead = true) {
  const head = withHead ? new StubElement('head') : null;
  const body = new StubElement('body');
  const root = new StubElement('html');
  if (head) root.append(head);
  root.append(body);

  const doc = {
    head,
    body,
    createElement: (tag: string) => new StubElement(tag),
    querySelector: (selector: string) => root.querySelector(selector),
    querySelectorAll: (selector: string) => root.querySelectorAll(selector),
  };

  vi.stubGlobal('document', doc);
  return { head, body, root };
}

function makeHostiles(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `hostile_${idx + 1}`,
    x: 4 + idx * 2,
    z: 6 + idx,
    alive: true,
  }));
}

function makeClearanceSnap(overrides: Partial<SectorClearanceHudSnapshot> = {}): SectorClearanceHudSnapshot {
  return {
    hudMode: 'clearance',
    clearanceLabel: 'CLEARANCE 0%',
    clearancePct: 0,
    initialHostiles: 10,
    defeatedHostiles: 0,
    remainingHostiles: 10,
    stragglerPingsActive: false,
    stragglerPings: [],
    bossState: 'dormant',
    bossSummonTelegraph: 0,
    telegraphAlert: null,
    telegraphBeacon: null,
    bossSpawnTile: null,
    exitGateUnlocked: false,
    guaranteedBossLootAwarded: false,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Sector Clearance HUD & Sector 1 Zone Overview Checklist', () => {
  test('scoped CSS obeys >= 12px typography floor and contains no external references or film-set terms', () => {
    const source = readModuleSource('src/game/hud/sectorClearanceHud.ts');
    const cssMatch = source.match(/const SECTOR_CLEARANCE_HUD_CSS = `([\s\S]*?)`;/);
    expect(cssMatch).not.toBeNull();
    const css = cssMatch?.[1] ?? '';

    const fontSizes = [...css.matchAll(/font-size\s*:\s*([^;{}]+);/gi)].map((m) => m[1]?.trim() ?? '');
    expect(fontSizes.length).toBeGreaterThan(0);

    for (const val of fontSizes) {
      for (const pxMatch of val.matchAll(/(?<![a-zA-Z0-9_-])(\d+(?:\.\d+)?)px\b/g)) {
        expect(Number(pxMatch[1])).toBeGreaterThanOrEqual(12);
      }
      for (const remMatch of val.matchAll(/(?<![a-zA-Z0-9_-])(\d+(?:\.\d+)?)rem\b/g)) {
        expect(Number(remMatch[1])).toBeGreaterThanOrEqual(0.75);
      }
      for (const emMatch of val.matchAll(/(?<![a-zA-Z0-9_-])(\d+(?:\.\d+)?)em\b/g)) {
        expect(Number(emMatch[1])).toBeGreaterThanOrEqual(0.86);
      }
    }

    const forbidden = /\b(camera|film\s*set|soundstage|director|clapper|slate|take\s+\d)\b/i;
    expect(source).not.toMatch(forbidden);
    expect(source).not.toMatch(externalTitle);
  });

  test('mounts scoped <style> once across both widgets and removes it only after last widget disposes', () => {
    const { head, body } = installDom(true);
    const clearanceHud = createSectorClearanceHud(body as unknown as HTMLElement);
    const overviewHud = createSector1OverviewChecklist(body as unknown as HTMLElement);

    expect(head?.querySelectorAll('[data-testid=sector-clearance-hud-style]') ?? []).toHaveLength(1);
    expect(body.querySelectorAll('[data-testid=sector-clearance-hud]')).toHaveLength(1);
    expect(body.querySelectorAll('[data-testid=sector1-overview]')).toHaveLength(1);

    clearanceHud.dispose();
    // Style remains while overview checklist is still mounted.
    expect(head?.querySelectorAll('[data-testid=sector-clearance-hud-style]') ?? []).toHaveLength(1);

    overviewHud.dispose();
    expect(head?.querySelectorAll('[data-testid=sector-clearance-hud-style]') ?? []).toHaveLength(0);
  });

  test('falls back to mounting scoped style on root when document.head is unavailable', () => {
    const { body } = installDom(false);
    const hud = createSectorClearanceHud(body as unknown as HTMLElement);

    expect(body.querySelectorAll('[data-testid=sector-clearance-hud-style]')).toHaveLength(1);
    expect(body.querySelectorAll('[data-testid=sector-clearance-hud]')).toHaveLength(1);

    hud.dispose();
    expect(body.querySelectorAll('[data-testid=sector-clearance-hud]')).toHaveLength(0);
  });

  test('renders CLEARANCE 0%..100% progress bar, REMAINING count, straggler badge, telegraph countdown, boss_active yield, and exit unlock across full sim lifecycle', () => {
    const { body } = installDom();
    const hud = createSectorClearanceHud(body as unknown as HTMLElement);
    const el = hud.el as unknown as StubElement;

    const clearanceLabel = () => el.querySelector('[data-testid=sector-clearance-label]')?.textContent;
    const remainingText = () => el.querySelector('[data-testid=sector-clearance-remaining]')?.textContent;
    const fillWidth = () =>
      el.querySelector('[data-testid=sector-clearance-fill]')?.style.getPropertyValue('width');
    const barGroup = () => el.querySelector('[data-testid=sector-clearance-bar-group]');
    const stragglerBadge = () => el.querySelector('[data-testid=sector-clearance-straggler-badge]');
    const telegraphBanner = () => el.querySelector('[data-testid=sector-clearance-telegraph-banner]');
    const telegraphText = () =>
      el.querySelector('[data-testid=sector-clearance-telegraph-text]')?.textContent;
    const telegraphCountdown = () =>
      el.querySelector('[data-testid=sector-clearance-telegraph-countdown]')?.textContent;
    const exitBadge = () => el.querySelector('[data-testid=sector-clearance-exit-badge]');

    // Starts hidden prior to first snapshot.
    expect(el.hidden).toBe(true);
    expect(el.getAttribute('data-visible')).toBe('false');

    const sim = createSectorClearanceState({
      hostiles: makeHostiles(10),
      playerPos: { x: 0, z: 0 },
      walkableTiles: [
        { x: 0, z: 0, walkable: true },
        { x: 10, z: 0, walkable: true },
      ],
    });

    // 1. Initial clearance state (0%, 10 remaining, no straggler badge).
    hud.update(getSectorClearanceHudSnapshot(sim));
    expect(el.hidden).toBe(false);
    expect(el.getAttribute('data-visible')).toBe('true');
    expect(clearanceLabel()).toBe('CLEARANCE 0%');
    expect(remainingText()).toBe('REMAINING: 10');
    expect(fillWidth()).toBe('0%');
    expect(stragglerBadge()?.hidden).toBe(true);
    expect(telegraphBanner()?.hidden).toBe(true);
    expect(exitBadge()?.hidden).toBe(true);

    // 2. Defeat 4 hostiles -> 40%, 6 remaining (straggler pings still inactive).
    onHostileDefeated(sim, { count: 4 });
    hud.update(getSectorClearanceHudSnapshot(sim));
    expect(clearanceLabel()).toBe('CLEARANCE 40%');
    expect(remainingText()).toBe('REMAINING: 6');
    expect(fillWidth()).toBe('40%');
    expect(stragglerBadge()?.hidden).toBe(true);

    // 3. Defeat 1 more hostile -> 50%, 5 remaining -> straggler cleanup badge activates.
    onHostileDefeated(sim, { count: 1 });
    hud.update(getSectorClearanceHudSnapshot(sim));
    expect(clearanceLabel()).toBe('CLEARANCE 50%');
    expect(remainingText()).toBe('REMAINING: 5');
    expect(fillWidth()).toBe('50%');
    expect(stragglerBadge()?.hidden).toBe(false);
    expect(stragglerBadge()?.textContent).toBe('CLEANUP PHASE — PINGING STRAGGLERS');
    expect(el.classList.contains('is-cleanup')).toBe(true);

    // 4. Defeat final 5 hostiles -> 100%, 0 remaining -> enters 120-step telegraphing phase.
    onHostileDefeated(sim, { count: 5 });
    hud.update(getSectorClearanceHudSnapshot(sim));
    expect(clearanceLabel()).toBe('CLEARANCE 100%');
    expect(remainingText()).toBe('REMAINING: 0');
    expect(fillWidth()).toBe('100%');
    expect(stragglerBadge()?.hidden).toBe(true);
    expect(telegraphBanner()?.hidden).toBe(false);
    expect(telegraphText()).toBe(BOSS_SUMMON_ALERT_TEXT);
    expect(telegraphCountdown()).toBe('2.0S');
    expect(el.classList.contains('is-telegraphing')).toBe(true);

    // Step 60 ticks -> 1.0S remaining on countdown.
    for (let i = 0; i < 60; i++) stepSectorClearance(sim);
    hud.update(getSectorClearanceHudSnapshot(sim));
    expect(telegraphBanner()?.hidden).toBe(false);
    expect(telegraphCountdown()).toBe('1.0S');

    // Step remaining 60 ticks -> boss_active -> clearance HUD yields cleanly to bossHud.ts.
    for (let i = 0; i < 60; i++) stepSectorClearance(sim);
    expect(sim.bossState).toBe('boss_active');
    hud.update(getSectorClearanceHudSnapshot(sim));
    expect(el.hidden).toBe(true);
    expect(el.getAttribute('data-visible')).toBe('false');
    expect(el.getAttribute('data-yielded')).toBe('true');
    expect(barGroup()?.hidden).toBe(true);
    expect(telegraphBanner()?.hidden).toBe(true);

    // 5. Defeat local boss -> exitGateUnlocked === true -> HUD shows EXIT GATE UNLOCKED badge.
    onLocalBossDefeated(sim);
    hud.update(getSectorClearanceHudSnapshot(sim));
    expect(el.hidden).toBe(false);
    expect(el.getAttribute('data-visible')).toBe('true');
    expect(el.getAttribute('data-yielded')).toBe('false');
    expect(exitBadge()?.hidden).toBe(false);
    expect(exitBadge()?.textContent).toBe('EXIT GATE UNLOCKED');
    expect(el.classList.contains('is-exit-unlocked')).toBe(true);

    hud.dispose();
  });

  test('clamps out-of-range clearance percentages, supports setVisible, null updates, and no-ops after dispose', () => {
    const { body } = installDom();
    const hud = createSectorClearanceHud(body as unknown as HTMLElement);
    const el = hud.el as unknown as StubElement;

    hud.update(
      makeClearanceSnap({
        clearanceLabel: '',
        clearancePct: 142.5,
        remainingHostiles: -3,
      }),
    );
    expect(el.hidden).toBe(false);
    expect(el.querySelector('[data-testid=sector-clearance-label]')?.textContent).toBe('CLEARANCE 100%');
    expect(el.querySelector('[data-testid=sector-clearance-remaining]')?.textContent).toBe('REMAINING: 0');
    expect(el.querySelector('[data-testid=sector-clearance-fill]')?.style.getPropertyValue('width')).toBe(
      '100%',
    );

    hud.setVisible(false);
    expect(el.hidden).toBe(true);
    expect(el.getAttribute('data-visible')).toBe('false');

    hud.setVisible(true);
    expect(el.hidden).toBe(false);

    hud.update(null);
    expect(el.hidden).toBe(true);
    expect(el.getAttribute('data-visible')).toBe('false');

    hud.dispose();
    // Safe no-op after dispose.
    hud.setVisible(true);
    hud.update(makeClearanceSnap({ clearancePct: 50, remainingHostiles: 5 }));
    expect(el.hidden).toBe(true);
  });

  test('createSector1OverviewChecklist displays X / 3 ZONES CLEARED, per-zone badges, and Outpost II lock status', () => {
    const { body } = installDom();
    const checklist = createSector1OverviewChecklist(body as unknown as HTMLElement);
    const el = checklist.el as unknown as StubElement;

    const summary = () => el.querySelector('[data-testid=sector1-overview-summary]')?.textContent;
    const zoneBadge = (id: string) => el.querySelector(`[data-testid=sector1-zone-badge-${id}]`)?.textContent;
    const zoneRow = (id: string) => el.querySelector(`[data-testid=sector1-zone-row-${id}]`);
    const outpostStatus = () => el.querySelector('[data-testid=sector1-outpost2-status]')?.textContent;
    const outpostRemaining = () => el.querySelector('[data-testid=sector1-outpost2-remaining]')?.textContent;
    const outpostBadge = () => el.querySelector('[data-testid=sector1-outpost2-badge]');

    expect(el.hidden).toBe(true);

    // 1. All 3 zones uncleared (0 / 3).
    const initialOverview: Sector1OverviewSnapshot = {
      zones: [
        { id: 'corroded_noir', label: 'CORRODED NOIR', status: 'uncleared', bossDefeated: false },
        { id: 'subdeck_media', label: 'SUB-DECK MEDIA', status: 'uncleared', bossDefeated: false },
        { id: 'cyanotype_vault', label: 'CYANOTYPE VAULT', status: 'uncleared', bossDefeated: false },
      ],
      clearedCount: 0,
      totalCount: 3,
      remainingZoneIds: ['corroded_noir', 'subdeck_media', 'cyanotype_vault'],
      canAccessOutpost2: false,
    };

    checklist.update(initialOverview);
    expect(el.hidden).toBe(false);
    expect(summary()).toBe('SECTOR 01: 0 / 3 ZONES CLEARED');
    for (const zid of SECTOR_1_ZONE_IDS) {
      expect(zoneBadge(zid)).toBe('UNCLEARED');
      expect(zoneRow(zid)?.getAttribute('data-status')).toBe('uncleared');
    }
    expect(outpostBadge()?.getAttribute('data-locked')).toBe('true');
    expect(outpostStatus()).toBe('OUTPOST II: LOCKED');
    expect(outpostRemaining()).toContain('corroded_noir');
    expect(outpostRemaining()).toContain('subdeck_media');
    expect(outpostRemaining()).toContain('cyanotype_vault');

    // 2. One cleared, one in progress, one uncleared (1 / 3).
    checklist.update({
      zones: [
        { zoneId: 'corroded_noir', status: 'cleared', localBossDefeated: true },
        { zoneId: 'subdeck_media', status: 'in_progress', localBossDefeated: false },
        { zoneId: 'cyanotype_vault', status: 'uncleared', localBossDefeated: false },
      ],
      clearedCount: 1,
      totalCount: 3,
      remainingZoneIds: ['subdeck_media', 'cyanotype_vault'],
      canAccessOutpost2: false,
    });
    expect(summary()).toBe('SECTOR 01: 1 / 3 ZONES CLEARED');
    expect(zoneBadge('corroded_noir')).toBe('CLEARED');
    expect(zoneRow('corroded_noir')?.getAttribute('data-boss-defeated')).toBe('true');
    expect(zoneRow('corroded_noir')?.classList.contains('is-cleared')).toBe(true);
    expect(zoneBadge('subdeck_media')).toBe('IN PROGRESS');
    expect(zoneRow('subdeck_media')?.classList.contains('is-in-progress')).toBe(true);
    expect(zoneBadge('cyanotype_vault')).toBe('UNCLEARED');
    expect(outpostBadge()?.getAttribute('data-locked')).toBe('true');
    expect(outpostRemaining()).not.toContain('corroded_noir');
    expect(outpostRemaining()).toContain('subdeck_media');
    expect(outpostRemaining()).toContain('cyanotype_vault');

    // 3. All 3 zones cleared -> Outpost II unlocked.
    checklist.update({
      zones: [
        { id: 'corroded_noir', status: 'cleared', bossDefeated: true },
        { id: 'subdeck_media', status: 'cleared', bossDefeated: true },
        { id: 'cyanotype_vault', status: 'cleared', bossDefeated: true },
      ],
      clearedCount: 3,
      totalCount: 3,
      remainingZoneIds: [],
      canAccessOutpost2: true,
    });
    expect(summary()).toBe('SECTOR 01: 3 / 3 ZONES CLEARED');
    for (const zid of SECTOR_1_ZONE_IDS) {
      expect(zoneBadge(zid)).toBe('CLEARED');
    }
    expect(outpostBadge()?.getAttribute('data-locked')).toBe('false');
    expect(outpostBadge()?.classList.contains('is-unlocked')).toBe(true);
    expect(outpostStatus()).toBe('OUTPOST II: UNLOCKED');

    // 4. Null hides, setVisible toggles, dispose cleans up.
    checklist.update(null);
    expect(el.hidden).toBe(true);
    checklist.setVisible(true);
    expect(el.hidden).toBe(false);
    checklist.setVisible(false);
    expect(el.hidden).toBe(true);

    checklist.dispose();
    checklist.setVisible(true);
    expect(el.hidden).toBe(true);
  });

  test('hides floor descent badge when floorDescent is omitted and displays multi-floor descent transitions without DOM thrashing', () => {
    const { body } = installDom();
    const hud = createSectorClearanceHud(body as unknown as HTMLElement);
    const el = hud.el as unknown as StubElement;

    const floorContainer = () => el.querySelector('[data-testid=sector-clearance-floor-descent]');
    const floorBadge = () => el.querySelector('[data-testid=sector-clearance-floor-badge]');
    const descentPill = () => el.querySelector('[data-testid=sector-clearance-descent-pill]');
    const extractionPill = () => el.querySelector('[data-testid=sector-clearance-extraction-pill]');
    const floorBanner = () => el.querySelector('[data-testid=sector-clearance-floor-banner]');

    // 1. Omitted floorDescent -> floor container stays hidden.
    hud.update(makeClearanceSnap({ clearancePct: 25, remainingHostiles: 6 }));
    expect(el.hidden).toBe(false);
    expect(el.getAttribute('data-has-floor-descent')).toBe('false');
    expect(floorContainer()?.hidden).toBe(true);
    expect(descentPill()?.hidden).toBe(true);
    expect(extractionPill()?.hidden).toBe(true);

    // 2. Floor 1/4 active -> displays FLOOR 1/4, descent & extraction pills hidden.
    hud.update({
      ...makeClearanceSnap({ clearancePct: 40, remainingHostiles: 6 }),
      floorDescent: {
        currentFloor: 1,
        totalFloors: 4,
        isFinalFloor: false,
        descentGateOpen: false,
        extractionGateOpen: false,
        sealedFloorsCount: 0,
      },
    });
    expect(el.getAttribute('data-has-floor-descent')).toBe('true');
    expect(floorContainer()?.hidden).toBe(false);
    expect(floorBadge()?.textContent).toBe('FLOOR 1/4');
    expect(floorContainer()?.getAttribute('data-floor')).toBe('1');
    expect(floorContainer()?.getAttribute('data-total-floors')).toBe('4');
    expect(floorContainer()?.getAttribute('data-sealed-floors')).toBe('0');
    expect(floorContainer()?.classList.contains('is-final-floor')).toBe(false);
    expect(descentPill()?.hidden).toBe(true);
    expect(extractionPill()?.hidden).toBe(true);
    expect(floorBanner()?.hidden).toBe(true);

    // 3. Floor 1/4 cleared -> descent gate open (no backtrack).
    hud.update({
      ...makeClearanceSnap({ clearancePct: 100, remainingHostiles: 0 }),
      floorDescent: {
        currentFloor: 1,
        totalFloors: 4,
        isFinalFloor: false,
        descentGateOpen: true,
        extractionGateOpen: false,
        sealedFloorsCount: 0,
        statusBanner: 'PROCEED TO ELEVATOR',
      },
    });
    expect(floorBadge()?.textContent).toBe('FLOOR 1/4');
    expect(descentPill()?.hidden).toBe(false);
    expect(descentPill()?.textContent).toBe('DESCENT GATE OPEN — NO BACKTRACK');
    expect(extractionPill()?.hidden).toBe(true);
    expect(floorBanner()?.hidden).toBe(false);
    expect(floorBanner()?.textContent).toBe('PROCEED TO ELEVATOR');

    // Verify zero per-frame DOM thrashing on identical consecutive updates.
    const floorContainerNode = floorContainer();
    expect(floorContainerNode).not.toBeNull();
    const setAttrSpy = vi.spyOn(floorContainerNode as StubElement, 'setAttribute');
    hud.update({
      ...makeClearanceSnap({ clearancePct: 100, remainingHostiles: 0 }),
      floorDescent: {
        currentFloor: 1,
        totalFloors: 4,
        isFinalFloor: false,
        descentGateOpen: true,
        extractionGateOpen: false,
        sealedFloorsCount: 0,
        statusBanner: 'PROCEED TO ELEVATOR',
      },
    });
    expect(setAttrSpy).not.toHaveBeenCalled();
    setAttrSpy.mockRestore();

    hud.update({
      ...makeClearanceSnap({}),
      floorDescent: {
        currentFloor: 2,
        totalFloors: 4,
        isFinalFloor: false,
        descentGateOpen: false,
        extractionGateOpen: false,
        sealedFloorsCount: 1,
      },
    });
    expect(floorBadge()?.textContent).toBe('FLOOR 2/4');
    expect(descentPill()?.hidden).toBe(true);
    // 4. Final Floor 4/4 -> BOSS DECK, descent pill suppressed, then extraction gate unlocked.
    hud.update({
      ...makeClearanceSnap({ clearancePct: 100, remainingHostiles: 0, exitGateUnlocked: true }),
      floorDescent: {
        currentFloor: 4,
        totalFloors: 4,
        isFinalFloor: true,
        descentGateOpen: true,
        extractionGateOpen: true,
        sealedFloorsCount: 3,
      },
    });
    expect(floorContainer()?.hidden).toBe(false);
    expect(floorContainer()?.classList.contains('is-final-floor')).toBe(true);
    expect(floorContainer()?.getAttribute('data-sealed-floors')).toBe('3');
    expect(floorBadge()?.textContent).toBe('FINAL FLOOR 4/4 — BOSS DECK');
    expect(descentPill()?.hidden).toBe(true);
    expect(extractionPill()?.hidden).toBe(false);
    expect(extractionPill()?.textContent).toBe('EXTRACTION GATE UNLOCKED');
    expect(floorBanner()?.hidden).toBe(true);

    // 5. Yields cleanly when boss_active, and hides again if floorDescent is omitted.
    hud.update({
      ...makeClearanceSnap({ bossState: 'boss_active' }),
      floorDescent: {
        currentFloor: 4,
        totalFloors: 4,
        isFinalFloor: true,
        descentGateOpen: false,
        extractionGateOpen: false,
        sealedFloorsCount: 3,
      },
    });
    expect(el.hidden).toBe(true);
    expect(floorContainer()?.hidden).toBe(true);

    hud.update(makeClearanceSnap({ clearancePct: 50, remainingHostiles: 5 }));
    expect(el.hidden).toBe(false);
    expect(floorContainer()?.hidden).toBe(true);
    expect(el.getAttribute('data-has-floor-descent')).toBe('false');

    hud.dispose();
  });

  test('renders Outpost II gate state transitions: locked_zones -> awaiting_exit_lore -> authorized_open', () => {
    const { body } = installDom();
    const checklist = createSector1OverviewChecklist(body as unknown as HTMLElement);
    const el = checklist.el as unknown as StubElement;

    const outpostBadge = () => el.querySelector('[data-testid=sector1-outpost2-badge]');
    const outpostStatus = () => el.querySelector('[data-testid=sector1-outpost2-status]')?.textContent;
    const outpostRemaining = () => el.querySelector('[data-testid=sector1-outpost2-remaining]')?.textContent;

    // 1. locked_zones: 2 / 3 cleared, 1 remaining.
    checklist.update({
      zones: [
        { id: 'corroded_noir', status: 'cleared', bossDefeated: true },
        { id: 'subdeck_media', status: 'cleared', bossDefeated: true },
        { id: 'cyanotype_vault', status: 'uncleared', bossDefeated: false },
      ],
      clearedCount: 2,
      totalCount: 3,
      remainingZoneIds: ['cyanotype_vault'],
      canAccessOutpost2: false,
      outpost2GateState: 'locked_zones',
    });

    expect(outpostBadge()?.getAttribute('data-locked')).toBe('true');
    expect(outpostBadge()?.getAttribute('data-gate-state')).toBe('locked_zones');
    expect(outpostBadge()?.classList.contains('is-unlocked')).toBe(false);
    expect(outpostBadge()?.classList.contains('is-awaiting-exit-lore')).toBe(false);
    expect(outpostStatus()).toBe('OUTPOST II: LOCKED');
    expect(outpostRemaining()).toContain('cyanotype_vault');

    // 2. awaiting_exit_lore: all 3 zones cleared, awaiting Kroll transit authorization.
    const blockPrompt = 'REPORT TO VESPER KROLL // ARCHIVE CONSOLE FOR TRANSIT CLEARANCE';
    checklist.update({
      zones: [
        { id: 'corroded_noir', status: 'cleared', bossDefeated: true },
        { id: 'subdeck_media', status: 'cleared', bossDefeated: true },
        { id: 'cyanotype_vault', status: 'cleared', bossDefeated: true },
      ],
      clearedCount: 3,
      totalCount: 3,
      remainingZoneIds: [],
      canAccessOutpost2: false,
      outpost2GateState: 'awaiting_exit_lore',
      outpost2BlockPrompt: blockPrompt,
    });

    expect(outpostBadge()?.getAttribute('data-locked')).toBe('true');
    expect(outpostBadge()?.getAttribute('data-gate-state')).toBe('awaiting_exit_lore');
    expect(outpostBadge()?.getAttribute('title')).toBe(blockPrompt);
    expect(outpostBadge()?.classList.contains('is-unlocked')).toBe(false);
    expect(outpostBadge()?.classList.contains('is-awaiting-exit-lore')).toBe(true);
    expect(outpostStatus()).toBe('OUTPOST II: AWAITING KROLL TRANSIT AUTHORIZATION [!]');
    expect(outpostRemaining()).toBe(blockPrompt);

    // 3. authorized_open: transit authorized by Kroll -> unlocked & ready.
    checklist.update({
      zones: [
        { id: 'corroded_noir', status: 'cleared', bossDefeated: true },
        { id: 'subdeck_media', status: 'cleared', bossDefeated: true },
        { id: 'cyanotype_vault', status: 'cleared', bossDefeated: true },
      ],
      clearedCount: 3,
      totalCount: 3,
      remainingZoneIds: [],
      canAccessOutpost2: true,
      outpost2GateState: 'authorized_open',
    });

    expect(outpostBadge()?.getAttribute('data-locked')).toBe('false');
    expect(outpostBadge()?.getAttribute('data-gate-state')).toBe('authorized_open');
    expect(outpostBadge()?.hasAttribute('title')).toBe(false);
    expect(outpostBadge()?.classList.contains('is-unlocked')).toBe(true);
    expect(outpostBadge()?.classList.contains('is-awaiting-exit-lore')).toBe(false);
    expect(outpostStatus()).toBe('OUTPOST II: TRANSIT AUTHORIZED — READY');
    expect(outpostRemaining()).toBe('ALL ZONES CLEARED — TRANSIT AUTHORIZED');

    checklist.dispose();
  });
});
