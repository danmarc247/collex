import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { DEFAULT_SETTINGS, type HudIntents, type HudState } from '../../src/game/hud/state';
import type { Command } from '../../src/sim/actions';
import { TIER_NAMES } from '../../src/sim/items/tuning';
import type { Item, ItemSlot } from '../../src/sim/items/types';

function makeItem(id: number, over: Partial<Item> = {}): Item {
  return {
    id,
    kind: 'weapon',
    base: 'rebar_halberd',
    name: `Rebar Halberd ${id}`,
    tier: 3,
    level: 11,
    weaponClass: 'halberd',
    stats: { damage: 20 },
    affixes: [{ id: 'flat_damage', stat: 'damage', value: 4, paradox: false }],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: '',
    value: 20,
    ...over,
  };
}

const noGear = (): Record<ItemSlot, Item | null> => ({
  weapon: null,
  head: null,
  chest: null,
  gloves: null,
  boots: null,
  lanyard: null,
});

let host: HTMLElement;
let store: StoreApi<HudState>;
let hud: Hud;
let commands: Command[];

const q = <T extends Element = HTMLElement>(sel: string): T => {
  const el = host.querySelector<T>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
};
const shown = (sel: string) => {
  const el = host.querySelector<HTMLElement>(sel);
  return !!el && !el.closest('[hidden]') && el.getClientRects().length > 0;
};

function setup(patch: Partial<HudState> = {}, reducedMotion = true): void {
  store.setState({
    flow: 'playing',
    settings: { ...DEFAULT_SETTINGS, reducedMotion },
    character: { level: 11, xp: 78, xpNext: 149, weaponClass: 'halberd', hasWeapon: true },
    ...patch,
  });
}

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  commands = [];
  const intents: HudIntents = {
    command: (c) => commands.push(c),
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  };
  store = createHudStore();
  hud = createHud(host, store, intents);
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

