/** Screen readers: axe reads the title, the HUD and the main windows inside the real page frame. */
import axe from 'axe-core';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import indexHtml from '../../index.html?raw';
import '../../src/game/base.css';
import {
  createCharacterInSlot,
  createEmptyRoster,
  ROSTER_STORAGE_KEY,
  saveRoster,
} from '../../src/game/contracts/rosterStorage';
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
  name: `Rebar Hammer ${id}`,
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

let previousRoster: string | null;
let main: HTMLElement[];
let hud: Hud;
let store: ReturnType<typeof createHudStore>;
const address = window.location.href;
const lang = document.documentElement.lang;
beforeEach(async () => {
  previousRoster = localStorage.getItem(ROSTER_STORAGE_KEY);
  saveRoster(createCharacterInSlot(createEmptyRoster(), 0, { fresh: false }));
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
  if (previousRoster === null) localStorage.removeItem(ROSTER_STORAGE_KEY);
  else localStorage.setItem(ROSTER_STORAGE_KEY, previousRoster);
  for (const el of main) el.remove();
  document.documentElement.lang = lang;
  history.replaceState(null, '', address);
});

test.each(Object.keys(PANELS))('axe finds no new violations: %s', async (name) => {
  const panel = PANELS[name];
  store.setState({ ...playing, ...panel?.state });
  panel?.open(hud);
  const ids: Record<string, string> = {
    title: 'title-screen',
    hud: 'skill-slot-0',
    bag: 'inv-col-bag',
    skills: 'skill-loadout-panel',
    merchant: 'buy-merchant-0',
    bench: 'calibration-bench-panel',
    gate: 'gate-sector1-zones',
  };
  await vi.waitFor(() => {
    expect(document.querySelector(`[data-testid="${ids[name]}"]`)?.checkVisibility()).toBe(true);
  });
  await new Promise((r) => requestAnimationFrame(r));
  const { violations } = await axe.run(document, {
    // Off by default in axe, but a player who speaks a command says the text on the button.
    rules: { 'label-content-name-mismatch': { enabled: true } },
  });
  const found = violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} | ${n.failureSummary}`),
  );
  expect(found, found.join('\n')).toEqual([]);
});
