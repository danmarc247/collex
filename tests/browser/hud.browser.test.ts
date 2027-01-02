import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import type { StoreApi } from 'zustand/vanilla';
import { createInput, DEFAULT_BINDINGS } from '../../src/engine/input';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import { TIER_NAMES } from '../../src/sim/items/tuning';
import type { Item, ItemSlot, Tier } from '../../src/sim/items/types';
import { DODGE } from '../../src/sim/tuning';
import type { Command } from '../../src/sim/world/actions';

interface Calls {
  commands: Command[];
  flows: string[];
  stations: (string | null)[];
  settings: unknown[];
  sounds: string[];
}

function makeItem(id: number, over: Partial<Item> = {}): Item {
  return {
    id,
    kind: 'weapon',
    base: 'rebar_halberd',
    name: `Rebar Hammer ${id}`,
    tier: 3,
    level: 5,
    weaponClass: 'halberd',
    stats: { damage: 12 },
    affixes: [{ id: 'flat_damage', stat: 'damage', value: 4, paradox: false }],
    effects: [],
    sockets: null,
    calibration: 0,
    flavor: 'It remembers a different scene.',
    value: 20,
    ...over,
  };
}

let host: HTMLElement;
let store: StoreApi<HudState>;
let calls: Calls;
let hud: Hud;

function setup(patch: Partial<HudState> = {}): void {
  store.setState(patch);
}
const q = <T extends Element = HTMLElement>(sel: string): T => {
  const el = host.querySelector<T>(sel);
  if (!el) throw new Error(`missing ${sel}`);
  return el;
};
const visible = (sel: string) => {
  const el = host.querySelector<HTMLElement>(sel);
  return !!el && !el.hidden && !el.closest('[hidden]');
};

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  calls = { commands: [], flows: [], stations: [], settings: [], sounds: [] };
  const intents: HudIntents = {
    command: (c) => calls.commands.push(c),
    flow: (a) => calls.flows.push(a),
    openStation: (s) => calls.stations.push(s),
    toggleInventory: () => {},
    settings: (p) => calls.settings.push(p),
    uiSound: (n) => calls.sounds.push(n),
  };
  store = createHudStore();
  hud = createHud(host, store, intents);
});
afterEach(() => {
  hud.dispose();
  host.remove();
});

/** Numbers roll for 0.22 s, and the first HUD of a run may hold the page up for longer than that. */
const ROLLED = { timeout: 5000 };

