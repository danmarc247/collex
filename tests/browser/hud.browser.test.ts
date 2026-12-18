import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { CARD_MS } from '../../src/game/hud/card';
import type { HudIntents, HudState } from '../../src/game/hud/state';
import type { Command } from '../../src/sim/actions';
import type { Item, ItemSlot, Tier } from '../../src/sim/items/types';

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
    name: `Rebar Halberd ${id}`,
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

describe('HUD', () => {
  test('Bars follow the store: hp 100 -> 40 of 100 shows 40 %', () => {
    setup({ flow: 'playing', hp: 100, hpMax: 100 });
    expect(q('[data-testid=hud-hp]').dataset.percent).toBe('100');
    setup({ hp: 40 });
    expect(q('[data-testid=hud-hp]').dataset.percent).toBe('40');
    expect(q<HTMLElement>('[data-testid=hud-hp] .bar-fill').style.width).toBe('40%');
    expect(q('[data-testid=hud-hp] .bar-num').textContent).toBe('40 / 100');
    expect(q('[data-testid=hud-energy]')).toBeTruthy();
  });

  test('Equip from the inventory: activating a bag item sends an equip command', () => {
    const it = makeItem(7);
    setup({ flow: 'playing', items: [it] });
    hud.toggleInventory(true);
    expect(visible('[data-testid=inventory-panel]')).toBe(true);
    q<HTMLButtonElement>('[data-item-id="7"]').click();
    expect(calls.commands).toContainEqual({ type: 'equip', itemId: 7 });
  });

  test('Equip from the inventory: keyboard focus and Enter on the cell activates it', () => {
    setup({ flow: 'playing', items: [makeItem(8)] });
    hud.toggleInventory(true);
    const cell = q<HTMLButtonElement>('[data-item-id="8"]');
    cell.focus();
    expect(cell.tagName).toBe('BUTTON');
    cell.click(); // a focused button turns Enter and Space into click
    expect(calls.commands.at(-1)).toEqual({ type: 'equip', itemId: 8 });
  });

  test('Tier is not colour alone: tier name and pips are text in the cell label and the tooltip', () => {
    const it = makeItem(3, { tier: 4 as Tier });
    setup({ flow: 'playing', items: [it] });
    hud.toggleInventory(true);
    const cell = q('[data-item-id="3"]');
    expect(cell.getAttribute('aria-label')).toMatch(/Auteur Relic/i);
    expect(cell.querySelector('.cell-pips')?.textContent).toBe('●●●●○○');
    cell.focus();
    const tip = q('.inspector .tier-badge');
    expect(tip.textContent).toMatch(/Auteur Relic/i);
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
    expect(q('.tt-delta-val').textContent).toBe('+7');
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
    q<HTMLButtonElement>('[data-testid=buy-stim]').click();
    expect(calls.commands).toContainEqual({ type: 'buy', station: 'merchant', index: -1 });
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

  test('station panel: gate travel, vending gamble, esc closes via intent', () => {
    setup({
      flow: 'playing',
      openStation: 'gate',
      telemetry: { deaths: 0, fellFor: 0, sectorsCleared: 0, bestDepth: 9 },
    });
    q<HTMLButtonElement>('[data-testid=gate-foundry]').click();
    expect(calls.commands).toContainEqual({ type: 'travel', to: 'foundry' });
    setup({ openStation: 'vending', currencies: { scrip: 500, tape: 0, redactions: 0 } });
    q<HTMLButtonElement>('[data-testid=vending-pull]').click();
    expect(calls.commands).toContainEqual({ type: 'gamble' });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(calls.stations).toEqual([null]);
  });

  test('dubbing booth sends reroll with the affix index', () => {
    setup({ flow: 'playing', openStation: 'dubbing', items: [makeItem(9)] });
    q<HTMLButtonElement>('[data-key="dub:9"]').click();
    q<HTMLButtonElement>('[data-testid=reroll-0]').click();
    expect(calls.commands).toContainEqual({ type: 'reroll', itemId: 9, affixIndex: 0 });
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

  test('Start from the title: the start button sends a start flow intent', () => {
    expect(visible('[data-testid=title-start]')).toBe(true);
    q<HTMLButtonElement>('[data-testid=title-start]').click();
    expect(calls.flows).toEqual(['start']);
    expect(q('[data-testid=build-label]').textContent).toMatch(/^build \d+/);
  });

  test('dead screen respawn and pause menu actions', () => {
    setup({ flow: 'dead' });
    q<HTMLButtonElement>('[data-testid=death-respawn]').click();
    expect(calls.flows).toEqual(['respawn']);
    setup({ flow: 'paused' });
    q<HTMLButtonElement>('[data-testid=pause-greenroom]').click();
    expect(calls.commands).toContainEqual({ type: 'travel', to: 'hub' });
    expect(calls.flows.at(-1)).toBe('resume');
  });

  test('Esc pauses while playing and resumes while paused', () => {
    setup({ flow: 'playing' });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    setup({ flow: 'paused' });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(calls.flows).toEqual(['pause', 'resume']);
  });

  test('settings send patches and capturesInput follows menus', () => {
    expect(hud.capturesInput()).toBe(true);
    setup({ flow: 'playing' });
    expect(hud.capturesInput()).toBe(false);
    hud.toggleInventory(true);
    expect(hud.capturesInput()).toBe(true);
    hud.toggleInventory(false);
    setup({ flow: 'title' });
    q<HTMLButtonElement>('[data-testid=title-settings]').click();
    const sub = q<HTMLInputElement>('[data-testid=set-subtitles]');
    sub.click();
    expect(calls.settings).toContainEqual({ subtitles: false });
    const size = q<HTMLSelectElement>('[data-testid=set-textScale]');
    size.value = '1.3';
    size.dispatchEvent(new Event('change'));
    expect(calls.settings).toContainEqual({ textScale: 1.3 });
    expect(host.querySelector('[data-testid=set-music]')).toBeNull();
  });

  test('Labels leak: decay above 0.8 reads AUDIENCE RETENTION and a Compliance Delta suffix', () => {
    setup({ flow: 'playing', decay: 0.1 });
    expect(q('[data-testid=hud-hp] .bar-label').textContent).toBe('INTEGRITY');
    expect(q('[data-testid=hud-energy] .bar-label').textContent).toBe('STAMINA');
    setup({ decay: 0.9, floats: [{ id: 1, x: 10, y: 10, text: '42', style: 'hit' }] });
    expect(q('[data-testid=hud-hp] .bar-label').textContent).toBe('AUDIENCE RETENTION');
    expect(q('[data-testid=hud-energy] .bar-label').textContent).toBe('CAFFEINE / ADRENALINE');
    expect(q('.float').textContent).toBe('42 ΔC');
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

  test('Title card shows label, title and note: takes no input and hides after CARD_MS', () => {
    vi.useFakeTimers();
    try {
      setup({ flow: 'playing' });
      expect(visible('[data-testid=chapter-card]')).toBe(false);
      setup({ card: { id: 1, label: 'CHAPTER NINE', title: 'FOUR OH FOUR', note: 'Week Zero.' } });
      expect(visible('[data-testid=chapter-card]')).toBe(true);
      expect(q('.card-label').textContent).toBe('CHAPTER NINE');
      expect(q('.card-title').textContent).toBe('FOUR OH FOUR');
      expect(q('.card-note').textContent).toBe('Week Zero.');
      expect(getComputedStyle(q('[data-testid=chapter-card]')).pointerEvents).toBe('none');
      expect(q('[data-testid=chapter-card]').classList.contains('card-in')).toBe(true);
      vi.advanceTimersByTime(CARD_MS + 10);
      expect(visible('[data-testid=chapter-card]')).toBe(false);
      // The same card in a later store update does not come back; a new id does.
      setup({ hp: 50 });
      expect(visible('[data-testid=chapter-card]')).toBe(false);
      setup({ card: { id: 2, label: 'CHAPTER TEN', title: 'GOOD TAKE', note: '' } });
      expect(visible('[data-testid=chapter-card]')).toBe(true);
      expect(visible('.card-note')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  test('Title card honours reduced motion: no animation, still readable', () => {
    setup({
      flow: 'playing',
      settings: { ...store.getState().settings, reducedMotion: true },
      card: { id: 5, label: 'CHAPTER ONE', title: 'TAKE FORTY-ONE', note: '' },
    });
    const card = q('[data-testid=chapter-card]');
    expect(visible('[data-testid=chapter-card]')).toBe(true);
    expect(getComputedStyle(card).animationName).toBe('none');
    expect(getComputedStyle(card).opacity).toBe('1');
  });

  test('Interface decay steps: root level, flicker classes and reduced motion', () => {
    const root = () => q('[data-testid=hud-root]');
    setup({ flow: 'playing', decay: 0.1 });
    expect(root().dataset.decayLevel).toBe('0');
    expect(root().className).not.toMatch(/decay-flicker/);
    setup({ decay: 0.65 });
    expect(root().dataset.decayLevel).toBe('2');
    expect(root().classList.contains('decay-flicker-2')).toBe(true);
    setup({ decay: 0.95 });
    expect(root().classList.contains('decay-flicker-3')).toBe(true);
    expect(getComputedStyle(q('[data-testid=hud-hp] .bar-label')).animationName).toBe('label-flicker');
    setup({ settings: { ...store.getState().settings, reducedMotion: true } });
    expect(root().className).not.toMatch(/decay-flicker/);
    expect(getComputedStyle(q('[data-testid=hud-hp] .bar-label')).animationName).toBe('none');
  });

  test('Decay causes no layout shift: bar and meter boxes keep their size at every step', () => {
    setup({ flow: 'playing', decay: 0, settings: { ...store.getState().settings, reducedMotion: true } });
    const box = (sel: string) => {
      const r = q(sel).getBoundingClientRect();
      return [Math.round(r.width), Math.round(r.height)];
    };
    const sels = ['[data-testid=hud-hp]', '[data-testid=hud-energy]', '[data-testid=hud-meters]'];
    const before = sels.map(box);
    for (const d of [0.4, 0.65, 0.95, 1]) {
      setup({ decay: d });
      expect(sels.map(box)).toEqual(before);
    }
  });

  test('Echo subtitle during the cursor: shown only then and with subtitles on', () => {
    const line = { id: 1, speaker: 'merchant', line: 'Everything is final.' };
    setup({ flow: 'playing', echo: line, collapse: 'none' });
    expect(visible('[data-testid=collapse-echo]')).toBe(false);
    setup({ collapse: 'cursor' });
    expect(visible('[data-testid=collapse-echo]')).toBe(true);
    expect(q('.echo-line').textContent).toBe('Everything is final.');
    setup({ echo: { id: 2, speaker: 'gaffer', line: 'Hold this.' } });
    expect(q('.echo-line').textContent).toBe('Hold this.');
    setup({ settings: { ...store.getState().settings, subtitles: false } });
    expect(visible('[data-testid=collapse-echo]')).toBe(false);
    setup({ settings: { ...store.getState().settings, subtitles: true }, collapse: 'black' });
    expect(visible('[data-testid=collapse-echo]')).toBe(false);
  });

  test('Compliance brightens loot labels continuously: the glow scale is compliance over 100', () => {
    const loot = [{ id: 1, x: 5, y: 5, name: 'Thing', tier: 3 }];
    setup({ flow: 'playing', compliance: 0, loot });
    expect(q<HTMLElement>('.loot-labels').style.getPropertyValue('--loot-glow')).toBe('0.00');
    setup({ compliance: 50 });
    expect(q<HTMLElement>('.loot-labels').style.getPropertyValue('--loot-glow')).toBe('0.50');
    setup({ compliance: 100 });
    expect(q<HTMLElement>('.loot-labels').style.getPropertyValue('--loot-glow')).toBe('1.00');
  });
});
