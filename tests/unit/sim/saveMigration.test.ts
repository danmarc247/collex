import { afterEach, describe, expect, test } from 'vitest';
import { SharedAccountLedgerSchema } from '../../../src/game/contracts/rosterStorage';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { createEmptyLoadouts, saveLoadoutPreset } from '../../../src/sim/economy/loadouts';
import { OutpostHubProgressSchema } from '../../../src/sim/economy/outpostServices/schemas';
import { createEmptyStash, depositToStash, StashDataSchema } from '../../../src/sim/economy/stash';
import { collectItemTreeIds, generateItem, MAX_ITEM_SOCKET_DEPTH } from '../../../src/sim/items';
import {
  createRarityPacingState,
  recordBossMilestoneKill,
  recordDropForPity,
} from '../../../src/sim/items/rarityPacing';
import { createWeaponRackState } from '../../../src/sim/items/weaponRack';
import { aggregateTelemetryWall, HubTelemetryWallSchema } from '../../../src/sim/npc/hubProgression';
import {
  applySave,
  createDefaultSectorProgressSave,
  DEFAULT_ITEM_LOCKED,
  parseSave,
  parseSaveWithDefaults,
  resolveItemDefaults,
  SAVE_VERSION,
  type SavedItem,
  SavedItemWithDefaultsSchema,
  SectorProgressSaveSchema,
  toSave,
} from '../../../src/sim/save';
import { MAX_SAVE_ID_LENGTH, MAX_SAVE_ID_LIST_LENGTH } from '../../../src/sim/save/schema';
import { collectInventoryIds } from '../../../src/sim/save/schemas/inventory';
import { collectStashIds } from '../../../src/sim/save/schemas/storage';
import { createOutpost2HubState } from '../../../src/sim/systems/foundry/outpost';
import { Outpost2HubStateSchema } from '../../../src/sim/systems/foundry/persist';
import { createHubBountiesState, recordBountyProgress } from '../../../src/sim/systems/hubBounties';
import { ZoneRunsSchema } from '../../../src/sim/systems/zoneRuns';
import { zoneSaveShape } from '../../../src/sim/systems/zoneSave';
import { Inventory } from '../../../src/sim/world/traits';
import { addBagKit } from '../fixtures/bagKit';

const liveSims: SimInternal[] = [];

function makeTestSim(seed = 17): SimInternal {
  const sim = createSim({ seed, scene: 'hub' }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  for (const s of liveSims.splice(0)) destroySim(s);
});

