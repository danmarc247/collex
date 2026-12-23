import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { createEmptyLoadouts, saveLoadoutPreset } from '../../../src/sim/economy/loadouts';
import {
  createEmptyStash,
  depositToStash,
  StashDataSchema,
  setItemLocked,
} from '../../../src/sim/economy/stash';
import { generateItem } from '../../../src/sim/items';
import {
  createRarityPacingState,
  recordBossMilestoneKill,
  recordDropForPity,
} from '../../../src/sim/items/rarityPacing';
import {
  calibrateWeaponClass,
  createWeaponRackState,
  unlockWeaponClass,
} from '../../../src/sim/items/weaponRack';
import { aggregateTelemetryWall, recordExtractionRun } from '../../../src/sim/npc/hubProgression';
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
import { createHubBountiesState, recordBountyProgress } from '../../../src/sim/systems/hubBounties';
import { Inventory } from '../../../src/sim/traits';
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
    setItemLocked(bagItem, true);

    const loadouts = createEmptyLoadouts();
    const savePreset = saveLoadoutPreset(loadouts, 0, inv, {
      name: 'Sector 01 Breach',
      skills: ['arc_surge', 'overclock_pulse', null, 'kinetic_dash'],
    });
    expect(savePreset.ok).toBe(true);

    let weaponRack = createWeaponRackState();
    weaponRack = unlockWeaponClass(weaponRack, 'halberd', 10).state;
    weaponRack = calibrateWeaponClass(weaponRack, 'halberd', 5, { tick: 12 }).state;

    let hubBounties = createHubBountiesState(77, 2, { highestUnlockedWing: 3, selectedDeployWing: 2 });
    const targetKind = hubBounties.bounties[0]?.kind;
    if (targetKind) {
      hubBounties = recordBountyProgress(hubBounties, targetKind, 1).state;
    }

    let telemetryWall = aggregateTelemetryWall({
      clearedWingIds: ['wing_01_intake'],
      raresNeutralized: 4,
      bossDefeated: false,
      fastestExtractionTicks: 4200,
    });
    telemetryWall = recordExtractionRun(telemetryWall, {
      clearedWingId: 'wing_02_conduit',
      raresNeutralizedDelta: 2,
      extractionTicks: 3900,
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