describe('HUD', () => {
  test('Hub banner: a hub shows its name and no depth line; a sector shows the depth line', () => {
    setup({ flow: 'playing', scene: 'hub', place: 'OUTPOST IV // BLEACHED SANCTUARY', depth: 3 });
    expect(q('.place-name').textContent).toBe('OUTPOST IV // BLEACHED SANCTUARY');
    expect(q('.place-depth').hidden).toBe(true);
    expect(q('.place-depth').textContent).toBe('');
    setup({ scene: 'stacks', place: 'THE STACKS', depth: 3 });
    expect(q('.place-depth').hidden).toBe(false);
    expect(q('.place-depth').textContent).toContain('3');
  });

  test('Bars follow the store: hp 100 -> 40 of 100 shows 40 %', async () => {
    setup({ flow: 'playing', hp: 100, hpMax: 100 });
    const value = () => q('[data-testid=dock-hp] [role=progressbar]').getAttribute('aria-valuenow');
    expect(value()).toBe('100');
    setup({ hp: 40 });
    expect(value()).toBe('40');
    expect(parseFloat(q<HTMLElement>('[data-testid=dock-hp] .dock-rail-fill').style.width)).toBe(40);
    await expect.poll(() => q('[data-testid=dock-hp] .dock-rail-num').textContent, ROLLED).toBe('40/100');
    expect(q('[data-testid=dock-energy]')).toBeTruthy();
  });

  test('Equip from the inventory: single click selects, double click sends one equip command', () => {
    const it = makeItem(7);
    setup({ flow: 'playing', items: [it] });
    hud.toggleInventory(true);
    expect(visible('[data-testid=inventory-panel]')).toBe(true);
    const cell = q<HTMLButtonElement>('[data-item-id="7"]');
    cell.click();
    expect(calls.commands).toEqual([]);
    cell.click();
    cell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(calls.commands).toEqual([{ type: 'equip', itemId: 7 }]);
  });

  test('Equip from the inventory: keyboard focus and Enter on the cell activates it', () => {
    setup({ flow: 'playing', items: [makeItem(8)] });
    hud.toggleInventory(true);
    const cell = q<HTMLButtonElement>('[data-item-id="8"]');
    cell.focus();
    expect(cell.tagName).toBe('BUTTON');
    cell.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(calls.commands.at(-1)).toEqual({ type: 'equip', itemId: 8 });
  });

  test('Move to the lock button across another item keeps the selection until focus changes', () => {
    setup({ flow: 'playing', items: [makeItem(7), makeItem(8)] });
    hud.toggleInventory(true);
    const first = q('[data-item-id="7"]');
    const second = q('[data-item-id="8"]');
    first.click();
    second.dispatchEvent(new MouseEvent('mouseenter'));
    const lock = q('[data-testid=insp-lock]');
    lock.focus();
    lock.click();
    expect(calls.commands).toEqual([{ type: 'toggle_lock', itemId: 7 }]);
    second.focus();
    first.dispatchEvent(new MouseEvent('mouseenter'));
    q('[data-key="insp:equip"]').click();
    expect(calls.commands.at(-1)).toEqual({ type: 'equip', itemId: 8 });
  });

  test('Tier is not colour alone: tier name and pips are text in the cell label and the tooltip', async () => {
    const it = makeItem(3, { tier: 4 as Tier });
    setup({ flow: 'playing', items: [it] });
    hud.toggleInventory(true);
    const cell = q('[data-item-id="3"]');
    await expect.element(page.elementLocator(cell)).toHaveAccessibleName(new RegExp(TIER_NAMES[4], 'i'));
    expect(cell.querySelector('.cell-pips')?.textContent).toBe('●●●●○○');
    cell.focus();
    const tip = q('.inspector .tier-badge');
    expect(tip.textContent).toMatch(new RegExp(TIER_NAMES[4], 'i'));
    expect(tip.querySelector('svg.tier-shape')).toBeTruthy();
  });

  test('tooltip compares against the equipped item with signed deltas', () => {
    const worn = makeItem(1, { stats: { damage: 5 }, affixes: [] });
    const found = makeItem(2, { stats: { damage: 12 }, affixes: [] });
    const equipped = {
      weapon: worn,
      head: null,
      chest: null,
      gloves: null,
      boots: null,
      lanyard: null,
    } as Record<ItemSlot, Item | null>;
    setup({ flow: 'playing', items: [found], equipped });
    hud.toggleInventory(true);
    q('[data-item-id="2"]').focus();
    expect(q('.ucs-delta-row[data-delta-stat="damage"] span:nth-child(2)').textContent).toBe('+7');
  });

  test('the title only offers character slots for play', async () => {
    setup({ flow: 'title' });
    await vi.dynamicImportSettled();
    await expect.poll(() => host.querySelector('[data-testid=title-roster]')).toBeTruthy();
    expect(host.querySelector('[data-testid=title-deploy], [data-testid=title-start]')).toBeNull();
    expect(calls.flows).toEqual([]);
  });

  test('the Supervisor log shows the current run counters and refreshes after a death', () => {
    const telemetry = { deaths: 3, fellFor: 2, sectorsCleared: 5 };
    setup({ flow: 'playing', scene: 'hub', openStation: 'supervisor', telemetry });
    const values = () =>
      Array.from(q('[data-testid=telemetry-log]').querySelectorAll('dd'), (v) => v.textContent);
    expect(values()).toEqual(['3', '2', '5']);
    setup({ telemetry: { deaths: 2, fellFor: 0, sectorsCleared: 3 } });
    expect(values()).toEqual(['2', '0', '3']);
    setup({ telemetry: { ...telemetry, deaths: 4 } });
    expect(values()).toEqual(['4', '2', '5']);
  });

  test('Better Common item shows no green', () => {
    const worn = makeItem(1, { tier: 1, stats: { damage: 5 }, affixes: [] });
    const found = makeItem(2, { tier: 1, stats: { damage: 12 }, affixes: [] });
    const equipped = {
      weapon: worn,
      head: null,
      chest: null,
      gloves: null,
      boots: null,
      lanyard: null,
    } as Record<ItemSlot, Item | null>;
    setup({ flow: 'playing', items: [found], equipped });
    hud.toggleInventory(true);
    q('[data-item-id="2"]').focus();
    const probe = document.createElement('i');
    probe.style.color = 'var(--ui-rarity-uncommon)';
    q('.inspector').append(probe);
    const uncommon = getComputedStyle(probe).color;
    expect(uncommon).toBe('rgb(54, 217, 106)');
    const gain = q('.ucs-delta-row[data-delta-stat="damage"]');
    expect(gain.textContent).toContain('+7');
    for (const el of document.querySelectorAll('.inspector *:not(i)')) {
      const { color, backgroundColor, borderLeftColor } = getComputedStyle(el);
      expect([color, backgroundColor, borderLeftColor]).not.toContain(uncommon);
    }
    probe.remove();
  });

  test('Buy button: stock entry 0 sends a buy command for merchant index 0', () => {
    const stock = [{ item: makeItem(50), price: 30, currency: 'scrip' as const }];
    setup({
      flow: 'playing',
      openStation: 'merchant',
      stock: { merchant: stock, gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
      currencies: { scrip: 100, tape: 0, redactions: 0 },
    });
    expect(visible('[data-testid=station-panel]')).toBe(true);
    q<HTMLButtonElement>('[data-testid=buy-merchant-0]').click();
    expect(calls.commands).toContainEqual({ type: 'buy', station: 'merchant', index: 0 });
    expect(host.querySelector('[data-testid=buy-stim]')).toBeNull();
    expect(calls.commands).not.toContainEqual({ type: 'buy', station: 'merchant', index: -1 });
  });

  test('unaffordable buy does not send and plays deny', () => {
    const stock = [{ item: makeItem(51), price: 300, currency: 'scrip' as const }];
    setup({
      flow: 'playing',
      openStation: 'merchant',
      stock: { merchant: stock, gaffer: [], supervisor: [], gamblePrice: 60, stimPrice: 25 },
    });
    q<HTMLButtonElement>('[data-testid=buy-merchant-0]').click();
    expect(calls.commands).toEqual([]);
    expect(calls.sounds).toContain('deny');
  });

  test('vendor greeting uses the newest matching bark, else the default', () => {
    setup({ flow: 'playing', openStation: 'merchant' });
    const def = q('[data-testid=station-greeting]').textContent;
    expect(def).toBeTruthy();
    setup({
      barks: [
        { id: 1, speaker: 'Merchant-09', line: 'Final sale.' },
        { id: 2, speaker: 'Merchant-09', line: 'Also final.' },
      ],
    });
    expect(q('[data-testid=station-greeting]').textContent).toBe('Also final.');
  });

  test('skipping hub lessons never hides a cleared sector transfer', () => {
    setup({
      flow: 'playing',
      openStation: 'gate',
      training: 0,
      onboardingStage: 1,
      sector1Gate: {
        zones: [
          {
            id: 'corroded_noir',
            label: 'CORRODED NOIR',
            status: 'cleared',
            unlocked: true,
            floors: 3,
            nextFloor: 1,
          },
          {
            id: 'subdeck_media',
            label: 'SUB-DECK MEDIA',
            status: 'cleared',
            unlocked: true,
            floors: 4,
            nextFloor: 1,
          },
          {
            id: 'cyanotype_vault',
            label: 'CYANOTYPE VAULT',
            status: 'cleared',
            unlocked: true,
            floors: 5,
            nextFloor: 1,
          },
        ],
        outpost2Open: true,
        outpost2Reason: null,
        suggestedZoneId: 'cyanotype_vault',
      },
    });
    q<HTMLButtonElement>('[data-testid=gate-hub-hub_foundry]').click();
    expect(calls.commands).toContainEqual({ type: 'travel_hub', hubId: 'hub_foundry' });
  });
  test('station panel: gate travel, vending gamble, esc closes via intent', () => {
    setup({
      flow: 'playing',
      openStation: 'gate',
      telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 0 },
      sector1Gate: {
        zones: [
          {
            id: 'corroded_noir',
            label: 'CORRODED NOIR',
            status: 'cleared',
            unlocked: true,
            floors: 3,
            nextFloor: 1,
          },
          {
            id: 'subdeck_media',
            label: 'SUB-DECK MEDIA',
            status: 'in_progress',
            unlocked: true,
            floors: 4,
            nextFloor: 2,
          },
          {
            id: 'cyanotype_vault',
            label: 'CYANOTYPE VAULT',
            status: 'uncleared',
            unlocked: false,
            floors: 5,
            nextFloor: 1,
          },
        ],
        outpost2Open: false,
        outpost2Reason: 'zones',
        suggestedZoneId: 'subdeck_media',
      },
    });
    expect(q('[data-testid=gate-zone-subdeck_media]').textContent).toContain('RESUME FLOOR 2');
    for (const locked of ['gate-zone-cyanotype_vault', 'gate-hub-hub_foundry']) {
      const button = q<HTMLButtonElement>(`[data-testid=${locked}]`);
      expect(button.getAttribute('aria-disabled')).toBe('true');
      button.click();
    }
    expect(calls.commands).toEqual([]);
    q<HTMLButtonElement>('[data-testid=gate-zone-subdeck_media]').click();
    expect(calls.commands).toContainEqual({ type: 'deploy_sector1_zone', zoneId: 'subdeck_media' });
    setup({ flow: 'playing', openStation: 'vending', currencies: { scrip: 500, tape: 0, redactions: 0 } });
    q<HTMLButtonElement>('[data-testid=vending-pull]').click();
    expect(calls.commands).toContainEqual({ type: 'gamble' });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(calls.stations).toEqual([null]);
    expect(calls.flows).toEqual([]);
  });

  test('the proving console selects and resets targets without requiring an item', async () => {
    setup({
      flow: 'playing',
      scene: 'hub',
      openStation: 'dubbing',
      items: [],
      provingMode: 'single_standin',
    });
    const button = (mode: string) => q<HTMLButtonElement>(`[data-key="proving:${mode}"]`);
    expect(button('single_standin').getAttribute('aria-pressed')).toBe('true');
    for (const mode of ['three_pack_cluster', 'single_standin', 'armored_elite', 'armored_elite'] as const) {
      button(mode).click();
      expect(calls.commands.at(-1)).toEqual({ type: 'proving_mode', mode });
      setup({ provingMode: mode });
      expect(button(mode).getAttribute('aria-pressed')).toBe('true');
      expect(button(mode).textContent).toContain('✓');
      expect(host.querySelectorAll('[data-key^="proving:"][aria-pressed=true]')).toHaveLength(1);
    }
    expect(calls.commands).toHaveLength(4);
    const shots = import.meta.env.VITE_REVIEW_SHOTS;
    if (shots) {
      await page.viewport(1280, 720);
      await page.screenshot({
        element: q('[data-testid=station-panel]'),
        path: `${shots}/proving-console.png`,
      });
    }
  });

  test('the terminal sends a reroll with the picked module and the token of its preview', () => {
    setup({
      flow: 'playing',
      currencies: { scrip: 5000, tape: 0, redactions: 0 },
      openStation: 'dubbing',
      items: [makeItem(9)],
    });
    for (const key of ['ws:op:reroll', 'ws:item:9', 'ws:affix:0', 'ws:confirm'])
      q<HTMLButtonElement>(`[data-key="${key}"]`).click();
    expect(calls.commands).toContainEqual({
      type: 'workshop',
      order: { op: 'reroll', itemId: 9, affix: 0 },
      token: expect.any(Number),
    });
  });

  test('prop table sockets a gem into a frame', () => {
    const frame = makeItem(20, { kind: 'chest', sockets: { lens: null, cue: null }, name: 'Rig Frame' });
    const gem = makeItem(21, { kind: 'lens', name: 'Lens Gem', stats: {}, affixes: [] });
    setup({ flow: 'playing', openStation: 'proptable', items: [frame, gem] });
    q<HTMLButtonElement>('[data-key="pick:frame:20"]').click();
    q<HTMLButtonElement>('[data-key="pick:gem:21"]').click();
    q<HTMLButtonElement>('[data-testid=socket-go]').click();
    expect(calls.commands).toContainEqual({ type: 'socket', frameId: 20, gemId: 21 });
  });

  test('creating a character immediately plays it', async () => {
    await expect.poll(() => host.querySelector('[data-testid=roster-create-0]')).toBeTruthy();
    q('[data-testid=roster-create-0]').click();
    expect(calls.flows).toEqual([]);
    q('[data-testid=roster-create-confirm]').click();
    expect(calls.flows).toEqual(['start']);
    expect(q('[data-testid=build-label]').textContent).toMatch(/^build \d+/);
  });

  test('dead screen respawn and pause menu actions', () => {
    setup({
      flow: 'dead',
      kills: 17,
      depth: 4,
      place: 'Foundry',
      telemetry: { deaths: 2, sectorsCleared: 3, fellFor: 0 },
    });
    expect(visible('[data-testid=dead-screen]')).toBe(true);
    expect([...q('[data-testid=death-stats]').querySelectorAll('dd')].map((el) => el.textContent)).toEqual([
      '17',
      '4',
      'Foundry',
    ]);
    q<HTMLButtonElement>('[data-testid=death-respawn]').click();
    expect(calls.flows).toEqual(['respawn']);
    setup({ flow: 'paused' });
    q<HTMLButtonElement>('[data-testid=pause-greenroom]').click();
    expect(calls.commands).toContainEqual({ type: 'travel', to: 'hub' });
    expect(calls.flows.at(-1)).toBe('resume');
  });

  test('no way to the outpost in the pause menu during the tutorial', () => {
    const prologue = { active: true, step: 'dash', hostilesDefeated: 0, prologueCompleted: false } as const;
    setup({ flow: 'paused', prologue });
    expect(visible('[data-testid=pause-resume]')).toBe(true);
    expect(visible('[data-testid=pause-greenroom]')).toBe(false);
    setup({ flow: 'paused', prologue: { ...prologue, active: false, prologueCompleted: true } });
    expect(visible('[data-testid=pause-greenroom]')).toBe(true);
  });

  test('the Collapse hides the HUD and an open conversation, but not its subtitles', () => {
    const shown = (sel: string) => q(sel).checkVisibility({ checkVisibilityCSS: true });
    setup({ flow: 'playing', conversation: { lines: [{ speaker: 'k04', line: 'Drop it.' }], choices: [] } });
    expect(shown('.story-dlg')).toBe(true);
    setup({ collapsePhase: 'running' });
    for (const sel of ['.story-dlg', '[data-testid="action-dock"]']) expect(shown(sel), sel).toBe(false);
    expect(getComputedStyle(q('.barks')).visibility).toBe('visible');
    setup({ collapsePhase: 'hold' });
    expect(shown('[data-testid=collapse-overlay]')).toBe(true);
    expect(shown('[data-testid=collapse-new-take]')).toBe(false);
    setup({ collapsePhase: 'prompt' });
    expect(shown('[data-testid="collapse-new-take"]')).toBe(true);
  });

  test('the title menu can be scrolled to every button in a 640 x 360 window', async () => {
    await page.viewport(640, 360);
    setup({ flow: 'title' });
    await expect.poll(() => host.querySelector('.dlg-title-screen')).toBeTruthy();
    for (const id of ['roster-backups', 'title-settings', 'title-credits']) {
      const button = q(`[data-testid="${id}"]`);
      button.scrollIntoView({ block: 'nearest' });
      const box = button.getBoundingClientRect();
      expect(box.top, id).toBeGreaterThanOrEqual(0);
      expect(box.bottom, id).toBeLessThanOrEqual(360);
    }
  });

  test('Esc pauses while playing and resumes while paused', () => {
    setup({ flow: 'playing' });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    setup({ flow: 'paused' });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(calls.flows).toEqual(['pause', 'resume']);
  });

  test('floor paint shows all three lifetimes and sends the selected mode', async () => {
    setup({ flow: 'title' });
    await vi.dynamicImportSettled();
    q<HTMLButtonElement>('[data-testid=title-settings]').click();
    q<HTMLButtonElement>('[data-testid=options-tab-gameplay]').click();
    const select = q<HTMLSelectElement>('[data-testid=set-paintDecay]');
    expect(select.labels?.[0]?.textContent).toBe('FLOOR PAINT');
    expect(select.value).toBe('off');
    expect(Array.from(select.options, (o) => o.text)).toEqual([
      'PERMANENT',
      'WEARS OFF 300 S',
      'WEARS OFF 60 S',
    ]);
    for (const value of ['slow', 'fast', 'off']) {
      select.value = value;
      select.dispatchEvent(new Event('change'));
      expect(calls.settings.at(-1)).toEqual({ paintDecay: value });
    }
  });
  test('settings send patches and capturesInput follows menus', async () => {
    expect(hud.capturesInput()).toBe(true);
    setup({ flow: 'playing' });
    expect(hud.capturesInput()).toBe(false);
    hud.toggleInventory(true);
    expect(hud.capturesInput()).toBe(true);
    hud.toggleInventory(false);
    setup({ flow: 'title' });
    await expect.poll(() => host.querySelector('.dlg-title-screen')).toBeTruthy();
    q<HTMLButtonElement>('[data-testid=title-settings]').click();
    const sub = q<HTMLInputElement>('[data-testid=set-subtitles]');
    sub.click();
    expect(calls.settings).toContainEqual({ subtitles: false });
    const scale = q<HTMLSelectElement>('[data-testid=set-uiScale]');
    expect(scale.options).toHaveLength(14);
    expect(scale.value).toBe('auto');
    scale.value = '1.4';
    scale.dispatchEvent(new Event('change'));
    expect(calls.settings.at(-1)).toEqual({ uiScale: 1.4 });
    const size = q<HTMLInputElement>('[data-testid=set-hudScale]');
    size.value = '1.2';
    size.dispatchEvent(new Event('input'));
    expect(calls.settings).toContainEqual({ hudScale: 1.2, textScale: 1.2 });
    for (const key of ['shakeScale', 'flashScale']) {
      const slider = q<HTMLInputElement>(`[data-testid=set-${key}]`);
      expect(slider.value).toBe('1');
      slider.value = '0.35';
      slider.dispatchEvent(new Event('input'));
      expect(calls.settings).toContainEqual({ [key]: 0.35 });
    }
    const music = q<HTMLInputElement>('[data-testid=set-music]');
    expect(music.value).toBe('0.7');
    music.value = '0.45';
    music.dispatchEvent(new Event('input'));
    expect(calls.settings).toContainEqual({ music: 0.45 });
  });

  test('meter percentages follow the store and match their fills', () => {
    expect(store.getState().decay).toBe(0);
    setup({ flow: 'playing', compliance: 37.6, friction: 8 });
    const values = () =>
      [...host.querySelectorAll('.dock-meters [role=progressbar]')].map((el) =>
        el.getAttribute('aria-valuenow'),
      );
    expect(values()).toEqual(['38', '8']);
    setup({ compliance: 64, friction: 64 });
    expect(values()).toEqual(['64', '64']);
    for (const css of ['.dock-meter-comp', '.dock-meter-fric']) expect(q(css).style.width).toBe('64%');
  });
  test('Labels leak: decay above 0.8 reads CHASSIS COHERENCE, NEURAL LOAD and a Δ prefix', () => {
    const spoken = (id: string) =>
      q(`[data-testid=dock-${id}] [role=progressbar]`).getAttribute('aria-label');
    setup({ flow: 'playing', decay: 0.1 });
    expect(spoken('hp')).toBe('INTEGRITY');
    expect(spoken('energy')).toBe('STAMINA');
    setup({ decay: 0.9, floats: [{ id: 1, x: 10, y: 10, text: '42', style: 'hit' }] });
    expect(spoken('hp')).toBe('CHASSIS COHERENCE');
    expect(spoken('energy')).toBe('NEURAL LOAD');
    expect(q('.float').textContent).toBe('Δ 42');
  });

  test('subtitles setting hides barks', () => {
    setup({ flow: 'playing', barks: [{ id: 1, speaker: 'Gaffer', line: 'Hold this.' }] });
    expect(host.querySelectorAll('.bark').length).toBe(1);
    setup({ settings: { ...store.getState().settings, subtitles: false } });
    expect(visible('.barks')).toBe(false);
  });

  test('300 store updates with changing floats and loot do not grow the DOM', () => {
    setup({ flow: 'playing' });
    const mk = (n: number) => ({
      floats: Array.from({ length: 12 }, (_, i) => ({
        id: n * 100 + i,
        x: n + i,
        y: n,
        text: String(n),
        style: 'hit' as const,
      })),
      loot: Array.from({ length: 8 }, (_, i) => ({
        id: n * 100 + i,
        x: n,
        y: i,
        name: `Thing ${i}`,
        tier: (i % 6) + 1,
      })),
    });
    store.setState(mk(1));
    const base = host.querySelectorAll('*').length;
    for (let n = 2; n < 302; n++) store.setState(mk(n));
    expect(host.querySelectorAll('*').length).toBe(base);
  });

  // Scenario: Low energy
  test('Hotbar: DODGE is available at exactly the dodge cost and dimmed one below it', () => {
    setup({ flow: 'playing', energy: DODGE.cost });
    const slot = () =>
      [...host.querySelectorAll<HTMLElement>('.dock-slot')].find((e) => e.textContent?.includes('DASH'));
    expect(slot()?.classList.contains('dock-dim')).toBe(false);
    setup({ energy: DODGE.cost - 1 });
    expect(slot()?.classList.contains('dock-dim')).toBe(true);
  });
});

