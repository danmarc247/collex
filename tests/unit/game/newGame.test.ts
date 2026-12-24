import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createCollapseController } from '../../../src/game/collapse';
import { finaleStory } from '../../../src/game/contracts/outpostGate';
import { createCollapseTrigger } from '../../../src/game/endingWatch';
import { createStoryFrame } from '../../../src/game/game/storyFrame';
import { createNarrator } from '../../../src/game/story/narrator';
import { enterFinale } from '../../../src/sim/systems/finaleRuntime';
import { isPostFinaleFreeroam, recordFinaleBossDefeated } from '../../../src/sim/systems/flowState';
import { Clock } from '../../../src/sim/world/traits';
import { saveAt } from '../fixtures/campaignRoute';

const idb = vi.hoisted(() => new Map<string, unknown>());
vi.mock('idb-keyval', () => ({
  get: async (k: string) => structuredClone(idb.get(k)),
  set: async (k: string, v: unknown) => void idb.set(k, structuredClone(v)),
  del: async (k: string) => void idb.delete(k),
  keys: async () => [...idb.keys()],
}));

import {
  type CharacterSession,
  createCharacterSession,
  persistCharacter,
  reloadAndStart,
  takeStartRequest,
} from '../../../src/game/characterSession';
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
  NEW_STORY,
  storeSave,
  storeSaveForSlot,
  storeStory,
} from '../../../src/game/storage';
import { createSim, destroySim } from '../../../src/sim/create';
import { saveLoadoutPreset } from '../../../src/sim/economy/loadouts';
import { parseSave, toSave } from '../../../src/sim/save';
import type { Sim } from '../../../src/sim/world/sim';
import { Inventory, Run } from '../../../src/sim/world/traits';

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
  if (page.session.plan() === 'empty') newUnit(0);
  let current = page;
  if (page.session.plan() === 'reload') {
    await save(page);
    current = await loadPage();
    expect(current.session.plan()).toBe('run');
  }
  current.session.begin();
  return current;
}

/** The game's own save path: autosave, hidden tab, quit to title. */
const save = ({ sim, session }: Page, narrator: { save(): string | null } | null = null) =>
  persistCharacter(session, () => toSave(sim), narrator);