describe('Unified Character & Gear screen', () => {
  test('Opens on CHARACTER & GEAR unified 3-column sheet showing stats, paperdoll, and bag together', () => {
    setup({ items: [makeItem(9)], equipped: { ...noGear(), weapon: makeItem(1) } });
    hud.toggleInventory(true);
    expect(q('[data-key="inv:tab:character-gear"]').getAttribute('aria-selected')).toBe('true');
    expect(shown('[data-testid=unified-character-sheet]')).toBe(true);
    expect(shown('[data-testid=inv-col-character]')).toBe(true);
    expect(shown('[data-testid=inv-col-paperdoll]')).toBe(true);
    expect(shown('.bag')).toBe(true);
  });

  test('Chassis bonuses: average hit adds the chassis to weapon and affixes', () => {
    const w = makeItem(1, {
      affixes: [
        { id: 'flat_damage', stat: 'damage', value: 4, paradox: false },
        { id: 'damage_pct', stat: 'damagePct', value: 25, paradox: false },
        { id: 'crit_chance', stat: 'critPct', value: 8, paradox: false },
        { id: 'crit_damage', stat: 'critDamagePct', value: 25, paradox: false },
      ],
    });
    setup({ equipped: { ...noGear(), weapon: w } });
    hud.toggleInventory(true);
    // 70.0 per plain hit; the halberd's combo (1, 1.1, 1.5) averages 1.2 of that.
    expect(q('[data-testid=ucs-stat-hit]').textContent).toBe('84.0');
  });

  test('Ailments left out: the sheet says so under the DPS, and names what the weapon builds up', () => {
    setup({ equipped: { ...noGear(), weapon: makeItem(1) } });
    hud.toggleInventory(true);
    q('[data-testid=detailed-stats-toggle]').click();
    const note = () => q('[data-testid=ucs-damage-note]').textContent;
    expect(shown('[data-testid=ucs-damage-note]')).toBe(true);
    expect(note()).toBe('Counted without ailments on the target.');
    store.setState({ equipped: { ...noGear(), weapon: makeItem(2, { weaponClass: 'baton' }) } });
    expect(note()).toMatch(/^Counted without ailments on the target\. Builds up Shock: up to 60 %/);
  });

  test('Equipped slot badge displays tier pips and aria label, empty slot stays distinct', () => {
    const chest = makeItem(2, {
      kind: 'chest',
      weaponClass: null,
      tier: 4,
      stats: {},
      affixes: [{ id: 'retention', stat: 'retention', value: 35, paradox: false }],
    });
    setup({ equipped: { ...noGear(), chest } });
    hud.toggleInventory(true);
    const chestSlot = q('.doll [data-slot=chest]');
    expect(chestSlot.getAttribute('data-tier')).toBe('4');
    expect(chestSlot.querySelector('.cell-pips')?.textContent).toBe('●●●●○○');
    expect(chestSlot.getAttribute('aria-label')).toContain(TIER_NAMES[4]);
    expect(q('.doll [data-slot=boots]').classList.contains('cell-empty')).toBe(true);
  });

  test('Level & XP progress: level 3 with 78 of 149 reads UNIT LV 3, 78 / 149 XP and 52%', () => {
    setup({ character: { level: 3, xp: 78, xpNext: 149, weaponClass: 'baton', hasWeapon: false } });
    hud.toggleInventory(true);
    expect(q('[data-testid=ucs-level]').textContent).toBe('UNIT LV 3');
    expect(q('[data-testid=ucs-xp-text]').textContent).toBe('78 / 149 XP');
    expect(q('[data-testid=ucs-xp-bar]').getAttribute('aria-valuenow')).toBe('52');
  });

  test('Weapon swap on hover: ▲ +6 Damage and ▲ +10 Crit chance %, nothing else; leaving clears it', () => {
    const worn = makeItem(1, { stats: { damage: 24 }, affixes: [] });
    const found = makeItem(2, { stats: { damage: 30, critPct: 10 }, affixes: [] });
    setup({ equipped: { ...noGear(), weapon: worn }, items: [found] });
    hud.toggleInventory(true);
    const cell = q('[data-item-id="2"]');
    cell.dispatchEvent(new MouseEvent('mouseenter'));
    const rows = Array.from(host.querySelectorAll('.inv-viz .cs-cmp-row')).map((r) => r.textContent);
    expect(rows).toEqual(['▲+6Damage', '▲+10Crit chance %']);
    expect(q('.inv-viz .cs-shape-preview').getAttribute('opacity')).toBe('1');
    cell.dispatchEvent(new MouseEvent('mouseleave'));
    expect(host.querySelectorAll('.inv-viz .cs-cmp-row').length).toBe(0);
    expect(q('.inv-viz .cs-shape-preview').getAttribute('opacity')).toBe('0');
  });

  test('Focus works like hover, and the HUD sends no command', () => {
    const boots = makeItem(3, {
      kind: 'boots',
      weaponClass: null,
      stats: {},
      affixes: [{ id: 'flat_armor', stat: 'armor', value: 5, paradox: false }],
    });
    setup({ items: [boots] });
    hud.toggleInventory(true);
    q<HTMLButtonElement>('[data-item-id="3"]').focus();
    expect(host.querySelector('.inv-viz .cs-cmp-row')?.textContent).toBe('▲+5Armor');
    expect(q('.inv-viz [data-testid=cs-avatar]').dataset.pose).toBe('stride');
    expect(commands).toEqual([]);
  });

  test('Slot pose: focusing an equipped slot updates avatar pose and marks weapon bone', () => {
    setup({ equipped: { ...noGear(), weapon: makeItem(1) } });
    hud.toggleInventory(true);
    q<HTMLButtonElement>('.doll [data-slot=weapon]').focus();
    const av = q('.inv-viz [data-testid=cs-avatar]');
    expect(av.dataset.pose).toBe('strike');
    expect(av.querySelector('[data-bone=weapon]')?.classList.contains('marked')).toBe(true);
    expect(av.querySelector('[data-bone=weapon]')?.classList.contains('eq')).toBe(true);
  });

  test('Reduced motion updates expected hit immediately without animation lag', () => {
    const w = makeItem(1, { stats: { damage: 20 }, affixes: [] });
    setup({ equipped: { ...noGear(), weapon: w } }, true);
    hud.toggleInventory(true);
    const before = Number.parseFloat(q('[data-testid=ucs-stat-hit]').textContent ?? '0');
    expect(before).toBeGreaterThan(20);
    store.setState({
      equipped: { ...noGear(), weapon: makeItem(6, { stats: { damage: 60 }, affixes: [] }) },
    });
    const after = Number.parseFloat(q('[data-testid=ucs-stat-hit]').textContent ?? '0');
    expect(after).toBeGreaterThan(before + 30);
  });

  test('Small viewport text sizes: core stat tiles stay within panel width at text size 0.85 and 1.3', () => {
    for (const textScale of [0.85, 1.3]) {
      setup({
        settings: { ...DEFAULT_SETTINGS, reducedMotion: true, textScale },
        equipped: { ...noGear(), weapon: makeItem(1) },
      });
      hud.toggleInventory(true);
      const panel = q('[data-testid=inventory-panel]');
      expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth + 1);
      hud.toggleInventory(false);
    }
  });
});
