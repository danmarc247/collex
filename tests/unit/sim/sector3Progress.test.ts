import { describe, expect, test } from 'vitest';
import {
  authorizeGalleryTransit,
  authorizeOutpost3ForSector3,
  authorizeOutpost4Exit,
  canTravelFromSector3ToHub,
  completeSector3PreExitBriefing,
  createSector3ProgressState,
  getSector3FloorCheckpoint,
  getSector3Overview,
  getSector3ZoneConfig,
  getSector3ZoneFloorCount,
  isSector3ZoneUnlocked,
  markSector3ZoneCleared,
  markSector3ZoneInProgress,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  OUTPOST_3_HUB_ID,
  OUTPOST_4_HUB_ID,
  OUTPOST4_AWAITING_EXIT_LORE_PROMPT,
  parseSector3Progress,
  parseSector3ProgressOrDefault,
  resetSector3FloorCheckpointOnDeath,
  resolveSector3BossLevel,
  resolveSector3ZoneLevel,
  SECTOR3_CODE,
  SECTOR3_FIXED_ZONE_LEVELS,
  SECTOR3_ID,
  SECTOR3_NAME,
  SECTOR3_ZONE_CONFIGS,
  SECTOR3_ZONE_IDS,
  SECTOR3_ZONE_LABELS,
  SECTOR3_ZONE_MAX_FLOORS,
  Sector3ProgressSchema,
  saveSector3FloorCheckpoint,
  serializeSector3Progress,
  signGalleryTelemetrySeal,
  syncSector3ZoneFromSectorClearance,
} from '../../../src/sim/systems/sector3Progress';

