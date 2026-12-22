import { describe, expect, test } from 'vitest';
import {
  AWAITING_EXIT_LORE_PROMPT,
  authorizeKrollTransit,
  authorizeOutpost2Exit,
  canTravelToHub,
  createSectorProgressState,
  getFloorCheckpoint,
  getSector1Overview,
  isFinalSectorUnlocked,
  isZoneUnlocked,
  markZoneCleared,
  markZoneInProgress,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  parseSectorProgress,
  parseSectorProgressOrDefault,
  resetFloorCheckpointOnDeath,
  SECTOR1_ZONE_IDS,
  SECTOR1_ZONE_LABELS,
  SectorProgressSchema,
  saveFloorCheckpoint,
  signOutpostTelemetrySeal,
  syncZoneFromSectorClearance,
} from '../../../src/sim/systems/sectorProgress';

describe('Sector 1 zone clearance overview and hub gating', () => {
  test('Scenario: Sector 1 zones start uncleared with bossDefeated false and Outpost II locked', () => {
    const state = createSectorProgressState();

    expect(state.outpost2GateState).toBe('locked_zones');
    expect(state.krollTransitAuthorized).toBe(false);
    expect(state.telemetrySealSigned).toBe(false);
    expect(state.canAccessOutpost2).toBe(false);
    expect(state.floorCheckpoints).toEqual({});
    expect(state.unlockedHubs).toEqual([OUTPOST_1_HUB_ID]);
    for (const zoneId of SECTOR1_ZONE_IDS) {
      expect(state.zones[zoneId]).toEqual({
        status: 'uncleared',
        bossDefeated: false,
        mapEmptied: false,
      });
    }

    const overview = getSector1Overview(state);
    expect(overview.clearedCount).toBe(0);
    expect(overview.inProgressCount).toBe(0);
    expect(overview.unclearedCount).toBe(3);
    expect(overview.totalCount).toBe(3);
    expect(overview.remainingZoneIds).toEqual(['corroded_noir', 'subdeck_media', 'cyanotype_vault']);
    expect(overview.allCleared).toBe(false);
    expect(overview.outpost2GateState).toBe('locked_zones');
    expect(overview.canAccessOutpost2).toBe(false);
    expect(overview.summaryLabel).toBe('0 / 3 ZONES CLEARED');
  });

  test('Scenario: Zone transitions to in_progress and cleared only upon map emptied and boss defeated', () => {
    const initial = createSectorProgressState();

    const started = markZoneInProgress(initial, 'corroded_noir');
    expect(started.changed).toBe(true);
    expect(started.cleared).toBe(false);
    expect(started.state.zones.corroded_noir.status).toBe('in_progress');
    expect(started.state.zones.corroded_noir.bossDefeated).toBe(false);
    expect(started.events).toEqual([]);
    expect(started.nextHubUnlocked).toBeNull();
    // Input state remains immutable
    expect(initial.zones.corroded_noir.status).toBe('uncleared');

    // Map emptied without defeating the local boss stays in_progress
    const mapOnly = markZoneCleared(started.state, 'corroded_noir', {
      mapEmptied: true,
      bossDefeated: false,
      tick: 90,
    });
    expect(mapOnly.cleared).toBe(false);
    expect(mapOnly.state.zones.corroded_noir).toEqual({
      status: 'in_progress',
      mapEmptied: true,
      bossDefeated: false,
    });
    expect(mapOnly.events).toEqual([]);

    // Defeating the local boss after map emptied completes clearance
    const completed = markZoneCleared(mapOnly.state, 'corroded_noir', {
      bossDefeated: true,
      tick: 150,
    });
    expect(completed.changed).toBe(true);
    expect(completed.cleared).toBe(true);
    expect(completed.state.zones.corroded_noir).toEqual({
      status: 'cleared',
      mapEmptied: true,
      bossDefeated: true,
    });
    expect(completed.events).toEqual([
      {
        type: 'zoneCleared',
        zoneId: 'corroded_noir',
        bossDefeated: true,
        tick: 150,
      },
    ]);
    expect(completed.nextHubUnlocked).toBeNull();

    // Idempotent when already cleared and monotonic against markZoneInProgress
    const repeatClear = markZoneCleared(completed.state, 'corroded_noir', { tick: 200 });
    expect(repeatClear.changed).toBe(false);
    expect(repeatClear.events).toEqual([]);
    const regressAttempt = markZoneInProgress(completed.state, 'corroded_noir');
    expect(regressAttempt.changed).toBe(false);
    expect(regressAttempt.state.zones.corroded_noir.status).toBe('cleared');
  });

  test('syncZoneFromSectorClearance ties zone progress to sectorClearance counts and bossDefeated', () => {
    let state = createSectorProgressState();

    // Partial clearance (remaining hostiles > 0) keeps zone in_progress
    const partial = syncZoneFromSectorClearance(state, {
      zoneId: 'subdeck_media',
      remainingHostiles: 4,
      clearancePct: 60,
      bossDefeated: false,
      tick: 40,
    });
    state = partial.state;
    expect(state.zones.subdeck_media).toEqual({
      status: 'in_progress',
      mapEmptied: false,
      bossDefeated: false,
    });

    // Zero hostiles + boss defeated marks zone cleared
    const done = syncZoneFromSectorClearance(state, {
      zoneId: 'subdeck_media',
      remainingHostiles: 0,
      clearancePct: 100,
      bossDefeated: true,
      tick: 120,
    });
    expect(done.cleared).toBe(true);
    expect(done.state.zones.subdeck_media).toEqual({
      status: 'cleared',
      mapEmptied: true,
      bossDefeated: true,
    });
  });

  test('Scenario: Overview reports accurate labels, counts, and remaining zones', () => {
    const initial = createSectorProgressState();
    const afterOne = markZoneCleared(initial, 'corroded_noir', { tick: 60 }).state;

    const overview = getSector1Overview(afterOne);
    expect(overview.clearedCount).toBe(1);
    expect(overview.inProgressCount).toBe(0);
    expect(overview.unclearedCount).toBe(2);
    expect(overview.totalCount).toBe(3);
    expect(overview.remainingZoneIds).toEqual(['subdeck_media', 'cyanotype_vault']);
    expect(overview.allCleared).toBe(false);
    expect(overview.canAccessOutpost2).toBe(false);
    expect(overview.summaryLabel).toBe('1 / 3 ZONES CLEARED');
    expect(overview.zones).toEqual([
      {
        zoneId: 'corroded_noir',
        label: SECTOR1_ZONE_LABELS.corroded_noir,
        status: 'cleared',
        bossDefeated: true,
        mapEmptied: true,
      },
      {
        zoneId: 'subdeck_media',
        label: SECTOR1_ZONE_LABELS.subdeck_media,
        status: 'uncleared',
        bossDefeated: false,
        mapEmptied: false,
      },
      {
        zoneId: 'cyanotype_vault',
        label: SECTOR1_ZONE_LABELS.cyanotype_vault,
        status: 'uncleared',
        bossDefeated: false,
        mapEmptied: false,
      },
    ]);
  });

  test('Scenario: Travel to Outpost II rejected when any Sector 1 zone remains uncleared or in_progress', () => {
    let state = createSectorProgressState();
    expect(canTravelToHub(state, OUTPOST_1_HUB_ID)).toEqual({
      allowed: true,
      hubId: OUTPOST_1_HUB_ID,
      remainingZoneIds: [],
      reason: null,
    });

    const initialGate = canTravelToHub(state, OUTPOST_2_HUB_ID);
    expect(initialGate.allowed).toBe(false);
    expect(initialGate.hubId).toBe('hub_foundry');
    expect(initialGate.remainingZoneIds).toEqual(['corroded_noir', 'subdeck_media', 'cyanotype_vault']);

    state = markZoneCleared(state, 'corroded_noir').state;
    state = markZoneInProgress(state, 'subdeck_media').state;

    const midGate = canTravelToHub(state, 'hub_foundry');
    expect(midGate.allowed).toBe(false);
    expect(midGate.remainingZoneIds).toEqual(['subdeck_media', 'cyanotype_vault']);
    expect(state.canAccessOutpost2).toBe(false);

    // Later hubs are also blocked while Sector 1 is incomplete
    expect(canTravelToHub(state, 'hub_gallery').allowed).toBe(false);
    expect(canTravelToHub(state, 'unknown_hub').allowed).toBe(false);
  });

  test('Scenario: Clearing 3rd Sector 1 zone enters awaiting_exit_lore; completing Kroll + telemetry seal opens Outpost II', () => {
    let state = createSectorProgressState();

    const first = markZoneCleared(state, 'corroded_noir', { tick: 100 });
    expect(first.nextHubUnlocked).toBeNull();
    expect(first.state.outpost2GateState).toBe('locked_zones');
    expect(first.state.canAccessOutpost2).toBe(false);
    state = first.state;

    const second = markZoneCleared(state, 'subdeck_media', { tick: 200 });
    expect(second.nextHubUnlocked).toBeNull();
    expect(second.state.outpost2GateState).toBe('locked_zones');
    expect(second.state.canAccessOutpost2).toBe(false);
    state = second.state;

    // 3rd zone cleared -> transitions to 'awaiting_exit_lore', keeping Outpost II locked!
    const third = markZoneCleared(state, 'cyanotype_vault', { tick: 360 });
    expect(third.changed).toBe(true);
    expect(third.cleared).toBe(true);
    expect(third.state.outpost2GateState).toBe('awaiting_exit_lore');
    expect(third.state.canAccessOutpost2).toBe(false);
    expect(third.state.unlockedHubs).not.toContain('hub_foundry');
    expect(third.nextHubUnlocked).toBeNull();
    expect(third.events).toEqual([
      {
        type: 'zoneCleared',
        zoneId: 'cyanotype_vault',
        bossDefeated: true,
        tick: 360,
      },
    ]);

    // While awaiting_exit_lore, hub_foundry travel returns AWAITING_EXIT_LORE + diegetic prompt
    const blockedTravel = canTravelToHub(third.state, 'hub_foundry');
    expect(blockedTravel.prompt).toMatch(/Vesper Kroll transit authorization.*Outpost-04 telemetry seal/i);
    expect(blockedTravel).toEqual({
      allowed: false,
      hubId: 'hub_foundry',
      remainingZoneIds: [],
      reason: 'AWAITING_EXIT_LORE',
      prompt: AWAITING_EXIT_LORE_PROMPT,
    });

    const overviewAwaiting = getSector1Overview(third.state);
    expect(overviewAwaiting.clearedCount).toBe(3);
    expect(overviewAwaiting.remainingZoneIds).toEqual([]);
    expect(overviewAwaiting.allCleared).toBe(true);
    expect(overviewAwaiting.outpost2GateState).toBe('awaiting_exit_lore');
    expect(overviewAwaiting.canAccessOutpost2).toBe(false);
    expect(overviewAwaiting.summaryLabel).toBe('3 / 3 ZONES CLEARED');

    // Step 1: Kroll transit authorization alone is not enough
    const afterKroll = authorizeKrollTransit(third.state, { tick: 400 });
    expect(afterKroll.changed).toBe(true);
    expect(afterKroll.authorized).toBe(false);
    expect(afterKroll.outpost2GateState).toBe('awaiting_exit_lore');
    expect(afterKroll.state.krollTransitAuthorized).toBe(true);
    expect(afterKroll.state.telemetrySealSigned).toBe(false);
    expect(afterKroll.state.canAccessOutpost2).toBe(false);
    expect(afterKroll.nextHubUnlocked).toBeNull();
    expect(canTravelToHub(afterKroll.state, 'hub_foundry').allowed).toBe(false);

    // Step 2: Signing the telemetry seal flips to 'authorized_open' and emits nextHubUnlocked
    const afterSeal = signOutpostTelemetrySeal(afterKroll.state, { tick: 420 });
    expect(afterSeal.changed).toBe(true);
    expect(afterSeal.authorized).toBe(true);
    expect(afterSeal.outpost2GateState).toBe('authorized_open');
    expect(afterSeal.state.canAccessOutpost2).toBe(true);
    expect(afterSeal.state.unlockedHubs).toContain('hub_foundry');
    expect(afterSeal.nextHubUnlocked).toEqual({
      type: 'nextHubUnlocked',
      hubId: 'hub_foundry',
      triggeredByZoneId: 'cyanotype_vault',
      tick: 420,
    });
    expect(afterSeal.events).toEqual([
      {
        type: 'nextHubUnlocked',
        hubId: 'hub_foundry',
        triggeredByZoneId: 'cyanotype_vault',
        tick: 420,
      },
    ]);

    const travel = canTravelToHub(afterSeal.state, 'hub_foundry');
    expect(travel).toEqual({
      allowed: true,
      hubId: 'hub_foundry',
      remainingZoneIds: [],
      reason: null,
    });

    const overviewOpen = getSector1Overview(afterSeal.state);
    expect(overviewOpen.outpost2GateState).toBe('authorized_open');
    expect(overviewOpen.canAccessOutpost2).toBe(true);

    // Re-clearing an already-cleared zone or re-signing does not duplicate nextHubUnlocked
    const duplicateClear = markZoneCleared(afterSeal.state, 'cyanotype_vault', { tick: 450 });
    expect(duplicateClear.changed).toBe(false);
    expect(duplicateClear.events).toEqual([]);
    expect(duplicateClear.nextHubUnlocked).toBeNull();

    const duplicateSeal = signOutpostTelemetrySeal(afterSeal.state, { tick: 460 });
    expect(duplicateSeal.changed).toBe(false);
    expect(duplicateSeal.events).toEqual([]);
    expect(duplicateSeal.nextHubUnlocked).toBeNull();
  });

  test('Pre-exit lore gate works in reverse order (seal then Kroll), via authorizeOutpost2Exit, and stays locked before 3/3 zones', () => {
    // Authorizing flags before all 3 zones clear never opens Outpost II
    let early = createSectorProgressState();
    early = authorizeOutpost2Exit(early, { tick: 10 }).state;
    expect(early.krollTransitAuthorized).toBe(true);
    expect(early.telemetrySealSigned).toBe(true);
    expect(early.outpost2GateState).toBe('locked_zones');
    expect(early.canAccessOutpost2).toBe(false);

    // Reverse order: seal first, then Kroll
    let state = createSectorProgressState();
    state = markZoneCleared(state, 'corroded_noir', { tick: 10 }).state;
    state = markZoneCleared(state, 'subdeck_media', { tick: 20 }).state;
    state = markZoneCleared(state, 'cyanotype_vault', { tick: 30 }).state;

    const sealFirst = signOutpostTelemetrySeal(state, { tick: 40 });
    expect(sealFirst.outpost2GateState).toBe('awaiting_exit_lore');
    expect(sealFirst.nextHubUnlocked).toBeNull();

    const krollSecond = authorizeKrollTransit(sealFirst.state, { tick: 50 });
    expect(krollSecond.outpost2GateState).toBe('authorized_open');
    expect(krollSecond.state.canAccessOutpost2).toBe(true);
    expect(krollSecond.nextHubUnlocked?.hubId).toBe('hub_foundry');

    // Single-call authorizeOutpost2Exit helper opens gate when 3/3 cleared
    const combined = authorizeOutpost2Exit(state, { tick: 60 });
    expect(combined.authorized).toBe(true);
    expect(combined.outpost2GateState).toBe('authorized_open');
    expect(combined.nextHubUnlocked?.tick).toBe(60);
  });

  test('Scenario: Sequential Sector 1 zone unlock (A1) enforces corroded_noir -> subdeck_media -> cyanotype_vault', () => {
    let state = createSectorProgressState();

    expect(isZoneUnlocked(state, 'corroded_noir')).toBe(true);
    expect(isZoneUnlocked(state, 'subdeck_media')).toBe(false);
    expect(isZoneUnlocked(state, 'cyanotype_vault')).toBe(false);

    // In-progress corroded_noir does not unlock subdeck_media
    state = markZoneInProgress(state, 'corroded_noir').state;
    expect(isZoneUnlocked(state, 'subdeck_media')).toBe(false);
    expect(isZoneUnlocked(state, 'cyanotype_vault')).toBe(false);

    // Clearing corroded_noir unlocks subdeck_media only
    state = markZoneCleared(state, 'corroded_noir').state;
    expect(isZoneUnlocked(state, 'corroded_noir')).toBe(true);
    expect(isZoneUnlocked(state, 'subdeck_media')).toBe(true);
    expect(isZoneUnlocked(state, 'cyanotype_vault')).toBe(false);

    // Clearing subdeck_media unlocks cyanotype_vault
    state = markZoneCleared(state, 'subdeck_media').state;
    expect(isZoneUnlocked(state, 'cyanotype_vault')).toBe(true);
  });

  test('Scenario: Per-zone floor checkpoints save on extraction and reset to Floor 1 on death (A2)', () => {
    let state = createSectorProgressState();
    expect(getFloorCheckpoint(state, 'corroded_noir')).toBe(1);
    expect(getFloorCheckpoint(state, 'subdeck_media')).toBe(1);
    expect(getFloorCheckpoint(state, 'cyanotype_vault')).toBe(1);

    // Extraction on Floor 3 of subdeck_media saves checkpoint 3
    state = saveFloorCheckpoint(state, 'subdeck_media', 3);
    expect(getFloorCheckpoint(state, 'subdeck_media')).toBe(3);
    expect(state.floorCheckpoints.subdeck_media).toBe(3);

    // Clamps to zone's fixed floor ceiling (3 / 4 / 5)
    state = saveFloorCheckpoint(state, 'corroded_noir', 99);
    expect(getFloorCheckpoint(state, 'corroded_noir')).toBe(3);
    state = saveFloorCheckpoint(state, 'cyanotype_vault', 5);
    expect(getFloorCheckpoint(state, 'cyanotype_vault')).toBe(5);

    // Death in subdeck_media resets only subdeck_media to Floor 1
    state = resetFloorCheckpointOnDeath(state, 'subdeck_media');
    expect(getFloorCheckpoint(state, 'subdeck_media')).toBe(1);
    expect(getFloorCheckpoint(state, 'corroded_noir')).toBe(3);
    expect(getFloorCheckpoint(state, 'cyanotype_vault')).toBe(5);
  });

  test('SectorProgressSchema supports backward-compatible defaults and rejects malformed values', () => {
    // Missing or empty payload hydrates safely
    expect(SectorProgressSchema.parse(undefined)).toEqual(createSectorProgressState());
    expect(SectorProgressSchema.parse({})).toEqual(createSectorProgressState());
    expect(parseSectorProgress(null)).toEqual(createSectorProgressState());

    // Partial legacy zone map hydrates missing zones and reconciles Outpost II lock
    const partial = SectorProgressSchema.parse({
      zones: {
        corroded_noir: { status: 'cleared', bossDefeated: true },
      },
      canAccessOutpost2: true, // tampered or stale flag cannot bypass incomplete zones
    });
    expect(partial.zones.corroded_noir).toEqual({
      status: 'cleared',
      bossDefeated: true,
      mapEmptied: true,
    });
    expect(partial.zones.subdeck_media).toEqual({
      status: 'uncleared',
      bossDefeated: false,
      mapEmptied: false,
    });
    expect(partial.canAccessOutpost2).toBe(false);
    expect(partial.unlockedHubs).toEqual(['projection_sanctuary']);

    // All three cleared without pre-exit lore flags enters awaiting_exit_lore
    const allClearedAwaiting = SectorProgressSchema.parse({
      zones: {
        corroded_noir: { status: 'cleared', bossDefeated: true },
        subdeck_media: { status: 'cleared', bossDefeated: true },
        cyanotype_vault: { status: 'cleared', bossDefeated: true },
      },
    });
    expect(allClearedAwaiting.outpost2GateState).toBe('awaiting_exit_lore');
    expect(allClearedAwaiting.canAccessOutpost2).toBe(false);

    // Legacy pre-gate save with canAccessOutpost2: true migrates safely to authorized_open
    const allClearedLegacy = SectorProgressSchema.parse({
      zones: {
        corroded_noir: { status: 'cleared', bossDefeated: true },
        subdeck_media: { status: 'cleared', bossDefeated: true },
        cyanotype_vault: { status: 'cleared', bossDefeated: true },
      },
      canAccessOutpost2: true,
      floorCheckpoints: {
        subdeck_media: 3,
      },
    });
    expect(allClearedLegacy.outpost2GateState).toBe('authorized_open');
    expect(allClearedLegacy.krollTransitAuthorized).toBe(true);
    expect(allClearedLegacy.telemetrySealSigned).toBe(true);
    expect(allClearedLegacy.canAccessOutpost2).toBe(true);
    expect(allClearedLegacy.unlockedHubs).toContain('hub_foundry');
    expect(allClearedLegacy.floorCheckpoints).toEqual({ subdeck_media: 3 });

    // Invalid payloads are rejected by parseSectorProgress and safely defaulted by parseSectorProgressOrDefault
    const badInput = { zones: { corroded_noir: { status: 'unknown_state' } } };
    expect(parseSectorProgress(badInput)).toBeNull();
    expect(parseSectorProgressOrDefault(badInput)).toEqual(createSectorProgressState());
  });

  test('Scenario: isFinalSectorUnlocked remains false until all required sectors are completed', () => {
    const required = ['sector_1', 'sector_2', 'sector_3', 'sector_4', 'sector_5'];

    expect(isFinalSectorUnlocked([], required)).toBe(false);
    expect(isFinalSectorUnlocked(['sector_1', 'sector_2'], required)).toBe(false);
    expect(isFinalSectorUnlocked(new Set(['sector_1', 'sector_2', 'sector_3', 'sector_4']), required)).toBe(
      false,
    );
    expect(isFinalSectorUnlocked(['sector_1', 'sector_2', 'sector_3', 'sector_4', 'extra'], required)).toBe(
      false,
    );

    // True only when all required sectors are present (regardless of order or extra entries)
    expect(
      isFinalSectorUnlocked(['sector_5', 'sector_3', 'sector_1', 'sector_4', 'sector_2'], required),
    ).toBe(true);
    expect(
      isFinalSectorUnlocked(
        new Set(['sector_1', 'sector_2', 'sector_3', 'sector_4', 'sector_5', 'bonus']),
        new Set(required),
      ),
    ).toBe(true);

    // Empty required set stays safely locked
    expect(isFinalSectorUnlocked(['sector_1'], [])).toBe(false);
  });
});
