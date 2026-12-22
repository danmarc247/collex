import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { waterfall } from '../../src/game/hud/character/characterMath/damageWaterfall';
import { createItemCards } from '../../src/game/hud/character/itemCards';
import { registerSheetTab } from '../../src/game/hud/character/sheetRegistry';
import { createTicker } from '../../src/game/hud/character/ticker';
import { createWaterfall } from '../../src/game/hud/character/waterfall';
import { DEFAULT_SETTINGS, type HudIntents, type HudState } from '../../src/game/hud/state';
import type { Command } from '../../src/sim/actions';
import { noActions } from '../../src/sim/actions';
import { createSim, destroySim } from '../../src/sim/create';
import { TIER_NAMES } from '../../src/sim/items/tuning';
import type { Item, ItemSlot } from '../../src/sim/items/types';
import { sheetCritChance, sheetCritMult, sheetWeaponDamage } from '../../src/sim/sheetNumbers';
import { step } from '../../src/sim/step';
import { buildSheet } from '../../src/sim/systems/buildSheet';
import { CHASSIS_PROFILE_IDS } from '../../src/sim/systems/chassisProfiles';
import { Inventory } from '../../src/sim/traits';
import { PLAYER, WEAPONS, XP } from '../../src/sim/tuning';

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

beforeEach(async () => {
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
  // the charts load right after the start
  await vi.waitFor(() => q('.inv-viz'), { timeout: 5000 });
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

  test('Equipped slot badge displays tier pips and accessible name, empty slot stays distinct', async () => {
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
    await expect
      .element(chestSlot)
      .toHaveAccessibleName(new RegExp(`ILV 11.*Rebar Halberd 2.*${TIER_NAMES[4]}`));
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

  test('profile changes refresh combat stats through each chassis stage', () => {
    const equipped = { ...noGear(), weapon: makeItem(1) };
    setup({ equipped, hp: 72, hpMax: 110, energyMax: 90 });
    hud.toggleInventory(true);
    // The sheet shows the average over the halberd's three blows.
    const comboMult = WEAPONS.halberd.mult.reduce((sum, m) => sum + m, 0) / WEAPONS.halberd.mult.length;
    for (let level = 1; level <= XP.maxLevel; level++) {
      for (const chassisProfileId of CHASSIS_PROFILE_IDS) {
        store.setState({
          character: { level, xp: 0, xpNext: 100, weaponClass: 'halberd', hasWeapon: true, chassisProfileId },
        });
        const stats = buildSheet(equipped, level, chassisProfileId);
        const crit = sheetCritChance(stats),
          mult = sheetCritMult(stats);
        const hit = sheetWeaponDamage(stats, level, 'halberd', true) * comboMult * (1 + crit * (mult - 1));
        const text = (key: string) => q(`[data-testid=ucs-${key}]`).textContent;
        expect(text('stat-hit')).toBe(hit.toFixed(1));
        const armor = stats.armor ?? 0;
        const mitigation = ((1 - PLAYER.armorScale / (PLAYER.armorScale + armor)) * 100).toFixed(1);
        const w = WEAPONS.halberd;
        const speed = 1 + (stats.attackSpeedPct ?? 0) / 100;
        const steps = [0, 1, 2].map((k) =>
          [w.windup[k], w.active[k], w.recover[k]].reduce(
            (sum: number, s) => sum + Math.max(1, Math.round((s ?? 0) / speed)),
            0,
          ),
        );
        const dps = (hit * 60 * steps.length) / steps.reduce((sum, s) => sum + s, 0);
        expect(text('detail-dps')).toBe(`${dps.toFixed(1)} /s`);
        expect(text('detail-armor')).toBe(`${Math.round(armor)} (${mitigation}%)`);
        expect(text('detail-resist')).toBe(`MIT ${mitigation}% · B0 P0 S0`);
        expect(text('detail-entropy')).toBe('0%');
        expect(text('stat-integrity')).toBe('72 / 110');
        expect(text('stat-stamina')).toBe('90');
        expect(text('stat-armor')).toBe(String(Math.round(stats.armor ?? 0)));
        expect(text('detail-crit')).toBe(`${Math.round(crit * 100)}% · ×${mult.toFixed(2)}`);
        expect(text('detail-move')).toBe(`${100 + Math.round(stats.moveSpeedPct ?? 0)}%`);
        expect(text('chassis-profile')).toContain(chassisProfileId.replace('_', ' ').toUpperCase());
      }
    }
  });
  test('Reduced motion updates expected hit immediately without animation lag', () => {
    const w = makeItem(1, { stats: { damage: 20 }, affixes: [] });
    setup({ equipped: { ...noGear(), weapon: w } }, true);
    hud.toggleInventory(true);
    q('[data-testid=detailed-stats-toggle]').click();
    expect(shown('.cs-waterfall')).toBe(true);
    const radar = () => q('.inv-viz .cs-axis-val').textContent;
    const waterfall = () => q('.cs-wf-base .cs-wf-val').textContent;
    const path = radar(),
      bar = waterfall();
    const before = Number.parseFloat(q('[data-testid=ucs-stat-hit]').textContent ?? '0');
    expect(before).toBeGreaterThan(20);
    store.setState({
      equipped: { ...noGear(), weapon: makeItem(6, { stats: { damage: 60 }, affixes: [] }) },
    });
    const after = Number.parseFloat(q('[data-testid=ucs-stat-hit]').textContent ?? '0');
    expect(after).toBeGreaterThan(before + 30);
    expect(radar()).not.toBe(path);
    expect(waterfall()).not.toBe(bar);
    expect(waterfall()).toBe('60.0');
  });

  test('Small viewport text sizes: core stat tiles stay within panel width at text size 0.85 and 1.3', async () => {
    await page.viewport(640, 360);
    for (const textScale of [0.85, 1.3]) {
      setup({
        settings: { ...DEFAULT_SETTINGS, reducedMotion: true, textScale },
        equipped: { ...noGear(), weapon: makeItem(1) },
      });
      hud.toggleInventory(true);
      const panel = q('[data-testid=inventory-panel]');
      const scrollable = [panel, ...panel.querySelectorAll<HTMLElement>('*')].find(
        (el) =>
          el.clientHeight > 0 &&
          el.scrollHeight > el.clientHeight &&
          ['auto', 'scroll'].includes(getComputedStyle(el).overflowY),
      );
      if (!scrollable) throw new Error('No vertical scroll region');
      scrollable.scrollTop = 20;
      expect(scrollable.scrollTop).toBeGreaterThan(0);
      expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth + 1);
      hud.toggleInventory(false);
    }
  });
});

test('Combo steps keep their nodes when values change and trailing steps disappear', () => {
  const ticker = createTicker(host);
  try {
    const view = createWaterfall(ticker);
    host.append(view.el);
    const hit = waterfall({ damage: 20 }, 20, 11, 'halberd', true);
    view.update(hit, null, [10, 20, 30]);
    const steps = () => [...view.el.querySelectorAll('.cs-combo-step')];
    const before = steps();
    expect(before).toHaveLength(3);
    view.update(hit, null, [20, 40]);
    expect(steps()).toHaveLength(2);
    expect(steps()[0]).toBe(before[0]);
    expect(steps()[1]).toBe(before[1]);
    expect(before[0]?.querySelector('.cs-combo-val')?.textContent).toContain('20');
    expect(before[0]?.querySelector<HTMLElement>('.cs-combo-bar')?.style.width).toBe('50%');
    view.update(hit, null, []);
    expect(steps()).toHaveLength(0);
  } finally {
    ticker.dispose();
  }
});

test('Item cards retain nodes and keyboard focus while roll values and calibration change', () => {
  const equipped = noGear();
  const weapon = makeItem(1);
  equipped.weapon = weapon;
  const focused: (ItemSlot | null)[] = [];
  const cards = createItemCards((slot) => focused.push(slot));
  host.append(cards.el);
  cards.update(equipped);
  const before = [...cards.el.querySelectorAll('.cs-card')];
  expect(before).toHaveLength(6);
  const button = q<HTMLButtonElement>('[data-testid="cs-card-weapon"]');
  button.focus();
  for (const affix of weapon.affixes) affix.value = 8;
  cards.update(equipped);
  expect(button.querySelector('.cs-affix-val')?.textContent).toBe('+8');
  expect(button.getAttribute('aria-label')).toContain('+8');
  weapon.calibration = 2;
  cards.update(equipped);
  expect(button.querySelector('.cs-card-meta')?.textContent).toContain('CAL +2');
  equipped.weapon = null;
  cards.update(equipped);
  expect(button.classList.contains('empty')).toBe(true);
  expect(button.style.getPropertyValue('--tier')).toBe('');
  expect(button.querySelector('.cs-affix-val')).toBeNull();
  expect(document.activeElement).toBe(button);
  expect(focused).toEqual(['weapon']);
  for (const [i, card] of before.entries()) expect(cards.el.children[i]).toBe(card);
});

test('Open character sheet pauses on hidden, resumes on visible and settles on close', async () => {
  setup({ equipped: { ...noGear(), weapon: makeItem(1, { affixes: [] }) } }, false);
  hud.toggleInventory(true);
  q('[data-testid=detailed-stats-toggle]').click();
  const panel = q('[data-testid=inventory-panel]');
  const current = () => Number(q('.cs-wf-base .cs-wf-bar').getAttribute('width'));
  const visibility = vi.spyOn(document, 'visibilityState', 'get');
  try {
    store.setState({
      equipped: { ...noGear(), weapon: makeItem(2, { stats: { damage: 60 }, affixes: [] }) },
    });
    await new Promise(requestAnimationFrame);
    expect(panel.dataset.csAnim).toBe('1');
    const before = current();
    expect(before).toBeGreaterThan(0);
    visibility.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(panel.dataset.csAnim).toBe('0');
    await new Promise(requestAnimationFrame);
    expect(current()).toBe(before);
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(panel.dataset.csAnim).toBe('1');
    hud.toggleInventory(false);
    expect(panel.dataset.csAnim).toBe('0');
    expect(current()).toBeCloseTo(before * 3, 3);
    expect(q('.cs-wf-base .cs-wf-val').textContent).toBe('60.0');
    await new Promise(requestAnimationFrame);
    expect(panel.dataset.csAnim).toBe('0');
  } finally {
    visibility.mockRestore();
  }
});

test('60 unchanged sheet updates leave charts untouched and preview skips XP', () => {
  const worn = makeItem(1, { stats: { damage: 24 }, affixes: [] });
  const found = makeItem(2, { stats: { damage: 30, critPct: 10 }, affixes: [] });
  setup({ equipped: { ...noGear(), weapon: worn }, items: [found] });
  hud.toggleInventory(true);
  const observe = (selector: string) => {
    const observer = new MutationObserver(() => {});
    observer.observe(q(selector), { subtree: true, attributes: true, childList: true, characterData: true });
    return observer;
  };
  const charts = observe('.inv-viz');
  const waterfall = observe('.cs-waterfall');
  const xp = observe('.ucs-progression');
  const character = store.getState().character;
  if (!character) throw new Error('Expected character progress');
  const entries = vi.spyOn(Object, 'entries');
  try {
    for (let i = 0; i < 60; i++) store.setState({ character: { ...character } });
    const calls = entries.mock.calls.length;
    entries.mockRestore();
    expect(calls).toBe(0);
    expect(charts.takeRecords()).toHaveLength(0);
    expect(waterfall.takeRecords()).toHaveLength(0);
    expect(xp.takeRecords()).toHaveLength(0);
    q('[data-item-id="2"]').dispatchEvent(new MouseEvent('mouseenter'));
    expect(q('.inv-viz .cs-shape-preview').getAttribute('opacity')).toBe('1');
    expect(q('.inv-viz .cs-cmp-row').textContent).toContain('+6');
    expect(charts.takeRecords().length).toBeGreaterThan(0);
    expect(xp.takeRecords()).toHaveLength(0);
  } finally {
    entries.mockRestore();
    charts.disconnect();
    waterfall.disconnect();
    xp.disconnect();
  }
});

test('bag controls choose a tier and send separate mark and clear commands', () => {
  setup({ items: [makeItem(7, { tier: 2 })] });
  hud.toggleInventory(true);
  const threshold = q<HTMLSelectElement>('[data-testid=junk-tier]');
  threshold.value = '2';
  q('[data-testid=mark-junk]').click();
  q('[data-testid=clear-junk]').click();
  expect(commands).toEqual([{ type: 'mark_junk', through: 2 }, { type: 'clear_junk' }]);
});
test('merchant displays the sale price and asks for that specific item back', () => {
  setup({
    scene: 'hub',
    openStation: 'merchant',
    currencies: { scrip: 40, tape: 0, redactions: 0 },
    stock: { ...store.getState().stock, buyback: [{ item: makeItem(7), price: 40, currency: 'scrip' }] },
  });
  const button = q('[data-testid=buyback-7]');
  expect(button.textContent).toContain('40');
  button.click();
  expect(commands).toEqual([{ type: 'buyback', itemId: 7 }]);
});

test('Equip swaps the selected item, paperdoll and damage after one simulation step', async () => {
  const sim = createSim({ scene: 'hub', seed: 7 });
  try {
    const bag = sim.world.get(Inventory);
    if (!bag) throw new Error('missing inventory');
    const original = bag.equipped.weapon;
    const found = makeItem(bag.nextId++, { stats: { damage: 100 }, affixes: [] });
    bag.items.push(found);
    const sync = () => setup({ items: [...bag.items], equipped: { ...bag.equipped } });
    sync();
    hud.toggleInventory(true);
    const damage = () => q('[data-testid=ucs-stat-hit]').textContent;
    const before = damage();
    q(`[data-item-id="${found.id}"]`).click();
    expect(commands).toHaveLength(0);
    q('[data-key="insp:equip"]').click();
    step(sim, { ...noActions(), commands });
    sync();
    expect(bag.items).toContainEqual(original);
    expect(bag.equipped.weapon).toEqual(found);
    await expect.element(q('.doll [data-slot=weapon]')).toHaveAccessibleName(new RegExp(found.name));
    expect(damage()).not.toBe(before);
  } finally {
    destroySim(sim);
  }
});

test('Leaving the item clears swap deltas and the third radar shape but preserves the selected inspector', () => {
  setup({ items: [makeItem(17, { stats: { damage: 55 } })] });
  hud.toggleInventory(true);
  const cell = q('[data-item-id="17"]');
  cell.dispatchEvent(new MouseEvent('mouseenter'));
  cell.focus();
  cell.dispatchEvent(new MouseEvent('mouseleave'));
  expect(q('.inv-viz .cs-shape-preview').getAttribute('opacity')).toBe('1');
  const lock = q('[data-testid=insp-lock]');
  lock.focus();
  expect(document.activeElement).toBe(lock);
  expect(host.querySelectorAll('.inv-viz .cs-cmp-row')).toHaveLength(0);
  expect(q('.inv-viz .cs-shape-preview').getAttribute('opacity')).toBe('0');
  for (const shape of ['base', 'build']) {
    const path = q(`.inv-viz .cs-shape-${shape}`);
    expect(path.getAttribute('d')).toMatch(/^M/);
    expect(getComputedStyle(path).opacity).not.toBe('0');
  }
  lock.click();
  expect(commands).toEqual([{ type: 'toggle_lock', itemId: 17 }]);
});

test('keyboard navigation returns from a registered tab to character and gear together', async () => {
  const dispose = registerSheetTab({
    id: 'inspection',
    label: 'INSPECTION',
    mount: () => document.createElement('div'),
  });
  try {
    setup({ items: [makeItem(9)] });
    hud.toggleInventory(true);
    const main = q<HTMLElement>('[data-testid=sheet-tab-character-gear]');
    const inspection = q<HTMLElement>('[data-testid=sheet-tab-inspection]');
    main.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(inspection);
    expect(inspection.getAttribute('aria-selected')).toBe('true');
    expect(shown('.bag')).toBe(false);
    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(main);
    for (const key of ['{Enter}', ' ']) {
      inspection.focus();
      await userEvent.keyboard(key);
      expect(inspection.getAttribute('aria-selected')).toBe('true');
      main.focus();
      await userEvent.keyboard(key);
      expect(main.getAttribute('aria-selected')).toBe('true');
      expect(shown('[data-testid=inv-col-character]')).toBe(true);
      expect(shown('[data-testid=inv-col-paperdoll]')).toBe(true);
      expect(shown('.bag')).toBe(true);
    }
  } finally {
    dispose();
  }
});
