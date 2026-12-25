import { afterEach, describe, expect, it } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { createEmptyLoadouts, saveLoadoutPreset } from '../../../src/sim/economy/loadouts';
import { createEmptyStash } from '../../../src/sim/economy/stash';
import { generateItem } from '../../../src/sim/items';
import { parseSave, salvageSave, toSave } from '../../../src/sim/save';
import { must } from '../../../src/sim/systems';
import { Inventory, Run } from '../../../src/sim/world/traits';

const liveSims: SimInternal[] = [];

function makeTestSim(seed = 7): SimInternal {
  const sim = createSim({ scene: 'hub', seed }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  for (const s of liveSims.splice(0)) destroySim(s);
});

function makeLevel7Save() {
  const sim = makeTestSim(7);
  const run = must(sim.world.get(Run));
  sim.world.set(Run, { ...run, level: 7, xp: 42, kills: 19 });
  return JSON.parse(JSON.stringify(toSave(sim))) as Record<string, unknown>;
}

describe('salvageSave optional-field fault tolerance', () => {
  it('keeps parseSave strict while salvaging valid core and other optional fields when one optional sub-schema fails', () => {
    const raw = makeLevel7Save();
    raw.rarityPacing = { maxUnlockedTier: 999 };
    raw.sectorProgress = { outpost2GateState: 'corrupt_enum_value' };
    raw.seenBeatIds = [''];

    expect(parseSave(raw)).toBeNull();

    const salvaged = salvageSave(raw);
    expect(salvaged).not.toBeNull();
    if (!salvaged) return;
    expect(salvaged.run.level).toBe(7);
    expect(salvaged.run.xp).toBe(42);
    expect(salvaged.run.kills).toBe(19);
    expect(salvaged.rarityPacing).toBeUndefined();
    expect(salvaged.sectorProgress).toBeUndefined();
    expect(salvaged.seenBeatIds).toBeUndefined();
    // Other valid optional fields remain intact.
    expect(salvaged.chassisProfile).toBeDefined();
    expect(parseSave(salvaged)).not.toBeNull();
  });

  it('rejects saves whose core run or inventory is corrupted', () => {
    const badRun = makeLevel7Save();
    (badRun.run as Record<string, unknown>).level = 0;
    expect(salvageSave(badRun)).toBeNull();

    const badInv = makeLevel7Save();
    (badInv.inventory as Record<string, unknown>).stims = 999;
    expect(salvageSave(badInv)).toBeNull();
  });

  it('strips corrupt stash with cross-container duplicate IDs or IDs >= nextId while keeping core state and valid optionals', () => {
    const sim = makeTestSim(7);
    const run = must(sim.world.get(Run));
    const inv = must(sim.world.get(Inventory));
    sim.world.set(Run, { ...run, level: 7, xp: 42, kills: 19 });
    const bagFrame = generateItem(sim.rng.loot, inv, { tier: 5, level: 4, kind: 'chest' });
    const bagGem = generateItem(sim.rng.loot, inv, { tier: 3, level: 4, kind: 'lens' });
    bagFrame.sockets = { lens: bagGem, cue: null };
    inv.items.push(bagFrame);

    const loadouts = createEmptyLoadouts();
    saveLoadoutPreset(loadouts, 0, inv, { name: 'Keeper', skills: [null, null, null, null] });
    const base = JSON.parse(JSON.stringify(toSave(sim, { loadouts, seenBeatIds: ['beat_valid'] }))) as Record<
      string,
      unknown
    >;

    // Case 1: stashed item duplicates equipped weapon ID
    const dupStash = createEmptyStash();
    const equippedWeapon = must(inv.equipped.weapon);
    if (dupStash.tabs[0]) dupStash.tabs[0][0] = structuredClone(equippedWeapon);
    const withDupStash = { ...structuredClone(base), stash: dupStash };
    expect(parseSave(withDupStash)).toBeNull();
    const salvagedDup = salvageSave(withDupStash);
    expect(salvagedDup).not.toBeNull();
    expect(salvagedDup?.stash).toBeUndefined();
    expect(salvagedDup?.run.level).toBe(7);
    expect(salvagedDup?.inventory.equipped.weapon?.id).toBe(equippedWeapon.id);
    expect(salvagedDup?.loadouts?.[0]?.name).toBe('Keeper');
    expect(salvagedDup?.seenBeatIds).toEqual(['beat_valid']);
    expect(parseSave(salvagedDup)).not.toBeNull();

    // Case 2: stashed socketed gem duplicates inventory socketed gem ID
    const dupSocketStash = createEmptyStash();
    const stashedFrame = generateItem(sim.rng.loot, { nextId: 9000 }, { tier: 5, level: 4, kind: 'head' });
    stashedFrame.id = inv.nextId - 1;
    // ensure unique frame id by bumping nextId on clone below
    const withSocketBase = structuredClone(base) as {
      inventory: { nextId: number };
      stash?: unknown;
    };
    withSocketBase.inventory.nextId += 5;
    stashedFrame.id = withSocketBase.inventory.nextId - 1;
    stashedFrame.sockets = { lens: structuredClone(bagGem), cue: null };
    if (dupSocketStash.tabs[1]) dupSocketStash.tabs[1][2] = stashedFrame;
    withSocketBase.stash = dupSocketStash;
    expect(parseSave(withSocketBase)).toBeNull();
    const salvagedSocket = salvageSave(withSocketBase);
    expect(salvagedSocket).not.toBeNull();
    expect(salvagedSocket?.stash).toBeUndefined();
    expect(salvagedSocket?.inventory.items.some((it) => it.id === bagFrame.id)).toBe(true);
    expect(parseSave(salvagedSocket)).not.toBeNull();

    // Case 3: stashed item has ID >= inventory.nextId
    const oobStash = createEmptyStash();
    const futureItem = generateItem(
      sim.rng.loot,
      { nextId: inv.nextId },
      { tier: 2, level: 2, kind: 'boots' },
    );
    if (oobStash.tabs[2]) oobStash.tabs[2][0] = futureItem;
    const withOobStash = { ...structuredClone(base), stash: oobStash };
    expect(parseSave(withOobStash)).toBeNull();
    const salvagedOob = salvageSave(withOobStash);
    expect(salvagedOob).not.toBeNull();
    expect(salvagedOob?.stash).toBeUndefined();
    expect(salvagedOob?.run.level).toBe(7);
    expect(parseSave(salvagedOob)).not.toBeNull();
  });

  it('strips oversized ID lists and oversized/deep sector maps while keeping core state and valid optionals', () => {
    const raw = makeLevel7Save();
    raw.seenBeatIds = Array.from({ length: 513 }, (_, i) => `beat_${i}`);
    raw.unlockedLoreIds = ['x'.repeat(129)];
    raw.sectorProgressById = Object.fromEntries(
      Array.from({ length: 33 }, (_, i) => [`sector_${i}`, { cleared: true }]),
    );
    raw.sectorTransientStateById = {
      sector2: { a: { b: { c: { d: { e: { f: { g: { h: { i: 1 } } } } } } } } },
    };
    raw.sectorProgress = {
      clearedZones: Array.from({ length: 33 }, (_, i) => `zone_${i}`),
      floorCheckpoints: {},
    };

    expect(parseSave(raw)).toBeNull();

    const salvaged = salvageSave(raw);
    expect(salvaged).not.toBeNull();
    expect(salvaged?.run.level).toBe(7);
    expect(salvaged?.run.xp).toBe(42);
    expect(salvaged?.seenBeatIds).toBeUndefined();
    expect(salvaged?.unlockedLoreIds).toBeUndefined();
    expect(salvaged?.sectorProgressById).toBeUndefined();
    expect(salvaged?.sectorTransientStateById).toBeUndefined();
    expect(salvaged?.sectorProgress).toBeUndefined();
    expect(salvaged?.chassisProfile).toBeDefined();
    expect(parseSave(salvaged)).not.toBeNull();

    // Oversized serialized sectorProgressById stripped while valid sectorTransientStateById is kept
    const rawBlob = makeLevel7Save();
    rawBlob.sectorProgressById = { sector2: { blob: 'x'.repeat(65_537) } };
    rawBlob.sectorTransientStateById = { sector2: { ok: true } };
    expect(parseSave(rawBlob)).toBeNull();
    const salvagedBlob = salvageSave(rawBlob);
    expect(salvagedBlob).not.toBeNull();
    expect(salvagedBlob?.sectorProgressById).toBeUndefined();
    expect(salvagedBlob?.sectorTransientStateById).toEqual({ sector2: { ok: true } });
    expect(parseSave(salvagedBlob)).not.toBeNull();
  });
});