test('manual Scrip uses the current interact binding and yields to a station', () => {
  const settings = {
    ...store.getState().settings,
    autoPickupScrip: false,
    bindings: { ...store.getState().settings.bindings, interact: ['KeyJ'] },
  };
  setup({ flow: 'playing', nearbyScrip: 17, settings });
  expect(q('.prompt-text').textContent).toBe('J  Collect 17 Scrip');
  setup({ prompt: { station: 'gate', text: 'F  Open gate' } });
  expect(q('.prompt-text').textContent).toBe('J  Open gate');
  setup({ prompt: null, settings: { ...settings, autoPickupScrip: true } });
  expect(visible('.prompt')).toBe(false);
});

describe('menu stack', () => {
  const key = (key: string, shiftKey = false, repeat = false) =>
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key, shiftKey, repeat, bubbles: true, cancelable: true }),
    );
  function open() {
    setup({ flow: 'paused' });
    const opener = q('[data-testid=pause-settings]');
    opener.focus();
    opener.click();
    return opener;
  }
  test('pause stays inert under settings, with focus and both Tab directions inside', () => {
    const opener = open();
    const pause = q('[data-testid=pause-screen]');
    expect(pause.hidden).toBe(false);
    expect(pause.inert).toBe(true);
    expect(getComputedStyle(pause).filter).toBe('brightness(0.4)');
    expect(q('[data-testid=hud-root]').dataset.menuStack).toBe('pause settings');
    const first = q('[data-testid=options-tab-display]');
    const last = q('[data-testid=settings-close]');
    expect(document.activeElement === first).toBe(true);
    key('Tab', true);
    expect(document.activeElement === last).toBe(true);
    key('Tab');
    expect(document.activeElement === first).toBe(true);
    key('Escape');
    expect(pause.inert).toBe(false);
    expect(document.activeElement === opener).toBe(true);
    expect(q('[data-testid=hud-root]').dataset.menuStack).toBe('pause');
    for (let i = 0; i < 60; i++) key('Escape', false, true);
    expect(calls.flows).toEqual([]);
  });
  test('reduced motion presents a focused, opaque settings panel synchronously', () => {
    setup({ settings: { ...store.getState().settings, reducedMotion: true } });
    open();
    const settings = q('[data-testid=settings-panel]');
    expect(settings.hidden).toBe(false);
    expect(settings.contains(document.activeElement)).toBe(true);
    expect(getComputedStyle(settings).opacity).toBe('1');
    expect(settings.getAnimations()).toEqual([]);
  });
  test('missing or disabled opener falls back to Resume', () => {
    for (const gone of [false, true]) {
      const button = open() as HTMLButtonElement;
      if (gone) button.remove();
      else button.disabled = true;
      key('Escape');
      expect(document.activeElement === q('[data-testid=pause-resume]')).toBe(true);
      button.disabled = false;
    }
  });
  test('changing flow clears the entire pause stack and scrim', () => {
    open();
    expect(visible('[data-testid=dlg-backdrop]')).toBe(true);
    setup({ flow: 'playing' });
    expect(q('[data-testid=hud-root]').dataset.menuStack).toBe('');
    expect(visible('[data-testid=dlg-backdrop]')).toBe(false);
    expect(hud.capturesInput()).toBe(false);
  });
  test('title and death ignore Escape', () => {
    for (const flow of ['title', 'dead'] as const) {
      setup({ flow });
      key('Escape');
      expect(q('[data-testid=hud-root]').dataset.menuStack).toBe(flow);
      expect(calls.flows).toEqual([]);
    }
  });
});