describe('save migration and backward-compatible Zod contracts', () => {
  test('legacy v2 save without new item or top-level fields parses cleanly and preserves exact legacy shape', () => {
    const sim = makeTestSim(42);
    const legacy = JSON.parse(JSON.stringify(toSave(sim))) as Record<string, unknown>;

    const parsed = parseSave(legacy);
    expect(parsed).not.toBeNull();
    expect(parsed).toEqual(legacy);

    const hydrated = parseSaveWithDefaults(legacy);
    expect(hydrated).not.toBeNull();
    expect(hydrated?.v).toBe(SAVE_VERSION);
    expect(hydrated?.seed).toBe(42);
    expect(hydrated?.stash).toEqual(createEmptyStash());
    expect(hydrated?.loadouts).toEqual(createEmptyLoadouts());
    expect(hydrated?.weaponRack).toEqual(createWeaponRackState());
    expect(hydrated?.hubBounties).toEqual(createHubBountiesState(42, 0));
    expect(hydrated?.telemetryWall).toEqual(aggregateTelemetryWall({}));
    expect(hydrated?.rarityPacing).toEqual(createRarityPacingState());
    expect(hydrated?.sectorProgress).toEqual(createDefaultSectorProgressSave());
    expect(hydrated?.seenBeatIds).toEqual([]);
    expect(hydrated?.unlockedLoreIds).toEqual([]);
    for (const item of hydrated?.inventory.items ?? []) {
      expect(item.locked).toBe(DEFAULT_ITEM_LOCKED);
      expect(Array.isArray(item.grantedSkills)).toBe(true);
    }
    expect(hydrated?.inventory.equipped.weapon?.locked).toBe(false);
    expect(Array.isArray(hydrated?.inventory.equipped.weapon?.grantedSkills)).toBe(true);
  });

  test('legacy v1 save upgrades to v2 and hydrates all new extension defaults', () => {
    const sim = makeTestSim(11);
    const v2 = toSave(sim);
    const { level: _l, xp: _x, ...v1Run } = v2.run;
    const v1Payload = JSON.parse(
      JSON.stringify({
        v: 1,
        seed: v2.seed,
        inventory: v2.inventory,
        run: v1Run,
      }),
    );

    const parsed = parseSave(v1Payload);
    expect(parsed).not.toBeNull();
    expect(parsed?.v).toBe(2);
    expect(parsed?.run.level).toBe(1);
    expect(parsed?.run.xp).toBe(0);
    expect(parsed?.inventory).toEqual(v2.inventory);

    const hydrated = parseSaveWithDefaults(v1Payload);
    expect(hydrated).not.toBeNull();
    expect(hydrated?.v).toBe(2);
    expect(hydrated?.stash.tabs).toHaveLength(3);
    expect(hydrated?.loadouts).toEqual([null, null, null]);
    expect(hydrated?.weaponRack.unlocked.halberd).toBe(false);
    expect(hydrated?.hubBounties.seed).toBe(v2.seed);
    expect(hydrated?.telemetryWall.wingsCleared).toBe(0);
    expect(hydrated?.rarityPacing.maxUnlockedTier).toBe(2);
    expect(hydrated?.sectorProgress).toEqual({
      clearedZones: [],
      floorCheckpoints: {},
      outpost2GateState: 'locked_zones',
      krollTransitAuthorized: false,
      telemetrySealSigned: false,
    });
    expect(hydrated?.seenBeatIds).toEqual([]);
    expect(hydrated?.unlockedLoreIds).toEqual([]);
  });

  test('item locked and grantedSkills default cleanly on legacy items including socketed gems', () => {
    const sim = makeTestSim(9);
    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('missing Inventory');

    const frame = generateItem(sim.rng.loot, inv, { tier: 5, level: 4, kind: 'chest' });
    const lens = generateItem(sim.rng.loot, inv, { tier: 3, level: 4, kind: 'lens' });
    const cue = generateItem(sim.rng.loot, inv, { tier: 3, level: 4, kind: 'cue' });
    delete frame.grantedSkills;
    delete lens.grantedSkills;
    delete cue.grantedSkills;
    frame.sockets = { lens, cue };

    const schemaParsed = SavedItemWithDefaultsSchema.parse(JSON.parse(JSON.stringify(frame)));
    expect(schemaParsed.locked).toBe(false);
    expect(schemaParsed.grantedSkills).toEqual([]);
    expect(schemaParsed.sockets?.lens?.locked).toBe(false);
    expect(schemaParsed.sockets?.lens?.grantedSkills).toEqual([]);
    expect(schemaParsed.sockets?.cue?.locked).toBe(false);
    expect(schemaParsed.sockets?.cue?.grantedSkills).toEqual([]);

    const resolved = resolveItemDefaults(frame as SavedItem);
    expect(resolved.locked).toBe(false);
    expect(resolved.grantedSkills).toEqual([]);
    expect(resolved.sockets?.lens?.locked).toBe(false);
    expect(resolved.sockets?.cue?.grantedSkills).toEqual([]);
  });

  test('round-trips full extended save with locked, grantedSkills, stash, loadouts, weaponRack, hubBounties, telemetryWall, and rarityPacing', () => {
    const sim = makeTestSim(77);
    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('missing Inventory');

    const bagItem = generateItem(sim.rng.loot, inv, { tier: 3, level: 3, kind: 'lanyard' }) as SavedItem;
    bagItem.locked = true;
    bagItem.grantedSkills = ['overclock_pulse', 'arc_surge'];
    inv.items.push(bagItem);

    const stashItem = generateItem(sim.rng.loot, inv, { tier: 2, level: 2, kind: 'boots' }) as SavedItem;
    stashItem.grantedSkills = ['kinetic_dash'];
    inv.items.push(stashItem);

    const stash = createEmptyStash();
    const dep = depositToStash(inv, stash, stashItem.id, { tab: 1, slot: 4 });
    expect(dep.ok).toBe(true);
    Object.assign(bagItem, { locked: true });

    const loadouts = createEmptyLoadouts();
    const savePreset = saveLoadoutPreset(loadouts, 0, inv, {
      name: 'Sector 01 Breach',
      skills: ['arc_surge', 'overclock_pulse', null, 'kinetic_dash'],
    });
    expect(savePreset.ok).toBe(true);

    const weaponRack = createWeaponRackState({ unlocked: { halberd: true }, calibration: { halberd: 5 } });

    let hubBounties = createHubBountiesState(77, 2, { highestUnlockedWing: 3, selectedDeployWing: 2 });
    const targetKind = hubBounties.bounties[0]?.kind;
    if (targetKind) {
      hubBounties = recordBountyProgress(hubBounties, targetKind, 1).state;
    }

    const telemetryWall = aggregateTelemetryWall({
      clearedWingIds: ['wing_01_intake', 'wing_02_conduit'],
      raresNeutralized: 6,
      bossDefeated: false,
      fastestExtractionTicks: 3900,
    });

    let rarityPacing = createRarityPacingState();
    rarityPacing = recordBossMilestoneKill(rarityPacing, 'inst1_capstone', 6).state;
    const pityRes = recordDropForPity(rarityPacing.pity, 2, 3, true);
    rarityPacing = { ...rarityPacing, pity: pityRes.pity };

    const sectorProgress = {
      clearedZones: ['corroded_noir', 'subdeck_media', 'cyanotype_vault'],
      floorCheckpoints: { corroded_noir: 3, subdeck_media: 3, cyanotype_vault: 2 },
      outpost2GateState: 'awaiting_exit_lore' as const,
      krollTransitAuthorized: true,
      telemetrySealSigned: false,
    };
    const seenBeatIds = ['supervisor_sector01_briefing', 'merchant_arrival', 'gaffer_rig_calibration'];
    const unlockedLoreIds = ['log-sector-01', 'log-sector-02', 'log-sector-05', 'log-sector-07'];

    const fullSave = toSave(sim, {
      stash,
      loadouts,
      weaponRack,
      hubBounties,
      telemetryWall,
      rarityPacing,
      sectorProgress,
      seenBeatIds,
      unlockedLoreIds,
    });

    const json = JSON.parse(JSON.stringify(fullSave)) as unknown;
    const parsed = parseSave(json);
    expect(parsed).not.toBeNull();
    expect(parsed).toEqual(fullSave);
    expect(StashDataSchema.safeParse(parsed?.stash).success).toBe(true);
    expect(SectorProgressSaveSchema.safeParse(parsed?.sectorProgress).success).toBe(true);

    const hydrated = parseSaveWithDefaults(json);
    expect(hydrated).not.toBeNull();
    expect(hydrated?.inventory.items.find((it) => it.id === bagItem.id)).toMatchObject({
      locked: true,
      grantedSkills: ['overclock_pulse', 'arc_surge'],
    });
    expect(hydrated?.stash.tabs[1]?.[4]).toMatchObject({
      id: stashItem.id,
      locked: false,
      grantedSkills: ['kinetic_dash'],
    });
    expect(hydrated?.loadouts[0]?.name).toBe('Sector 01 Breach');
    expect(hydrated?.weaponRack.unlocked.halberd).toBe(true);
    expect(hydrated?.weaponRack.calibration.halberd).toBe(5);
    expect(hydrated?.hubBounties.selectedDeployWing).toBe(2);
    expect(hydrated?.telemetryWall.wingsCleared).toBe(2);
    expect(hydrated?.telemetryWall.fastestExtractionTicks).toBe(3900);
    expect(hydrated?.rarityPacing.pity).toEqual(pityRes.pity);
    expect(hydrated?.rarityPacing.bossMilestones.inst1_capstone).toBe(true);
    expect(hydrated?.sectorProgress).toEqual(sectorProgress);
    expect(hydrated?.seenBeatIds).toEqual(seenBeatIds);
    expect(hydrated?.unlockedLoreIds).toEqual(unlockedLoreIds);

    // Ensure createSim restores cleanly from parsed extended save
    const restored = createSim({ seed: 77, scene: 'hub', save: parsed ?? undefined }) as SimInternal;
    liveSims.push(restored);
    expect(restored.world.get(Inventory)?.items).toEqual(parsed?.inventory.items);
  });

  test('accepts partial optional stash and weaponRack payloads and rejects invalid extensions', () => {
    const sim = makeTestSim(21);
    const bag = sim.world.get(Inventory);
    if (!bag) throw new Error('missing Inventory');
    addBagKit(sim.rng.loot, bag);
    const base = JSON.parse(JSON.stringify(toSave(sim))) as Record<string, unknown>;

    // Partial stash, weaponRack, and sectorProgress fill inner defaults
    const partial = parseSave({
      ...base,
      stash: { activeTab: 2 },
      weaponRack: { unlocked: { baton: true }, calibration: { baton: 3 } },
      sectorProgress: {
        clearedZones: ['corroded_noir'],
        floorCheckpoints: { corroded_noir: 2 },
      },
    });
    expect(partial).not.toBeNull();
    expect(partial?.stash?.activeTab).toBe(2);
    expect(partial?.stash?.tabs).toHaveLength(3);
    expect(partial?.weaponRack?.unlocked.baton).toBe(true);
    expect(partial?.weaponRack?.unlocked.halberd).toBe(false);
    expect(partial?.weaponRack?.calibration.baton).toBe(3);
    expect(partial?.weaponRack?.calibration.halberd).toBe(0);
    expect(partial?.sectorProgress).toEqual({
      clearedZones: ['corroded_noir'],
      floorCheckpoints: { corroded_noir: 2 },
      outpost2GateState: 'locked_zones',
      krollTransitAuthorized: false,
      telemetrySealSigned: false,
    });
    expect(SectorProgressSaveSchema.parse({})).toEqual(createDefaultSectorProgressSave());

    // Invalid item locked/grantedSkills
    const badLocked = structuredClone(base) as { inventory: { items: Record<string, unknown>[] } };
    if (badLocked.inventory.items[0]) badLocked.inventory.items[0].locked = 'true';
    expect(parseSave(badLocked)).toBeNull();

    const badSkills = structuredClone(base) as { inventory: { items: Record<string, unknown>[] } };
    if (badSkills.inventory.items[0]) badSkills.inventory.items[0].grantedSkills = [''];
    expect(parseSave(badSkills)).toBeNull();

    // Invalid top-level extension payloads
    expect(parseSave({ ...base, weaponRack: { calibration: { halberd: 99 } } })).toBeNull();
    expect(parseSave({ ...base, loadouts: [null, null] })).toBeNull();
    expect(
      parseSave({
        ...base,
        telemetryWall: {
          wingsCleared: 9,
          raresNeutralized: 0,
          bossDefeated: false,
          fastestExtractionTicks: null,
        },
      }),
    ).toBeNull();
    expect(parseSave({ ...base, rarityPacing: { maxUnlockedTier: 9 } })).toBeNull();
    expect(parseSave({ ...base, sectorProgress: { outpost2GateState: 'invalid_gate' } })).toBeNull();
    expect(parseSave({ ...base, sectorProgress: { floorCheckpoints: { corroded_noir: -1 } } })).toBeNull();
    expect(parseSave({ ...base, seenBeatIds: [''] })).toBeNull();
    expect(parseSave({ ...base, unlockedLoreIds: [''] })).toBeNull();
    expect(
      parseSave({
        ...base,
        hubBounties: {
          seed: 1,
          runCount: 0,
          bounties: [],
          highestUnlockedWing: 1,
          selectedDeployWing: 3,
        },
      }),
    ).toBeNull();
  });
});

