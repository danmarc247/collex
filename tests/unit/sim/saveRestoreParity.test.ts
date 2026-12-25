import { createWorld, type World } from 'koota';
import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { createEmptyLoadouts, saveLoadoutPreset } from '../../../src/sim/economy/loadouts';
import {
  createOutpostServicesState,
  unlockOutpostsForSector,
} from '../../../src/sim/economy/outpostServices';
import { createEmptyStash, depositToStash } from '../../../src/sim/economy/stash';
import { generateItem } from '../../../src/sim/items';
import {
  createRarityPacingState,
  recordBossMilestoneKill,
  recordDropForPity,
} from '../../../src/sim/items/rarityPacing';
import { createWeaponRackState } from '../../../src/sim/items/weaponRack';
import { aggregateTelemetryWall } from '../../../src/sim/npc/hubProgression';
import {
  applySave,
  applySector1Save,
  createDefaultSectorProgressSave,
  type ExtendedSaveData,
  parseSave,
  resolveSaveDefaults,
  restoreSave,
  type SavedItem,
  toSave,
} from '../../../src/sim/save';
import {
  DEFAULT_CHASSIS_PROFILE_ID,
  ensureSector1State,
  getActiveChassisProfile,
  getSector1Progress,
  isPostFinaleFreeroam,
  offeredResume,
  sector1RecordToSave,
  serializeSkillLoadout,
} from '../../../src/sim/systems';
import { getPrologueState, getSector2Progress, getSector3Progress } from '../../../src/sim/systems/flow';
import { createOutpost2HubState, upgradeOutpost2RestockTier } from '../../../src/sim/systems/foundry/outpost';
import { createHubBountiesState, recordBountyProgress } from '../../../src/sim/systems/hubBounties';
import { createPrologueState } from '../../../src/sim/systems/prologueOnboarding';
import { createSector2ProgressState, markSector2ZoneCleared } from '../../../src/sim/systems/sector2Progress';
import {
  authorizeOutpost3ForSector3,
  createSector3ProgressState,
} from '../../../src/sim/systems/sector3Progress';
import type { Sim } from '../../../src/sim/world/sim';
import { Inventory, Run } from '../../../src/sim/world/traits';

const liveSims: Sim[] = [];
const liveWorlds: World[] = [];

function makeSim(opts: Parameters<typeof createSim>[0]): SimInternal {
  const sim = createSim(opts) as SimInternal;
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  for (const sim of liveSims.splice(0)) destroySim(sim);
  for (const world of liveWorlds.splice(0)) world.destroy();
});

