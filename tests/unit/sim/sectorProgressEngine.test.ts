import { describe, expect, test } from 'vitest';
import type { HubId } from '../../../src/sim/level/hubs/types';
import {
  OUTPOST_1_HUB_ID as S2_OUTPOST_1,
  OUTPOST_2_HUB_ID as S2_OUTPOST_2,
  OUTPOST_3_HUB_ID as S2_OUTPOST_3,
  ZONE_CLEARANCE_STATUSES as S2_STATUSES,
} from '../../../src/sim/systems/sector2Progress';
import {
  OUTPOST_1_HUB_ID as S3_OUTPOST_1,
  OUTPOST_2_HUB_ID as S3_OUTPOST_2,
  OUTPOST_3_HUB_ID as S3_OUTPOST_3,
  OUTPOST_4_HUB_ID as S3_OUTPOST_4,
  ZONE_CLEARANCE_STATUSES as S3_STATUSES,
} from '../../../src/sim/systems/sector3Progress';
import {
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  SECTOR1_ZONE_CLEAR_LORE,
  ZONE_CLEARANCE_STATUSES,
} from '../../../src/sim/systems/sectorProgress';
import {
  createSectorProgressEngine,
  type GateSnapshot,
  type OutpostGateState,
  type SectorProgressConfig,
  type SectorProgressStateBase,
  type ZoneProgress,
} from '../../../src/sim/systems/sectorProgress/engine';
import { buildSectorOverviewCore } from '../../../src/sim/systems/sectorProgress/overview';
import { resolveBossLevelFor, resolveZoneLevelFor } from '../../../src/sim/systems/sectorProgress/zoneRules';

type CustomZoneId = 'alpha_hall' | 'beta_core';

interface CustomSectorState extends SectorProgressStateBase<CustomZoneId> {
  readonly entryAuthorized: boolean;
  readonly customGateState: OutpostGateState;
  readonly transitOk: boolean;
  readonly sealOk: boolean;
  readonly canExit: boolean;
}

const CUSTOM_ZONE_IDS = ['alpha_hall', 'beta_core'] as const satisfies readonly CustomZoneId[];
const CUSTOM_MAX_FLOORS: Readonly<Record<CustomZoneId, number>> = {
  alpha_hall: 2,
  beta_core: 4,
};
const CUSTOM_FIXED_LEVELS: Readonly<Record<CustomZoneId, number>> = {
  alpha_hall: 20,
  beta_core: 22,
};

function makeCustomConfig(
  overrides: Partial<SectorProgressConfig<CustomZoneId, 'hub_collapse', CustomSectorState>> = {},
): SectorProgressConfig<CustomZoneId, 'hub_collapse', CustomSectorState> {
  return {
    sectorLabel: 'Sector X',
    nextOutpostLabel: 'Outpost X+1',
    zoneIds: CUSTOM_ZONE_IDS,
    maxFloors: CUSTOM_MAX_FLOORS,
    finalZoneId: 'beta_core',
    baseHubs: ['projection_sanctuary', 'hub_foundry'],
    entryHub: {
      hubId: 'hub_bleach',
      deniedReason: 'ENTRY_NOT_AUTHORIZED',
    },
    nextHubId: 'hub_collapse',
    laterHubIds: [],
    awaitingExitLorePrompt: 'Complete Sector X sign-off.',
    requireBossDefeatedForClearance: true,
    acceptJsonString: true,
    fields: {
      gateState: 'customGateState',
      transitAuthorized: 'transitOk',
      telemetrySealSigned: 'sealOk',
      canAccessNextHub: 'canExit',
      entryAuthorized: 'entryAuthorized',
    },
    readGate: (state): GateSnapshot => ({
      gateState: state.customGateState,
      transitAuthorized: state.transitOk,
      telemetrySealSigned: state.sealOk,
      canAccessNextHub: state.canExit,
      entryAuthorized: state.entryAuthorized,
    }),
    buildState: (zones, gate, unlockedHubs, floorCheckpoints): CustomSectorState => ({
      zones,
      entryAuthorized: gate.entryAuthorized,
      customGateState: gate.gateState,
      transitOk: gate.transitAuthorized,
      sealOk: gate.telemetrySealSigned,
      canExit: gate.canAccessNextHub,
      unlockedHubs,
      floorCheckpoints,
    }),
    ...overrides,
  };
}