/** Like the real narrator: a state once after something was told, then null. */
function narratorWith(state: string) {
  let dirty = true;
  return {
    save() {
      if (!dirty) return null;
      dirty = false;
      return state;
    },
  };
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
  expect(sim.stash?.tabs.flat().filter(Boolean)).toEqual([]);
  expect(sim.loadouts).toEqual([null, null, null]);
  expect(sim.hubBounties?.bounties.map((b) => b.status)).toEqual(['active', 'active', 'active']);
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
  if (sim.stash?.tabs[0]) sim.stash.tabs[0][3] = { ...structuredClone(weapon), id: inv.nextId++ };
  if (sim.loadouts) saveLoadoutPreset(sim.loadouts, 0, inv);
  const board = sim.hubBounties;
  if (board) {
    const bounties = board.bounties.map((b) => ({ ...b, progress: b.target, status: 'claimed' as const }));
    sim.hubBounties = { ...board, bounties };
  }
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
  test('an empty title cannot play or silently create a character', async () => {
    const page = await loadPage();
    expect(page.session.plan()).toBe('empty');
    expect(loadRoster().slots.every((slot) => !slot)).toBe(true);
    expect(page.session.saveTarget()).toBe('none');
  });

  test('switches wait for the outgoing autosave and only resume the selected character once', async () => {
    const reload = vi.fn();
    vi.stubGlobal('window', { sessionStorage: localStorage, location: { reload } });
    newUnit(0);
    const pending = reloadAndStart(Promise.resolve());
    expect(reload).not.toHaveBeenCalled();
    newUnit(1);
    await pending;
    expect(reload).not.toHaveBeenCalled();
    await reloadAndStart(Promise.resolve());
    expect(reload).toHaveBeenCalledOnce();
    saveRoster(selectActiveSlot(loadRoster(), 0));
    expect(takeStartRequest()).toBe(false);
    await reloadAndStart(Promise.resolve());
    expect(takeStartRequest()).toBe(true);
    expect(takeStartRequest()).toBe(false);
  });

  test('a late write cannot mark a replacement character as saved', async () => {
    const old = await start(await loadPage());
    fillUp(old.sim);
    const pending = save(old);
    saveRoster(deleteCharacterSlot(loadRoster(), 0));
    newUnit(0);
    await pending;
    expect(loadRoster().slots[0]?.fresh).toBe(true);
    expect(await loadRawSave()).toBeUndefined();
  });

  test('a slot switch during boot cannot redirect the loaded save or level', () => {
    newUnit(0);
    const loadedSlot = loadRoster().slots[0] ?? null;
    newUnit(1);
    const session = createCharacterSession({ hasSave: true, loadedSlot });
    expect(session.plan()).toBe('reload');
    session.recordProgress({ unitLevel: 12, sectorClearedCount: 1, chassisProfile: 'optic_marksman' });
    expect(loadRoster().slots[0]?.chassisProfile).toBe('optic_marksman');
    expect(loadRoster().slots[1]?.chassisProfile).toBe('vanguard_breacher');
    expect(loadRoster().slots[1]?.unitLevel).toBe(1);
    expect(loadRoster().slots[0]?.unitLevel).toBe(12);
    saveRoster(deleteCharacterSlot(loadRoster(), 0));
    saveRoster(createCharacterInSlot(loadRoster(), 0, { lastPlayedAt: '2026-12-22T00:00:00.000Z' }));
    session.recordProgress({ unitLevel: 13, sectorClearedCount: 1 });
    expect(loadRoster().slots[0]?.unitLevel).toBe(1);
  });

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

    const before = structuredClone(await loadRawSave());
    const title = await loadPage();
    expect(bagSize(title.sim)).toBe(12);
    newUnit(1);
    const fresh = await start(title);
    expectNewCharacter(fresh.sim);
    await save(fresh);

    saveRoster(selectActiveSlot(loadRoster(), 0));
    expect(await loadRawSave()).toEqual(before);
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
    expect(inventoryOf(page.sim)).toEqual(inventoryOf(old));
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

  test('a told line survives later saves with nothing new, and a reload', async () => {
    const page = await start(await loadPage());
    const narrator = narratorWith('chapter 4');
    await save(page, narrator);
    await save(page, narrator);
    await save(page, narrator);
    await loadPage();
    expect(await loadStory()).toBe('chapter 4');
  });

  test('a save before the narrator is loaded, and a told line right after it', async () => {
    const page = await start(await loadPage());
    await Promise.all([save(page, null), save(page, narratorWith('prologue')), save(page, null)]);
    expect(await loadStory()).toBe('prologue');
    await save(await start(await loadPage()), null);
    expect(await loadStory()).toBe('prologue');
  });

  test('a new character in a slot with an old story starts without one', async () => {
    const old = await start(await loadPage());
    await save(old, narratorWith('old story'));
    saveRoster(deleteCharacterSlot(loadRoster(), 0));
    newUnit(0);
    const fresh = await start(old);
    expect(await loadStory()).toBeNull();
    await save(fresh, null);
    expect(await loadStory()).toBeNull();
  });

  test('a save from before the roster and an old slot keep the shared story through autosaves', async () => {
    await storeStory('shared');
    const old = createSim({ seed: 7, scene: 'hub' });
    sims.push(old);
    await storeSave(toSave(old));
    const page = await start(await loadPage());
    await save(page, null);
    expect(await loadStory()).toBe('shared');

    saveRoster(createCharacterInSlot(createEmptyRoster(), 2, { fresh: false }));
    expect(await loadStory()).toBe('shared');
    newUnit(1);
    expect(await loadStory()).toBeNull();
  });

  describe("a story that the bug of 21 Dec 2026 replaced with ''", () => {
    const BEFORE = '2026-12-20T12:00:00.000Z';
    const AFTER = '2026-12-21T22:30:00.000Z';
    const slotWithEmptyStory = async (slot: number, lastPlayedAt: string) => {
      await storeStory('shared');
      saveRoster(createCharacterInSlot(createEmptyRoster(), slot, { fresh: false, lastPlayedAt }));
      await storeStory('', slot);
    };
    const saveWithKills = (kills: number) => {
      const data = createDefaultSlotSaveData();
      return { ...data, run: { ...data.run, kills } };
    };

    test('comes back for a slot that existed before', async () => {
      await slotWithEmptyStory(1, BEFORE);
      expect(await loadStory()).toBe('shared');
    });

    test('does not go to a character created afterwards', async () => {
      await slotWithEmptyStory(1, AFTER);
      expect(await loadStory()).toBeNull();
      await slotWithEmptyStory(0, AFTER);
      await storeSaveForSlot(0, saveWithKills(3));
      expect(await loadStory()).toBeNull();
    });

    test('comes back for the character moved from before the roster, not for a new one in its slot', async () => {
      await slotWithEmptyStory(0, AFTER);
      idb.set('collex.save.v1', saveWithKills(50));
      await storeSaveForSlot(0, saveWithKills(60));
      expect(await loadStory()).toBe('shared');
      await storeSaveForSlot(0, saveWithKills(4));
      expect(await loadStory()).toBeNull();
    });
  });

  test('story progress belongs to one character; older slots keep the shared story', async () => {
    await storeStory('shared');
    saveRoster(createCharacterInSlot(createEmptyRoster(), 0, { fresh: false }));
    expect(await loadStory()).toBe('shared');
    newUnit(1);
    expect(await loadStory()).toBeNull();
    await storeSaveForSlot(1, createDefaultSlotSaveData());
    await storeStory(NEW_STORY, 1);
    expect(await loadStory()).toBeNull();
    await storeStory('second', 1);
    expect(await loadStory()).toBe('second');
  });
});