function buildRichSaveFixture(seed = 77): ExtendedSaveData {
  const source = makeSim({ seed, scene: 'hub' });
  const run = source.world.get(Run);
  const inv = source.world.get(Inventory);
  if (!run || !inv) throw new Error('missing core world traits');
  source.world.set(Run, { ...run, level: 8, xp: 40, kills: 15, sectorsCleared: 1, outpost: 1 });

  const stashItem = generateItem(source.rng.loot, inv, { tier: 2, level: 4, kind: 'boots' }) as SavedItem;
  stashItem.grantedSkills = ['kinetic_dash'];
  inv.items.push(stashItem);

  const stash = createEmptyStash();
  const dep = depositToStash(inv, stash, stashItem.id, { tab: 1, slot: 4 });
  expect(dep.ok).toBe(true);
  stash.activeTab = 2;

  const loadouts = createEmptyLoadouts();
  expect(
    saveLoadoutPreset(loadouts, 0, inv, {
      name: 'Parity Breach',
      skills: ['arc_discharge', null, null, 'hydraulic_surge'],
    }).ok,
  ).toBe(true);

  const weaponRack = createWeaponRackState({
    unlocked: { halberd: true, shotgun: true },
    calibration: { halberd: 7, shotgun: 3 },
  });

  let hubBounties = createHubBountiesState(seed, 2, {
    level: 8,
    highestUnlockedWing: 3,
    selectedDeployWing: 2,
  });
  const firstKind = hubBounties.bounties[0]?.kind;
  if (firstKind) {
    hubBounties = recordBountyProgress(hubBounties, firstKind, 1).state;
  }

  let rarityPacing = createRarityPacingState();
  rarityPacing = recordBossMilestoneKill(rarityPacing, 'inst1_capstone', 8).state;
  rarityPacing = { ...rarityPacing, pity: recordDropForPity(rarityPacing.pity, 2, 3, true).pity };

  const telemetryWall = {
    ...aggregateTelemetryWall({
      clearedZoneIds: ['corroded_noir'],
      raresNeutralized: 6,
      bossDefeated: false,
      fastestExtractionTicks: 3900,
    }),
    runTicks: { subdeck_media: 420 },
  };

  const sectorProgress = {
    clearedZones: ['corroded_noir'],
    floorCheckpoints: { corroded_noir: 3, subdeck_media: 2 },
    outpost2GateState: 'locked_zones' as const,
    krollTransitAuthorized: false,
    telemetrySealSigned: false,
  };

  const s2Cleared = markSector2ZoneCleared(createSector2ProgressState(), 'sodium_lightbox', {
    mapEmptied: true,
    bossDefeated: true,
    tick: 100,
  }).state;
  const sector2Progress = {
    ...s2Cleared,
    floorCheckpoints: { ferrofluid_forge: 2 },
  };

  const sector3Progress = {
    ...authorizeOutpost3ForSector3(createSector3ProgressState()),
    floorCheckpoints: { bloom_gallery: 2 },
  };

  const outpostServices = createOutpostServicesState(seed, 1);
  unlockOutpostsForSector(outpostServices, 2);

  const outpost2Hub = createOutpost2HubState();
  expect(upgradeOutpost2RestockTier(outpost2Hub, 10_000).ok).toBe(true);

  const raw = toSave(source, {
    stash,
    loadouts,
    weaponRack,
    hubBounties,
    telemetryWall,
    rarityPacing,
    sectorProgress,
    sector2Progress,
    sector3Progress,
    sectorProgressById: {
      archive: { floors: [1, 2] },
    },
    sectorTransientStateById: {
      archive: { door: 'open' },
    },
    seenBeatIds: ['beat_a', 'beat_b', 'beat_a'],
    unlockedLoreIds: ['log_01', 'log_02', 'log_01'],
    chassisProfile: 'arc_technician',
    skillLoadout: ['arc_discharge', null, null, 'hydraulic_surge'],
    finaleBossDefeated: true,
    outpostServices,
    outpost2Hub,
    prologue: createPrologueState({ skipPrologue: true }),
  });

  return {
    ...raw,
    // Keep duplicate IDs explicitly on the fixture so restore paths must dedupe them.
    seenBeatIds: ['beat_a', 'beat_b', 'beat_a'],
    unlockedLoreIds: ['log_01', 'log_02', 'log_01'],
    paidEnemies: { subdeck_media: { '1': [0, 2] } },
    zoneRuns: { subdeck_media: { seed: 91, finished: 1, opened: { '1': [3] } } },
    resume: { zoneId: 'subdeck_media', floor: 2 },
  };
}