test('currency ids survive serialization and default hydration', () => {
  const sim = makeTestSim();
  const inv = sim.world.get(Inventory);
  if (!inv) throw new Error('missing inventory');
  const expected = { scrip: 41, tape: 13, redactions: 7 };
  Object.assign(inv.currencies, expected);
  const raw = JSON.parse(JSON.stringify(toSave(sim)));
  expect(raw.inventory.currencies).toEqual(expected);
  expect(parseSaveWithDefaults(raw)?.inventory.currencies).toEqual(expected);
});

test('Compatible save conversion preserves uninstalled sectors without sharing records across worlds', () => {
  const input = {
    ...toSave(makeTestSim()),
    sectorProgressById: {
      archive: { floors: [1, 2] },
      sector1: { ...createDefaultSectorProgressSave(), clearedZones: ['corroded_noir'] },
    },
    sectorTransientStateById: { archive: { door: 'open' } },
  };
  const save = parseSave(input);
  if (!save) throw Error('invalid fixture');
  const a = createSim({ seed: 17, save }) as SimInternal;
  const b = makeTestSim();
  liveSims.push(a);
  const written = toSave(a, {});
  expect(written.sectorProgressById?.archive).toEqual({ floors: [1, 2] });
  expect(written.sectorTransientStateById?.archive).toEqual({ door: 'open' });
  expect(toSave(b, {}).sectorProgressById?.archive).toBeUndefined();
  if (written.sectorProgressById?.archive) written.sectorProgressById.archive.floors = [];
  expect(toSave(a, {}).sectorProgressById?.archive).toEqual({ floors: [1, 2] });
  applySave(b, save);
  expect(toSave(b, {}).sectorProgressById?.archive).toEqual({ floors: [1, 2] });
  applySave(b, null);
  expect(toSave(b, {}).sectorProgressById?.archive).toBeUndefined();
});

