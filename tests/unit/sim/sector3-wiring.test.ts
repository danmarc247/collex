import { afterEach, describe, expect, it } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import {
  applySave,
  applySector3Save,
  parseSave,
  parseSaveWithDefaults,
  Sector3ProgressSaveSchema,
  toSave,
} from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { hurtPlayer } from '../../../src/sim/systems/combat';
import {
  authorizeSector3Outpost3,
  authorizeSector3Outpost4Exit,
  deploySector3Zone,
  descendSector3Floor,
  extractSector3Zone,
  getSector3FloorDescent,
  getSector3HudSnapshot,
  getSector3Progress,
} from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import {
  canTravelFromSector3ToHub,
  OUTPOST_3_HUB_ID,
  OUTPOST_4_HUB_ID,
} from '../../../src/sim/systems/sector3Progress';
import { BOSS_SUMMON_TELEGRAPH_STEPS } from '../../../src/sim/systems/sectorClearance';
import { attemptBacktrackToFloor } from '../../../src/sim/systems/sectorFloorDescent';
import { readGalleryRuntime } from '../../../src/sim/systems/zones/galleryRuntime';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Position, Run } from '../../../src/sim/world/traits';
import { must } from './helpers';

const liveSims: SimInternal[] = [];

function makeTestSim(seed: number): SimInternal {
  const sim = createSim({ seed, scene: 'hub', skipPrologue: true }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

function travelHub(sim: SimInternal, hubId: string): void {
  step(sim, { ...noActions(), commands: [{ type: 'travel_hub', hubId: hubId as 'hub_foundry' }] });
}

function killAllLiveEnemies(sim: SimInternal): number {
  let killed = 0;
  for (const e of [...sim.world.query(Enemy, Health)]) {
    e.set(Health, { hp: 0, max: e.get(Health)?.max ?? 1 });
    e.destroy();
    killed += 1;
  }
  return killed;
}

/** Opens the triptych light wall the way a player does: stand by each monolith and interact. */
function alignTriptychMonoliths(sim: SimInternal): void {
  const triptych = readGalleryRuntime(sim)?.triptych;
  for (const id of triptych?.requiredSequence ?? []) {
    const m = triptych?.monoliths.find((item) => item.id === id);
    if (!m || !sim.player) throw new Error(`cannot reach monolith ${id}`);
    sim.player.set(Position, { x: m.x, z: m.z });
    step(sim, { ...noActions(), interact: true });
    step(sim, noActions());
  }
}

function clearSector3ZoneFloorsAndBoss(sim: SimInternal): void {
  let guard = 0;
  while (guard < 20) {
    guard += 1;
    const descent = getSector3FloorDescent(sim);
    if (!descent) throw new Error('Expected active Sector 3 floor descent');

    killAllLiveEnemies(sim);
    step(sim, noActions());

    if (descent.currentFloor < descent.totalFloors) {
      alignTriptychMonoliths(sim);
      const res = descendSector3Floor(sim);
      expect(res.ok).toBe(true);
      continue;
    }

    // Final floor: advance through 120-step boss telegraph until Boss spawns
    for (let i = 0; i < BOSS_SUMMON_TELEGRAPH_STEPS + 4; i++) {
      if (getSector3FloorDescent(sim)?.floorStatus === 'boss_active') break;
      step(sim, noActions());
    }
    expect(getSector3FloorDescent(sim)?.floorStatus).toBe('boss_active');
    expect(getSector3HudSnapshot(sim).bossActive).toBe(true);

    // Defeat spawned Boss and tick once so sector3Step processes defeat & zone clearance
    killAllLiveEnemies(sim);
    step(sim, noActions());
    expect(getSector3FloorDescent(sim)?.floorStatus).toBe('zone_cleared');
    expect(getSector3FloorDescent(sim)?.extractionGateOpen).toBe(true);
    return;
  }
  throw new Error('Exceeded max floor clear iterations');
}

afterEach(() => {
  while (liveSims.length > 0) {
    const s = liveSims.pop();
    if (s) destroySim(s);
  }
});

describe('Sector 3 live wiring (create.ts + save.ts + flow.ts)', () => {
  it('attaches sector3Progress on createSim and round-trips through toSave -> parseSave -> createSim & applySave', () => {
    const sim = makeTestSim(301);
    expect(sim.sector3Progress).toBeDefined();
    expect(getSector3Progress(sim).outpost3Authorized).toBe(false);
    expect(getSector3Progress(sim).outpost4GateState).toBe('locked_zones');

    // Authorize Outpost III, deploy bloom_gallery, descend to Floor 2, and extract to persist checkpoint
    authorizeSector3Outpost3(sim);
    const z7 = deploySector3Zone(sim, 'bloom_gallery');
    expect(z7.ok).toBe(true);
    killAllLiveEnemies(sim);
    step(sim, noActions());
    expect(descendSector3Floor(sim).ok).toBe(true);
    const extracted = extractSector3Zone(sim);
    expect(extracted.ok).toBe(true);
    expect(extracted.savedFloor).toBe(2);

    const raw = JSON.parse(JSON.stringify(toSave(sim)));
    const saved = parseSave(raw);
    expect(saved).not.toBeNull();
    expect(saved?.sector3Progress?.outpost3Authorized).toBe(true);
    expect(saved?.sector3Progress?.floorCheckpoints.bloom_gallery).toBe(2);

    // Sector3ProgressSaveSchema & parseSaveWithDefaults validate cleanly
    expect(Sector3ProgressSaveSchema.safeParse(saved?.sector3Progress).success).toBe(true);
    const resolved = parseSaveWithDefaults(raw);
    expect(resolved?.sector3Progress.floorCheckpoints.bloom_gallery).toBe(2);

    // Hydrate into a new sim via createSim({ save })
    const loaded = createSim({ seed: 301, scene: 'hub', save: saved ?? undefined }) as SimInternal;
    liveSims.push(loaded);
    expect(getSector3Progress(loaded).outpost3Authorized).toBe(true);
    expect(getSector3Progress(loaded).floorCheckpoints.bloom_gallery).toBe(2);

    // applySave & applySector3Save restore cleanly into a fresh sim
    const target = makeTestSim(301);
    const applied = applySave(target, saved);
    expect(applied.sector3Progress.outpost3Authorized).toBe(true);
    expect(applied.sector3Progress.floorCheckpoints.bloom_gallery).toBe(2);
    expect(getSector3Progress(target).floorCheckpoints.bloom_gallery).toBe(2);

    const directTarget = makeTestSim(301);
    const directApplied = applySector3Save(directTarget, saved);
    expect(directApplied.floorCheckpoints.bloom_gallery).toBe(2);
  });

  it('runs full Sector 3 live progression (bloom_gallery 3F/Lv13 -> triptych_monolith 4F/Lv15 -> polarized_prism 5F/Lv17 -> Outpost IV hub_bleach unlock)', () => {
    const sim = makeTestSim(404);

    // Before Outpost III authorization, bloom_gallery is blocked with outpost3_locked
    expect(deploySector3Zone(sim, 'bloom_gallery')).toMatchObject({ ok: false, reason: 'outpost3_locked' });
    expect(canTravelFromSector3ToHub(getSector3Progress(sim), OUTPOST_4_HUB_ID).allowed).toBe(false);

    // Authorize Outpost III -> bloom_gallery unlocks, later zones remain sequentially locked
    authorizeSector3Outpost3(sim);
    expect(deploySector3Zone(sim, 'triptych_monolith')).toMatchObject({ ok: false, reason: 'zone_locked' });
    expect(deploySector3Zone(sim, 'polarized_prism')).toMatchObject({ ok: false, reason: 'zone_locked' });

    // Zone 7: bloom_gallery (3 floors, Lv 13, Boss Lv 16)
    const z7 = deploySector3Zone(sim, 'bloom_gallery');
    expect(z7.ok).toBe(true);
    expect(z7.totalFloors).toBe(3);
    expect(z7.zoneLevel).toBe(13);
    expect(z7.bossLevel).toBe(16);
    expect(z7.currentFloor).toBe(1);
    expect(getSector3HudSnapshot(sim).zoneLevel).toBe(13);
    expect(descendSector3Floor(sim)).toMatchObject({ ok: false, reason: 'descent_gate_locked' });

    // Clear Floor 1 -> descend to Floor 2 -> verify strict one-way backtrack rejection
    killAllLiveEnemies(sim);
    step(sim, noActions());
    const d12 = descendSector3Floor(sim);
    expect(d12.ok).toBe(true);
    expect(d12.fromFloor).toBe(1);
    expect(d12.toFloor).toBe(2);
    expect(attemptBacktrackToFloor(must(getSector3FloorDescent(sim)), 1)).toEqual({
      allowed: false,
      targetFloor: 1,
      currentFloor: 2,
      reason: 'NO_BACKTRACKING_SEALED_FLOOR',
    });

    // Finish bloom_gallery (Floor 2 -> Floor 3 -> Boss kill)
    clearSector3ZoneFloorsAndBoss(sim);
    expect(getSector3Progress(sim).zones.bloom_gallery.status).toBe('cleared');
    expect(sim.sector3Progress?.zones.bloom_gallery.bossDefeated).toBe(true);

    // Zone 8: triptych_monolith (4 floors, Lv 15, Boss Lv 18)
    const z8 = deploySector3Zone(sim, 'triptych_monolith');
    expect(z8.ok).toBe(true);
    expect(z8.totalFloors).toBe(4);
    expect(z8.zoneLevel).toBe(15);
    expect(z8.bossLevel).toBe(18);
    clearSector3ZoneFloorsAndBoss(sim);
    expect(getSector3Progress(sim).zones.triptych_monolith.status).toBe('cleared');

    // Zone 9: polarized_prism (5 floors, Lv 17, Boss Lv 20)
    const z9 = deploySector3Zone(sim, 'polarized_prism');
    expect(z9.ok).toBe(true);
    expect(z9.totalFloors).toBe(5);
    expect(z9.zoneLevel).toBe(17);
    expect(z9.bossLevel).toBe(20);
    clearSector3ZoneFloorsAndBoss(sim);
    expect(getSector3Progress(sim).zones.polarized_prism.status).toBe('cleared');

    // All 3 Sector 3 zones cleared -> Outpost IV awaits pre-exit lore & optic telemetry gate
    expect(getSector3Progress(sim).outpost4GateState).toBe('awaiting_exit_lore');
    expect(canTravelFromSector3ToHub(getSector3Progress(sim), OUTPOST_4_HUB_ID)).toMatchObject({
      allowed: false,
      reason: 'AWAITING_EXIT_LORE',
    });
    const stayed = sim.world.get(Run)?.depth;
    travelHub(sim, OUTPOST_4_HUB_ID);
    expect(sim.world.get(Run)?.depth).toBe(stayed);

    // Authorize Gallery Transit + Sign Optic Telemetry Seal -> Outpost IV unlocks
    const transitRes = authorizeSector3Outpost4Exit(sim, { galleryTransitAuthorized: true });
    expect(transitRes.authorized).toBe(false);
    expect(getSector3Progress(sim).outpost4GateState).toBe('awaiting_exit_lore');

    const sealRes = authorizeSector3Outpost4Exit(sim, {
      galleryTransitAuthorized: true,
      galleryTelemetrySealSigned: true,
    });
    expect(sealRes.authorized).toBe(true);
    expect(sealRes.outpost4GateState).toBe('authorized_open');
    expect(sealRes.nextHubUnlocked?.hubId).toBe(OUTPOST_4_HUB_ID);
    expect(canTravelFromSector3ToHub(getSector3Progress(sim), OUTPOST_4_HUB_ID).allowed).toBe(true);

    // Travel to Outpost IV (`hub_bleach`, depth 3)
    travelHub(sim, OUTPOST_4_HUB_ID);
    expect(sim.world.get(Run)?.scene).toBe('hub');
    expect(sim.world.get(Run)?.depth).toBe(3);
  });

  it('resets active Sector 3 floor checkpoint to Floor 1 on player death and respawns at Outpost III', () => {
    const sim = makeTestSim(505);
    authorizeSector3Outpost3(sim);
    expect(deploySector3Zone(sim, 'bloom_gallery').ok).toBe(true);
    killAllLiveEnemies(sim);
    step(sim, noActions());
    expect(descendSector3Floor(sim).ok).toBe(true);
    const ext = extractSector3Zone(sim);
    expect(ext.savedFloor).toBe(2);
    expect(sim.world.get(Run)?.scene).toBe('hub');
    expect(sim.world.get(Run)?.depth).toBe(2);

    // Re-enter resumes at Floor 2
    const resumed = deploySector3Zone(sim, 'bloom_gallery');
    expect(resumed.ok).toBe(true);
    expect(resumed.currentFloor).toBe(2);

    // Player dies (Emergency Capacitor may save once) -> checkpoint resets to Floor 1 -> respawn lands at Outpost III (depth 2)
    hurtPlayer(sim, 1e9, 0, 0, 0, null);
    if (sim.world.get(Run)?.flow !== 'dead') {
      hurtPlayer(sim, 1e9, 0, 0, 0, null);
    }
    step(sim, noActions());
    expect(sim.world.get(Run)?.flow).toBe('dead');
    expect(getSector3Progress(sim).floorCheckpoints.bloom_gallery).toBe(1);

    const respawnAct = noActions();
    respawnAct.commands.push({ type: 'respawn' });
    step(sim, respawnAct);
    expect(sim.world.get(Run)?.scene).toBe('hub');
    expect(sim.world.get(Run)?.depth).toBe(2);
    expect(getSector3Progress(sim).unlockedHubs).toContain(OUTPOST_3_HUB_ID);
  });
});
