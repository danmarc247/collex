import { afterEach, describe, expect, test, vi } from 'vitest';
import { createBars } from '../../../src/game/hud/bars';
import { createEnemyBars, type EnemyBarView, MAX_VISIBLE_NAMEPLATES } from '../../../src/game/hud/floats';
import { DEFAULT_SETTINGS, type HudState } from '../../../src/game/hud/state';
import { THREAT_BAND_HEX } from '../../../src/sim/systems/enemyLevelScaling';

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

  remove(): void {
    if (!this.parentElement) return;
    const idx = this.parentElement.children.indexOf(this);
    if (idx >= 0) this.parentElement.children.splice(idx, 1);
    this.parentElement = null;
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
        } else if (selector.startsWith('[data-enemy-id=')) {
          const id = selector.slice('[data-enemy-id='.length, -1).replaceAll('"', '').replaceAll("'", '');
          if (child.getAttribute('data-enemy-id') === id) out.push(child);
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
  let createdElements = 0;
  const head = new StubElement('head');
  const body = new StubElement('body');
  const doc = {
    head,
    body,
    createElement: (tag: string) => {
      createdElements++;
      return new StubElement(tag);
    },
    querySelectorAll: (selector: string) => body.querySelectorAll(selector),
  };
  vi.stubGlobal('document', doc);
  return {
    head,
    body,
    doc,
    getCreatedElements: () => createdElements,
  };
}