test('the roster and the simulation give the same kit', () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  sims.push(sim);
  expectNewCharacter(sim);
  expect(createDefaultSlotSaveData(7).inventory).toEqual(inventoryOf(sim));
});

test.each([
  ['renewal', 0],
  ['quiet', 30],
  ['quiet', 60],
] as const)(
  '%s keeps Outpost V, the gear and the free-roam gate on reload after %i s',
  async (ending, seconds) => {
    const json = readFileSync('public/story/collex.json', 'utf8');
    newUnit(0);
    await storeSaveForSlot(0, saveAt(4, { cleared: 3, level: 30 }));
    const page = await start(await loadPage());
    const { sim } = page;
    const narrator = createNarrator(json, 7, null);
    enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: true });
    if (ending === 'renewal') {
      recordFinaleBossDefeated(sim);
      expect(narrator.speakKnot(sim, 'chapter_16_sovereign_down').some((line) => line.card)).toBe(true);
    } else {
      narrator.speakKnot(sim, 'chapter_16_sovereign_silence');
      narrator.choose?.(0);
    }
    expect(narrator.ending?.()).toBe(ending);
    const before = toSave(sim);
    if (ending === 'quiet') {
      const collapse = createCollapseController();
      let chosen = false;
      let write: ReturnType<typeof save> | undefined;
      const frame = createStoryFrame({
        sim,
        testMode: false,
        collapse,
        modules: {
          narrator: {
            update: () => [],
            ending: () => (chosen ? narrator.ending?.() : ''),
            conversation: () => null,
          },
        },
        persist: () => {
          write = save(page, narrator);
        },
        rig: { camera: { position: { set: vi.fn() }, lookAt: vi.fn(), updateProjectionMatrix: vi.fn() } },
        pipeline: { controls: {} },
        hudSync: {},
      } as unknown as Parameters<typeof createStoryFrame>[0]);
      const draw = (tick: number, dt: number) => {
        sim.world.set(Clock, { tick });
        frame([], { x: 0, z: 0 }, dt);
      };
      draw(0, 0);
      chosen = true;
      draw(1, 1 / 60);
      expect(await write).toBe(true);
      draw(2, 1 / 60);
      draw(182, 3);
      draw(182 + seconds * 60, seconds);
      expect(collapse.elapsed).toBe(seconds);
      expect(collapse.phase).toBe(seconds === 30 ? 'running' : 'prompt');
      collapse.dispose();
    } else expect(await save(page, narrator)).toBe(true);
    const reload = await loadPage();
    expect(reload.session.plan()).toBe('run');
    expect(reload.session.hasProgress()).toBe(true);
    const resumed = await start(reload);
    expect(resumed.sim.world.get(Run)).toMatchObject({
      scene: 'hub',
      depth: 4,
      outpost: 4,
      level: 30,
      sectorsCleared: 15,
    });
    expect(toSave(resumed.sim).inventory).toEqual(before.inventory);
    const restored = createNarrator(json, 7, await loadStory());
    expect(restored.ending?.()).toBe(ending);
    expect(finaleStory(restored).freeRoam).toBe(true);
    expect(isPostFinaleFreeroam(resumed.sim)).toBe(ending === 'renewal');
    const trigger = createCollapseTrigger();
    expect(trigger(restored)).toBeNull();
    expect(trigger(restored)).toBeNull();
    if (ending === 'quiet') expect(JSON.parse(localStorage.getItem('endings') ?? '[]')).toEqual(['quiet']);
  },
);
