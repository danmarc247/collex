/** Screen readers: axe reads the title, the HUD and the main windows inside the real page frame. */
import axe from 'axe-core';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import indexHtml from '../../index.html?raw';
import '../../src/game/base.css';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { DEFAULT_SETTINGS, type HudIntents, type HudState } from '../../src/game/hud/state';
import type { Item } from '../../src/sim/items/types';

const intents: HudIntents = {
  command: () => {},
  flow: () => {},
  openStation: () => {},
  toggleInventory: () => {},
  settings: () => {},
  uiSound: () => {},
};
const item = (id: number, over: Partial<Item> = {}): Item => ({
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
});
const playing: Partial<HudState> = {
  flow: 'playing',
  scene: 'hub',
  place: 'OUTPOST-04',
  hp: 120,
  hpMax: 160,
  energy: 60,
  energyMax: 100,
  compliance: 40,
  friction: 25,
  stims: 2,
  currencies: { scrip: 1000, tape: 40, redactions: 10 },
  character: { level: 11, xp: 78, xpNext: 149, weaponClass: 'halberd', hasWeapon: true },
  items: [item(1), item(2, { tier: 1 })],
  equipped: { weapon: item(3), head: null, chest: null, gloves: null, boots: null, lanyard: null },
  skills: { energy: 60, slots: [{ skillId: 'cryo_vent' }] } as unknown as HudState['skills'],
  stock: {
    merchant: [
      { item: item(10), currency: 'scrip', price: 90 },
      { item: item(11, { tier: 2 }), currency: 'scrip', price: 5000 },
    ],
    gaffer: [],
    supervisor: [],
    gamblePrice: 60,
    stimPrice: 25,
  },
  settings: { ...DEFAULT_SETTINGS, reducedMotion: true },
};

/** Opens one window; its test id says that it is really there. */
const PANELS: Record<string, { open: (hud: Hud) => void; state?: Partial<HudState> }> = {
  title: { open: () => {}, state: { flow: 'title' } },
  hud: { open: () => {} },
  bag: { open: (hud) => hud.toggleInventory(true) },
  skills: { open: (hud) => hud.toggleSkillLoadout(true) },
  merchant: { open: () => {}, state: { openStation: 'merchant' } },
  bench: {
    open: (hud) => {
      hud.updateCalibrationBench({
        activeProfileId: 'vanguard_breacher',
        unitLevel: 11,
        scrip: 1000,
        hubDepth: 0,
      });
      hud.toggleCalibrationBench(true);
    },
  },
  gate: { open: () => {}, state: { openStation: 'gate' } },
};

// Existing panel findings. Match individual nodes so additional violations fail.
const known: Record<string, string[]> = {
  title: [
    'label-content-name-mismatch: button[data-key="roster:create:0"]',
    'label-content-name-mismatch: button[data-key="roster:create:1"]',
    'label-content-name-mismatch: button[data-key="roster:create:2"]',
    'label-content-name-mismatch: button[data-key="roster:create:3"]',
    'label-content-name-mismatch: button[data-key="roster:create:4"]',
    'label-content-name-mismatch: button[data-key="roster:create:5"]',
    'label-content-name-mismatch: button[data-key="roster:backup:export"]',
    'label-content-name-mismatch: button[data-key="roster:backup:import"]',
  ],
  bag: [
    'aria-progressbar-name: .ucs-xp-track',
    'color-contrast: .slot-head > .ucs-slot-top > .slot-name',
    'color-contrast: .slot-head > .cell-name.muted',
    'color-contrast: .slot-chest > .ucs-slot-top > .slot-name',
    'color-contrast: .slot-chest > .cell-name.muted',
    'color-contrast: .slot-gloves > .ucs-slot-top > .slot-name',
    'color-contrast: .slot-gloves > .cell-name.muted',
    'color-contrast: .slot-boots > .ucs-slot-top > .slot-name',
    'color-contrast: .slot-boots > .cell-name.muted',
    'color-contrast: .slot-lanyard > .ucs-slot-top > .slot-name',
    'color-contrast: .slot-lanyard > .cell-name.muted',
    'label-content-name-mismatch: .slot-weapon',
    'label-content-name-mismatch: .slot-head',
    'label-content-name-mismatch: .slot-chest',
    'label-content-name-mismatch: .slot-gloves',
    'label-content-name-mismatch: .slot-boots',
    'label-content-name-mismatch: .slot-lanyard',
    'label-content-name-mismatch: button[data-key="bag:1"]',
    'label-content-name-mismatch: button[data-key="bag:2"]',
  ],
  skills: [
    'label-content-name-mismatch: .slc-close-btn',
    'label-content-name-mismatch: button[data-testid="skill-loadout-slot-1"]',
    'label-content-name-mismatch: button[data-testid="skill-loadout-slot-2"]',
    'label-content-name-mismatch: button[data-testid="skill-loadout-slot-3"]',
  ],
  bench: ['label-content-name-mismatch: .cbp-close'],
};
let main: HTMLElement[];
let hud: Hud;
let store: ReturnType<typeof createHudStore>;
const address = window.location.href;
const lang = document.documentElement.lang;
beforeEach(async () => {
  await page.viewport(1280, 720);
  // As in the published game: without the debug view.
  history.replaceState(null, '', '?test=1');
  const frame = new DOMParser().parseFromString(indexHtml, 'text/html');
  document.documentElement.lang = frame.documentElement.lang;
  for (const s of frame.body.querySelectorAll('script')) s.remove();
  main = [...frame.body.children].map((el) => document.importNode(el, true) as HTMLElement);
  document.body.append(...main);
  store = createHudStore();
  hud = createHud(document.getElementById('hud') as HTMLElement, store, intents);
});
afterEach(() => {
  hud.dispose();
  for (const el of main) el.remove();
  document.documentElement.lang = lang;
  history.replaceState(null, '', address);
});

test.each(Object.keys(PANELS))('axe finds no new violations: %s', async (name) => {
  const panel = PANELS[name];
  store.setState({ ...playing, ...panel?.state });
  panel?.open(hud);
  await new Promise((r) => setTimeout(r, 700));
  const ids: Record<string, string> = {
    title: 'title-screen',
    hud: 'skill-slot-0',
    bag: 'inv-col-bag',
    skills: 'skill-loadout-panel',
    merchant: 'buy-stim',
    bench: 'calibration-bench-panel',
    gate: 'gate-sector1-zones',
  };
  expect(document.querySelector(`[data-testid="${ids[name]}"]`)?.checkVisibility()).toBe(true);
  const { violations } = await axe.run(document, {
    // Off by default in axe, but a player who speaks a command says the text on the button.
    rules: { 'label-content-name-mismatch': { enabled: true } },
  });
  const found = violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} | ${n.failureSummary}`),
  );
  expect(found.filter((issue) => !known[name]?.includes(issue.split(' | ')[0] ?? ''))).toEqual([]);
});
