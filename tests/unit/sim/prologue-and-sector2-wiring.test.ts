import { afterEach, describe, expect, it } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { applySave, parseSave, parseSaveWithDefaults, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { damageEnemy, hurtPlayer } from '../../../src/sim/systems/combat';
import {
  advancePrologueEvent,
  authorizeSector2Outpost3Exit,
  completePrologueHubBriefing,
  deploySector1Zone,
  deploySector2Zone,
  descendSector2Floor,
  extractSector2Zone,
  getPrologueHudState,
  getPrologueState,
  getSector2FloorDescent,
  getSector2HudSnapshot,
  getSector2Progress,
  isPrologueZone1Unlocked,
} from '../../../src/sim/systems/flow';
import {
  createPrologueState,
  PROLOGUE_MOVE_THRESHOLD_METERS,
} from '../../../src/sim/systems/prologueOnboarding';
import {
  canTravelFromSector2ToHub,
  createSector2ProgressState,
  OUTPOST_2_HUB_ID,
  OUTPOST_3_HUB_ID,
} from '../../../src/sim/systems/sector2Progress';
import { BOSS_SUMMON_TELEGRAPH_STEPS } from '../../../src/sim/systems/sectorClearance';
import { attemptBacktrackToFloor } from '../../../src/sim/systems/sectorFloorDescent';
import { type Actions, noActions } from '../../../src/sim/world/actions';
import { Enemy, Position, Run } from '../../../src/sim/world/traits';
import { must } from './helpers';

const liveSims: SimInternal[] = [];

function makeTestSim(seed = 42, skipPrologue?: boolean): SimInternal {
  const sim = createSim({
    seed,
    scene: 'hub',
    ...(skipPrologue !== undefined ? { skipPrologue } : {}),
  }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

function travelHub(sim: SimInternal, hubId: string): void {
  step(sim, { ...noActions(), commands: [{ type: 'travel_hub', hubId: hubId as 'hub_foundry' }] });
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

function clearSector2ZoneFloorsAndBoss(sim: SimInternal): void {
  const descent = getSector2FloorDescent(sim);
  if (!descent) throw new Error('no active Sector 2 floor descent');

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

describe('Prologue & Sector 2 live wiring (createSim + save + flow)', () => {
  it('attaches default prologue (skipped) and sector2Progress on createSim and round-trips through toSave/parseSave', () => {
    const sim = makeTestSim(101);
    expect(sim.prologue).toEqual(createPrologueState({ skipPrologue: true }));
    expect(sim.sector2Progress).toEqual(createSector2ProgressState());

    const raw = JSON.parse(JSON.stringify(toSave(sim))) as Record<string, unknown>;
    const parsed = parseSave(raw);
    expect(parsed).not.toBeNull();
    expect(parsed?.prologue).toEqual(createPrologueState({ skipPrologue: true }));
    expect(parsed?.sector2Progress).toEqual(createSector2ProgressState());

    // Older save omitting prologue and sector2Progress hydrates safely via parseSaveWithDefaults & createSim
    const olderRaw = structuredClone(raw);
    delete olderRaw.prologue;
    delete olderRaw.sector2Progress;
    const parsedOlder = parseSave(olderRaw);
    expect(parsedOlder).not.toBeNull();
    expect(parsedOlder?.prologue).toBeUndefined();
    expect(parsedOlder?.sector2Progress).toBeUndefined();

    const hydrated = parseSaveWithDefaults(olderRaw);
    expect(hydrated?.prologue).toEqual(createPrologueState({ skipPrologue: true }));
    expect(hydrated?.sector2Progress).toEqual(createSector2ProgressState());

    const restoredFromOlder = createSim({
      seed: 101,
      scene: 'hub',
      save: parsedOlder ?? undefined,
    }) as SimInternal;
    liveSims.push(restoredFromOlder);
    expect(restoredFromOlder.prologue).toEqual(createPrologueState({ skipPrologue: true }));
    expect(restoredFromOlder.sector2Progress).toEqual(createSector2ProgressState());
  });

  it('persists mid-prologue and partial Sector 2 progress across toSave -> parseSave -> createSim & applySave', () => {
    const sim = makeTestSim(202, false);
    expect(getPrologueState(sim).step).toBe('move');
    expect(isPrologueZone1Unlocked(sim)).toBe(false);

    advancePrologueEvent(sim, { type: 'move', distanceMeters: PROLOGUE_MOVE_THRESHOLD_METERS });
    advancePrologueEvent(sim, { type: 'dash', count: 1 });
    expect(getPrologueState(sim).step).toBe('combat');

    // Also advance Sector 2 sodium_lightbox to Floor 2 and extract to save checkpoint
    const z4 = deploySector2Zone(sim, 'sodium_lightbox');
    expect(z4.ok).toBe(true);
    killAllLiveEnemies(sim);
    step(sim, noActions());
    expect(descendSector2Floor(sim).ok).toBe(true);
    const extracted = extractSector2Zone(sim);
    expect(extracted.ok).toBe(true);
    expect(extracted.savedFloor).toBe(2);

    const saved = parseSave(JSON.parse(JSON.stringify(toSave(sim))));
    expect(saved).not.toBeNull();
    expect(saved?.prologue?.step).toBe('combat');
    expect(saved?.sector2Progress?.floorCheckpoints.sodium_lightbox).toBe(2);

    const loaded = createSim({ seed: 202, scene: 'hub', save: saved ?? undefined }) as SimInternal;
    liveSims.push(loaded);
    // Sector progress with an open prologue is a save stuck by the old exit bug: it counts as finished
    expect(getPrologueState(loaded)).toMatchObject({
      prologueCompleted: true,
      firstHubBriefingComplete: false,
    });
    expect(getSector2Progress(loaded).floorCheckpoints.sodium_lightbox).toBe(2);

    // applySave also restores cleanly into a fresh sim
    const target = makeTestSim(202, true);
    const applied = applySave(target, saved);
    expect(applied.prologue.step).toBe('combat');
    expect(applied.sector2Progress.floorCheckpoints.sodium_lightbox).toBe(2);
    expect(getPrologueState(target).step).toBe('combat');
    expect(getSector2Progress(target).floorCheckpoints.sodium_lightbox).toBe(2);
  });

  it('advances Prologue events live and unlocks Sector 1 Zone 1 (corroded_noir) only after hub briefing', () => {
    const sim = makeTestSim(303, false);

    // Zone 1 deployment is gated until prologue + hub briefing complete
    const blocked = deploySector1Zone(sim, 'corroded_noir');
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('prologue_incomplete');
    expect(getPrologueHudState(sim).zone1Unlocked).toBe(false);
    expect(getPrologueHudState(sim).prompt.step).toBe('move');

    // Walk 4.0m -> dash -> defeat 3 drones -> pickup -> equip -> enter hub
    expect(advancePrologueEvent(sim, { type: 'move', distanceMeters: 4.0 }).step).toBe('dash');
    expect(advancePrologueEvent(sim, { type: 'dash', count: 1 }).step).toBe('combat');
    expect(advancePrologueEvent(sim, { type: 'defeat_hostile', count: 2 }).step).toBe('combat');
    const afterCombat = advancePrologueEvent(sim, { type: 'defeat_hostile', count: 1 });
    expect(afterCombat.step).toBe('pickup_and_equip');
    expect(afterCombat.sampleItemSpawned).toBe(true);

    expect(advancePrologueEvent(sim, { type: 'pickup_item' }).sampleItemPickedUp).toBe(true);
    const afterEquip = advancePrologueEvent(sim, { type: 'equip_item' });
    expect(afterEquip.step).toBe('enter_hub');
    expect(afterEquip.outpostGateOpen).toBe(true);

    const afterHub = advancePrologueEvent(sim, { type: 'enter_hub' });
    expect(afterHub.step).toBe('complete');
    expect(afterHub.prologueCompleted).toBe(true);
    expect(afterHub.firstHubBriefingComplete).toBe(false);

    // Still locked before Outpost-04 Hub briefing
    expect(isPrologueZone1Unlocked(sim)).toBe(false);
    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(false);

    // Complete Outpost-04 Hub briefing -> unlocks Sector 1 Zone 1 (corroded_noir)
    const afterBriefing = completePrologueHubBriefing(sim);
    expect(afterBriefing.firstHubBriefingComplete).toBe(true);
    expect(isPrologueZone1Unlocked(sim)).toBe(true);
    expect(getPrologueHudState(sim).zone1Unlocked).toBe(true);

    const deployed = deploySector1Zone(sim, 'corroded_noir');
    expect(deployed.ok).toBe(true);
    expect(deployed.zoneId).toBe('corroded_noir');
    expect(deployed.totalFloors).toBe(3);
  });

  it('runs full Sector 2 live progression (sodium_lightbox 3F/Lv7 -> ferrofluid_forge 4F/Lv9 -> amber_dew 5F/Lv11 -> Outpost III unlock)', () => {
    const sim = makeTestSim(404);

    // Initially ferrofluid_forge & amber_dew are locked, and Outpost III is locked
    expect(deploySector2Zone(sim, 'ferrofluid_forge')).toMatchObject({ ok: false, reason: 'zone_locked' });
    expect(deploySector2Zone(sim, 'amber_dew')).toMatchObject({ ok: false, reason: 'zone_locked' });
    expect(canTravelFromSector2ToHub(getSector2Progress(sim), OUTPOST_3_HUB_ID).allowed).toBe(false);

    // Zone 4: sodium_lightbox (3 floors, Lv 7, Boss Lv 10)
    const z4 = deploySector2Zone(sim, 'sodium_lightbox');
    expect(z4.ok).toBe(true);
    expect(z4.totalFloors).toBe(3);
    expect(z4.zoneLevel).toBe(7);
    expect(z4.bossLevel).toBe(10);
    expect(z4.currentFloor).toBe(1);
    expect(getSector2HudSnapshot(sim).zoneLevel).toBe(7);
    expect(descendSector2Floor(sim)).toMatchObject({ ok: false, reason: 'descent_gate_locked' });

    // Clear Floor 1 -> descend to Floor 2 -> verify strict one-way backtrack rejection
    killAllLiveEnemies(sim);
    step(sim, noActions());
    const d12 = descendSector2Floor(sim);
    expect(d12.ok).toBe(true);
    expect(d12.fromFloor).toBe(1);
    expect(d12.toFloor).toBe(2);
    expect(attemptBacktrackToFloor(must(getSector2FloorDescent(sim)), 1)).toEqual({
      allowed: false,
      targetFloor: 1,
      currentFloor: 2,
      reason: 'NO_BACKTRACKING_SEALED_FLOOR',
    });

    // Finish sodium_lightbox (Floor 2 -> Floor 3 -> Boss kill)
    clearSector2ZoneFloorsAndBoss(sim);
    expect(getSector2Progress(sim).zones.sodium_lightbox.status).toBe('cleared');
    expect(sim.sector2Progress?.zones.sodium_lightbox.bossDefeated).toBe(true);

    // Zone 5: ferrofluid_forge (4 floors, Lv 9, Boss Lv 12)
    const z5 = deploySector2Zone(sim, 'ferrofluid_forge');
    expect(z5.ok).toBe(true);
    expect(z5.totalFloors).toBe(4);
    expect(z5.zoneLevel).toBe(9);
    expect(z5.bossLevel).toBe(12);
    clearSector2ZoneFloorsAndBoss(sim);
    expect(getSector2Progress(sim).zones.ferrofluid_forge.status).toBe('cleared');

    // Zone 6: amber_dew (5 floors, Lv 11, Boss Lv 14)
    const z6 = deploySector2Zone(sim, 'amber_dew');
    expect(z6.ok).toBe(true);
    expect(z6.totalFloors).toBe(5);
    expect(z6.zoneLevel).toBe(11);
    expect(z6.bossLevel).toBe(14);
    clearSector2ZoneFloorsAndBoss(sim);
    expect(getSector2Progress(sim).zones.amber_dew.status).toBe('cleared');

    // All 3 Sector 2 zones cleared -> Outpost III awaits pre-exit lore gate
    expect(getSector2Progress(sim).outpost3GateState).toBe('awaiting_exit_lore');
    expect(canTravelFromSector2ToHub(getSector2Progress(sim), OUTPOST_3_HUB_ID)).toMatchObject({
      allowed: false,
      reason: 'AWAITING_EXIT_LORE',
    });
    const stayed = sim.world.get(Run)?.depth;
    travelHub(sim, OUTPOST_3_HUB_ID);
    expect(sim.world.get(Run)?.depth).toBe(stayed);

    // Authorize Foundry Transit + Sign Foundry Telemetry Seal -> Outpost III unlocks
    const transitRes = authorizeSector2Outpost3Exit(sim, { foundryTransitAuthorized: true });
    expect(transitRes.authorized).toBe(false);
    expect(getSector2Progress(sim).outpost3GateState).toBe('awaiting_exit_lore');

    const sealRes = authorizeSector2Outpost3Exit(sim, {
      foundryTransitAuthorized: true,
      foundryTelemetrySealSigned: true,
    });
    expect(sealRes.authorized).toBe(true);
    expect(sealRes.outpost3GateState).toBe('authorized_open');
    expect(sealRes.nextHubUnlocked?.hubId).toBe(OUTPOST_3_HUB_ID);
    expect(canTravelFromSector2ToHub(getSector2Progress(sim), OUTPOST_3_HUB_ID).allowed).toBe(true);

    // Travel to Outpost III (`hub_gallery`, depth 2)
    travelHub(sim, OUTPOST_3_HUB_ID);
    expect(sim.world.get(Run)?.scene).toBe('hub');
    expect(sim.world.get(Run)?.depth).toBe(2);
  });

  it('resets active Sector 2 floor checkpoint to Floor 1 on player death and respawns at Outpost II', () => {
    const sim = makeTestSim(505);
    expect(deploySector2Zone(sim, 'sodium_lightbox').ok).toBe(true);
    killAllLiveEnemies(sim);
    step(sim, noActions());
    expect(descendSector2Floor(sim).ok).toBe(true);
    expect(extractSector2Zone(sim).savedFloor).toBe(2);

    // Re-enter resumes at Floor 2
    const resumed = deploySector2Zone(sim, 'sodium_lightbox');
    expect(resumed.ok).toBe(true);
    expect(resumed.currentFloor).toBe(2);

    // Player dies (Emergency Capacitor may save once) -> checkpoint resets to Floor 1 -> respawn lands at Outpost II (depth 1)
    hurtPlayer(sim, 1e9, 0, 0, 0, null);
    if (sim.world.get(Run)?.flow !== 'dead') {
      hurtPlayer(sim, 1e9, 0, 0, 0, null);
    }
    step(sim, noActions());
    expect(sim.world.get(Run)?.flow).toBe('dead');
    expect(getSector2Progress(sim).floorCheckpoints.sodium_lightbox).toBe(1);

    const respawnAct = noActions();
    respawnAct.commands.push({ type: 'respawn' });
    step(sim, respawnAct);
    expect(sim.world.get(Run)?.scene).toBe('hub');
    expect(sim.world.get(Run)?.depth).toBe(1);
    expect(getSector2Progress(sim).unlockedHubs).toContain(OUTPOST_2_HUB_ID);
  });
});
