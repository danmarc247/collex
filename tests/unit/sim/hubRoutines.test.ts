import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AMBIENT_CREW_IDS,
  computeKband,
  createHubRoutinesSim,
  generateRoutineBark,
  getShiftSchedule,
  HUB_ROUTINE_CONSTANTS,
  HUB_ROUTINE_NPC_IDS,
  HUB_SHIFT_CYCLES,
  HUB_TRIAD_IDS,
  type HubRoutineNpcId,
  type HubRoutineNpcSnapshot,
  snapshotHubRoutines,
  stepHubRoutines,
} from '../../../src/sim/npc/hubRoutines';
import { usageCount } from '../../../src/sim/usage';

const BANNED_FILM_AND_SET_TERMS =
  /\b(movie|film|director|directorate|greenroom|gaffer|take|cut|audience|actor|cast|rehearsal|script|soundstage|clapper|backstage|cinema|camera|stage|scene|set|prop|props|cue)\b/i;

function angleDelta(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

function getNpc(sim: ReturnType<typeof createHubRoutinesSim>, id: HubRoutineNpcId): HubRoutineNpcSnapshot {
  const npc = snapshotHubRoutines(sim).npcs.find((entry) => entry.id === id);
  if (!npc) throw new Error(`Missing NPC snapshot for ${id}`);
  return npc;
}

describe('Outpost-04 Living NPC Routines & Proximity Barks (src/sim/npc/hubRoutines.ts)', () => {
  it('initializes the Named Hub Triad and 3 ambient crew with immutable snapshots and zero Three/DOM dependencies', () => {
    const sim = createHubRoutinesSim(7);
    const snap = snapshotHubRoutines(sim);

    expect(snap.seed).toBe(7);
    expect(snap.tick).toBe(0);
    expect(snap.elapsedS).toBe(0);
    expect(snap.shiftCycle).toBe('alpha');
    expect(HUB_ROUTINE_CONSTANTS.proximityRadius).toBe(3.5);
    expect(HUB_ROUTINE_CONSTANTS.fixedStepS).toBe(1 / 60);
    expect(snap.npcs.map((n) => n.id)).toEqual([...HUB_ROUTINE_NPC_IDS]);
    expect(snap.npcs.filter((n) => n.category === 'triad').map((n) => n.id)).toEqual([...HUB_TRIAD_IDS]);
    expect(snap.npcs.filter((n) => n.category === 'ambient').map((n) => n.id)).toEqual([...AMBIENT_CREW_IDS]);

    expect(Object.isFrozen(snap)).toBe(true);
    expect(Object.isFrozen(snap.npcs)).toBe(true);
    expect(Object.isFrozen(snap.recentBarks)).toBe(true);
    for (const npc of snap.npcs) {
      expect(Object.isFrozen(npc)).toBe(true);
      expect(npc.state).toBe('dwelling');
      expect(npc.paused).toBe(false);
    }

    const source = readFileSync(resolve(process.cwd(), 'src/sim/npc/hubRoutines.ts'), 'utf8');
    expect(source).not.toMatch(/from\s+['"]three/);
    expect(source).not.toMatch(/\b(Math\.random|Date\.now|window|document)\b/);
  });

  it('executes deterministic triad waypoint schedules and replays identically for matching seeds and inputs', () => {
    const simA = createHubRoutinesSim(42, { shiftCycle: 'alpha' });
    const simB = createHubRoutinesSim(42, { shiftCycle: 'alpha' });
    const simOther = createHubRoutinesSim(909, { shiftCycle: 'alpha' });

    const observedStates = new Set<string>();
    const observedWaypoints = new Set<number>();
    const barksA = [];
    const barksB = [];

    // Step 16 seconds (960 ticks) while K-04 approaches Pell, then departs, then visits Solis.
    for (let tick = 0; tick < 960; tick++) {
      const playerPos =
        tick < 240
          ? { x: 40, z: 40 }
          : tick < 420
            ? { x: 15.0, z: 11.0 }
            : tick < 660
              ? { x: 40, z: 40 }
              : { x: 23.5, z: 30.8 };

      barksA.push(
        ...stepHubRoutines(simA, {
          playerX: playerPos.x,
          playerZ: playerPos.z,
          kband: 0,
        }),
      );
      barksB.push(
        ...stepHubRoutines(simB, {
          playerX: playerPos.x,
          playerZ: playerPos.z,
          kband: 0,
        }),
      );
      stepHubRoutines(simOther, {
        playerX: playerPos.x,
        playerZ: playerPos.z,
        kband: 0,
      });

      const pellA = getNpc(simA, 'pell');
      observedStates.add(pellA.state);
      observedWaypoints.add(pellA.waypointIndex);
    }

    expect(snapshotHubRoutines(simA)).toEqual(snapshotHubRoutines(simB));
    expect(barksA).toEqual(barksB);
    expect(observedStates.has('dwelling')).toBe(true);
    expect(observedStates.has('moving')).toBe(true);
    expect(observedStates.has('paused_facing')).toBe(true);
    expect(observedWaypoints.size).toBeGreaterThanOrEqual(2);

    const snapA = snapshotHubRoutines(simA);
    const snapOther = snapshotHubRoutines(simOther);
    expect(snapA.npcs.some((npc, i) => npc.lastBark !== snapOther.npcs[i]?.lastBark)).toBe(true);
  });

  it('pauses waypoint movement and smoothly rotates to face K-04 within 3.5 m, then resumes on departure', () => {
    const sim = createHubRoutinesSim(13, {
      schedules: {
        pell: {
          moveSpeed: 1.5,
          waypoints: [
            { x: 0, z: 0, yaw: 0, activity: 'sorting_crates', dwellS: 0.2 },
            { x: 10, z: 0, yaw: Math.PI / 2, activity: 'checking_manifest', dwellS: 1.0 },
          ],
        },
      },
    });

    // Advance until Pell is actively moving east (+X) toward waypoint 1.
    for (let i = 0; i < 60; i++) {
      stepHubRoutines(sim, { playerX: 50, playerZ: 50 });
    }
    const moving = getNpc(sim, 'pell');
    expect(moving.state).toBe('moving');
    expect(moving.x).toBeGreaterThan(0.1);
    const yawBeforePause = moving.facingYaw;

    // Place K-04 2.5 m north (-Z) of Pell (within 3.5 m proximity radius; targetYaw = PI).
    const px = moving.x;
    const pz = moving.z - 2.5;
    const expectedFaceYaw = Math.atan2(px - moving.x, pz - moving.z);

    stepHubRoutines(sim, { playerX: px, playerZ: pz });
    const pausedTick1 = getNpc(sim, 'pell');
    expect(pausedTick1.state).toBe('paused_facing');
    expect(pausedTick1.paused).toBe(true);
    expect(pausedTick1.inProximity).toBe(true);
    // Position freezes immediately while paused.
    expect(pausedTick1.x).toBe(moving.x);
    expect(pausedTick1.z).toBe(moving.z);
    // Smooth angular turn: progresses toward K-04 without snapping instantaneously in one tick.
    expect(angleDelta(pausedTick1.facingYaw, yawBeforePause)).toBeGreaterThan(0.01);
    expect(angleDelta(pausedTick1.facingYaw, expectedFaceYaw)).toBeGreaterThan(0.1);

    // Hold K-04 within 3.5 m for 2 seconds: position stays frozen and facingYaw converges to K-04.
    for (let i = 0; i < 120; i++) {
      stepHubRoutines(sim, { playerX: px, playerZ: pz });
    }
    const pausedSettled = getNpc(sim, 'pell');
    expect(pausedSettled.x).toBe(moving.x);
    expect(pausedSettled.z).toBe(moving.z);
    expect(angleDelta(pausedSettled.facingYaw, expectedFaceYaw)).toBeLessThan(0.05);

    // K-04 departs beyond 3.5 m: Pell unpauses and resumes moving toward waypoint 1.
    for (let i = 0; i < 60; i++) {
      stepHubRoutines(sim, { playerX: 50, playerZ: 50 });
    }
    const resumed = getNpc(sim, 'pell');
    expect(resumed.paused).toBe(false);
    expect(resumed.inProximity).toBe(false);
    expect(resumed.x).toBeGreaterThan(pausedSettled.x + 0.3);
  });

  it('places the 3 ambient crew on shift-dependent patrol paths or rest benches across alpha, beta, and gamma', () => {
    const snapshotsByShift = HUB_SHIFT_CYCLES.map((shiftCycle) => {
      const sim = createHubRoutinesSim(19, { shiftCycle });
      // Advance 5 seconds with K-04 far away so patrols move along their routes while bench crew stay resting.
      stepHubRoutines(sim, { playerX: 90, playerZ: 90, dt: 5.0 });
      return snapshotHubRoutines(sim);
    });

    const [alpha, beta, gamma] = snapshotsByShift;
    expect(alpha).toBeDefined();
    expect(beta).toBeDefined();
    expect(gamma).toBeDefined();

    for (const crewId of AMBIENT_CREW_IDS) {
      const a = alpha?.npcs.find((n) => n.id === crewId);
      const b = beta?.npcs.find((n) => n.id === crewId);
      const g = gamma?.npcs.find((n) => n.id === crewId);
      expect(a).toBeDefined();
      expect(b).toBeDefined();
      expect(g).toBeDefined();

      // Each shift cycle occupies distinct positions/schedules.
      const distinctPositions = new Set([
        `${a?.x.toFixed(2)},${a?.z.toFixed(2)}`,
        `${b?.x.toFixed(2)},${b?.z.toFixed(2)}`,
        `${g?.x.toFixed(2)},${g?.z.toFixed(2)}`,
      ]);
      expect(distinctPositions.size).toBe(3);
    }

    // Off-shift runner is stationary on bench in alpha/beta, and patrols in gamma.
    const runnerAlphaBench = getShiftSchedule('offshift_runner', 'alpha').waypoints[0];
    const runnerAlphaSnap = alpha?.npcs.find((n) => n.id === 'offshift_runner');
    expect(runnerAlphaSnap?.x).toBe(runnerAlphaBench?.x);
    expect(runnerAlphaSnap?.z).toBe(runnerAlphaBench?.z);
    expect(runnerAlphaSnap?.activity).toBe('bench_rest');

    const runnerGammaSnap = gamma?.npcs.find((n) => n.id === 'offshift_runner');
    expect(runnerGammaSnap?.waypointCount).toBeGreaterThan(1);
    expect(runnerGammaSnap?.activity).toBe('recovery_walk');
  });

  it('triggers cooldown-gated proximity barks and tracks Sutra, Yuka, and Tracery usage', () => {
    const yukaBefore = usageCount('yuka');
    const sutraBefore = usageCount('@yantra-core/sutra');
    const traceryBefore = usageCount('tracery-grammar');

    const sim = createHubRoutinesSim(29, { barkCooldownS: 6.0 });
    const solisStart = getNpc(sim, 'solis');

    // Outside 3.5 m -> no proximity bark fires.
    const farEvents = stepHubRoutines(sim, { playerX: 90, playerZ: 90, dt: 2.0, kband: 0 });
    expect(farEvents).toHaveLength(0);
    expect(getNpc(sim, 'solis').barkCount).toBe(0);

    // Move within 3.5 m of Solis -> immediate proximity bark fires with cooldown active.
    const solisNow = getNpc(sim, 'solis');
    const nearEvents = stepHubRoutines(sim, {
      playerX: solisNow.x,
      playerZ: solisNow.z - 2.0,
      kband: 0,
    });
    expect(nearEvents.some((e) => e.npcId === 'solis')).toBe(true);
    const afterFirstBark = getNpc(sim, 'solis');
    expect(afterFirstBark.barkCount).toBe(1);
    expect(afterFirstBark.barkCooldown).toBeCloseTo(6.0, 2);
    expect(afterFirstBark.lastBark.length).toBeGreaterThan(20);
    expect(afterFirstBark.lastBark).not.toContain('#');
    expect(BANNED_FILM_AND_SET_TERMS.test(afterFirstBark.lastBark)).toBe(false);
    expect(solisStart.id).toBe('solis');

    // Stay in range for 4.0 seconds (< 6.0 s cooldown): strictly zero duplicate barks.
    const duringCooldown = stepHubRoutines(sim, {
      playerX: afterFirstBark.x,
      playerZ: afterFirstBark.z - 2.0,
      dt: 4.0,
      kband: 0,
    });
    expect(duringCooldown.filter((e) => e.npcId === 'solis')).toHaveLength(0);
    expect(getNpc(sim, 'solis').barkCount).toBe(1);
    expect(getNpc(sim, 'solis').barkCooldown).toBeGreaterThan(0);

    // Step another 2.5 seconds -> cooldown expires and a second proximity bark fires.
    const afterCooldown = stepHubRoutines(sim, {
      playerX: afterFirstBark.x,
      playerZ: afterFirstBark.z - 2.0,
      dt: 2.5,
      kband: 0,
    });
    expect(afterCooldown.filter((e) => e.npcId === 'solis')).toHaveLength(1);
    const afterSecondBark = getNpc(sim, 'solis');
    expect(afterSecondBark.barkCount).toBe(2);
    expect(afterSecondBark.lastBarkTick).toBeGreaterThan(afterFirstBark.lastBarkTick);

    expect(usageCount('yuka')).toBeGreaterThan(yukaBefore);
    expect(usageCount('@yantra-core/sutra')).toBeGreaterThan(sutraBefore);
    expect(usageCount('tracery-grammar')).toBeGreaterThan(traceryBefore);
  });

  it('enforces 100% grounded hard sci-fi at kband == 0 with zero banned terms and subtle slips at kband >= 1', () => {
    expect(computeKband(0)).toBe(0);
    expect(computeKband(24)).toBe(0);
    expect(computeKband(25)).toBe(1);
    expect(computeKband(54)).toBe(1);
    expect(computeKband(55)).toBe(2);

    const k0Lines = new Set<string>();
    const k1Lines = new Set<string>();
    const k2Lines = new Set<string>();

    for (let seed = 1; seed <= 8; seed++) {
      for (const npcId of HUB_ROUTINE_NPC_IDS) {
        for (let idx = 0; idx < 4; idx++) {
          const line0 = generateRoutineBark(seed, npcId, idx, 0);
          expect(line0.length).toBeGreaterThan(20);
          expect(line0).not.toContain('#');
          expect(BANNED_FILM_AND_SET_TERMS.test(line0)).toBe(false);
          k0Lines.add(line0);

          const line1 = generateRoutineBark(seed, npcId, idx, 1);
          expect(line1.length).toBeGreaterThan(20);
          expect(line1).not.toContain('#');
          expect(line1).not.toBe(line0);
          k1Lines.add(line1);

          const line2 = generateRoutineBark(seed, npcId, idx, 2);
          expect(line2.length).toBeGreaterThan(20);
          expect(line2).not.toContain('#');
          expect(line2).not.toBe(line0);
          k2Lines.add(line2);
        }
      }
    }

    expect(k0Lines.size).toBeGreaterThan(20);
    expect(k1Lines.size).toBeGreaterThan(10);
    expect(k2Lines.size).toBeGreaterThan(10);
    expect([...k0Lines].filter((line) => k1Lines.has(line) || k2Lines.has(line))).toEqual([]);
  });
});