test('named legacy fields win over stale generic duplicates in both restore paths', () => {
  const save = {
    ...toSave(makeTestSim()),
    sectorProgress: { ...createDefaultSectorProgressSave(), clearedZones: ['corroded_noir'] },
    sectorProgressById: { sector1: { ...createDefaultSectorProgressSave(), clearedZones: [] } },
  };
  const sim = createSim({ seed: 17, save }) as SimInternal;
  liveSims.push(sim);
  expect(toSave(sim, {}).sectorProgress?.clearedZones).toEqual(['corroded_noir']);
  expect(applySave(makeTestSim(), save).sector1Progress.zones.corroded_noir.status).toBe('cleared');
  expect(parseSaveWithDefaults(save)?.sectorProgressById.sector1?.clearedZones).toEqual(['corroded_noir']);
});

describe('cross-container socket-aware item ID validation', () => {
  test('rejects duplicates across inventory (items, equipped, recovery, sockets) and stash, and stashed IDs >= nextId', () => {
    const sim = makeTestSim(91);
    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('missing Inventory');

    const bagFrame = generateItem(sim.rng.loot, inv, { tier: 5, level: 4, kind: 'chest' });
    const bagLens = generateItem(sim.rng.loot, inv, { tier: 3, level: 4, kind: 'lens' });
    bagFrame.sockets = { lens: bagLens, cue: null };
    inv.items.push(bagFrame);

    const equippedFrame = generateItem(sim.rng.loot, inv, { tier: 5, level: 4, kind: 'head' });
    const equippedCue = generateItem(sim.rng.loot, inv, { tier: 3, level: 4, kind: 'cue' });
    equippedFrame.sockets = { lens: null, cue: equippedCue };
    inv.equipped.head = equippedFrame;

    const recoveryFrame = generateItem(sim.rng.loot, inv, { tier: 5, level: 4, kind: 'boots' });
    const recoveryLens = generateItem(sim.rng.loot, inv, { tier: 3, level: 4, kind: 'lens' });
    recoveryFrame.sockets = { lens: recoveryLens, cue: null };
    inv.recovery = [recoveryFrame];

    const stashFrame = generateItem(sim.rng.loot, inv, { tier: 5, level: 4, kind: 'gloves' });
    const stashLens = generateItem(sim.rng.loot, inv, { tier: 3, level: 4, kind: 'lens' });
    const stashCue = generateItem(sim.rng.loot, inv, { tier: 3, level: 4, kind: 'cue' });
    stashFrame.sockets = { lens: stashLens, cue: stashCue };

    const validStash = createEmptyStash();
    if (validStash.tabs[0]) validStash.tabs[0][0] = structuredClone(stashFrame);

    const loadouts = createEmptyLoadouts();
    saveLoadoutPreset(loadouts, 0, inv, { name: 'Loadout Refs', skills: [null, null, null, null] });
    // Loadout also references stashed and scrapped item IDs — must stay valid.
    if (loadouts[0]) {
      loadouts[0].equipped.gloves = stashFrame.id;
      loadouts[0].equipped.lanyard = 999_999;
    }

    const baseSave = JSON.parse(JSON.stringify(toSave(sim, { stash: validStash, loadouts }))) as ReturnType<
      typeof toSave
    >;
    expect(parseSave(baseSave)).not.toBeNull();

    // 1. Stash item duplicates bag item
    const dupBag = structuredClone(baseSave);
    if (dupBag.stash?.tabs[0]?.[0]) dupBag.stash.tabs[0][0].id = bagFrame.id;
    expect(parseSave(dupBag)).toBeNull();

    // 2. Stash item duplicates equipped item
    const dupEquipped = structuredClone(baseSave);
    if (dupEquipped.stash?.tabs[0]?.[0]) dupEquipped.stash.tabs[0][0].id = equippedFrame.id;
    expect(parseSave(dupEquipped)).toBeNull();

    // 3. Stash item duplicates recovery item
    const dupRecovery = structuredClone(baseSave);
    if (dupRecovery.stash?.tabs[0]?.[0]) dupRecovery.stash.tabs[0][0].id = recoveryFrame.id;
    expect(parseSave(dupRecovery)).toBeNull();

    // 4. Stash socketed gem duplicates bag socketed gem
    const dupBagGem = structuredClone(baseSave);
    if (dupBagGem.stash?.tabs[0]?.[0]?.sockets?.lens) {
      dupBagGem.stash.tabs[0][0].sockets.lens.id = bagLens.id;
    }
    expect(parseSave(dupBagGem)).toBeNull();

    // 5. Stash socketed gem duplicates equipped socketed gem
    const dupEquippedGem = structuredClone(baseSave);
    if (dupEquippedGem.stash?.tabs[0]?.[0]?.sockets?.cue) {
      dupEquippedGem.stash.tabs[0][0].sockets.cue.id = equippedCue.id;
    }
    expect(parseSave(dupEquippedGem)).toBeNull();

    // 6. Stash socketed gem duplicates recovery socketed gem
    const dupRecoveryGem = structuredClone(baseSave);
    if (dupRecoveryGem.stash?.tabs[0]?.[0]?.sockets?.lens) {
      dupRecoveryGem.stash.tabs[0][0].sockets.lens.id = recoveryLens.id;
    }
    expect(parseSave(dupRecoveryGem)).toBeNull();

    // 7. Duplicate socketed gem IDs across two stash tabs
    const dupStashGems = structuredClone(baseSave);
    const secondFrame = generateItem(sim.rng.loot, inv, { tier: 5, level: 4, kind: 'lanyard' });
    secondFrame.sockets = { lens: structuredClone(stashLens), cue: null };
    dupStashGems.inventory.nextId = inv.nextId;
    if (dupStashGems.stash?.tabs[1]) dupStashGems.stash.tabs[1][3] = secondFrame;
    expect(parseSave(dupStashGems)).toBeNull();

    // 8. Stashed item ID == inventory.nextId and > inventory.nextId
    const eqNextId = structuredClone(baseSave);
    if (eqNextId.stash?.tabs[0]?.[0]) eqNextId.stash.tabs[0][0].id = eqNextId.inventory.nextId;
    expect(parseSave(eqNextId)).toBeNull();

    const gtNextId = structuredClone(baseSave);
    if (gtNextId.stash?.tabs[0]?.[0]) gtNextId.stash.tabs[0][0].id = gtNextId.inventory.nextId + 10;
    expect(parseSave(gtNextId)).toBeNull();

    // 9. Stashed socketed gem ID >= inventory.nextId
    const socketOob = structuredClone(baseSave);
    if (socketOob.stash?.tabs[0]?.[0]?.sockets?.cue) {
      socketOob.stash.tabs[0][0].sockets.cue.id = socketOob.inventory.nextId;
    }
    expect(parseSave(socketOob)).toBeNull();
  });

  test('collectItemTreeIds, collectInventoryIds, and collectStashIds traverse sockets with recursion depth guard', () => {
    expect(collectItemTreeIds(null)).toEqual([]);
    expect(collectItemTreeIds(undefined)).toEqual([]);

    const tree = {
      id: 10,
      sockets: {
        lens: { id: 11, sockets: null },
        cue: { id: 12, sockets: { lens: { id: 13, sockets: null }, cue: null } },
      },
    };
    const shared: number[] = [1];
    expect(collectItemTreeIds(tree, shared)).toBe(shared);
    expect(shared).toEqual([1, 10, 11, 12, 13]);

    // Deep nesting beyond MAX_ITEM_SOCKET_DEPTH stops cleanly without overflow
    let deep: { id: number; sockets: { lens: typeof deep | null; cue: null } | null } = {
      id: 100,
      sockets: null,
    };
    for (let i = 1; i <= MAX_ITEM_SOCKET_DEPTH + 4; i++) {
      deep = { id: 100 + i, sockets: { lens: deep, cue: null } };
    }
    expect(collectItemTreeIds(deep)).toHaveLength(MAX_ITEM_SOCKET_DEPTH);

    // Cyclic socket reference terminates cleanly at MAX_ITEM_SOCKET_DEPTH
    const cyclic: { id: number; sockets: { lens: typeof cyclic | null; cue: null } | null } = {
      id: 42,
      sockets: null,
    };
    cyclic.sockets = { lens: cyclic, cue: null };
    expect(collectItemTreeIds(cyclic)).toHaveLength(MAX_ITEM_SOCKET_DEPTH);

    // collectInventoryIds and collectStashIds include socketed gems
    const sim = makeTestSim(95);
    const inv = sim.world.get(Inventory);
    if (!inv) throw new Error('missing Inventory');
    const frame = generateItem(sim.rng.loot, inv, { tier: 5, level: 4, kind: 'chest' });
    const gem = generateItem(sim.rng.loot, inv, { tier: 3, level: 4, kind: 'lens' });
    frame.sockets = { lens: gem, cue: null };
    inv.items.push(frame);
    expect(collectInventoryIds(inv)).toContain(frame.id);
    expect(collectInventoryIds(inv)).toContain(gem.id);

    const stash = createEmptyStash();
    if (stash.tabs[2]) stash.tabs[2][1] = structuredClone(frame);
    expect(collectStashIds(stash.tabs)).toEqual([frame.id, gem.id]);
  });
});

