import { describe, expect, test } from 'vitest';
import {
  canTravelToHub,
  createSectorProgressState,
  getSector1Overview,
  isFinalSectorUnlocked,
  markZoneCleared,
  markZoneInProgress,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  parseSectorProgress,
  parseSectorProgressOrDefault,
  SECTOR1_ZONE_IDS,
  SECTOR1_ZONE_LABELS,
  SectorProgressSchema,
  syncZoneFromSectorClearance,
} from '../../../src/sim/systems/sectorProgress';

describe('Sector 1 zone clearance overview and hub gating', () => {
  test('Scenario: Sector 1 zones start uncleared with bossDefeated false and Outpost II locked', () => {
    const state = createSectorProgressState();

    expect(state.canAccessOutpost2).toBe(false);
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

  test('Scenario: Clearing final Sector 1 zone emits nextHubUnlocked and enables travel to Outpost II', () => {
    let state = createSectorProgressState();

    const first = markZoneCleared(state, 'corroded_noir', { tick: 100 });
    expect(first.nextHubUnlocked).toBeNull();
    expect(first.state.canAccessOutpost2).toBe(false);
    state = first.state;

    const second = markZoneCleared(state, 'cyanotype_vault', { tick: 200 });
    expect(second.nextHubUnlocked).toBeNull();
    expect(second.state.canAccessOutpost2).toBe(false);
    state = second.state;

    const third = markZoneCleared(state, 'subdeck_media', { tick: 360 });
    expect(third.changed).toBe(true);
    expect(third.cleared).toBe(true);
    expect(third.state.canAccessOutpost2).toBe(true);
    expect(third.state.unlockedHubs).toContain('hub_foundry');
    expect(third.nextHubUnlocked).toEqual({
      type: 'nextHubUnlocked',
      hubId: 'hub_foundry',
      triggeredByZoneId: 'subdeck_media',
      tick: 360,
    });
    expect(third.events).toEqual([
      {
        type: 'zoneCleared',
        zoneId: 'subdeck_media',
        bossDefeated: true,
        tick: 360,
      },
      {
        type: 'nextHubUnlocked',
        hubId: 'hub_foundry',
        triggeredByZoneId: 'subdeck_media',
        tick: 360,
      },
    ]);

    const travel = canTravelToHub(third.state, 'hub_foundry');
    expect(travel).toEqual({
      allowed: true,
      hubId: 'hub_foundry',
      remainingZoneIds: [],
      reason: null,
    });

    const overview = getSector1Overview(third.state);
    expect(overview.clearedCount).toBe(3);
    expect(overview.remainingZoneIds).toEqual([]);
    expect(overview.allCleared).toBe(true);
    expect(overview.canAccessOutpost2).toBe(true);
    expect(overview.summaryLabel).toBe('3 / 3 ZONES CLEARED');

    // Re-clearing an already-cleared zone does not duplicate nextHubUnlocked
    const duplicate = markZoneCleared(third.state, 'subdeck_media', { tick: 400 });
    expect(duplicate.changed).toBe(false);
    expect(duplicate.events).toEqual([]);
    expect(duplicate.nextHubUnlocked).toBeNull();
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

    // All three cleared derives Outpost II unlock even if canAccessOutpost2 was omitted
    const allClearedLegacy = SectorProgressSchema.parse({
      zones: {
        corroded_noir: { status: 'cleared', bossDefeated: true },
        subdeck_media: { status: 'cleared', bossDefeated: true },
        cyanotype_vault: { status: 'cleared', bossDefeated: true },
      },
    });
    expect(allClearedLegacy.canAccessOutpost2).toBe(true);
    expect(allClearedLegacy.unlockedHubs).toContain('hub_foundry');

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