describe('Sector 3 progression, canonical levels, checkpoints, Outpost IV gate, and JSON round-trip', () => {
  test('Sector 3 zones start uncleared with canonical configs, Outpost III unauthorized, and Outpost IV locked', () => {
    const state = createSector3ProgressState();

    expect(SECTOR3_ID).toBe(3);
    expect(SECTOR3_CODE).toBe('III');
    expect(SECTOR3_NAME).toBe('SECTOR III — GALLERY & OPTIC');
    expect(state.outpost3Authorized).toBe(false);
    expect(state.outpost4GateState).toBe('locked_zones');
    expect(state.galleryTransitAuthorized).toBe(false);
    expect(state.galleryTelemetrySealSigned).toBe(false);
    expect(state.canAccessOutpost4).toBe(false);
    expect(state.floorCheckpoints).toEqual({});
    expect(state.unlockedHubs).toEqual([OUTPOST_1_HUB_ID, OUTPOST_2_HUB_ID]);
    expect(SECTOR3_ZONE_IDS).toEqual(['bloom_gallery', 'triptych_monolith', 'polarized_prism']);

    for (const zoneId of SECTOR3_ZONE_IDS) {
      expect(state.zones[zoneId]).toEqual({
        status: 'uncleared',
        bossDefeated: false,
        mapEmptied: false,
      });
    }

    const overview = getSector3Overview(state);
    expect(overview.clearedCount).toBe(0);
    expect(overview.inProgressCount).toBe(0);
    expect(overview.unclearedCount).toBe(3);
    expect(overview.totalCount).toBe(3);
    expect(overview.remainingZoneIds).toEqual(['bloom_gallery', 'triptych_monolith', 'polarized_prism']);
    expect(overview.allCleared).toBe(false);
    expect(overview.outpost3Authorized).toBe(false);
    expect(overview.outpost4GateState).toBe('locked_zones');
    expect(overview.canAccessOutpost4).toBe(false);
    expect(overview.summaryLabel).toBe('0 / 3 ZONES CLEARED');
  });

  test('Canonical fixed Zone levels (13 / 15 / 17), +3 bosses (16 / 18 / 20), and fixed 3 / 4 / 5 floors', () => {
    expect(SECTOR3_ZONE_MAX_FLOORS).toEqual({
      bloom_gallery: 3,
      triptych_monolith: 4,
      polarized_prism: 5,
    });
    expect(SECTOR3_FIXED_ZONE_LEVELS).toEqual({
      bloom_gallery: 13,
      triptych_monolith: 15,
      polarized_prism: 17,
    });
    expect(SECTOR3_ZONE_LABELS).toEqual({
      bloom_gallery: 'BLOOM GALLERY',
      triptych_monolith: 'TRIPTYCH MONOLITH',
      polarized_prism: 'POLARIZED PRISM',
    });

    expect(getSector3ZoneFloorCount('bloom_gallery')).toBe(3);
    expect(getSector3ZoneFloorCount('triptych_monolith')).toBe(4);
    expect(getSector3ZoneFloorCount('polarized_prism')).toBe(5);

    expect(SECTOR3_ZONE_CONFIGS.bloom_gallery).toEqual(getSector3ZoneConfig('bloom_gallery'));
    expect(getSector3ZoneConfig('bloom_gallery')).toMatchObject({
      campaignZoneNumber: 7,
      floors: 3,
      fixedZoneLevel: 13,
      bossId: 'ultraviolet_choreographer',
      bossName: 'ULTRAVIOLET CHOREOGRAPHER',
      fixedBossLevel: 16,
    });
    expect(getSector3ZoneConfig('triptych_monolith')).toMatchObject({
      campaignZoneNumber: 8,
      floors: 4,
      fixedZoneLevel: 15,
      bossId: 'three_panel_warden',
      bossName: 'THE THREE-PANEL WARDEN',
      fixedBossLevel: 18,
    });
    expect(getSector3ZoneConfig('polarized_prism')).toMatchObject({
      campaignZoneNumber: 9,
      floors: 5,
      fixedZoneLevel: 17,
      bossId: 'ruby_chevron_prime',
      bossName: 'RUBY CHEVRON PRIME',
      fixedBossLevel: 20,
    });

    // Dynamic scaling OFF by default during initial campaign pass (ignores playerLevel)
    expect(resolveSector3ZoneLevel('bloom_gallery', { playerLevel: 24 })).toBe(13);
    expect(resolveSector3BossLevel('bloom_gallery', { playerLevel: 24 })).toBe(16);
    expect(resolveSector3ZoneLevel('triptych_monolith', { dynamicScaling: false, playerLevel: 30 })).toBe(15);
    expect(resolveSector3BossLevel('polarized_prism', { dynamicScaling: false, playerLevel: 30 })).toBe(20);

    // Dynamic scaling ON (post-15-zones mode) scales to playerLevel (+3 boss)
    expect(resolveSector3ZoneLevel('bloom_gallery', { dynamicScaling: true, playerLevel: 29 })).toBe(29);
    expect(resolveSector3BossLevel('bloom_gallery', { dynamicScaling: true, playerLevel: 29 })).toBe(32);
  });

  test('Sequential unlock enforces Outpost III -> bloom_gallery -> triptych_monolith -> polarized_prism', () => {
    let state = createSector3ProgressState();

    // All Sector 3 zones locked before Outpost III is authorized
    expect(isSector3ZoneUnlocked(state, 'bloom_gallery')).toBe(false);
    expect(isSector3ZoneUnlocked(state, 'triptych_monolith')).toBe(false);
    expect(isSector3ZoneUnlocked(state, 'polarized_prism')).toBe(false);

    // Authorizing Outpost III unlocks bloom_gallery only
    state = authorizeOutpost3ForSector3(state);
    expect(state.outpost3Authorized).toBe(true);
    expect(state.unlockedHubs).toContain(OUTPOST_3_HUB_ID);
    expect(isSector3ZoneUnlocked(state, 'bloom_gallery')).toBe(true);
    expect(isSector3ZoneUnlocked(state, 'triptych_monolith')).toBe(false);
    expect(isSector3ZoneUnlocked(state, 'polarized_prism')).toBe(false);

    // In-progress bloom_gallery does not unlock triptych_monolith
    state = markSector3ZoneInProgress(state, 'bloom_gallery').state;
    expect(isSector3ZoneUnlocked(state, 'triptych_monolith')).toBe(false);
    expect(isSector3ZoneUnlocked(state, 'polarized_prism')).toBe(false);

    // Clearing bloom_gallery boss unlocks triptych_monolith only
    state = markSector3ZoneCleared(state, 'bloom_gallery', { tick: 100 }).state;
    expect(isSector3ZoneUnlocked(state, 'bloom_gallery')).toBe(true);
    expect(isSector3ZoneUnlocked(state, 'triptych_monolith')).toBe(true);
    expect(isSector3ZoneUnlocked(state, 'polarized_prism')).toBe(false);

    // Clearing triptych_monolith boss unlocks polarized_prism
    state = markSector3ZoneCleared(state, 'triptych_monolith', { tick: 200 }).state;
    expect(isSector3ZoneUnlocked(state, 'polarized_prism')).toBe(true);
  });

  test('Zone transitions to in_progress and cleared only upon mapEmptied and bossDefeated', () => {
    const initial = createSector3ProgressState({ outpost3Authorized: true });

    const started = markSector3ZoneInProgress(initial, 'bloom_gallery');
    expect(started.changed).toBe(true);
    expect(started.cleared).toBe(false);
    expect(started.state.zones.bloom_gallery.status).toBe('in_progress');
    expect(initial.zones.bloom_gallery.status).toBe('uncleared');

    // Emptying map without defeating boss keeps zone in_progress
    const mapOnly = markSector3ZoneCleared(started.state, 'bloom_gallery', {
      mapEmptied: true,
      bossDefeated: false,
      tick: 50,
    });
    expect(mapOnly.cleared).toBe(false);
    expect(mapOnly.state.zones.bloom_gallery).toEqual({
      status: 'in_progress',
      mapEmptied: true,
      bossDefeated: false,
    });
    expect(mapOnly.events).toEqual([]);

    // Defeating boss completes clearance
    const completed = markSector3ZoneCleared(mapOnly.state, 'bloom_gallery', {
      bossDefeated: true,
      tick: 120,
    });
    expect(completed.changed).toBe(true);
    expect(completed.cleared).toBe(true);
    expect(completed.state.zones.bloom_gallery).toEqual({
      status: 'cleared',
      mapEmptied: true,
      bossDefeated: true,
    });
    expect(completed.events).toEqual([
      {
        type: 'zoneCleared',
        zoneId: 'bloom_gallery',
        bossDefeated: true,
        tick: 120,
      },
    ]);

    // Idempotent and monotonic against regression
    expect(markSector3ZoneCleared(completed.state, 'bloom_gallery', { tick: 150 }).changed).toBe(false);
    expect(markSector3ZoneInProgress(completed.state, 'bloom_gallery').changed).toBe(false);

    // syncSector3ZoneFromSectorClearance bridges remainingHostiles + bossDefeated
    let synced = completed.state;
    const partial = syncSector3ZoneFromSectorClearance(synced, {
      zoneId: 'triptych_monolith',
      remainingHostiles: 3,
      clearancePct: 70,
      bossDefeated: false,
      tick: 200,
    });
    synced = partial.state;
    expect(synced.zones.triptych_monolith.status).toBe('in_progress');

    const cleared = syncSector3ZoneFromSectorClearance(synced, {
      zoneId: 'triptych_monolith',
      remainingHostiles: 0,
      clearancePct: 100,
      bossDefeated: true,
      tick: 300,
    });
    expect(cleared.cleared).toBe(true);
    expect(cleared.state.zones.triptych_monolith.status).toBe('cleared');
  });

  test('Floor checkpoints are clamped to the Zone and reset on their own', () => {
    let progress = markSector3ZoneCleared(
      createSector3ProgressState({ outpost3Authorized: true }),
      'bloom_gallery',
    ).state;
    expect(getSector3FloorCheckpoint(progress, 'triptych_monolith')).toBe(1);

    // Direct pure helpers clamp to fixed 3 / 4 / 5 floor ceilings
    progress = saveSector3FloorCheckpoint(progress, 'bloom_gallery', 99);
    expect(getSector3FloorCheckpoint(progress, 'bloom_gallery')).toBe(3);

    // Direct death helper is also safe and isolated per zone
    const manualSave = saveSector3FloorCheckpoint(progress, 'triptych_monolith', 4);
    expect(getSector3FloorCheckpoint(manualSave, 'triptych_monolith')).toBe(4);
    const manualReset = resetSector3FloorCheckpointOnDeath(manualSave, 'triptych_monolith');
    expect(getSector3FloorCheckpoint(manualReset, 'triptych_monolith')).toBe(1);
    expect(getSector3FloorCheckpoint(manualReset, 'bloom_gallery')).toBe(3);
  });

  test('Clearing 3rd Sector 3 zone enters awaiting_exit_lore; completing Pre-Exit Briefing opens Outpost IV (hub_bleach)', () => {
    let state = createSector3ProgressState();

    // Before Outpost III is authorized, hub_gallery travel is blocked
    expect(canTravelFromSector3ToHub(state, OUTPOST_1_HUB_ID).allowed).toBe(true);
    expect(canTravelFromSector3ToHub(state, OUTPOST_2_HUB_ID).allowed).toBe(true);
    expect(canTravelFromSector3ToHub(state, OUTPOST_3_HUB_ID)).toEqual({
      allowed: false,
      hubId: 'hub_gallery',
      remainingZoneIds: ['bloom_gallery', 'triptych_monolith', 'polarized_prism'],
      reason: 'OUTPOST3_NOT_AUTHORIZED',
    });

    // Authorize Outpost III entry
    state = authorizeOutpost3ForSector3(state);
    expect(canTravelFromSector3ToHub(state, OUTPOST_3_HUB_ID).allowed).toBe(true);
    expect(canTravelFromSector3ToHub(state, OUTPOST_4_HUB_ID)).toEqual({
      allowed: false,
      hubId: 'hub_bleach',
      remainingZoneIds: ['bloom_gallery', 'triptych_monolith', 'polarized_prism'],
      reason:
        'Outpost IV locked until Sector 3 zones clear: bloom_gallery, triptych_monolith, polarized_prism',
    });
    expect(canTravelFromSector3ToHub(state, 'hub_collapse').allowed).toBe(false);
    expect(canTravelFromSector3ToHub(state, 'unknown_hub').allowed).toBe(false);

    // Authorizing briefing early before 3/3 zones clear never opens Outpost IV
    const earlyAuth = authorizeOutpost4Exit(state, { tick: 10 });
    expect(earlyAuth.state.galleryTransitAuthorized).toBe(true);
    expect(earlyAuth.state.galleryTelemetrySealSigned).toBe(true);
    expect(earlyAuth.state.outpost4GateState).toBe('locked_zones');
    expect(earlyAuth.state.canAccessOutpost4).toBe(false);

    // Clear Zone 1 -> Zone 2 -> Zone 3 without briefing flags
    state = markSector3ZoneCleared(state, 'bloom_gallery', { tick: 100 }).state;
    expect(state.outpost4GateState).toBe('locked_zones');
    state = markSector3ZoneCleared(state, 'triptych_monolith', { tick: 200 }).state;
    expect(state.outpost4GateState).toBe('locked_zones');

    const third = markSector3ZoneCleared(state, 'polarized_prism', { tick: 360 });
    expect(third.changed).toBe(true);
    expect(third.cleared).toBe(true);
    expect(third.state.outpost4GateState).toBe('awaiting_exit_lore');
    expect(third.state.canAccessOutpost4).toBe(false);
    expect(third.state.unlockedHubs).not.toContain('hub_bleach');
    expect(third.nextHubUnlocked).toBeNull();
    expect(third.events).toEqual([
      {
        type: 'zoneCleared',
        zoneId: 'polarized_prism',
        bossDefeated: true,
        tick: 360,
      },
    ]);

    // While awaiting_exit_lore, hub_bleach travel returns AWAITING_EXIT_LORE + prompt
    expect(canTravelFromSector3ToHub(third.state, 'hub_bleach')).toEqual({
      allowed: false,
      hubId: 'hub_bleach',
      remainingZoneIds: [],
      reason: 'AWAITING_EXIT_LORE',
      prompt: OUTPOST4_AWAITING_EXIT_LORE_PROMPT,
    });

    // Step 1: Gallery transit authorization alone stays awaiting_exit_lore
    const afterTransit = authorizeGalleryTransit(third.state, { tick: 400 });
    expect(afterTransit.changed).toBe(true);
    expect(afterTransit.authorized).toBe(false);
    expect(afterTransit.outpost4GateState).toBe('awaiting_exit_lore');
    expect(afterTransit.nextHubUnlocked).toBeNull();

    // Step 2: Signing optic telemetry seal transitions to authorized_open and emits nextHubUnlocked
    const afterSeal = signGalleryTelemetrySeal(afterTransit.state, { tick: 420 });
    expect(afterSeal.changed).toBe(true);
    expect(afterSeal.authorized).toBe(true);
    expect(afterSeal.outpost4GateState).toBe('authorized_open');
    expect(afterSeal.state.canAccessOutpost4).toBe(true);
    expect(afterSeal.state.unlockedHubs).toContain('hub_bleach');
    expect(afterSeal.nextHubUnlocked).toEqual({
      type: 'nextHubUnlocked',
      hubId: 'hub_bleach',
      triggeredByZoneId: 'polarized_prism',
      tick: 420,
    });
    expect(canTravelFromSector3ToHub(afterSeal.state, 'hub_bleach')).toEqual({
      allowed: true,
      hubId: 'hub_bleach',
      remainingZoneIds: [],
      reason: null,
    });

    // Idempotent against duplicate calls
    expect(signGalleryTelemetrySeal(afterSeal.state, { tick: 450 }).changed).toBe(false);
    expect(markSector3ZoneCleared(afterSeal.state, 'polarized_prism', { tick: 460 }).changed).toBe(false);

    // Reverse order (seal then transit) + single-call completeSector3PreExitBriefing also work
    const sealFirst = signGalleryTelemetrySeal(third.state, { tick: 500 });
    expect(sealFirst.outpost4GateState).toBe('awaiting_exit_lore');
    const transitSecond = authorizeGalleryTransit(sealFirst.state, { tick: 510 });
    expect(transitSecond.outpost4GateState).toBe('authorized_open');
    expect(transitSecond.nextHubUnlocked?.hubId).toBe('hub_bleach');

    const singleCall = completeSector3PreExitBriefing(third.state, { tick: 520 });
    expect(singleCall.authorized).toBe(true);
    expect(singleCall.outpost4GateState).toBe('authorized_open');

    const overview = getSector3Overview(singleCall.state);
    expect(overview.summaryLabel).toBe('3 / 3 ZONES CLEARED');
    expect(overview.allCleared).toBe(true);
    expect(overview.zones.map((z) => z.label)).toEqual([
      SECTOR3_ZONE_LABELS.bloom_gallery,
      SECTOR3_ZONE_LABELS.triptych_monolith,
      SECTOR3_ZONE_LABELS.polarized_prism,
    ]);
  });

  test('Sector3ProgressSchema validation, tampering guards, legacy migration, and JSON save round-trip', () => {
    expect(Sector3ProgressSchema.parse(undefined)).toEqual(createSector3ProgressState());
    expect(Sector3ProgressSchema.parse({})).toEqual(createSector3ProgressState());
    expect(parseSector3Progress(null)).toEqual(createSector3ProgressState());

    // Tampered canAccessOutpost4 cannot bypass incomplete zones
    const tampered = Sector3ProgressSchema.parse({
      zones: {
        bloom_gallery: { status: 'cleared', bossDefeated: true },
      },
      canAccessOutpost4: true,
    });
    expect(tampered.outpost4GateState).toBe('locked_zones');
    expect(tampered.canAccessOutpost4).toBe(false);
    expect(tampered.unlockedHubs).not.toContain('hub_bleach');

    // All 3 cleared without briefing flags enters awaiting_exit_lore
    const awaiting = Sector3ProgressSchema.parse({
      zones: {
        bloom_gallery: { status: 'cleared', bossDefeated: true },
        triptych_monolith: { status: 'cleared', bossDefeated: true },
        polarized_prism: { status: 'cleared', bossDefeated: true },
      },
    });
    expect(awaiting.outpost4GateState).toBe('awaiting_exit_lore');
    expect(awaiting.canAccessOutpost4).toBe(false);

    // Legacy save with all 3 cleared and canAccessOutpost4: true migrates cleanly to authorized_open
    const legacy = Sector3ProgressSchema.parse({
      zones: {
        bloom_gallery: { status: 'cleared', bossDefeated: true },
        triptych_monolith: { status: 'cleared', bossDefeated: true },
        polarized_prism: { status: 'cleared', bossDefeated: true },
      },
      canAccessOutpost4: true,
      floorCheckpoints: { polarized_prism: 4 },
    });
    expect(legacy.outpost3Authorized).toBe(true);
    expect(legacy.outpost4GateState).toBe('authorized_open');
    expect(legacy.galleryTransitAuthorized).toBe(true);
    expect(legacy.galleryTelemetrySealSigned).toBe(true);
    expect(legacy.canAccessOutpost4).toBe(true);
    expect(legacy.unlockedHubs).toContain('hub_gallery');
    expect(legacy.unlockedHubs).toContain('hub_bleach');
    expect(legacy.floorCheckpoints).toEqual({ polarized_prism: 4 });

    // Full JSON save round-trip via serializeSector3Progress -> parseSector3ProgressOrDefault
    let state = createSector3ProgressState({ outpost3Authorized: true });
    state = markSector3ZoneCleared(state, 'bloom_gallery', { tick: 100 }).state;
    state = markSector3ZoneInProgress(state, 'triptych_monolith', { mapEmptied: false }).state;
    state = saveSector3FloorCheckpoint(state, 'triptych_monolith', 3);

    const serialized = serializeSector3Progress(state);
    expect(typeof serialized).toBe('string');
    const restoredFromJson = parseSector3ProgressOrDefault(serialized);
    expect(restoredFromJson).toEqual(state);
    expect(parseSector3Progress(JSON.parse(serialized))).toEqual(state);

    // Invalid payloads and malformed JSON rejected by parseSector3Progress and safely defaulted
    const badInput = { zones: { bloom_gallery: { status: 'bogus_status' } } };
    expect(parseSector3Progress(badInput)).toBeNull();
    expect(parseSector3ProgressOrDefault(badInput)).toEqual(createSector3ProgressState());
    expect(parseSector3Progress('{not-valid-json')).toBeNull();
    expect(parseSector3ProgressOrDefault('{not-valid-json')).toEqual(createSector3ProgressState());
    expect(parseSector3Progress('[]')).toBeNull();
    expect(parseSector3ProgressOrDefault('[]')).toEqual(createSector3ProgressState());
  });
});
