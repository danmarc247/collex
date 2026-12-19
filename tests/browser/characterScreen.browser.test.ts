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

function openCharacter(): void {
  hud.toggleInventory(true);
  q<HTMLButtonElement>('[data-key="inv:tab:character"]').click();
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

describe('Character screen', () => {
  test('Open on GEAR: the first open selects GEAR and shows the bag', () => {
    setup({ items: [makeItem(9)] });
    hud.toggleInventory(true);
    expect(q('[data-key="inv:tab:gear"]').getAttribute('aria-selected')).toBe('true');
    expect(shown('.bag')).toBe(true);
    expect(shown('[data-testid=character-screen]')).toBe(false);
  });

  test('Switch to CHARACTER: radar, waterfall, XP ring, avatar and six cards are visible, bag hidden', () => {
    setup({ equipped: { ...noGear(), weapon: makeItem(1) } });
    openCharacter();
    for (const id of ['cs-radar', 'cs-waterfall', 'cs-xp', 'cs-avatar']) {
      expect(shown(`[data-testid=character-screen] [data-testid=${id}]`)).toBe(true);
    }
    expect(host.querySelectorAll('[data-testid=character-screen] .cs-card').length).toBe(6);
    expect(shown('.bag')).toBe(false);
  });

  test('Keyboard: ArrowRight on GEAR selects and focuses CHARACTER', () => {
    setup();
    hud.toggleInventory(true);
    const gear = q<HTMLButtonElement>('[data-key="inv:tab:gear"]');
    gear.focus();
    gear.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    const ch = q<HTMLButtonElement>('[data-key="inv:tab:character"]');
    expect(ch.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(ch);
  });

  test('Switching tabs keeps the panel size', () => {
    setup({ items: [makeItem(9)], equipped: { ...noGear(), weapon: makeItem(1) } });
    hud.toggleInventory(true);
    const panel = q('[data-testid=inventory-panel]');
    const a = panel.getBoundingClientRect();
    q<HTMLButtonElement>('[data-key="inv:tab:character"]').click();
    const b = panel.getBoundingClientRect();
    expect([b.width, b.height]).toEqual([a.width, a.height]);
  });

  test('Worked example: waterfall reads 20.0, +4.0, +19.2, +10.8, +10.8 and 64.8', () => {
    const w = makeItem(1, {
      affixes: [
        { id: 'flat_damage', stat: 'damage', value: 4, paradox: false },
        { id: 'damage_pct', stat: 'damagePct', value: 25, paradox: false },
        { id: 'crit_chance', stat: 'critPct', value: 8, paradox: false },
        { id: 'crit_damage', stat: 'critDamagePct', value: 25, paradox: false },
      ],
    });
    setup({ equipped: { ...noGear(), weapon: w } });
    openCharacter();
    const vals = Array.from(host.querySelectorAll('[data-testid=character-screen] .cs-wf-val')).map(
      (n) => n.textContent,
    );
    expect(vals).toEqual(['20.0', '+4.0', '+19.2', '+10.8', '+10.8', '64.8']);
    expect(q('[data-testid=character-screen] [data-fig=hit]').textContent).toBe('64.8');
  });

  test('Slot cards: tier is shape, pips and name, and the range bar marks the roll', () => {
    const chest = makeItem(2, {
      kind: 'chest',
      weaponClass: null,
      tier: 4,
      stats: {},
      affixes: [{ id: 'retention', stat: 'retention', value: 35, paradox: false }],
    });
    setup({ equipped: { ...noGear(), chest } });
    openCharacter();
    const card = q('[data-testid=cs-card-chest]');
    expect(card.querySelector('svg.tier-shape')).toBeTruthy();
    expect(card.querySelector('.cs-tier-pips')?.textContent).toBe('●●●●○○');
    expect(card.querySelector('.cs-tier-name')?.textContent).toContain(TIER_NAMES[4].toUpperCase());
    const bar = card.querySelector<HTMLElement>('.cs-range');
    expect(bar?.dataset.t).toBe('0.500');
    expect(bar?.querySelector('.cs-range-min')?.textContent).toBe('20');
    expect(bar?.querySelector('.cs-range-max')?.textContent).toBe('50');
    expect(q('[data-testid=cs-card-boots]').textContent).toContain('EMPTY');
  });

  test('XP ring: level 3 with 78 of 149 reads LV 03, 78 / 149 and 52 %', () => {
    setup({ character: { level: 3, xp: 78, xpNext: 149, weaponClass: 'baton', hasWeapon: false } });
    openCharacter();
    const ring = q('[data-testid=character-screen] [data-testid=cs-xp]');
    expect(ring.textContent).toContain('LV 03');
    expect(ring.textContent).toContain('78 / 149');
    expect(ring.textContent).toContain('52 %');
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

  test('Slot pose: focusing the weapon card moves to strike and marks the weapon bone', () => {
    setup({ equipped: { ...noGear(), weapon: makeItem(1) } });
    openCharacter();
    q<HTMLButtonElement>('[data-testid=cs-card-weapon]').focus();
    const av = q('[data-testid=character-screen] [data-testid=cs-avatar]');
    expect(av.dataset.pose).toBe('strike');
    expect(av.querySelector('[data-bone=weapon]')?.classList.contains('marked')).toBe(true);
    expect(av.querySelector('[data-bone=weapon]')?.classList.contains('eq')).toBe(true);
  });

  test('Loop stops when closed; reduced motion shows new values at once', async () => {
    const w = makeItem(1, { stats: { damage: 20 }, affixes: [] });
    setup({ equipped: { ...noGear(), weapon: w } }, false);
    openCharacter();
    const panel = q('[data-testid=inventory-panel]');
    store.setState({
      equipped: { ...noGear(), weapon: makeItem(5, { stats: { damage: 40 }, affixes: [] }) },
    });
    expect(panel.dataset.csAnim).toBe('1');
    hud.toggleInventory(false);
    expect(panel.dataset.csAnim).toBe('0');

    setup({}, true);
    openCharacter();
    store.setState({
      equipped: { ...noGear(), weapon: makeItem(6, { stats: { damage: 60 }, affixes: [] }) },
    });
    expect(panel.dataset.csAnim).toBe('0');
    expect(q('[data-testid=character-screen] [data-fig=hit]').textContent).not.toBe('');
  });

  test('Small viewport text sizes: no horizontal overflow at text size 0.85 and 1.3', () => {
    for (const textScale of [0.85, 1.3]) {
      setup({
        settings: { ...DEFAULT_SETTINGS, reducedMotion: true, textScale },
        equipped: { ...noGear(), weapon: makeItem(1) },
      });
      openCharacter();
      const pane = q('.inv-char');
      expect(pane.scrollWidth).toBeLessThanOrEqual(pane.clientWidth + 1);
      hud.toggleInventory(false);
    }
  });
});
