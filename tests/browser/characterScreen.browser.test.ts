import { WebGPURenderer } from 'three/webgpu';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { panelMotionStarted } from '../../src/engine/motion';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { registerSheetTab } from '../../src/game/hud/character/sheetRegistry';
import { DEFAULT_SETTINGS, type HudIntents, type HudState } from '../../src/game/hud/state';
import { hudViewScale } from '../../src/game/hud/viewportScale';
import { createSim, destroySim } from '../../src/sim/create';
import { TIER_NAMES } from '../../src/sim/items/tuning';
import type { Item, ItemSlot } from '../../src/sim/items/types';
import { step } from '../../src/sim/step';
import { buildSheet } from '../../src/sim/systems/buildSheet';
import { CHASSIS_PROFILE_IDS } from '../../src/sim/systems/chassisProfiles';
import { sheetCritChance, sheetCritMult, sheetWeaponDamage } from '../../src/sim/systems/sheetNumbers';
import { PLAYER, WEAPONS, XP } from '../../src/sim/tuning';
import type { Command } from '../../src/sim/world/actions';
import { noActions } from '../../src/sim/world/actions';
import { Inventory } from '../../src/sim/world/traits';
import { smallText } from '../shared/smallText';

import { makeItem } from './characterItem';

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

async function openWithCharts() {
  hud.toggleInventory(true);
  await vi.waitFor(() => q('.inv-viz'), { timeout: 5000 });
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

  test.each([
    { level: 3, xp: 148, xpNext: 149, text: '148 / 149 XP', filled: '99' },
    { level: 30, xp: 0, xpNext: 149, text: 'MAX', filled: '100' },
  ])('XP at level $level with $xp of $xpNext reads $text', async ({ text, filled, ...character }) => {
    setup({ character: { ...character, weaponClass: 'baton', hasWeapon: false } });
    hud.toggleInventory(true);
    await expect.element(q('[data-testid=ucs-xp-text]')).toHaveTextContent(text);
    expect(q('[data-testid=ucs-xp-bar]').getAttribute('aria-valuenow')).toBe(filled);
  });

  test('Weapon swap on hover: ▲ +6 Damage and ▲ +10 Crit chance %, nothing else; leaving clears it', async () => {
    const worn = makeItem(1, { stats: { damage: 24 }, affixes: [] });
    const found = makeItem(2, { stats: { damage: 30, critPct: 10 }, affixes: [] });
    setup({ equipped: { ...noGear(), weapon: worn }, items: [found] });
    await openWithCharts();
    const cell = q('[data-item-id="2"]');
    cell.dispatchEvent(new MouseEvent('mouseenter'));
    const rows = Array.from(host.querySelectorAll('.inv-viz .cs-cmp-row')).map((r) => r.textContent);
    expect(rows).toEqual(['▲+6Damage', '▲+10Crit chance %']);
    expect(q('.inv-viz .cs-shape-preview').getAttribute('opacity')).toBe('1');
    cell.dispatchEvent(new MouseEvent('mouseleave'));
    expect(host.querySelectorAll('.inv-viz .cs-cmp-row').length).toBe(0);
    expect(q('.inv-viz .cs-shape-preview').getAttribute('opacity')).toBe('0');
  });

  test('Focus works like hover, and the HUD sends no command', async () => {
    const boots = makeItem(3, {
      kind: 'boots',
      weaponClass: null,
      stats: {},
      affixes: [{ id: 'flat_armor', stat: 'armor', value: 5, paradox: false }],
    });
    setup({ items: [boots] });
    await openWithCharts();
    q<HTMLButtonElement>('[data-item-id="3"]').focus();
    expect(host.querySelector('.inv-viz .cs-cmp-row')?.textContent).toBe('▲+5Armor');
    expect(q('.inv-viz [data-testid=cs-avatar]').dataset.pose).toBe('stride');
    expect(commands).toEqual([]);
  });

  test('Slot pose: focusing an equipped slot updates avatar pose and marks weapon bone', async () => {
    setup({ equipped: { ...noGear(), weapon: makeItem(1) } });
    await openWithCharts();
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
  test('Reduced motion updates expected hit immediately without animation lag', async () => {
    const w = makeItem(1, { stats: { damage: 20 }, affixes: [] });
    setup({ equipped: { ...noGear(), weapon: w } }, true);
    await openWithCharts();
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

  test.each([
    [640, 360, 0.8],
    [3840, 2160, 1.9],
  ] as const)('character dialog fits %ix%i at Auto scale', async (w, h, scale) => {
    await page.viewport(w, h);
    try {
      setup();
      await openWithCharts();
      await expect.poll(() => q('.hud').style.getPropertyValue('--hud-scale')).toBe(String(scale));
      const panel = q('[data-testid=inventory-panel]');
      expect(smallText()).toEqual([]);
      const shots: string | undefined = import.meta.env.VITE_SHOTS;
      if (shots) await page.screenshot({ path: `${shots}/character-${w}.png` });
      const rect = panel.getBoundingClientRect();
      expect(rect.height).toBeLessThanOrEqual(h - 16);
      expect(rect.width).toBeLessThanOrEqual(w - 16);
      if (w === 3840) {
        expect.soft(q('[data-testid=inv-rig-meta]').textContent).toBe('UNARMED · 0/6');
        expect.soft(q('.dock-weapon-short').textContent).toBe('Unarmed');
        expect
          .soft(parseFloat(getComputedStyle(q('.dlg-inventory .dlg-title')).fontSize))
          .toBeGreaterThanOrEqual(30);
        for (const sel of ['.cs-axis', '.cs-axis-val']) {
          const el = q(sel);
          expect.soft(el.getBoundingClientRect().height, sel).toBeGreaterThanOrEqual(20);
        }
        q('[data-testid=detailed-stats-toggle]').click();
        expect(q('.cs-wf-label').getBoundingClientRect().height).toBeGreaterThanOrEqual(20);
        expect(rect.width / w).toBeGreaterThanOrEqual(0.55);
        expect(rect.width / w).toBeLessThanOrEqual(0.85);
      }
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(w);
      expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(h);
    } finally {
      await page.viewport(1280, 720);
    }
  });

  test.each([
    [1280, 720],
    [3840, 2160],
  ] as const)(
    'full sheet at %ix%i: three columns side by side, and changes stay in the frame budget',
    async (w, h) => {
      await page.viewport(w, h);
      try {
        const affixes = Array.from({ length: 5 }, (_, i) => ({
          id: 'flat_damage',
          stat: 'damage' as const,
          value: 5 + i * 2,
          paradox: false,
        }));
        const items = Array.from({ length: 40 }, (_, i) =>
          makeItem(i + 10, { affixes, tier: 5, sockets: { lens: null, cue: null } }),
        );
        setup({ items, equipped: { ...noGear(), weapon: makeItem(1, { affixes }) } });
        await openWithCharts();
        q('[data-testid=detailed-stats-toggle]').click();
        q('.bag [data-item-id="10"]').click();
        // The scale follows a resize one frame later; every size below depends on it.
        await expect
          .poll(() => q('.hud').style.getPropertyValue('--hud-scale'))
          .toBe(String(hudViewScale(w, h)));
        const panel = q('[data-testid=inventory-panel]');
        const box = panel.getBoundingClientRect();
        const columns = ['character', 'paperdoll', 'bag'].map((name) => q(`[data-testid=inv-col-${name}]`));
        columns.forEach((column, i) => {
          const r = column.getBoundingClientRect();
          expect.soft(r.left, column.className).toBeGreaterThanOrEqual(box.left);
          expect.soft(r.right, column.className).toBeLessThanOrEqual(box.right);
          expect.soft(column.scrollWidth, column.className).toBeLessThanOrEqual(column.clientWidth + 1);
          const next = columns[i + 1]?.getBoundingClientRect();
          if (next) expect.soft(r.right, column.className).toBeLessThanOrEqual(next.left + 1);
        });
        expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth + 1);
        expect(smallText()).toEqual([]);
        // Chart labels stay inside their box and off their own value.
        for (const label of panel.querySelectorAll<SVGTextElement>('.inv-viz-box svg text')) {
          if (!label.textContent) continue;
          const r = label.getBoundingClientRect();
          const around = (label.closest('.inv-viz-box') as HTMLElement).getBoundingClientRect();
          expect.soft(r.left, label.textContent).toBeGreaterThanOrEqual(around.left);
          expect.soft(r.right, label.textContent).toBeLessThanOrEqual(around.right);
        }
        const names = [...panel.querySelectorAll('.cs-radar .cs-axis')];
        const values = [...panel.querySelectorAll('.cs-radar .cs-axis-val')];
        expect(names).toHaveLength(6);
        names.forEach((name, i) => {
          const [a, b] = [name, values[i] as Element].map((el) => el.getBoundingClientRect());
          const shared = Math.min(a?.bottom ?? 0, b?.bottom ?? 0) - Math.max(a?.top ?? 0, b?.top ?? 0);
          expect.soft(shared / (a?.height ?? 1), name.textContent ?? '').toBeLessThan(0.35);
        });
        const roll = q('.ucs-compare-pane .tt-roll:last-child');
        roll.scrollIntoView({ block: 'center' });
        const shots: string | undefined = import.meta.env.VITE_SHOTS;
        if (shots) await page.screenshot({ path: `${shots}/item-view-${w}x${h}.png` });

        // The sheet's own work per frame, style and layout included. The software renderer of the
        // tests says nothing about the picture's frame time, so only this part has a limit here.
        const work: number[] = [];
        for (let i = 0; i < 30; i++) {
          await new Promise(requestAnimationFrame);
          const start = performance.now();
          store.setState({ hp: 50 + (i % 40), energy: i, items: i % 10 ? items : [...items] });
          void panel.offsetHeight;
          work.push(performance.now() - start);
        }
        work.sort((a, b) => a - b);
        expect(work[15], 'median').toBeLessThanOrEqual(16.6);
        expect(work[28], 'p95').toBeLessThanOrEqual(33);
      } finally {
        await page.viewport(1280, 720);
      }
    },
  );

  test('Small viewport text sizes: core stat tiles stay within panel width at text size 0.85 and 1.3', async () => {
    await page.viewport(640, 360);
    for (const textScale of [0.85, 1.3]) {
      setup({
        settings: { ...DEFAULT_SETTINGS, reducedMotion: true, textScale, hudScale: textScale },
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

test('bag controls retain focus, identity and current item details across edits', async () => {
  const item = makeItem(9);
  setup({ items: [item] });
  await openWithCharts();
  const slot = q('.doll [data-slot=weapon]');
  const cell = q('[data-key="bag:9"]');
  cell.focus();
  const observer = new MutationObserver(() => {});
  observer.observe(q('.bag'), { subtree: true, attributes: true, childList: true });
  store.setState({ currencies: { ...store.getState().currencies, scrip: 17 } });
  expect(observer.takeRecords()).toHaveLength(0);
  observer.disconnect();
  store.setState({ items: [makeItem(7, { tier: 5 }), { ...item, locked: true, calibration: 2 }] });
  expect(q('[data-key="bag:9"]')).toBe(cell);
  expect(document.activeElement).toBe(cell);
  expect(cell.querySelector('.cell-cal')?.textContent).toBe('+2');
  expect(cell.dataset.locked).toBe('true');
  store.setState({ items: [{ ...item, locked: true, calibration: 2, name: 'Updated halberd', tier: 4 }] });
  expect(cell.dataset.tier).toBe('4');
  expect(q('.inspector').textContent).toContain('Updated halberd');
  expect(q('.cs-compare-sub').textContent).toContain('Updated halberd');
  expect(q('.doll [data-slot=weapon]')).toBe(slot);
  q('[data-testid=bag-view-toggle]').click();
  expect(q('[data-key="bag:9"]')).toBe(cell);
  expect(host.querySelectorAll('.bag .cell-empty')).toHaveLength(0);
  cell.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  expect(commands).toEqual([{ type: 'equip', itemId: 9 }]);
  store.setState({ items: [] });
  expect(cell.isConnected).toBe(false);
});

test('Open character sheet pauses on hidden, resumes on visible and settles on close', async () => {
  setup({ equipped: { ...noGear(), weapon: makeItem(1, { affixes: [] }) } }, false);
  await openWithCharts();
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

test('60 unchanged sheet updates leave charts untouched and preview skips XP', async () => {
  const worn = makeItem(1, { stats: { damage: 24 }, affixes: [] });
  const found = makeItem(2, { stats: { damage: 30, critPct: 10 }, affixes: [] });
  setup({ equipped: { ...noGear(), weapon: worn }, items: [found] });
  await openWithCharts();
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
    store.setState({
      currencies: { ...store.getState().currencies, scrip: 127 },
      items: [found, makeItem(3)],
    });
    expect(charts.takeRecords()).toHaveLength(0);
    expect(waterfall.takeRecords()).toHaveLength(0);
    store.setState({ hp: 17, character: { ...character, xp: 1 } });
    expect(xp.takeRecords().length).toBeGreaterThan(0);
    expect(charts.takeRecords()).toHaveLength(0);
    expect(waterfall.takeRecords()).toHaveLength(0);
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

test('a buyback the player cannot pay says in the row how much is missing', () => {
  setup({
    scene: 'hub',
    openStation: 'merchant',
    currencies: { scrip: 15, tape: 0, redactions: 0 },
    stock: { ...store.getState().stock, buyback: [{ item: makeItem(7), price: 40, currency: 'scrip' }] },
  });
  const button = q('[data-testid=buyback-7]');
  expect(button.getAttribute('aria-disabled')).toBe('true');
  expect(button.closest('li')?.querySelector('[data-refusal]')?.textContent).toContain('25');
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

test('Leaving the item clears swap deltas and the third radar shape but preserves the selected inspector', async () => {
  setup({ items: [makeItem(17, { stats: { damage: 55 } })] });
  await openWithCharts();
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
    setup({ items: [makeItem(9)] }, false);
    await openWithCharts();
    const panel = q('[data-testid=inventory-panel]');
    store.setState({ equipped: { ...noGear(), weapon: makeItem(8) } });
    expect(panel.dataset.csAnim).toBe('1');
    const main = q<HTMLElement>('[data-testid=sheet-tab-character-gear]');
    const inspection = q<HTMLElement>('[data-testid=sheet-tab-inspection]');
    main.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(inspection);
    expect(inspection.getAttribute('aria-selected')).toBe('true');
    expect(shown('.bag')).toBe(false);
    expect(panel.dataset.csAnim).toBe('0');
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

test('calibrated gear names its Lens and Cue as each socket changes', async () => {
  const lens = makeItem(3, { kind: 'lens', name: 'Amber', weaponClass: null });
  const cue = makeItem(4, { kind: 'cue', name: 'Echo', weaponClass: null });
  const chest = makeItem(2, {
    kind: 'chest',
    name: 'Rig Frame',
    weaponClass: null,
    tier: 5,
    calibration: 3,
    sockets: { lens, cue },
  });
  setup({ equipped: { ...noGear(), chest } });
  hud.toggleInventory(true);
  const slot = () => q('.doll [data-slot=chest]');
  const pips = () => q('[data-testid=slot-socket-pips-chest]');
  expect(slot().style.getPropertyValue('--rarity-color')).toContain('--ui-rarity-legendary');
  expect(slot().querySelector('.cell-cal')?.textContent).toBe('+3');
  expect(pips().textContent).toBe('●●');
  await expect
    .element(slot(), { timeout: 1000 })
    .toHaveAccessibleName(/Rig Frame.*Legendary.*Lens: Amber.*Cue: Echo/i);
  store.setState({ equipped: { ...noGear(), chest: { ...chest, sockets: { lens: null, cue } } } });
  expect(pips().textContent).toBe('○●');
  await expect.element(slot(), { timeout: 1000 }).toHaveAccessibleName(/Lens: empty.*Cue: Echo/i);
  expect(commands).toEqual([]);
});

test.each([0.85, 1.3])('1280px sheet columns stay readable at text scale %s', async (textScale) => {
  await page.viewport(1280, 720);
  setup({
    settings: { ...DEFAULT_SETTINGS, reducedMotion: true, textScale, hudScale: textScale },
    equipped: { ...noGear(), weapon: makeItem(1) },
    items: [makeItem(2, { tier: 5, calibration: 3 })],
  });
  hud.toggleInventory(true);
  q('.bag-item').focus();
  await document.fonts.ready;
  expect(smallText()).toEqual([]);
  const columns = ['character', 'paperdoll', 'bag'].map((name) => q(`[data-testid=inv-col-${name}]`));
  let right = 0;
  for (const column of columns) {
    const rect = column.getBoundingClientRect();
    expect(rect.left).toBeGreaterThanOrEqual(right);
    expect(rect.width).toBeGreaterThan(0);
    expect(column.scrollWidth, column.className).toBeLessThanOrEqual(column.clientWidth);
    right = rect.right;
  }
  expect(right).toBeLessThanOrEqual(1280);
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(1280);
});

test('the inventory returns to the silhouette if its dedicated renderer cannot start', async () => {
  setup({ equipped: { ...noGear(), weapon: makeItem(1) } });
  const init = vi
    .spyOn(WebGPURenderer.prototype, 'init')
    .mockRejectedValueOnce(Error('No available graphics context'));
  try {
    hud.toggleInventory(true);
    await vi.waitFor(() => expect(init).toHaveBeenCalledOnce());
  } finally {
    init.mockRestore();
  }
  await vi.waitFor(() => expect(host.querySelector('[data-testid=rig-viewport]')).toBeNull());
  expect(shown('[data-testid=rig-viewport-fallback]')).toBe(true);
  hud.toggleInventory(false);
  hud.toggleInventory(true);
  expect(host.querySelector('[data-testid=rig-viewport]')).toBeNull();
  expect(shown('[data-testid=rig-viewport-fallback]')).toBe(true);
});

test.each(['button', 'Escape'])(
  'closing by %s cancels the sheet reveal in its first frame',
  async (method) => {
    setup({ items: [makeItem(2)] }, false);
    const started = panelMotionStarted();
    hud.toggleInventory(true);
    const panel = q('[data-testid=inventory-panel]');
    const body = q('[data-testid=inventory-panel] .dlg-body');
    const title = q('[data-testid=inventory-panel] .dlg-title');
    expect(panelMotionStarted()).toBeGreaterThan(started);
    expect(panel.style.opacity).not.toBe('');
    if (method === 'button') q('[data-key="inv:close"]').click();
    else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(panel.hidden).toBe(true);
    await new Promise(requestAnimationFrame);
    for (const node of [panel, body, title]) {
      expect(node.style.opacity).toBe('');
      expect(node.style.transform).toBe('');
      expect(node.style.clipPath).toBe('');
    }
    expect(hud.capturesInput()).toBe(false);
  },
);

test.each(['keyboard', 'controller'])('%s can reach and lock cargo in a full inventory', async (device) => {
  setup({
    equipped: { ...noGear(), weapon: makeItem(100) },
    items: Array.from({ length: 40 }, (_, i) => makeItem(i + 1)),
  });
  hud.toggleInventory(true);
  const panel = q('[data-testid=inventory-panel]');
  const start = q('.doll [data-slot=weapon]');
  start.focus();
  expect(document.activeElement).toBe(start);
  const visited = new Set<Element>();
  let selected: number | undefined;
  for (let i = 0; i < 100; i++) {
    const current = document.activeElement;
    if (!current || visited.has(current)) break;
    expect(panel.contains(current)).toBe(true);
    visited.add(current);
    if (current.matches('.bag-item')) selected = Number(current.getAttribute('data-item-id'));
    if (current.matches('[data-testid=insp-lock]')) {
      expect(selected).toBeGreaterThan(0);
      if (device === 'keyboard') await userEvent.keyboard('{Enter}');
      else hud.menuAction('activate');
      expect(commands).toEqual([{ type: 'toggle_lock', itemId: selected }]);
    }
    if (device === 'keyboard') await userEvent.keyboard('{Tab}');
    else hud.menuAction('next');
  }
  expect(document.activeElement).toBe(start);
  for (const selector of ['.inv-filter-pill', '[data-testid=bag-sort]', '.bag-item']) {
    const controls = panel.querySelectorAll(selector);
    expect(controls.length, selector).toBeGreaterThan(0);
    for (const control of controls) expect(visited.has(control), selector).toBe(true);
  }
  expect(panel.querySelectorAll('.bag-item')).toHaveLength(40);
  expect(commands).toHaveLength(1);
  if (device === 'keyboard') await userEvent.keyboard('{Escape}');
  else hud.menuAction('back');
  expect(panel.hidden).toBe(true);
});

test('moving a focused item to the top of the bag refreshes both comparisons', async () => {
  const item = makeItem(2, { tier: 2, stats: { damage: 30 }, affixes: [] });
  const other = makeItem(3, { tier: 4 });
  setup({
    items: [other, item],
    equipped: { ...noGear(), weapon: makeItem(1, { stats: { damage: 24 }, affixes: [] }) },
  });
  await openWithCharts();
  const cell = q('[data-key="bag:2"]');
  expect(cell).not.toBe(q('.bag-item'));
  cell.dispatchEvent(new MouseEvent('mouseenter'));
  cell.focus();
  const after = () => q('[data-cmp-value=hit] .ucs-cmp-after').textContent;
  const before = after();
  item.tier = 5;
  item.stats.damage = 59;
  store.setState({ items: [other, item] });
  expect(q('.bag-item')).toBe(cell);
  expect(document.activeElement).toBe(cell);
  expect(q('.inv-viz .cs-cmp-row').textContent).toContain('+35');
  expect(after()).not.toBe(before);
  expect(q('.inspector [data-delta-stat=damage]').textContent).toContain('+35');
});