test('the menu owns stick, D-pad, A, B and rebound Enter until release', () => {
  let held = -1,
    y = 0;
  const source = vi.spyOn(navigator, 'getGamepads').mockImplementation(() => [
    {
      mapping: 'standard',
      connected: true,
      axes: [0, y],
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === held, value: i === held ? 1 : 0 })),
    } as unknown as Gamepad,
  ]);
  const input = createInput(
    document.createElement('canvas'),
    { ...DEFAULT_BINDINGS, interact: ['Enter'] },
    { capture: () => hud.capturesInput() },
  );
  const poll = (button: number, time: number) => {
    held = button;
    const action = input.pollMenu(time);
    if (action) hud.menuAction(action);
  };
  const focused = () => document.activeElement?.getAttribute('data-testid');
  try {
    setup({ flow: 'paused' });
    expect(focused()).toBe('pause-resume');
    y = 0.4;
    poll(-1, 0);
    expect(focused()).toBe('pause-resume');
    y = 0;
    const moves = [];
    for (let ms = 0; ms <= 800; ms++) {
      const before = focused();
      poll(13, ms);
      if (focused() !== before) moves.push([ms, focused()]);
    }
    expect(moves).toEqual([
      [0, 'pause-settings'],
      [350, 'pause-greenroom'],
      [460, 'pause-guide-btn'],
      [570, 'pause-resume'],
      [680, 'pause-settings'],
      [790, 'pause-greenroom'],
    ]);
    y = -0.6;
    poll(-1, 801);
    expect(focused()).toBe('pause-settings');
    y = 0;
    poll(0, 802);
    expect(focused()).toBe('options-tab-display');
    poll(1, 803);
    expect(focused()).toBe('pause-settings');
    poll(1, 704);
    expect(calls.flows).toEqual([]);
    poll(12, 705);
    expect(focused()).toBe('pause-resume');
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true }),
    );
    expect(input.pressed('interact')).toBe(false);
    poll(0, 706);
    expect(calls.flows).toEqual(['resume']);
    setup({ flow: 'playing' });
    input.pollGamepad();
    expect(input.pad.attack).toBe(false);
    expect(input.pad.interactPressed).toBe(false);
    expect(input.held('interact')).toBe(false);
    held = -1;
    input.pollGamepad();
    held = 0;
    input.pollGamepad();
    expect(input.pad.attack).toBe(true);
  } finally {
    source.mockRestore();
    input.dispose();
  }
});

