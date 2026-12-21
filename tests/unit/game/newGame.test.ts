import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const idb = vi.hoisted(() => new Map<string, unknown>());
vi.mock('idb-keyval', () => ({
  get: async (k: string) => structuredClone(idb.get(k)),
  set: async (k: string, v: unknown) => void idb.set(k, structuredClone(v)),
  del: async (k: string) => void idb.delete(k),
  keys: async () => [...idb.keys()],
}));

import { type CharacterSession, createCharacterSession } from '../../../src/game/characterSession';
import {
  createCharacterInSlot,
  createDefaultSlotSaveData,
  createEmptyRoster,
  deleteCharacterSlot,
  loadRoster,
  type RosterStorageLike,
  saveRoster,
  selectActiveSlot,
} from '../../../src/game/rosterStorage';
import {
  adoptLegacySave,
  loadRawSave,
  loadStory,
  storeSave,
  storeSaveForSlot,
  storeStory,
} from '../../../src/game/storage';
import { createSim, destroySim } from '../../../src/sim/create';
import { parseSave, toSave } from '../../../src/sim/save';
import type { Sim } from '../../../src/sim/sim';
import { Inventory, Run } from '../../../src/sim/traits';

/* The owner's report of 21 Dec 2026: "I started with a FULL inventory." Every way to a new character is
   played here with the same calls as boot.ts and game.ts: load the page, press a title button. */

interface Page {
  sim: Sim;
  session: CharacterSession;
}

let sims: Sim[] = [];

async function loadPage(): Promise<Page> {
  await adoptLegacySave();
  const save = parseSave(await loadRawSave());
  const sim = createSim({
    seed: save?.seed ?? 7,
    scene: 'hub',
    skipPrologue: Boolean(save),
    ...(save ? { save } : {}),
  });
  sims.push(sim);
  return { sim, session: createCharacterSession({ hasSave: save !== null }) };
}

/** Presses the title button: the loaded game runs, or the page loads again and starts on its own. */
async function start(page: Page): Promise<Page> {
  let current = page;
  if (page.session.plan() === 'reload') {
    await save(page);
    current = await loadPage();
    expect(current.session.plan()).toBe('run');
  }
  current.session.begin();
  return current;
}

async function save({ sim, session }: Page): Promise<void> {
  const target = session.saveTarget();
  if (target === 'none') return;
  const data = toSave(sim);
  await (target === null ? storeSave(data) : storeSaveForSlot(target, data));
  session.recordProgress({ unitLevel: data.run.level, sectorClearedCount: data.run.sectorsCleared });
}

function inventoryOf(sim: Sim) {
  const inv = sim.world.get(Inventory);
  if (!inv) throw new Error('no inventory');
  return inv;
}

function expectNewCharacter(sim: Sim): void {
  const inv = inventoryOf(sim);
  expect(inv.items.filter(Boolean)).toEqual([]);
  const { weapon, ...others } = inv.equipped;
  expect(weapon).toMatchObject({ base: 'rebar_halberd', tier: 1, level: 1 });
  expect(Object.values(others).every((item) => item === null)).toBe(true);
  expect(inv.stims).toBe(0);
  expect(inv.currencies).toEqual({ scrip: 0, tape: 0, redactions: 0 });
  expect(sim.world.get(Run)?.level).toBe(1);
}

/** Gives the character things to carry over by mistake. */
function fillUp(sim: Sim): void {
  const inv = inventoryOf(sim);
  const weapon = inv.equipped.weapon;
  if (!weapon) throw new Error('no weapon');
  for (let i = 0; i < 12; i++) inv.items.push({ ...structuredClone(weapon), id: inv.nextId++ });
  inv.equipped.chest = { ...structuredClone(weapon), id: inv.nextId++, kind: 'chest', weaponClass: null };
  inv.stims = 3;
  inv.currencies.scrip = 500;
}

const bagSize = (sim: Sim) => inventoryOf(sim).items.filter(Boolean).length;

function newUnit(slot: number): void {
  const at = `2026-12-21T00:00:${String(idb.size + 10 + slot)}.000Z`;
  saveRoster(createCharacterInSlot(loadRoster(), slot, { lastPlayedAt: at }));
}