describe('Zod v4 save schema size and cardinality bounds', () => {
  test('SaveIdListSchema enforces length <= 512 and element length <= 128 for seenBeatIds and unlockedLoreIds', () => {
    expect(MAX_SAVE_ID_LENGTH).toBe(128);
    expect(MAX_SAVE_ID_LIST_LENGTH).toBe(512);
    const base = JSON.parse(JSON.stringify(toSave(makeTestSim(101)))) as Record<string, unknown>;
    const maxValid = Array.from({ length: 512 }, (_, i) => `${'a'.repeat(120)}_${i}`.slice(0, 128));
    expect(parseSave({ ...base, seenBeatIds: maxValid, unlockedLoreIds: maxValid })).not.toBeNull();

    const tooMany = Array.from({ length: 513 }, (_, i) => `id_${i}`);
    expect(parseSave({ ...base, seenBeatIds: tooMany })).toBeNull();
    expect(parseSave({ ...base, unlockedLoreIds: tooMany })).toBeNull();

    const tooLongId = ['x'.repeat(129)];
    expect(parseSave({ ...base, seenBeatIds: tooLongId })).toBeNull();
    expect(parseSave({ ...base, unlockedLoreIds: tooLongId })).toBeNull();
  });

  test('SectorProgressByIdSchema and SectorTransientStateByIdSchema enforce sector count, key bounds, depth, and serialized size', () => {
    const base = JSON.parse(JSON.stringify(toSave(makeTestSim(102)))) as Record<string, unknown>;

    const maxValidKeys = Object.fromEntries(Array.from({ length: 64 }, (_, i) => [`k_${i}`, i]));
    const maxValidSectors = Object.fromEntries(
      Array.from({ length: 32 }, (_, i) => [
        `s_${i}_${'k'.repeat(58)}`.slice(0, 64),
        i === 0 ? maxValidKeys : { ok: true },
      ]),
    );
    const depth8: Record<string, unknown> = {
      l1: { l2: { l3: { l4: { l5: { l6: { l7: { l8: 1 } } } } } } },
    };
    expect(
      parseSave({
        ...base,
        sectorProgressById: maxValidSectors,
        sectorTransientStateById: { sector2: depth8 },
      }),
    ).not.toBeNull();

    for (const field of ['sectorProgressById', 'sectorTransientStateById'] as const) {
      // > 32 sectors
      const tooManySectors = Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`sec_${i}`, {}]));
      expect(parseSave({ ...base, [field]: tooManySectors })).toBeNull();

      // empty outer key or outer key > 64 chars
      expect(parseSave({ ...base, [field]: { '': {} } })).toBeNull();
      expect(parseSave({ ...base, [field]: { ['s'.repeat(65)]: {} } })).toBeNull();

      // > 64 inner keys
      const tooManyInner = Object.fromEntries(Array.from({ length: 65 }, (_, i) => [`k_${i}`, i]));
      expect(parseSave({ ...base, [field]: { sector2: tooManyInner } })).toBeNull();

      // inner key > 64 chars
      expect(parseSave({ ...base, [field]: { sector2: { ['k'.repeat(65)]: 1 } } })).toBeNull();

      // nesting depth > 8 (both objects and arrays)
      const tooDeep = { l1: { l2: { l3: { l4: { l5: { l6: { l7: { l8: { l9: 1 } } } } } } } } };
      expect(parseSave({ ...base, [field]: { sector2: tooDeep } })).toBeNull();
      const tooDeepArr = { a: [[[[[[[[1]]]]]]]] };
      expect(parseSave({ ...base, [field]: { sector2: tooDeepArr } })).toBeNull();

      // serialized length > 65_536
      expect(parseSave({ ...base, [field]: { sector2: { blob: 'z'.repeat(65_537) } } })).toBeNull();
    }
  });

  test('SectorProgressSaveSchema bounds clearedZones and floorCheckpoints in compact and legacy payloads', () => {
    const validZones = Array.from({ length: 32 }, (_, i) => `zone_${i}`);
    const validCheckpoints = Object.fromEntries(Array.from({ length: 32 }, (_, i) => [`zone_${i}`, i]));
    expect(
      SectorProgressSaveSchema.safeParse({
        clearedZones: validZones,
        floorCheckpoints: validCheckpoints,
      }).success,
    ).toBe(true);

    // > 32 clearedZones or zone name > 64 chars
    expect(
      SectorProgressSaveSchema.safeParse({
        clearedZones: Array.from({ length: 33 }, (_, i) => `zone_${i}`),
      }).success,
    ).toBe(false);
    expect(
      SectorProgressSaveSchema.safeParse({
        clearedZones: ['z'.repeat(65)],
      }).success,
    ).toBe(false);

    // > 32 floorCheckpoints or key > 64 chars (compact)
    const tooManyCp = Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`z_${i}`, 1]));
    expect(SectorProgressSaveSchema.safeParse({ floorCheckpoints: tooManyCp }).success).toBe(false);
    expect(SectorProgressSaveSchema.safeParse({ floorCheckpoints: { ['z'.repeat(65)]: 1 } }).success).toBe(
      false,
    );

    // Legacy `zones` form also enforces floorCheckpoints bounds
    expect(SectorProgressSaveSchema.safeParse({ zones: {}, floorCheckpoints: tooManyCp }).success).toBe(
      false,
    );
    expect(
      SectorProgressSaveSchema.safeParse({ zones: {}, floorCheckpoints: { ['z'.repeat(65)]: 1 } }).success,
    ).toBe(false);
  });

  test('sibling save schemas enforce conservative bounds without rejecting valid payloads', () => {
    // zoneSave.ts paidEnemies (via parseSave drops oversized via .catch(undefined))
    const base = JSON.parse(JSON.stringify(toSave(makeTestSim(103)))) as Record<string, unknown>;
    const validPaid = Object.fromEntries(Array.from({ length: 32 }, (_, i) => [`z_${i}`, { '1': [0] }]));
    expect(parseSave({ ...base, paidEnemies: validPaid })?.paidEnemies).toEqual(validPaid);
    const tooManyPaidZones = Object.fromEntries(
      Array.from({ length: 33 }, (_, i) => [`z_${i}`, { '1': [0] }]),
    );
    expect(parseSave({ ...base, paidEnemies: tooManyPaidZones })?.paidEnemies).toBeUndefined();
    const tooManyPaidFloors = {
      corroded_noir: Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`${i + 1}`, [0]])),
    };
    expect(parseSave({ ...base, paidEnemies: tooManyPaidFloors })?.paidEnemies).toBeUndefined();
    expect(zoneSaveShape.paidEnemies.parse(tooManyPaidZones)).toBeUndefined();

    // zoneRuns.ts ZoneRunsSchema
    const validRuns = Object.fromEntries(
      Array.from({ length: 32 }, (_, i) => [`z_${i}`, { seed: 1, finished: 0, opened: { '1': [0] } }]),
    );
    expect(ZoneRunsSchema.safeParse(validRuns).success).toBe(true);
    const tooManyRunZones = Object.fromEntries(
      Array.from({ length: 33 }, (_, i) => [`z_${i}`, { seed: 1, finished: 0, opened: {} }]),
    );
    expect(ZoneRunsSchema.safeParse(tooManyRunZones).success).toBe(false);
    const tooManyRunFloors = {
      corroded_noir: {
        seed: 1,
        finished: 0,
        opened: Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`${i + 1}`, [0]])),
      },
    };
    expect(ZoneRunsSchema.safeParse(tooManyRunFloors).success).toBe(false);

    // telemetryWall.ts runTicks <= 32
    const validWall = aggregateTelemetryWall({});
    const validTicks = Object.fromEntries(Array.from({ length: 32 }, (_, i) => [`z_${i}`, i]));
    expect(HubTelemetryWallSchema.safeParse({ ...validWall, runTicks: validTicks }).success).toBe(true);
    const tooManyTicks = Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`z_${i}`, i]));
    expect(HubTelemetryWallSchema.safeParse({ ...validWall, runTicks: tooManyTicks }).success).toBe(false);

    // outpostServices/schemas.ts purchasedOfferIndices <= 64
    const hubProgressBase = {
      hubId: 'hub_foundry',
      unlocked: true,
      standingPoints: 0,
      standingTier: 1,
      restockCycle: 0,
      tradesCompleted: 0,
      craftsCompleted: 0,
    };
    expect(
      OutpostHubProgressSchema.safeParse({
        ...hubProgressBase,
        purchasedOfferIndices: Array.from({ length: 64 }, (_, i) => i),
      }).success,
    ).toBe(true);
    expect(
      OutpostHubProgressSchema.safeParse({
        ...hubProgressBase,
        purchasedOfferIndices: Array.from({ length: 65 }, (_, i) => i),
      }).success,
    ).toBe(false);

    // foundry/persist.ts unlockedConsumableIds <= 64, consumableInventory <= 64
    const hub2 = createOutpost2HubState();
    expect(
      Outpost2HubStateSchema.safeParse({
        ...hub2,
        unlockedConsumableIds: Array.from({ length: 64 }, (_, i) => `c_${i}`),
        consumableInventory: Object.fromEntries(Array.from({ length: 64 }, (_, i) => [`c_${i}`, 1])),
      }).success,
    ).toBe(true);
    expect(
      Outpost2HubStateSchema.safeParse({
        ...hub2,
        unlockedConsumableIds: Array.from({ length: 65 }, (_, i) => `c_${i}`),
      }).success,
    ).toBe(false);
    expect(
      Outpost2HubStateSchema.safeParse({
        ...hub2,
        consumableInventory: Object.fromEntries(Array.from({ length: 65 }, (_, i) => [`c_${i}`, 1])),
      }).success,
    ).toBe(false);

    // rosterStorage.ts unlockedCodexIds <= 512
    const ledgerBase = { sharedScrip: 0, sharedTape: 0, sharedRedactions: 0 };
    expect(
      SharedAccountLedgerSchema.safeParse({
        ...ledgerBase,
        unlockedCodexIds: Array.from({ length: 512 }, (_, i) => `codex_${i}`),
      }).success,
    ).toBe(true);
    expect(
      SharedAccountLedgerSchema.safeParse({
        ...ledgerBase,
        unlockedCodexIds: Array.from({ length: 513 }, (_, i) => `codex_${i}`),
      }).success,
    ).toBe(false);
  });
});
