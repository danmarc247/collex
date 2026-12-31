import { afterEach, describe, expect, it } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { applySector1Save, parseSave, parseSaveWithDefaults, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { damageEnemy, hurtPlayer } from '../../../src/sim/systems/combat';
import { enterFinale, finaleRuntime } from '../../../src/sim/systems/finaleRuntime';
import {
  authorizeSector1KrollTransit,
  completeSector1PreExitBriefing,
  deploySector1Zone,
  descendSector1Floor,
  extractSector1Zone,
  getSector1FloorDescent,
  getSector1Progress,
  signSector1TelemetrySeal,
  travelToSectorHub,
} from '../../../src/sim/systems/flow';
import { ensureSector1State } from '../../../src/sim/systems/flowState';
import {
  BOSS_SPAWN_MIN_DISTANCE_M,
  BOSS_SUMMON_TELEGRAPH_STEPS,
} from '../../../src/sim/systems/sectorClearance';
import { attemptBacktrackToFloor, deriveFloorSeed } from '../../../src/sim/systems/sectorFloorDescent';
import {
  AWAITING_EXIT_LORE_PROMPT,
  canTravelToHub,
  OUTPOST_1_HUB_ID,
  OUTPOST_2_HUB_ID,
  SECTOR1_ZONE_CLEAR_LORE,
  SECTOR1_ZONE_IDS,
  type Sector1ZoneId,
} from '../../../src/sim/systems/sectorProgress';
import { type Actions, noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Position, Run } from '../../../src/sim/world/traits';
import { must } from './helpers';

const liveSims: SimInternal[] = [];

function makeTestSim(seed = 77): SimInternal {
  const sim = createSim({ seed, scene: 'hub' }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

function killAllLiveEnemies(sim: SimInternal): void {
  for (const e of [...sim.world.query(Enemy)]) {
    damageEnemy(sim, e, 1e9, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
  }
}

function standAtExitAndInteract(sim: SimInternal): void {
  const pe = sim.player;
  if (!pe) throw new Error('missing player');
  pe.set(Position, { x: sim.level.exit.x, z: sim.level.exit.z });
  const a: Actions = noActions();
  a.interact = true;
  step(sim, a);
}

function clearCurrentFloorAndBoss(sim: SimInternal): void {
  const descent = getSector1FloorDescent(sim);
  if (!descent) throw new Error('no active Sector 1 floor descent');
  while (descent.currentFloor < descent.totalFloors) {
    killAllLiveEnemies(sim);
    step(sim, noActions());
    expect(descent.descentGateOpen).toBe(true);
    expect(descent.activeClearance.bossState).toBe('dormant');
    standAtExitAndInteract(sim);
  }
  // Final floor: clear all hostiles -> 120-step boss summon countdown -> Zone Boss spawns -> defeat boss
  killAllLiveEnemies(sim);
  step(sim, noActions());
  expect(descent.floorStatus).toBe('boss_telegraphing');
  expect(descent.activeClearance.bossSummonTelegraph).toBe(BOSS_SUMMON_TELEGRAPH_STEPS);

  for (let i = 0; i < BOSS_SUMMON_TELEGRAPH_STEPS; i++) {
    step(sim, noActions());
  }
  expect(descent.floorStatus).toBe('boss_active');
  expect(sim.world.query(Enemy).length).toBe(1);

  killAllLiveEnemies(sim);
  step(sim, noActions());
  expect(descent.floorStatus).toBe('zone_cleared');
  expect(descent.extractionGateOpen).toBe(true);
}

afterEach(() => {
  for (const sim of liveSims.splice(0)) {
    destroySim(sim);
  }
});

describe('Sector 1 live core loop wiring (flow + step + save)', () => {
  it('enforces sequential zone unlocks (corroded_noir -> subdeck_media -> cyanotype_vault) and fixed 3/4/5 floors with one-way descent', () => {
    const sim = makeTestSim(101);

    // Initially subdeck_media & cyanotype_vault are locked
    const lockedSubdeck = deploySector1Zone(sim, 'subdeck_media');
    expect(lockedSubdeck.ok).toBe(false);
    expect(lockedSubdeck.reason).toBe('zone_locked');
    expect(sim.world.get(Run)?.scene).toBe('hub');

    const lockedVault = deploySector1Zone(sim, 'cyanotype_vault');
    expect(lockedVault.ok).toBe(false);
    expect(lockedVault.reason).toBe('zone_locked');

    // Deploy into Zone 1: corroded_noir (fixed 3 floors)
    const z1 = deploySector1Zone(sim, 'corroded_noir');
    expect(z1.ok).toBe(true);
    expect(z1.totalFloors).toBe(3);
    expect(z1.currentFloor).toBe(1);
    expect(getSector1Progress(sim).zones.corroded_noir.status).toBe('in_progress');
    expect(sim.world.get(Run)?.exitOpen).toBe(false);

    // Cannot descend while hostiles remain
    expect(descendSector1Floor(sim)).toMatchObject({ ok: false, reason: 'descent_gate_locked' });

    // Clear Floor 1 hostiles -> opens Descent Gate, NEVER summons boss early
    killAllLiveEnemies(sim);
    step(sim, noActions());
    const descent1 = getSector1FloorDescent(sim);
    expect(descent1?.descentGateOpen).toBe(true);
    expect(descent1?.activeClearance.bossState).toBe('dormant');
    expect(sim.world.get(Run)?.exitOpen).toBe(true);

    // Stepping extra ticks on cleared non-final floor never triggers boss summon
    for (let i = 0; i < 150; i++) {
      step(sim, noActions());
    }
    expect(descent1?.activeClearance.bossState).toBe('dormant');

    // Descend 1 -> 2 via exit interact; Floor 1 is sealed and backtracking is rejected
    standAtExitAndInteract(sim);
    expect(descent1?.currentFloor).toBe(2);
    expect(descent1?.sealedFloors).toEqual([1]);
    expect(descent1?.currentFloorSeed).toBe(deriveFloorSeed(descent1?.zoneSeed ?? 0, 2));
    expect(sim.world.get(Run)?.exitOpen).toBe(false);
    expect(attemptBacktrackToFloor(must(getSector1FloorDescent(sim)), 1)).toEqual({
      allowed: false,
      targetFloor: 1,
      currentFloor: 2,
      reason: 'NO_BACKTRACKING_SEALED_FLOOR',
    });

    // Clear Floor 2 -> descend 2 -> 3 (final floor)
    killAllLiveEnemies(sim);
    step(sim, noActions());
    expect(descent1?.descentGateOpen).toBe(true);
    standAtExitAndInteract(sim);
    expect(descent1?.currentFloor).toBe(3);
    expect(descent1?.sealedFloors).toEqual([1, 2]);
    expect(descendSector1Floor(sim)).toMatchObject({ ok: false, reason: 'already_on_final_floor' });

    // Clear Floor 3 -> 120-step telegraph -> spawns Zone Boss -> defeat boss -> extract to Outpost I
    killAllLiveEnemies(sim);
    step(sim, noActions());
    expect(descent1?.floorStatus).toBe('boss_telegraphing');
    expect(descent1?.activeClearance.bossSummonTelegraph).toBe(120);
    expect(sim.world.get(Run)?.exitOpen).toBe(false);

    // 119 steps -> still telegraphing, no boss entity yet
    for (let i = 0; i < 119; i++) {
      step(sim, noActions());
    }
    expect(descent1?.floorStatus).toBe('boss_telegraphing');
    expect(descent1?.activeClearance.bossSummonTelegraph).toBe(1);
    expect(sim.world.query(Enemy).length).toBe(0);

    // 120th step -> spawns Sector 1 Zone Boss (understudy ecology boss) at >= 8 m (or fallback tile)
    step(sim, noActions());
    expect(descent1?.floorStatus).toBe('boss_active');
    expect(descent1?.activeClearance.bossSummonTelegraph).toBe(0);
    const liveBosses = [...sim.world.query(Enemy, Health, Position)];
    expect(liveBosses).toHaveLength(1);
    const bossEnemy = liveBosses[0]?.get(Enemy);
    expect(bossEnemy?.kind).toBe('understudy');
    expect(bossEnemy?.awake).toBe(true);
    if (descent1?.activeClearance.bossSpawnTile && !descent1.activeClearance.bossSpawnTile.usedFallback) {
      expect(descent1.activeClearance.bossSpawnTile.distanceM).toBeGreaterThanOrEqual(
        BOSS_SPAWN_MIN_DISTANCE_M,
      );
    }
    expect(sim.world.get(Run)?.exitOpen).toBe(false);

    // Defeat the Zone Boss -> unlocks extraction gate and clears corroded_noir
    killAllLiveEnemies(sim);
    step(sim, noActions());
    expect(descent1?.floorStatus).toBe('zone_cleared');
    expect(descent1?.extractionGateOpen).toBe(true);
    expect(sim.world.get(Run)?.exitOpen).toBe(true);
    expect(getSector1Progress(sim).zones.corroded_noir).toEqual({
      status: 'cleared',
      bossDefeated: true,
      mapEmptied: true,
    });

    // Extract at exit -> back to Outpost I
    standAtExitAndInteract(sim);
    expect(sim.world.get(Run)?.scene).toBe('hub');
    expect(sim.world.get(Run)?.depth).toBe(0);

    // Now subdeck_media (4 floors) is unlocked, while cyanotype_vault remains locked
    expect(deploySector1Zone(sim, 'cyanotype_vault').ok).toBe(false);
    const z2 = deploySector1Zone(sim, 'subdeck_media');
    expect(z2.ok).toBe(true);
    expect(z2.totalFloors).toBe(4);
    clearCurrentFloorAndBoss(sim);
    standAtExitAndInteract(sim);
    expect(getSector1Progress(sim).zones.subdeck_media.status).toBe('cleared');

    // Now cyanotype_vault (5 floors) is unlocked
    const z3 = deploySector1Zone(sim, 'cyanotype_vault');
    expect(z3.ok).toBe(true);
    expect(z3.totalFloors).toBe(5);
  });

  it('saves floor checkpoint on extraction, resumes there, and resets active zone checkpoint to Floor 1 on death while preserving cleared zones', () => {
    const sim = makeTestSim(202);

    // Clear corroded_noir first so subdeck_media unlocks
    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    clearCurrentFloorAndBoss(sim);
    standAtExitAndInteract(sim);
    expect(getSector1Progress(sim).zones.corroded_noir.status).toBe('cleared');

    // Enter subdeck_media (4 floors), descend to Floor 3, and extract
    const started = deploySector1Zone(sim, 'subdeck_media');
    expect(started.ok).toBe(true);
    expect(started.totalFloors).toBe(4);
    expect(started.currentFloor).toBe(1);

    for (const expectedFloor of [2, 3]) {
      killAllLiveEnemies(sim);
      step(sim, noActions());
      standAtExitAndInteract(sim);
      expect(getSector1FloorDescent(sim)?.currentFloor).toBe(expectedFloor);
    }

    const extracted = extractSector1Zone(sim);
    expect(extracted.ok).toBe(true);
    expect(extracted.savedFloor).toBe(3);
    expect(getSector1Progress(sim).floorCheckpoints.subdeck_media).toBe(3);
    expect(sim.world.get(Run)?.scene).toBe('hub');

    // Re-deploying resumes at Floor 3 with Floors 1 and 2 sealed
    const resumed = deploySector1Zone(sim, 'subdeck_media');
    expect(resumed.ok).toBe(true);
    expect(resumed.currentFloor).toBe(3);
    expect(getSector1FloorDescent(sim)?.sealedFloors).toEqual([1, 2]);
    expect(attemptBacktrackToFloor(must(getSector1FloorDescent(sim)), 2).reason).toBe(
      'NO_BACKTRACKING_SEALED_FLOOR',
    );

    // Lethal damage (may trigger Emergency Capacitor cheat-death once) resets subdeck_media floor checkpoint to 1
    hurtPlayer(sim, 1e6, 0, 0, 0, null);
    if (sim.world.get(Run)?.flow !== 'dead') {
      hurtPlayer(sim, 1e6, 0, 0, 0, null);
    }
    step(sim, noActions());
    expect(sim.world.get(Run)?.flow).toBe('dead');
    expect(getSector1Progress(sim).floorCheckpoints.subdeck_media).toBe(1);
    expect(getSector1Progress(sim).zones.corroded_noir.status).toBe('cleared');

    // Respawn returns to Outpost I (depth 0, not Outpost II) and re-deployment starts at Floor 1
    const respawnCmd = noActions();
    respawnCmd.commands.push({ type: 'respawn' });
    step(sim, respawnCmd);
    expect(sim.world.get(Run)?.scene).toBe('hub');
    expect(sim.world.get(Run)?.depth).toBe(0);
    expect(sim.world.get(Run)?.flow).toBe('playing');

    const afterDeath = deploySector1Zone(sim, 'subdeck_media');
    expect(afterDeath.ok).toBe(true);
    expect(afterDeath.currentFloor).toBe(1);
  });

  it('sets outpost2GateState to awaiting_exit_lore when all 3 Sector 1 zones clear until log-sector-07 / pre-exit briefing authorizes authorized_open', () => {
    const sim = makeTestSim(303);

    expect(getSector1Progress(sim).outpost2GateState).toBe('locked_zones');
    expect(canTravelToHub(getSector1Progress(sim), OUTPOST_2_HUB_ID).allowed).toBe(false);

    const zones: readonly Sector1ZoneId[] = SECTOR1_ZONE_IDS;
    for (const zoneId of zones) {
      const dep = deploySector1Zone(sim, zoneId);
      expect(dep.ok).toBe(true);
      clearCurrentFloorAndBoss(sim);
      const expectedLore = SECTOR1_ZONE_CLEAR_LORE[zoneId];
      if (expectedLore) {
        expect(ensureSector1State(sim).unlockedLoreIds).toContain(expectedLore);
      } else {
        expect(ensureSector1State(sim).unlockedLoreIds).not.toContain(
          SECTOR1_ZONE_CLEAR_LORE.cyanotype_vault,
        );
      }
      standAtExitAndInteract(sim);
    }

    const afterAll = getSector1Progress(sim);
    expect(afterAll.zones.corroded_noir.status).toBe('cleared');
    expect(afterAll.zones.subdeck_media.status).toBe('cleared');
    expect(afterAll.zones.cyanotype_vault.status).toBe('cleared');
    expect(afterAll.outpost2GateState).toBe('awaiting_exit_lore');
    expect(afterAll.canAccessOutpost2).toBe(false);
    expect(SECTOR1_ZONE_CLEAR_LORE).toEqual({ cyanotype_vault: 'log-sector-07' });
    expect(ensureSector1State(sim).unlockedLoreIds).toContain(SECTOR1_ZONE_CLEAR_LORE.cyanotype_vault);

    // Outpost II travel is gated with AWAITING_EXIT_LORE until briefing/authorization completes
    const blockedGate = travelToSectorHub(sim, OUTPOST_2_HUB_ID);
    expect(blockedGate).toEqual({
      allowed: false,
      hubId: OUTPOST_2_HUB_ID,
      remainingZoneIds: [],
      reason: 'AWAITING_EXIT_LORE',
      prompt: AWAITING_EXIT_LORE_PROMPT,
    });
    expect(sim.world.get(Run)?.scene).toBe('hub');
    expect(sim.world.get(Run)?.depth).toBe(0);
    expect(travelToSectorHub(sim, OUTPOST_1_HUB_ID).allowed).toBe(true);

    // Partial briefing (Kroll transit only) keeps gate at awaiting_exit_lore
    const partial = authorizeSector1KrollTransit(sim);
    expect(partial.outpost2GateState).toBe('awaiting_exit_lore');
    expect(partial.authorized).toBe(false);

    // Completing log-sector-07 / pre-exit briefing (or telemetry seal) opens Outpost II
    const authorized = completeSector1PreExitBriefing(sim, 'log-sector-07');
    expect(authorized.authorized).toBe(true);
    expect(authorized.outpost2GateState).toBe('authorized_open');
    expect(getSector1Progress(sim).outpost2GateState).toBe('authorized_open');
    expect(canTravelToHub(getSector1Progress(sim), OUTPOST_2_HUB_ID).allowed).toBe(true);

    const travelOutpost2 = travelToSectorHub(sim, OUTPOST_2_HUB_ID);
    expect(travelOutpost2.allowed).toBe(true);
    expect(sim.world.get(Run)?.scene).toBe('hub');
    expect(sim.world.get(Run)?.depth).toBe(1);
  });

  it('serializes and restores sector1Progress, floorCheckpoints, and outpost2GateState cleanly via save.ts', () => {
    const sim = makeTestSim(404);

    // Clear corroded_noir, then reach Floor 2 of subdeck_media and extract
    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    clearCurrentFloorAndBoss(sim);
    standAtExitAndInteract(sim);

    expect(deploySector1Zone(sim, 'subdeck_media').ok).toBe(true);
    killAllLiveEnemies(sim);
    step(sim, noActions());
    standAtExitAndInteract(sim);
    expect(getSector1FloorDescent(sim)?.currentFloor).toBe(2);
    expect(extractSector1Zone(sim).savedFloor).toBe(2);

    const saved = toSave(sim);
    const json = JSON.parse(JSON.stringify(saved)) as unknown;
    const parsed = parseSave(json);
    expect(parsed).not.toBeNull();
    expect(parsed?.sectorProgress).toEqual({
      clearedZones: ['corroded_noir'],
      floorCheckpoints: { corroded_noir: 1, subdeck_media: 2 },
      outpost2GateState: 'locked_zones',
      krollTransitAuthorized: false,
      telemetrySealSigned: false,
    });
    expect(parsed?.sector1Progress).toEqual(parsed?.sectorProgress);

    const hydrated = parseSaveWithDefaults(json);
    expect(hydrated?.sector1Progress).toEqual(parsed?.sectorProgress);

    // Restore into a fresh sim -> resumes subdeck_media at Floor 2
    const restored = createSim({ seed: 404, scene: 'hub', save: parsed ?? undefined }) as SimInternal;
    liveSims.push(restored);
    applySector1Save(restored, parsed);

    expect(getSector1Progress(restored).zones.corroded_noir.status).toBe('cleared');
    expect(getSector1Progress(restored).floorCheckpoints.subdeck_media).toBe(2);
    expect(getSector1Progress(restored).outpost2GateState).toBe('locked_zones');

    const resumed = deploySector1Zone(restored, 'subdeck_media');
    expect(resumed.ok).toBe(true);
    expect(resumed.currentFloor).toBe(2);

    // Now test awaiting_exit_lore -> authorized_open round-trip across save/restore
    clearCurrentFloorAndBoss(restored);
    standAtExitAndInteract(restored);
    expect(deploySector1Zone(restored, 'cyanotype_vault').ok).toBe(true);
    clearCurrentFloorAndBoss(restored);
    standAtExitAndInteract(restored);

    const awaitingSave = JSON.parse(JSON.stringify(toSave(restored))) as unknown;
    const parsedAwaiting = parseSave(awaitingSave);
    expect(parsedAwaiting?.sector1Progress?.outpost2GateState).toBe('awaiting_exit_lore');

    const restoredAwaiting = createSim({
      seed: 404,
      scene: 'hub',
      save: parsedAwaiting ?? undefined,
    }) as SimInternal;
    liveSims.push(restoredAwaiting);
    applySector1Save(restoredAwaiting, parsedAwaiting);
    expect(getSector1Progress(restoredAwaiting).outpost2GateState).toBe('awaiting_exit_lore');
    expect(canTravelToHub(getSector1Progress(restoredAwaiting), OUTPOST_2_HUB_ID).reason).toBe(
      'AWAITING_EXIT_LORE',
    );

    authorizeSector1KrollTransit(restoredAwaiting);
    signSector1TelemetrySeal(restoredAwaiting);
    expect(getSector1Progress(restoredAwaiting).outpost2GateState).toBe('authorized_open');
    expect(canTravelToHub(getSector1Progress(restoredAwaiting), OUTPOST_2_HUB_ID).allowed).toBe(true);

    // Adaptive early-dev schema accepts full SectorProgressState shape under sector1Progress
    const adaptiveRaw = {
      ...JSON.parse(JSON.stringify(toSave(makeTestSim(12)))),
      sector1Progress: getSector1Progress(restoredAwaiting),
    };
    const parsedAdaptive = parseSave(adaptiveRaw);
    expect(parsedAdaptive?.sector1Progress).toEqual({
      clearedZones: ['corroded_noir', 'subdeck_media', 'cyanotype_vault'],
      floorCheckpoints: { corroded_noir: 1, subdeck_media: 1, cyanotype_vault: 1 },
      outpost2GateState: 'authorized_open',
      krollTransitAuthorized: true,
      telemetrySealSigned: true,
    });
  });

  it('replays Sector 1 live progression deterministically for identical seeds and actions', () => {
    const playCampaign = () => {
      const sim = makeTestSim(505);
      deploySector1Zone(sim, 'corroded_noir');
      killAllLiveEnemies(sim);
      step(sim, noActions());
      standAtExitAndInteract(sim);
      const extractRes = extractSector1Zone(sim);
      return {
        summary: summarize(sim),
        progress: getSector1Progress(sim),
        savedFloor: extractRes.savedFloor,
      };
    };

    expect(playCampaign()).toEqual(playCampaign());
  });
});

// Scenario: Retry a campaign floor
// Scenario: Replay the first Zone
it('opens a usable gate at the last fight and retries floor two with the same layout', () => {
  const sim = makeTestSim();
  const other = makeTestSim(120);
  for (const s of [sim, other]) expect(deploySector1Zone(s, 'corroded_noir').ok).toBe(true);
  expect(sim.level.exit).toEqual(other.level.exit);
  killAllLiveEnemies(sim);
  step(sim, noActions());
  step(sim, { ...noActions(), interact: true });
  expect(getSector1FloorDescent(sim)?.currentFloor).toBe(2);
  const exit = { ...sim.level.exit };
  hurtPlayer(sim, 1e6, 0, 0, 0, null);
  step(sim, noActions());
  const deaths = sim.world.get(Run)?.deaths;
  expect(deaths).toBe(1);
  step(sim, { ...noActions(), commands: [{ type: 'respawn', retryFloor: true }] });
  expect(sim.world.get(Run)?.scene).toBe('tenement');
  expect(getSector1FloorDescent(sim)?.currentFloor).toBe(2);
  expect(sim.level.exit).toEqual(exit);
  expect(sim.world.get(Run)?.deaths).toBe(deaths);
  const health = must(sim.player?.get(Health));
  expect(health.hp).toBe(health.max);
  step(sim, { ...noActions(), commands: [{ type: 'travel', to: 'hub' }] });
  expect(sim.world.get(Run)?.scene).toBe('hub');
});

it('retries the Sovereign without repeating the address', () => {
  const sim = makeTestSim();
  enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: true });
  const first = finaleRuntime(sim);
  hurtPlayer(sim, 1e6, 0, 0, 0, null);
  step(sim, noActions());
  step(sim, { ...noActions(), commands: [{ type: 'respawn', retryFloor: true }] });
  expect(finaleRuntime(sim)).not.toBe(first);
  expect(finaleRuntime(sim)?.finale.phase).toBe('sovereign');
});