function makeHudState(overrides: Partial<HudState> = {}): HudState {
  return {
    flow: 'playing',
    scene: 'stacks',
    place: 'THE STACKS // FLOOR 1',
    depth: 1,
    hp: 100,
    hpMax: 100,
    energy: 80,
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
    character: { level: 10, xp: 0, xpNext: 100, weaponClass: 'halberd', hasWeapon: true },
    prompt: null,
    openStation: null,
    stock: { merchant: [], gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
    telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 0, bestDepth: 0 },
    map: { w: 0, h: 0, tiles: [], rev: 0 },
    me: { x: 0, z: 0, angle: 0 },
    azimuth: 0,
    dots: [],
    barks: [],
    conversation: null,
    collapsePhase: 'idle',
    floats: [],
    enemyBars: [],
    loot: [],
    decay: 0,
    settings: { ...DEFAULT_SETTINGS },
    ailments: null,
    passives: null,
    skills: null,
    boss: null,
    sectorClearance: null,
    proving: null,
    fps: 0,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('live enemy nameplates, player level badge, de-overlap, and toggle', () => {
  test('createBars renders compact LV XX badge for K-04 alongside integrity and stamina bars', () => {
    installDom();
    const bars = createBars();
    const root = bars.el as unknown as StubElement;

    bars.update(
      makeHudState({
        hp: 40,
        hpMax: 100,
        energy: 65,
        energyMax: 100,
        character: { level: 3, xp: 0, xpNext: 100, weaponClass: 'halberd', hasWeapon: true },
      }),
    );

    const levelBadge = root.querySelector('[data-testid=hud-player-level]');
    expect(levelBadge?.textContent).toBe('LV 03');
    expect(levelBadge?.getAttribute('data-level')).toBe('3');

    const hpBar = root.querySelector('[data-testid=hud-hp]');
    const enBar = root.querySelector('[data-testid=hud-energy]');
    expect(hpBar?.getAttribute('data-percent')).toBe('40');
    expect(hpBar?.querySelector('.bar-num')?.textContent).toBe('40 / 100');
    expect(enBar?.getAttribute('data-percent')).toBe('65');

    bars.update(
      makeHudState({ character: { level: 12, xp: 0, xpNext: 100, weaponClass: 'halberd', hasWeapon: true } }),
    );
    expect(levelBadge?.textContent).toBe('LV 12');
    expect(levelBadge?.getAttribute('data-level')).toBe('12');
  });

  test('enemy overlay nameplates show LV XX badges colored by live relative threat against K-04', () => {
    installDom();
    const enemyBars = createEnemyBars();
    const root = enemyBars.el as unknown as StubElement;

    const enemies: EnemyBarView[] = [
      { id: 1, x: 100, y: 200, pct: 90, elite: false, boss: false, name: 'DRONE', level: 8 },
      { id: 2, x: 220, y: 200, pct: 80, elite: false, boss: false, name: 'GUARD', level: 9 },
      { id: 3, x: 340, y: 200, pct: 70, elite: false, boss: false, name: 'PROXY FRAME', level: 10 },
      { id: 4, x: 460, y: 200, pct: 60, elite: true, boss: false, name: 'ELITE ENFORCER', level: 11 },
      { id: 5, x: 580, y: 200, pct: 50, elite: true, boss: false, name: 'ELITE WARDEN', level: 12 },
      { id: 99, x: 640, y: 100, pct: 75, elite: true, boss: true, name: 'UNREGISTERED UNIT', level: 13 },
    ];

    enemyBars.update(
      makeHudState({
        character: { level: 10, xp: 0, xpNext: 100, weaponClass: 'halberd', hasWeapon: true },
        enemyBars: enemies,
      }),
    );

    const check = (id: number, expectedText: string, expectedBand: string, expectedHex: string) => {
      const card = root.querySelector(`[data-enemy-id=${id}]`);
      expect(card).not.toBeNull();
      const lv = card?.querySelector('[data-testid=ebar-level]');
      expect(lv?.textContent).toBe(expectedText);
      expect(lv?.getAttribute('data-threat-band')).toBe(expectedBand);
      expect(lv?.style.getPropertyValue('color')).toBe(expectedHex);
    };

    check(1, 'LV 08', 'below', THREAT_BAND_HEX.below);
    check(2, 'LV 09', 'below', THREAT_BAND_HEX.below);
    check(3, 'LV 10', 'even', THREAT_BAND_HEX.even);
    check(4, 'LV 11', 'elevated', THREAT_BAND_HEX.elevated);
    check(5, 'LV 12', 'danger', THREAT_BAND_HEX.danger);

    const bossLv = root.querySelector('[data-testid=boss-bar-level]');
    expect(bossLv?.textContent).toBe('LV 13');
    expect(bossLv?.getAttribute('data-threat-band')).toBe('danger');
    expect(bossLv?.style.getPropertyValue('color')).toBe(THREAT_BAND_HEX.danger);
  });

  test('renders thin Energy sub-bar only for enemies with energy, shield, or caster state', () => {
    installDom();
    const enemyBars = createEnemyBars();
    const root = enemyBars.el as unknown as StubElement;

    const enemies: EnemyBarView[] = [
      { id: 10, x: 150, y: 220, pct: 85, elite: false, boss: false, name: 'BRUISER' },
      {
        id: 11,
        x: 300,
        y: 220,
        pct: 60,
        elite: true,
        boss: false,
        name: 'CASTER',
        caster: true,
        energyPct: 42,
      },
      { id: 12, x: 450, y: 220, pct: 100, elite: false, boss: false, name: 'SHIELDED', shieldPct: 0 },
      { id: 13, x: 600, y: 120, pct: 90, elite: true, boss: true, name: 'UNREGISTERED UNIT', energyPct: 55 },
    ];

    enemyBars.update(makeHudState({ enemyBars: enemies }));

    const bruiser = root.querySelector('[data-enemy-id=10]');
    expect(bruiser?.getAttribute('data-has-energy')).toBe('false');
    expect(bruiser?.querySelector('[data-testid=ebar-energy-track]')?.hidden).toBe(true);

    const caster = root.querySelector('[data-enemy-id=11]');
    expect(caster?.getAttribute('data-has-energy')).toBe('true');
    expect(caster?.querySelector('[data-testid=ebar-energy-track]')?.hidden).toBe(false);
    expect(caster?.querySelector('[data-testid=ebar-energy-fill]')?.style.getPropertyValue('width')).toBe(
      '42%',
    );

    const shielded = root.querySelector('[data-enemy-id=12]');
    expect(shielded?.getAttribute('data-has-energy')).toBe('true');
    expect(shielded?.querySelector('[data-testid=ebar-energy-track]')?.hidden).toBe(false);
    expect(shielded?.querySelector('[data-testid=ebar-energy-fill]')?.style.getPropertyValue('width')).toBe(
      '0%',
    );

    const bossEnergy = root.querySelector('[data-testid=boss-bar-energy]');
    expect(bossEnergy?.hidden).toBe(false);
    expect(bossEnergy?.querySelector('.boss-energy-fill')?.style.getPropertyValue('width')).toBe('55%');
  });

  test('runs deoverlapNameplates, caps visible overhead nameplates to 12 by priority, and culls > 14m', () => {
    installDom();
    const enemyBars = createEnemyBars();
    const root = enemyBars.el as unknown as StubElement;

    // 16 enemies stacked at identical screen coordinates (400, 300) + 1 beyond 14m.
    const stacked: EnemyBarView[] = Array.from({ length: 16 }, (_, i) => ({
      id: i + 1,
      x: 400,
      y: 300,
      pct: 90 - i * 3,
      elite: i === 2,
      boss: false,
      name: `ENEMY_${i + 1}`,
      level: 10,
      distance: 6 + (i % 5),
      hovered: i === 0,
    }));
    stacked.push({
      id: 999,
      x: 520,
      y: 300,
      pct: 10,
      elite: false,
      boss: false,
      name: 'FAR_ENEMY',
      distance: 16,
    });

    enemyBars.update(makeHudState({ enemyBars: stacked }));

    const cards = root.querySelectorAll('[data-testid=enemy-nameplate]').filter((c) => !c.hidden);
    expect(cards).toHaveLength(MAX_VISIBLE_NAMEPLATES);

    // Beyond-14m non-hovered enemy must be culled; hovered enemy #1 and elite #3 must remain.
    expect(root.querySelector('[data-enemy-id=999]')).toBeNull();
    expect(cards.some((c) => c.getAttribute('data-enemy-id') === '1')).toBe(true);
    expect(cards.some((c) => c.getAttribute('data-enemy-id') === '3')).toBe(true);

    // All visible stacked boxes at x=400 must have strictly distinct, non-overlapping vertical intervals.
    const intervals = cards
      .map((c) => {
        const y = Number(c.getAttribute('data-y'));
        const h = c.classList.contains('ebar-elite') ? 36 : 24;
        return { y, bottom: y + h };
      })
      .sort((a, b) => a.y - b.y);

    for (let i = 1; i < intervals.length; i++) {
      const prev = intervals[i - 1];
      const cur = intervals[i];
      expect(prev).toBeDefined();
      expect(cur).toBeDefined();
      if (prev && cur) {
        expect(cur.y).toBeGreaterThanOrEqual(prev.bottom);
      }
    }
  });

  test('settings.enemyNameplates hides regular overhead nameplates while keeping Boss HUD bar visible', () => {
    installDom();
    const enemyBars = createEnemyBars();
    const root = enemyBars.el as unknown as StubElement;

    const enemies: EnemyBarView[] = [
      { id: 1, x: 200, y: 240, pct: 70, elite: false, boss: false, name: 'TROOPER', level: 10 },
      { id: 2, x: 350, y: 240, pct: 55, elite: true, boss: false, name: 'CAPTAIN', level: 11 },
      { id: 3, x: 640, y: 80, pct: 82, elite: true, boss: true, name: 'UNREGISTERED UNIT', level: 13 },
    ];

    enemyBars.update(
      makeHudState({
        settings: { ...DEFAULT_SETTINGS, enemyNameplates: true },
        enemyBars: enemies,
      }),
    );

    const layer = root.querySelector('[data-testid=enemy-nameplates-layer]');
    const bossBar = root.querySelector('.boss-bar');
    expect(layer?.hidden).toBe(false);
    expect(root.querySelectorAll('[data-testid=enemy-nameplate]').filter((c) => !c.hidden)).toHaveLength(2);
    expect(bossBar?.hidden).toBe(false);

    // Toggle enemyNameplates OFF: overhead layer & cards hide, boss bar remains visible.
    enemyBars.update(
      makeHudState({
        settings: { ...DEFAULT_SETTINGS, enemyNameplates: false },
        enemyBars: enemies,
      }),
    );

    expect(layer?.hidden).toBe(true);
    expect(root.querySelectorAll('[data-testid=enemy-nameplate]').filter((c) => !c.hidden)).toHaveLength(0);
    expect(bossBar?.hidden).toBe(false);
    expect(root.querySelector('.boss-name')?.textContent).toBe('UNREGISTERED UNIT');

    // Toggle back ON: overhead nameplates render again cleanly.
    enemyBars.update(
      makeHudState({
        settings: { ...DEFAULT_SETTINGS, enemyNameplates: true },
        enemyBars: enemies,
      }),
    );
    expect(layer?.hidden).toBe(false);
    expect(root.querySelectorAll('[data-testid=enemy-nameplate]').filter((c) => !c.hidden)).toHaveLength(2);
  });

  test('pooled DOM nodes are reused across 100 frames without growing the DOM', () => {
    const dom = installDom();
    const enemyBars = createEnemyBars();
    const root = enemyBars.el as unknown as StubElement;

    const baseCreated = dom.getCreatedElements();

    for (let frame = 0; frame < 100; frame++) {
      const batch: EnemyBarView[] = Array.from({ length: 12 }, (_, i) => ({
        id: frame * 20 + i + 1,
        x: 100 + i * 90,
        y: 250 + (frame % 3),
        pct: Math.max(5, 100 - ((frame + i) % 90)),
        elite: i % 4 === 0,
        boss: false,
        name: `UNIT_${i}`,
        level: 9 + (i % 4),
        energyPct: i % 2 === 0 ? 50 : undefined,
      }));
      enemyBars.update(makeHudState({ enemyBars: batch }));
    }

    const afterFirstPeakPoolSize = root.querySelectorAll('[data-testid=enemy-nameplate]').length;
    expect(afterFirstPeakPoolSize).toBe(12);

    // Elements created during frame 0 (12 cards * nodes/card) should not keep growing across frames 1..99.
    const totalCreated = dom.getCreatedElements() - baseCreated;
    // Run 50 more frames with completely fresh IDs and assert 0 additional elements are created.
    const beforeExtra = dom.getCreatedElements();
    for (let frame = 100; frame < 150; frame++) {
      const batch: EnemyBarView[] = Array.from({ length: 12 }, (_, i) => ({
        id: frame * 20 + i + 1,
        x: 100 + i * 90,
        y: 260,
        pct: 75,
        elite: i % 3 === 0,
        boss: false,
        name: `UNIT_${i}`,
        level: 11,
        energyPct: 60,
      }));
      enemyBars.update(makeHudState({ enemyBars: batch }));
    }
    expect(dom.getCreatedElements()).toBe(beforeExtra);
    expect(totalCreated).toBeGreaterThan(0);
    expect(root.querySelectorAll('[data-testid=enemy-nameplate]').length).toBe(12);
  });

  test('excludes overhead enemy nameplates projected inside the top-right minimap safe zone', () => {
    installDom();
    vi.stubGlobal('window', { innerWidth: 1280, innerHeight: 720 });
    const enemyBars = createEnemyBars();
    const root = enemyBars.el as unknown as StubElement;

    const enemies: EnemyBarView[] = [
      { id: 101, x: 1180, y: 120, pct: 80, elite: false, boss: false, name: 'MINIMAP_OVERLAP', level: 10 },
      { id: 102, x: 1060, y: 235, pct: 70, elite: true, boss: false, name: 'MINIMAP_CORNER', level: 11 },
      { id: 103, x: 640, y: 360, pct: 65, elite: false, boss: false, name: 'CENTER_ENEMY', level: 10 },
      { id: 104, x: 1180, y: 300, pct: 55, elite: false, boss: false, name: 'BELOW_MINIMAP', level: 10 },
    ];

    enemyBars.update(makeHudState({ enemyBars: enemies }));

    const visible = root.querySelectorAll('[data-testid=enemy-nameplate]').filter((c) => !c.hidden);
    expect(visible.map((c) => c.getAttribute('data-enemy-id')).sort()).toEqual(['103', '104']);
    expect(root.querySelector('[data-enemy-id=101]')).toBeNull();
    expect(root.querySelector('[data-enemy-id=102]')).toBeNull();
  });
});