beforeEach(() => {
  idb.clear();
  const values = new Map<string, string>();
  const local: RosterStorageLike = {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => void values.set(k, v),
    removeItem: (k) => void values.delete(k),
  };
  vi.stubGlobal('localStorage', local);
});

afterEach(() => {
  for (const sim of sims) destroySim(sim);
  sims = [];
  vi.unstubAllGlobals();
});

describe('a new character owns only the issue weapon', () => {
  test('first boot, and the first character gets a slot of its own', async () => {
    const page = await start(await loadPage());
    expectNewCharacter(page.sim);
    expect(loadRoster().activeSlotIndex).toBe(0);
    expect(page.session.saveTarget()).toBe(0);
  });

  test('new unit while an old character is loaded', async () => {
    const old = await start(await loadPage());
    fillUp(old.sim);
    await save(old);

    const title = await loadPage();
    expect(bagSize(title.sim)).toBe(12);
    newUnit(1);
    const fresh = await start(title);
    expectNewCharacter(fresh.sim);
    await save(fresh);

    saveRoster(selectActiveSlot(loadRoster(), 0));
    const back = await start(fresh);
    expect(bagSize(back.sim)).toBe(12);
    expect(inventoryOf(back.sim).currencies.scrip).toBe(500);
  });

  test('deleting a character and creating one in the same slot', async () => {
    const old = await start(await loadPage());
    fillUp(old.sim);
    await save(old);

    saveRoster(deleteCharacterSlot(loadRoster(), 0));
    expect(old.session.saveTarget()).toBe('none');
    newUnit(0);
    expect(old.session.saveTarget()).toBe('none');
    const fresh = await start(old);
    expectNewCharacter(fresh.sim);
  });

  test('a save from before the roster keeps its items, and a new unit next to it starts empty', async () => {
    const old = createSim({ seed: 7, scene: 'hub' });
    sims.push(old);
    fillUp(old);
    await storeSave(toSave(old));

    const page = await start(await loadPage());
    expect(bagSize(page.sim)).toBe(12);
    expect(loadRoster().slots[0]?.fresh).toBe(false);
    newUnit(1);
    expectNewCharacter((await start(page)).sim);
  });

  test('all characters deleted, then New Game: the save from before the roster stays away', async () => {
    const old = createSim({ seed: 7, scene: 'hub' });
    sims.push(old);
    fillUp(old);
    await storeSave(toSave(old));
    const page = await loadPage();
    saveRoster(deleteCharacterSlot(loadRoster(), 0));
    expectNewCharacter((await start(page)).sim);
  });
});

describe('saves stay with their character', () => {
  test('switching slots on the title screen never writes the loaded character into the other slot', async () => {
    const a = await start(await loadPage());
    fillUp(a.sim);
    await save(a);
    newUnit(1);
    await save(a); // autosave, or the tab is hidden while the title screen is open
    expect(idb.has('collex:save:slot:1')).toBe(false);
    expect(bagSize(a.sim)).toBe(12);
  });

  test('nothing is saved before the player starts', async () => {
    const page = await loadPage();
    expect(page.session.saveTarget()).toBe('none');
  });

  test('the title screen learns the level, also when it saves an old copy of the roster', async () => {
    const page = await start(await loadPage());
    const stale = loadRoster();
    page.session.recordProgress({ unitLevel: 9, sectorClearedCount: 1 });
    expect(loadRoster().slots[0]).toMatchObject({ unitLevel: 9, sectorClearedCount: 1 });
    await save(page);
    page.session.recordProgress({ unitLevel: 9, sectorClearedCount: 1 });
    saveRoster(stale);
    expect(loadRoster().slots[0]).toMatchObject({ unitLevel: 9, fresh: false });
  });

  test('story progress belongs to one character; older slots keep the shared story', async () => {
    await storeStory('shared');
    saveRoster(createCharacterInSlot(createEmptyRoster(), 0, { fresh: false }));
    expect(await loadStory()).toBe('shared');
    newUnit(1);
    expect(await loadStory()).toBeNull();
    await storeSaveForSlot(1, createDefaultSlotSaveData());
    await storeStory('', 1);
    expect(await loadStory()).toBeNull();
    await storeStory('second', 1);
    expect(await loadStory()).toBe('second');
  });
});

test('the roster and the simulation give the same kit', () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  sims.push(sim);
  expect(createDefaultSlotSaveData(7).inventory).toEqual(inventoryOf(sim));
});