describe('canonical restoreSave pipeline parity (createSim vs applySave vs resolveSaveDefaults)', () => {
  test('createSim({ save }) and applySave(sim, save) produce full parity across every extension field', () => {
    const save = buildRichSaveFixture(77);

    const created = makeSim({ seed: 77, scene: 'hub', save });

    const appliedTarget = makeSim({ seed: 77, scene: 'hub' });
    // Match core Run/Inventory traits so level-capped hubBounties & skill eligibility compare apples-to-apples.
    appliedTarget.world.set(Inventory, structuredClone(save.inventory));
    const targetRun = appliedTarget.world.get(Run);
    if (!targetRun) throw new Error('missing Run');
    appliedTarget.world.set(Run, { ...targetRun, ...save.run });

    const applied = applySave(appliedTarget, save);

    // Hub storage & pacing
    expect(appliedTarget.stash).toEqual(created.stash);
    expect(appliedTarget.loadouts).toEqual(created.loadouts);
    expect(appliedTarget.weaponRack).toEqual(created.weaponRack);
    expect(appliedTarget.weaponRack?.unlocked.halberd).toBe(true);
    expect(appliedTarget.weaponRack?.calibration.halberd).toBe(7);
    expect(appliedTarget.hubBounties).toEqual(created.hubBounties);
    expect(appliedTarget.rarityPacing).toEqual(created.rarityPacing);

    // Sector 1 record / telemetryWall
    expect(sector1RecordToSave(appliedTarget)).toEqual(sector1RecordToSave(created));
    expect(sector1RecordToSave(appliedTarget)?.raresNeutralized).toBe(6);
    expect(sector1RecordToSave(appliedTarget)?.fastestExtractionTicks).toBe(3900);
    expect(sector1RecordToSave(appliedTarget)?.runTicks).toEqual({ subdeck_media: 420 });

    // Sector 1 lore & seen beats (deduped in first-seen order)
    expect(ensureSector1State(created).unlockedLoreIds).toEqual(['log_01', 'log_02']);
    expect(ensureSector1State(appliedTarget).unlockedLoreIds).toEqual(['log_01', 'log_02']);
    expect(ensureSector1State(created).seenBeatIds).toEqual(['beat_a', 'beat_b']);
    expect(ensureSector1State(appliedTarget).seenBeatIds).toEqual(['beat_a', 'beat_b']);

    // Sector I-III progression & unknown sectors
    expect(getSector1Progress(appliedTarget)).toEqual(getSector1Progress(created));
    expect(applied.sector1Progress).toEqual(getSector1Progress(created));
    expect(getSector2Progress(appliedTarget)).toEqual(getSector2Progress(created));
    expect(applied.sector2Progress).toEqual(getSector2Progress(created));
    expect(getSector3Progress(appliedTarget)).toEqual(getSector3Progress(created));
    expect(applied.sector3Progress).toEqual(getSector3Progress(created));

    // Finale, prologue, outpost services, outpost2Hub
    expect(applied.finaleBossDefeated).toBe(true);
    expect(isPostFinaleFreeroam(appliedTarget)).toBe(true);
    expect(isPostFinaleFreeroam(created)).toBe(true);
    expect(getPrologueState(appliedTarget)).toEqual(getPrologueState(created));
    expect(appliedTarget.outpostServices).toEqual(created.outpostServices);
    expect(appliedTarget.act2Hazards?.hub).toEqual(created.act2Hazards?.hub);
    expect(appliedTarget.act2Hazards?.hub.restockTier).toBe(2);

    // Chassis profile, skill loadout, zone runs, paid enemies, resume
    expect(getActiveChassisProfile(appliedTarget)).toBe('arc_technician');
    expect(getActiveChassisProfile(appliedTarget)).toBe(getActiveChassisProfile(created));
    expect(serializeSkillLoadout(appliedTarget)).toEqual(serializeSkillLoadout(created));
    expect(applied.skillLoadout).toEqual(['arc_discharge', null, null, 'hydraulic_surge']);
    expect(offeredResume(appliedTarget)).toEqual({ zoneId: 'subdeck_media', floor: 2 });
    expect(offeredResume(appliedTarget)).toEqual(offeredResume(created));

    // Serialized saves match across both restore paths (including unknown sector archive & paidEnemies/zoneRuns)
    const createdWire = toSave(created, {});
    const appliedWire = toSave(appliedTarget, {});
    expect(appliedWire.stash).toEqual(createdWire.stash);
    expect(appliedWire.loadouts).toEqual(createdWire.loadouts);
    expect(appliedWire.weaponRack).toEqual(createdWire.weaponRack);
    expect(appliedWire.hubBounties).toEqual(createdWire.hubBounties);
    expect(appliedWire.rarityPacing).toEqual(createdWire.rarityPacing);
    expect(appliedWire.telemetryWall).toEqual(createdWire.telemetryWall);
    expect(appliedWire.unlockedLoreIds).toEqual(['log_01', 'log_02']);
    expect(appliedWire.seenBeatIds).toEqual(['beat_a', 'beat_b']);
    expect(appliedWire.sectorProgressById?.archive).toEqual({ floors: [1, 2] });
    expect(appliedWire.sectorTransientStateById?.archive).toEqual({ door: 'open' });
    expect(appliedWire.paidEnemies).toEqual(createdWire.paidEnemies);
    expect(appliedWire.zoneRuns).toEqual(createdWire.zoneRuns);
  });

  test('applySector1Save restores and deduplicates unlockedLoreIds and seenBeatIds even on a brand-new world without prior bridge registration', () => {
    const base = toSave(makeSim({ seed: 19, scene: 'hub' }));
    const saveWithLore: ExtendedSaveData = {
      ...base,
      sectorProgress: {
        ...createDefaultSectorProgressSave(),
        clearedZones: ['corroded_noir'],
      },
      unlockedLoreIds: ['log-sector-01', 'log-sector-02', 'log-sector-01'],
      seenBeatIds: ['beat-1', 'beat-2', 'beat-1'],
    };

    // Bare world has no liveSector1Restorers registered yet; applySector1Save must initialize Sector 1 state instead of dropping lore/beats.
    const freshWorld = createWorld();
    liveWorlds.push(freshWorld);
    const bareSim = { world: freshWorld } as unknown as Sim;

    const restoredProgress = applySector1Save(bareSim, saveWithLore);
    expect(restoredProgress.zones.corroded_noir.status).toBe('cleared');

    const s1 = ensureSector1State(bareSim);
    expect(s1.progress.zones.corroded_noir.status).toBe('cleared');
    expect(s1.unlockedLoreIds).toEqual(['log-sector-01', 'log-sector-02']);
    expect(s1.seenBeatIds).toEqual(['beat-1', 'beat-2']);
  });

  test('map-only saves (sectorProgressById.sector2/sector3/sector5.finaleBossDefeated and sectorTransientStateById.sector2.outpost2Hub) restore identically across createSim, applySave, and resolveSaveDefaults', () => {
    const base = toSave(makeSim({ seed: 31, scene: 'hub' }));
    const s2Progress = {
      ...markSector2ZoneCleared(createSector2ProgressState(), 'sodium_lightbox', {
        mapEmptied: true,
        bossDefeated: true,
        tick: 120,
      }).state,
      floorCheckpoints: { ferrofluid_forge: 3 },
    };
    const s3Progress = {
      ...authorizeOutpost3ForSector3(createSector3ProgressState()),
      floorCheckpoints: { bloom_gallery: 2 },
    };
    const hub2 = createOutpost2HubState();
    expect(upgradeOutpost2RestockTier(hub2, 10_000).ok).toBe(true);

    const mapOnlySave: ExtendedSaveData = {
      v: base.v,
      seed: base.seed,
      inventory: base.inventory,
      run: base.run,
      sectorProgressById: {
        sector2: s2Progress as unknown as Record<string, unknown>,
        sector3: s3Progress as unknown as Record<string, unknown>,
        sector5: { finaleBossDefeated: true },
      },
      sectorTransientStateById: {
        sector2: { outpost2Hub: hub2 },
      },
    };

    const parsed = parseSave(JSON.parse(JSON.stringify(mapOnlySave)));
    expect(parsed).not.toBeNull();
    if (!parsed) return;

    const resolved = resolveSaveDefaults(parsed);
    expect(resolved.sector2Progress.zones.sodium_lightbox.status).toBe('cleared');
    expect(resolved.sector2Progress.floorCheckpoints.ferrofluid_forge).toBe(3);
    expect(resolved.sector3Progress.outpost3Authorized).toBe(true);
    expect(resolved.sector3Progress.floorCheckpoints.bloom_gallery).toBe(2);
    expect(resolved.finaleBossDefeated).toBe(true);
    expect(resolved.outpost2Hub.restockTier).toBe(2);

    const created = makeSim({ seed: 31, scene: 'hub', save: parsed });
    const target = makeSim({ seed: 31, scene: 'hub' });
    const applied = applySave(target, parsed);

    expect(getSector2Progress(created).zones.sodium_lightbox.status).toBe('cleared');
    expect(getSector2Progress(created).floorCheckpoints.ferrofluid_forge).toBe(3);
    expect(getSector2Progress(target)).toEqual(getSector2Progress(created));
    expect(applied.sector2Progress).toEqual(getSector2Progress(created));

    expect(getSector3Progress(created).outpost3Authorized).toBe(true);
    expect(getSector3Progress(created).floorCheckpoints.bloom_gallery).toBe(2);
    expect(getSector3Progress(target)).toEqual(getSector3Progress(created));
    expect(applied.sector3Progress).toEqual(getSector3Progress(created));

    expect(isPostFinaleFreeroam(created)).toBe(true);
    expect(isPostFinaleFreeroam(target)).toBe(true);
    expect(applied.finaleBossDefeated).toBe(true);

    expect(created.act2Hazards?.hub.restockTier).toBe(2);
    expect(target.act2Hazards?.hub.restockTier).toBe(2);

    // Explicit `finaleBossDefeated: false` must NOT overwrite `sector5.finaleBossDefeated: true`.
    const explicitFalseTopLevel: ExtendedSaveData = {
      ...parsed,
      finaleBossDefeated: false,
    };
    const createdExplicitFalse = makeSim({ seed: 31, scene: 'hub', save: explicitFalseTopLevel });
    const targetExplicitFalse = makeSim({ seed: 31, scene: 'hub' });
    const appliedExplicitFalse = applySave(targetExplicitFalse, explicitFalseTopLevel);
    expect(isPostFinaleFreeroam(createdExplicitFalse)).toBe(true);
    expect(isPostFinaleFreeroam(targetExplicitFalse)).toBe(true);
    expect(appliedExplicitFalse.finaleBossDefeated).toBe(true);
    expect(resolveSaveDefaults(explicitFalseTopLevel).finaleBossDefeated).toBe(true);

    // `wet_room_finale.bossDefeated: true` inside `sectorProgressById.sector5` also sets `finaleBossDefeated: true`.
    const wetRoomDefeatedSave: ExtendedSaveData = {
      ...parsed,
      sectorProgressById: {
        ...parsed.sectorProgressById,
        sector5: {
          zones: {
            wet_room_finale: { status: 'cleared', bossDefeated: true, mapEmptied: true },
          },
        },
      },
    };
    const createdWetRoom = makeSim({ seed: 31, scene: 'hub', save: wetRoomDefeatedSave });
    const targetWetRoom = makeSim({ seed: 31, scene: 'hub' });
    const appliedWetRoom = applySave(targetWetRoom, wetRoomDefeatedSave);
    expect(isPostFinaleFreeroam(createdWetRoom)).toBe(true);
    expect(isPostFinaleFreeroam(targetWetRoom)).toBe(true);
    expect(appliedWetRoom.finaleBossDefeated).toBe(true);
    expect(resolveSaveDefaults(wetRoomDefeatedSave).finaleBossDefeated).toBe(true);
  });

  test('named legacy fields win over stale sectorProgressById and sectorTransientStateById duplicates across all paths', () => {
    const base = toSave(makeSim({ seed: 51, scene: 'hub' }));
    const s2Named = markSector2ZoneCleared(createSector2ProgressState(), 'sodium_lightbox', {
      mapEmptied: true,
      bossDefeated: true,
      tick: 50,
    }).state;
    const s2Stale = createSector2ProgressState();

    const s3Named = authorizeOutpost3ForSector3(createSector3ProgressState());
    const s3Stale = createSector3ProgressState();

    const hubNamed = createOutpost2HubState();
    expect(upgradeOutpost2RestockTier(hubNamed, 10_000).ok).toBe(true);
    const hubStale = createOutpost2HubState();

    const conflicted: ExtendedSaveData = {
      ...base,
      sector2Progress: s2Named,
      sector3Progress: s3Named,
      outpost2Hub: hubNamed,
      sectorProgressById: {
        sector2: s2Stale as unknown as Record<string, unknown>,
        sector3: s3Stale as unknown as Record<string, unknown>,
      },
      sectorTransientStateById: {
        sector2: { outpost2Hub: hubStale },
      },
    };

    const resolved = resolveSaveDefaults(conflicted);
    expect(resolved.sector2Progress.zones.sodium_lightbox.status).toBe('cleared');
    expect(
      (resolved.sectorProgressById.sector2 as { zones?: { sodium_lightbox?: { status?: string } } })?.zones
        ?.sodium_lightbox?.status,
    ).toBe('cleared');
    expect(resolved.sector3Progress.outpost3Authorized).toBe(true);
    expect(resolved.outpost2Hub.restockTier).toBe(2);

    const created = makeSim({ seed: 51, scene: 'hub', save: conflicted });
    const target = makeSim({ seed: 51, scene: 'hub' });
    const applied = applySave(target, conflicted);

    expect(getSector2Progress(created).zones.sodium_lightbox.status).toBe('cleared');
    expect(getSector2Progress(target).zones.sodium_lightbox.status).toBe('cleared');
    expect(applied.sector2Progress.zones.sodium_lightbox.status).toBe('cleared');
    expect(getSector3Progress(created).outpost3Authorized).toBe(true);
    expect(getSector3Progress(target).outpost3Authorized).toBe(true);
    expect(created.act2Hazards?.hub.restockTier).toBe(2);
    expect(target.act2Hazards?.hub.restockTier).toBe(2);
  });

  test('sim.weaponRack stays undefined when save.weaponRack is absent on both createSim and applySave', () => {
    const rich = buildRichSaveFixture(61);
    const { weaponRack: _dropped, ...withoutRack } = rich;

    const created = makeSim({ seed: 61, scene: 'hub', save: withoutRack });
    expect(created.weaponRack).toBeUndefined();
    expect(Object.hasOwn(toSave(created), 'weaponRack')).toBe(false);

    // Applying a save without weaponRack onto a sim that previously had one resets it to undefined.
    const previouslyPopulated = makeSim({ seed: 61, scene: 'hub', save: rich });
    expect(previouslyPopulated.weaponRack).toBeDefined();
    applySave(previouslyPopulated, withoutRack);
    expect(previouslyPopulated.weaponRack).toBeUndefined();
    expect(Object.hasOwn(toSave(previouslyPopulated), 'weaponRack')).toBe(false);
  });

  test('applySave(sim, null) cleanly resets all extension and unknown-sector state without wiping runtime Run.{scene,depth,flow}', () => {
    const rich = buildRichSaveFixture(83);
    const sim = makeSim({ seed: 83, scene: 'hub', save: rich });
    if (sim.act2Hazards) {
      sim.act2Hazards.thermalMeter = 55;
      sim.act2Hazards.overheated = true;
    }

    // Mutate runtime Run.{scene,depth,flow} to prove applySave(sim, null) leaves live runtime flow intact.
    const beforeRun = sim.world.get(Run);
    if (!beforeRun) throw new Error('missing Run');
    sim.world.set(Run, { ...beforeRun, scene: 'tenement', depth: 2, flow: 'playing' });

    const reset = applySave(sim, null);

    // Runtime Run.{scene,depth,flow} preserved
    const afterRun = sim.world.get(Run);
    expect(afterRun?.scene).toBe('tenement');
    expect(afterRun?.depth).toBe(2);
    expect(afterRun?.flow).toBe('playing');

    // Finale, chassis, prologue, skills reset
    expect(reset.finaleBossDefeated).toBe(false);
    expect(isPostFinaleFreeroam(sim)).toBe(false);
    expect(getActiveChassisProfile(sim)).toBe(DEFAULT_CHASSIS_PROFILE_ID);
    expect(reset.prologue).toEqual(createPrologueState({ skipPrologue: true }));
    expect(getPrologueState(sim)).toEqual(createPrologueState({ skipPrologue: true }));

    // Hub storage, weaponRack, rarityPacing, telemetryWall reset
    expect(sim.stash).toEqual(createEmptyStash());
    expect(sim.loadouts).toEqual(createEmptyLoadouts());
    expect(sim.weaponRack).toBeUndefined();
    expect(sim.rarityPacing).toBeUndefined();
    expect(sector1RecordToSave(sim)).toBeUndefined();

    // Sector I-III progress, lore/beats, transient hub, unknown sectors, zone runs/resume reset
    expect(getSector1Progress(sim).zones.corroded_noir.status).toBe('uncleared');
    expect(ensureSector1State(sim).unlockedLoreIds).toEqual([]);
    expect(ensureSector1State(sim).seenBeatIds).toEqual([]);
    expect(getSector2Progress(sim)).toEqual(createSector2ProgressState());
    expect(getSector3Progress(sim)).toEqual(createSector3ProgressState());
    expect(sim.act2Hazards?.hub.restockTier).toBe(1);
    expect(sim.act2Hazards?.thermalMeter).toBe(0);
    expect(sim.act2Hazards?.overheated).toBe(false);
    expect(offeredResume(sim)).toBeUndefined();

    const wireAfterReset = toSave(sim, {});
    expect(wireAfterReset.finaleBossDefeated).toBeUndefined();
    expect(wireAfterReset.weaponRack).toBeUndefined();
    expect(wireAfterReset.rarityPacing).toBeUndefined();
    expect(wireAfterReset.telemetryWall).toBeUndefined();
    expect(wireAfterReset.paidEnemies).toBeUndefined();
    expect(wireAfterReset.zoneRuns).toBeUndefined();
    expect(wireAfterReset.resume).toBeUndefined();
    expect(wireAfterReset.unlockedLoreIds).toBeUndefined();
    expect(wireAfterReset.seenBeatIds).toBeUndefined();
    expect(wireAfterReset.sectorProgressById?.archive).toBeUndefined();
    expect(wireAfterReset.sectorTransientStateById?.archive).toBeUndefined();
  });

  test('restoreSave repairLegacyPrologue option distinguishes createSim repair from applySave preservation', () => {
    const base = toSave(makeSim({ seed: 97, scene: 'hub' }));
    const stuckPrologue = {
      ...createPrologueState({ skipPrologue: false }),
      step: 'combat' as const,
      prologueCompleted: false,
    };
    const legacyStuckSave: ExtendedSaveData = {
      ...base,
      run: { ...base.run, level: 3, sectorsCleared: 1 },
      prologue: stuckPrologue,
    };

    const created = makeSim({ seed: 97, scene: 'hub', save: legacyStuckSave });
    expect(getPrologueState(created)).toMatchObject({
      prologueCompleted: true,
      firstHubBriefingComplete: false,
    });

    const repairedTarget = makeSim({ seed: 97, scene: 'hub' });
    const repairedRun = repairedTarget.world.get(Run);
    if (!repairedRun) throw new Error('missing Run');
    repairedTarget.world.set(Run, { ...repairedRun, level: 3, sectorsCleared: 1 });
    const repaired = restoreSave(repairedTarget, legacyStuckSave, { repairLegacyPrologue: true });
    expect(repaired.prologue).toEqual(getPrologueState(created));

    const preservedTarget = makeSim({ seed: 97, scene: 'hub' });
    const preserved = applySave(preservedTarget, legacyStuckSave);
    expect(preserved.prologue.step).toBe('combat');
    expect(preserved.prologue.prologueCompleted).toBe(false);
    expect(getPrologueState(preservedTarget).step).toBe('combat');
  });

  test('outpostServices fallback unlock and post-resume floor checkpoints stay aligned between createSim and applySave', () => {
    const base = toSave(makeSim({ seed: 109, scene: 'hub' }));
    const authorizedLegacySave: ExtendedSaveData = {
      v: base.v,
      seed: base.seed,
      inventory: base.inventory,
      run: base.run,
      sectorProgress: {
        clearedZones: ['corroded_noir', 'subdeck_media', 'cyanotype_vault'],
        floorCheckpoints: { subdeck_media: 1 },
        outpost2GateState: 'authorized_open',
        krollTransitAuthorized: true,
        telemetrySealSigned: true,
      },
      resume: { zoneId: 'subdeck_media', floor: 3 },
    };

    const created = makeSim({ seed: 109, scene: 'hub', save: authorizedLegacySave });
    const target = makeSim({ seed: 109, scene: 'hub' });
    const applied = applySave(target, authorizedLegacySave);

    // Fallback unlock opens hub_foundry when outpostServices is absent and Outpost II gate is authorized
    expect(created.outpostServices?.hubs.hub_foundry.unlocked).toBe(true);
    expect(target.outpostServices?.hubs.hub_foundry.unlocked).toBe(true);

    // Resume point updates the floor checkpoint after sector progress restoration and is reflected in applySave's return value
    expect(getSector1Progress(created).floorCheckpoints.subdeck_media).toBe(3);
    expect(getSector1Progress(target).floorCheckpoints.subdeck_media).toBe(3);
    expect(applied.sector1Progress.floorCheckpoints.subdeck_media).toBe(3);
  });
});
