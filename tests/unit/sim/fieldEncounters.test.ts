import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { usageCount } from '../../../src/shared/usage';
import {
  createFieldEncountersSim,
  FIELD_ENCOUNTER_CONSTANTS,
  snapshotFieldEncounters,
  stepFieldEncounters,
} from '../../../src/sim/world/fieldEncounters';

const BANNED_FILM_TERMS =
  /\b(movie|film|director|greenroom|gaffer|take|cut|audience|actor|cast|rehearsal|script|soundstage|clapper|backstage|cinema)\b/i;

function angleDelta(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

describe('Zone 1 (corroded_noir) Field Encounters simulation (src/sim/world/fieldEncounters.ts)', () => {
  it('initializes call-boxes and sump mechanic with frozen, timestamp-free snapshots', () => {
    const sim = createFieldEncountersSim(7, {
      intercoms: [{ id: 'box_a', x: 4, z: 6 }],
      mechanics: [{ id: 'mech_a', x: 12, z: 16, defaultYaw: Math.PI / 2 }],
    });

    const snap = snapshotFieldEncounters(sim);
    expect(snap.seed).toBe(7);
    expect(snap.tick).toBe(0);
    expect(snap.elapsedS).toBe(0);
    expect('timestamp' in snap).toBe(false);

    expect(snap.intercoms).toHaveLength(1);
    expect(snap.intercoms[0]).toMatchObject({
      id: 'box_a',
      assetId: 'ph_b3_korean_public_payphone_01.glb',
      x: 4,
      z: 6,
      state: 'idle',
    });

    expect(snap.mechanics).toHaveLength(1);
    expect(snap.mechanics[0]).toMatchObject({
      id: 'mech_a',
      landmarkAssetId: FIELD_ENCOUNTER_CONSTANTS.mechanicLandmarkAssetId,
      x: 12,
      z: 16,
      defaultYaw: Math.PI / 2,
      state: 'guarded',
      patienceSteps: 0,
      patienceRequiredSteps: FIELD_ENCOUNTER_CONSTANTS.mechanicPatienceSteps,
    });

    expect(Object.isFrozen(snap)).toBe(true);
    expect(Object.isFrozen(snap.intercoms)).toBe(true);
    expect(Object.isFrozen(snap.mechanics)).toBe(true);
    expect(Object.isFrozen(snap.intercoms[0])).toBe(true);
    expect(Object.isFrozen(snap.mechanics[0])).toBe(true);
  });

  it('transitions wall intercom idle -> ringing at <= 4.5 m and keeps ringing afterwards', () => {
    const sim = createFieldEncountersSim(101, {
      intercoms: [{ id: 'box_01', x: 0, z: 0 }],
      mechanics: [],
    });

    // Outside 4.5 m: stays idle and silent
    stepFieldEncounters(sim, { playerX: 0, playerZ: 4.6 });
    expect(snapshotFieldEncounters(sim).intercoms[0]?.state).toBe('idle');
    // Boundary 4.5 m: transitions idle -> ringing
    stepFieldEncounters(sim, { playerX: 0, playerZ: 4.5 });
    expect(snapshotFieldEncounters(sim).intercoms[0]?.state).toBe('ringing');

    stepFieldEncounters(sim, { playerX: 20, playerZ: 20 });
    expect(snapshotFieldEncounters(sim).intercoms[0]?.state).toBe('ringing');
  });

  it('is 100% deterministic for identical input', () => {
    const execute = (seed: number) => {
      const sim = createFieldEncountersSim(seed, {
        intercoms: [{ id: 'box_sync', x: 0, z: 0 }],
        mechanics: [{ id: 'mech_sync', x: 10, z: 0, defaultYaw: 0 }],
      });

      for (let i = 0; i < 15; i++) {
        stepFieldEncounters(sim, { playerX: 0, playerZ: 3 });
      }

      for (let i = 0; i < 180; i++) {
        stepFieldEncounters(sim, { playerX: 10, playerZ: 2.5 });
      }
      return snapshotFieldEncounters(sim);
    };

    expect(execute(77)).toEqual(execute(77));
  });

  it('steers sump-pump mechanic facing smoothly toward K-04 via Yuka and returns when K-04 leaves', () => {
    const yukaBefore = usageCount('yuka');
    const sim = createFieldEncountersSim(19, {
      intercoms: [],
      mechanics: [{ id: 'sump_01', x: 0, z: 0, defaultYaw: 0 }],
    });

    // K-04 stands 3.0 m east (+X) -> target yaw is +PI/2
    const targetYaw = Math.PI / 2;
    stepFieldEncounters(sim, { playerX: 3.0, playerZ: 0 });
    const afterOne = snapshotFieldEncounters(sim).mechanics[0];
    expect(afterOne?.x).toBe(0);
    expect(afterOne?.z).toBe(0);
    expect(angleDelta(afterOne?.facingYaw ?? 0, 0)).toBeGreaterThan(0.01);
    expect(angleDelta(afterOne?.facingYaw ?? 0, targetYaw)).toBeGreaterThan(0.1);

    for (let i = 0; i < 120; i++) {
      stepFieldEncounters(sim, { playerX: 3.0, playerZ: 0 });
    }
    const afterTurn = snapshotFieldEncounters(sim).mechanics[0];
    expect(angleDelta(afterTurn?.facingYaw ?? 0, targetYaw)).toBeLessThan(0.05);

    // K-04 departs beyond 6.0 m -> mechanic turns back toward defaultYaw (0)
    for (let i = 0; i < 120; i++) {
      stepFieldEncounters(sim, { playerX: 12.0, playerZ: 0 });
    }
    const afterReturn = snapshotFieldEncounters(sim).mechanics[0];
    expect(angleDelta(afterReturn?.facingYaw ?? 0, 0)).toBeLessThan(0.05);
    expect(usageCount('yuka')).toBeGreaterThan(yukaBefore);
  });

  it('rewards 180 fixed steps of non-hostile patience within 3.5 m with trust via Sutra', () => {
    const sutraBefore = usageCount('@yantra-core/sutra');
    const sim = createFieldEncountersSim(33, {
      intercoms: [],
      mechanics: [{ id: 'sump_01', x: 0, z: 0 }],
    });

    // Outside 3.5 m: patience does not increment, stays guarded
    for (let i = 0; i < 30; i++) {
      stepFieldEncounters(sim, { playerX: 0, playerZ: 4.0 });
    }
    expect(snapshotFieldEncounters(sim).mechanics[0]).toMatchObject({
      state: 'guarded',
      patienceSteps: 0,
    });

    // Wait 179 steps inside 3.5 m: stays weapon_lowered_wait
    for (let i = 0; i < 179; i++) {
      stepFieldEncounters(sim, { playerX: 0, playerZ: 3.5 });
    }
    expect(snapshotFieldEncounters(sim).mechanics[0]).toMatchObject({
      state: 'weapon_lowered_wait',
      patienceSteps: 179,
    });

    // Step 180 (3.0 s): transitions to trusted_trade
    stepFieldEncounters(sim, { playerX: 0, playerZ: 3.5 });
    expect(snapshotFieldEncounters(sim).mechanics[0]).toMatchObject({
      state: 'trusted_trade',
      patienceSteps: 180,
      patienceProgress: 1,
    });

    expect(usageCount('@yantra-core/sutra')).toBeGreaterThan(sutraBefore);
  });

  it('unlocks trusted_trade immediately when hasPellTip is true within 3.5 m', () => {
    const sim = createFieldEncountersSim(55, {
      intercoms: [],
      mechanics: [{ id: 'sump_pell', x: 5, z: 5 }],
    });

    // Outside 3.5 m with tip: still waits until K-04 approaches the grate
    stepFieldEncounters(sim, { playerX: 5, playerZ: 9.0, hasPellTip: true });
    expect(snapshotFieldEncounters(sim).mechanics[0]?.state).toBe('guarded');

    // Within 3.5 m with tip: immediately transitions to trusted_trade in 1 step
    stepFieldEncounters(sim, { playerX: 5, playerZ: 7.5, hasPellTip: true });
    const mech = snapshotFieldEncounters(sim).mechanics[0];
    expect(mech?.state).toBe('trusted_trade');
    expect(mech?.patienceSteps).toBe(180);
  });

  it('resets patience timer to 0 and reverts to guarded when playerAttacked is true within 6.0 m', () => {
    const sim = createFieldEncountersSim(64, {
      intercoms: [],
      mechanics: [{ id: 'sump_alert', x: 0, z: 0 }],
    });

    // Build 120 steps of patience
    for (let i = 0; i < 120; i++) {
      stepFieldEncounters(sim, { playerX: 0, playerZ: 2.0 });
    }
    expect(snapshotFieldEncounters(sim).mechanics[0]?.state).toBe('weapon_lowered_wait');
    expect(snapshotFieldEncounters(sim).mechanics[0]?.patienceSteps).toBe(120);

    // Attacking outside 6.0 m does NOT reset patience
    stepFieldEncounters(sim, { playerX: 0, playerZ: 6.1, playerAttacked: true });
    expect(snapshotFieldEncounters(sim).mechanics[0]?.patienceSteps).toBe(120);

    // Attacking within 6.0 m (even at 6.0 m boundary) resets patience to 0 and returns to guarded
    stepFieldEncounters(sim, { playerX: 0, playerZ: 6.0, playerAttacked: true });
    expect(snapshotFieldEncounters(sim).mechanics[0]).toMatchObject({
      state: 'guarded',
      patienceSteps: 0,
    });

    // Even if trusted_trade was reached, attacking within 6.0 m revokes trust
    stepFieldEncounters(sim, { playerX: 0, playerZ: 2.0, hasPellTip: true });
    expect(snapshotFieldEncounters(sim).mechanics[0]?.state).toBe('trusted_trade');
    stepFieldEncounters(sim, { playerX: 0, playerZ: 3.0, playerAttacked: true, hasPellTip: true });
    expect(snapshotFieldEncounters(sim).mechanics[0]).toMatchObject({
      state: 'guarded',
      patienceSteps: 0,
    });
  });

  it('keeps film-set terms, unseeded randomness and the wall clock out of the source', () => {
    const moduleSource = readFileSync(resolve(process.cwd(), 'src/sim/world/fieldEncounters.ts'), 'utf8');
    expect(BANNED_FILM_TERMS.test(moduleSource)).toBe(false);
    expect(moduleSource).not.toMatch(/\bMath\.random\s*\(/);
    expect(moduleSource).not.toMatch(/\bDate\.now\s*\(/);
  });
});