test.each(['pause', 'merchant', 'bag'] as const)('D-pad and stick visibly move focus in %s', (menu) => {
  let button = -1,
    x = 0,
    y = 0;
  const source = vi.spyOn(navigator, 'getGamepads').mockImplementation(() => [
    {
      mapping: 'standard',
      connected: true,
      axes: [x, y],
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === button, value: i === button ? 1 : 0 })),
    } as unknown as Gamepad,
  ]);
  const input = createInput(document.createElement('canvas'), DEFAULT_BINDINGS, {
    capture: () => hud.capturesInput(),
  });
  try {
    setup({
      flow: menu === 'pause' ? 'paused' : 'playing',
      openStation: menu === 'merchant' ? 'merchant' : null,
      items: [makeItem(7), makeItem(8)],
      currencies: { scrip: 200, tape: 0, redactions: 0 },
      stock: {
        merchant: [9, 10].map((id) => ({ item: makeItem(id), price: 50, currency: 'scrip' as const })),
        gaffer: [],
        supervisor: [],
        gamblePrice: 60,
        stimPrice: 25,
      },
    });
    if (menu === 'bag') hud.toggleInventory(true);
    const [first, second] =
      menu === 'pause'
        ? [q('[data-testid=pause-resume]'), q('[data-testid=pause-settings]')]
        : menu === 'merchant'
          ? [q('[data-testid=buy-merchant-0]'), q('[data-testid=buy-merchant-1]')]
          : Array.from(host.querySelectorAll<HTMLButtonElement>('.bag-item'));
    if (!first || !second) throw new Error('need adjacent controls');
    first.focus();
    function move(time: number, target: HTMLElement) {
      const action = input.pollMenu(time);
      if (!action) throw new Error('controller action missing');
      hud.menuAction(action);
      expect(document.activeElement).toBe(target);
      expect(target.checkVisibility()).toBe(true);
      expect(parseFloat(getComputedStyle(target).outlineWidth)).toBeGreaterThanOrEqual(2);
      expect(getComputedStyle(target).outlineStyle).not.toBe('none');
    }
    button = menu === 'bag' ? 15 : 13;
    move(1, second);
    button = -1;
    if (menu === 'bag') x = -0.9;
    else y = -0.9;
    move(2, first);
    expect(calls.commands).toHaveLength(0);
  } finally {
    input.dispose();
    source.mockRestore();
  }
});