describe('shared parameterized sectorProgress engine', () => {
  test('drives entry authorization, zone clearance, checkpoints, travel, and exit gate generically', () => {
    const config = makeCustomConfig();
    const engine = createSectorProgressEngine(config);

    let state = engine.createState({ entryAuthorized: false });
    expect(state.entryAuthorized).toBe(false);
    expect(state.customGateState).toBe('locked_zones');
    expect(state.unlockedHubs).toEqual(['projection_sanctuary', 'hub_foundry']);
    expect(engine.isZoneUnlocked(state, 'alpha_hall')).toBe(false);
    expect(engine.canTravelToHub(state, 'hub_bleach')).toEqual({
      allowed: false,
      hubId: 'hub_bleach',
      remainingZoneIds: ['alpha_hall', 'beta_core'],
      reason: 'ENTRY_NOT_AUTHORIZED',
    });

    // Authorize entry hub
    state = engine.authorizeEntryHub(state);
    expect(state.entryAuthorized).toBe(true);
    expect(state.unlockedHubs).toContain('hub_bleach');
    expect(engine.authorizeEntryHub(state)).toBe(state);
    expect(engine.isZoneUnlocked(state, 'alpha_hall')).toBe(true);
    expect(engine.isZoneUnlocked(state, 'beta_core')).toBe(false);

    // Checkpoints clamp non-finite, sub-1, fractional, and over-max floors
    expect(engine.getFloorCheckpoint(state, 'alpha_hall')).toBe(1);
    expect(engine.saveFloorCheckpoint(state, 'alpha_hall', Number.NaN).floorCheckpoints.alpha_hall).toBe(1);
    state = engine.saveFloorCheckpoint(state, 'beta_core', 3.9);
    expect(engine.getFloorCheckpoint(state, 'beta_core')).toBe(3);
    expect(engine.saveFloorCheckpoint(state, 'beta_core', 3)).toBe(state);
    state = engine.saveFloorCheckpoint(state, 'alpha_hall', 99);
    expect(engine.getFloorCheckpoint(state, 'alpha_hall')).toBe(2);
    state = engine.resetFloorCheckpointOnDeath(state, 'alpha_hall');
    expect(engine.getFloorCheckpoint(state, 'alpha_hall')).toBe(1);
    expect(engine.resetFloorCheckpointOnDeath(state, 'alpha_hall')).toBe(state);

    // Clear zones sequentially
    state = engine.markZoneCleared(state, 'alpha_hall', { tick: 10 }).state;
    expect(engine.isZoneUnlocked(state, 'beta_core')).toBe(true);
    const clearedAll = engine.markZoneCleared(state, 'beta_core', { tick: 25 });
    state = clearedAll.state;
    expect(state.customGateState).toBe('awaiting_exit_lore');
    expect(engine.canTravelToHub(state, 'hub_collapse')).toEqual({
      allowed: false,
      hubId: 'hub_collapse',
      remainingZoneIds: [],
      reason: 'AWAITING_EXIT_LORE',
      prompt: 'Complete Sector X sign-off.',
    });

    // Apply both exit flags and unlock next hub
    const half = engine.applyPreExitGateFlags(state, true, false, 30);
    expect(half.changed).toBe(true);
    expect(half.authorized).toBe(false);
    expect(half.nextHubUnlocked).toBeNull();

    const opened = engine.applyPreExitGateFlags(half.state, false, true, 42);
    expect(opened.changed).toBe(true);
    expect(opened.authorized).toBe(true);
    expect(opened.gateState).toBe('authorized_open');
    expect(opened.nextHubUnlocked).toEqual({
      type: 'nextHubUnlocked',
      hubId: 'hub_collapse',
      triggeredByZoneId: 'beta_core',
      tick: 42,
    });
    expect(engine.canTravelToHub(opened.state, 'hub_collapse').allowed).toBe(true);

    // JSON round-trip and malformed input rejection
    const rawJson = JSON.stringify(opened.state);
    expect(engine.parse(rawJson)).toEqual(opened.state);
    expect(engine.parse('{bad')).toBeNull();
    expect(engine.parseOrDefault('[]')).toEqual(engine.createState());
  });

  test('respects requireBossDefeatedForClearance and acceptJsonString toggles', () => {
    const strictConfig = makeCustomConfig({ requireBossDefeatedForClearance: true, acceptJsonString: false });
    const lenientConfig = makeCustomConfig({
      requireBossDefeatedForClearance: false,
      acceptJsonString: false,
    });
    const strictEngine = createSectorProgressEngine(strictConfig);
    const lenientEngine = createSectorProgressEngine(lenientConfig);

    // Save where status is 'cleared' but bossDefeated is false
    const partialPayload = {
      entryAuthorized: true,
      zones: {
        alpha_hall: { status: 'cleared', bossDefeated: false, mapEmptied: true },
        beta_core: { status: 'uncleared', bossDefeated: false, mapEmptied: false },
      },
    };

    const strictState = strictEngine.schema.parse(partialPayload);
    const lenientState = lenientEngine.schema.parse(partialPayload);

    expect(strictEngine.isZoneUnlocked(strictState, 'beta_core')).toBe(false);
    expect(lenientEngine.isZoneUnlocked(lenientState, 'beta_core')).toBe(true);

    // When acceptJsonString is false, string JSON payloads return null
    expect(strictEngine.parse(JSON.stringify(strictState))).toBeNull();
  });

  test('builds generic overview and resolves fixed/dynamic zone & boss levels', () => {
    const config = makeCustomConfig();
    const engine = createSectorProgressEngine(config);
    let state = engine.authorizeEntryHub(engine.createState());
    state = engine.markZoneCleared(state, 'alpha_hall').state;

    const specs = {
      alpha_hall: {
        zoneId: 'alpha_hall' as const,
        label: 'ALPHA HALL',
        campaignZoneNumber: 10 as const,
        floors: 2,
        fixedZoneLevel: 20,
        bossId: 'boss_a' as const,
        bossName: 'BOSS ALPHA',
        fixedBossLevel: 23,
      },
      beta_core: {
        zoneId: 'beta_core' as const,
        label: 'BETA CORE',
        campaignZoneNumber: 11 as const,
        floors: 4,
        fixedZoneLevel: 22,
        bossId: 'boss_b' as const,
        bossName: 'BOSS BETA',
        fixedBossLevel: 25,
      },
    };

    const overview = buildSectorOverviewCore(config, specs, state);
    expect(overview.clearedCount).toBe(1);
    expect(overview.unclearedCount).toBe(1);
    expect(overview.remainingZoneIds).toEqual(['beta_core']);
    expect(overview.summaryLabel).toBe('1 / 2 ZONES CLEARED');
    expect(overview.zones.map((z) => ({ id: z.zoneId, unlocked: z.unlocked }))).toEqual([
      { id: 'alpha_hall', unlocked: true },
      { id: 'beta_core', unlocked: true },
    ]);

    expect(resolveZoneLevelFor(CUSTOM_FIXED_LEVELS, 'alpha_hall')).toBe(20);
    expect(resolveBossLevelFor(CUSTOM_FIXED_LEVELS, 'alpha_hall')).toBe(23);
    expect(
      resolveZoneLevelFor(CUSTOM_FIXED_LEVELS, 'beta_core', { dynamicScaling: true, playerLevel: 31 }),
    ).toBe(31);
    expect(
      resolveBossLevelFor(CUSTOM_FIXED_LEVELS, 'beta_core', { dynamicScaling: true, playerLevel: 31 }),
    ).toBe(34);
  });

  test('preserves Sector 1 clear lore and shared constants across all three facades', () => {
    expect(SECTOR1_ZONE_CLEAR_LORE).toEqual({ cyanotype_vault: 'log-sector-07' });
    expect(S2_OUTPOST_1).toBe(OUTPOST_1_HUB_ID);
    expect(S3_OUTPOST_1).toBe(OUTPOST_1_HUB_ID);
    expect(S2_OUTPOST_2).toBe(OUTPOST_2_HUB_ID);
    expect(S3_OUTPOST_2).toBe(OUTPOST_2_HUB_ID);
    expect(S2_OUTPOST_3).toBe(S3_OUTPOST_3);
    expect(S3_OUTPOST_4).toBe('hub_bleach' satisfies HubId);
    expect(S2_STATUSES).toBe(ZONE_CLEARANCE_STATUSES);
    expect(S3_STATUSES).toBe(ZONE_CLEARANCE_STATUSES);
    // Keep ZoneProgress shape check alive
    const sample: ZoneProgress = { status: 'cleared', bossDefeated: true, mapEmptied: true };
    expect(sample.status).toBe('cleared');
  });
});
