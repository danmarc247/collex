import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createHubNpcSim,
  generateHubNpcBark,
  HUB_NPC_CONSTANTS,
  HUB_NPC_ROLES,
  snapshotHubNpcs,
  stepHubNpcs,
} from '../../../src/sim/npc/hubNpcs';
import { usageCount } from '../../../src/sim/usage';

const BANNED_FILM_TERMS =
  /\b(movie|film|director|greenroom|gaffer|take|cut|audience|actor|cast|rehearsal|script|soundstage|clapper|backstage|cinema)\b/i;

function angleDelta(a: number, b: number): number {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

function getOperator(sim: ReturnType<typeof createHubNpcSim>, index = 0) {
  const op = snapshotHubNpcs(sim).operators[index];
  if (!op) throw new Error(`missing operator at index ${index}`);
  return op;
}

describe('Hub I (Outpost-04) NPC AI & ambient behaviour (src/sim/npc/hubNpcs.ts)', () => {
  it('initializes the 3 Outpost-04 operators with custom anchors and immutable snapshots', () => {
    const sim = createHubNpcSim(7, {
      quartermaster: { x: 10, z: 10, consoleYaw: 0 },
    });
    const snap = snapshotHubNpcs(sim);

    expect(snap.seed).toBe(7);
    expect(snap.tick).toBe(0);
    expect(snap.elapsedS).toBe(0);
    expect(snap.operators.map((op) => op.id)).toEqual([...HUB_NPC_ROLES]);
    expect(snap.operators[0]?.x).toBe(10);
    expect(snap.operators[0]?.z).toBe(10);
    expect(snap.operators[0]?.consoleYaw).toBe(0);
    expect(snap.operators[0]?.callsign).toMatch(/^QM-04-[A-Z0-9]{2}$/);
    expect(snap.operators[1]?.callsign).toMatch(/^OPT-04-[A-Z0-9]{2}$/);
    expect(snap.operators[2]?.callsign).toMatch(/^ARC-04-[A-Z0-9]{2}$/);

    expect(Object.isFrozen(snap)).toBe(true);
    expect(Object.isFrozen(snap.operators)).toBe(true);
    for (const op of snap.operators) {
      expect(Object.isFrozen(op)).toBe(true);
      expect(op.state).toBe('idle_console');
    }
  });

  it('is 100% deterministic across identical seeds and varies across distinct seeds', () => {
    const simA = createHubNpcSim(42);
    const simB = createHubNpcSim(42);
    const simOther = createHubNpcSim(999);

    const path = [
      { x: 30, z: 30, ticks: 60 },
      { x: 17.2, z: 10.5, ticks: 90 },
      { x: 15.5, z: 10.5, ticks: 120 },
      { x: 23.5, z: 29.8, ticks: 180 },
      { x: 40, z: 40, ticks: 90 },
    ];

    for (const seg of path) {
      for (let i = 0; i < seg.ticks; i++) {
        stepHubNpcs(simA, seg.x, seg.z, HUB_NPC_CONSTANTS.fixedStepS);
        stepHubNpcs(simB, seg.x, seg.z, HUB_NPC_CONSTANTS.fixedStepS);
        stepHubNpcs(simOther, seg.x, seg.z, HUB_NPC_CONSTANTS.fixedStepS);
      }
    }

    const snapA = snapshotHubNpcs(simA);
    const snapB = snapshotHubNpcs(simB);
    const snapOther = snapshotHubNpcs(simOther);

    expect(snapA).toEqual(snapB);
    expect(snapA.operators.some((op, idx) => op.lastBark !== snapOther.operators[idx]?.lastBark)).toBe(true);
  });

  it('steers operator facing smoothly toward K-04 within 4.5 m via Yuka and returns to console heading when K-04 leaves', () => {
    const sim = createHubNpcSim(11, {
      quartermaster: { x: 0, z: 0, consoleYaw: 0 },
      optics_tech: { x: 30, z: 30, consoleYaw: Math.PI },
      telemetry_archivist: { x: -30, z: -30, consoleYaw: Math.PI / 2 },
    });

    // K-04 stands 3.5 m east (+X) of quartermaster -> target yaw is +PI/2.
    const targetYaw = Math.PI / 2;
    stepHubNpcs(sim, 3.5, 0, HUB_NPC_CONSTANTS.fixedStepS);
    const afterOne = getOperator(sim);
    expect(afterOne.x).toBe(0);
    expect(afterOne.z).toBe(0);
    // Smooth turn: moves toward +PI/2 without snapping instantaneously in a single 1/60s step.
    expect(angleDelta(afterOne.facingYaw, 0)).toBeGreaterThan(0.01);
    expect(angleDelta(afterOne.facingYaw, targetYaw)).toBeGreaterThan(0.1);

    for (let i = 0; i < 120; i++) {
      stepHubNpcs(sim, 3.5, 0, HUB_NPC_CONSTANTS.fixedStepS);
    }
    const afterTurn = getOperator(sim);
    expect(angleDelta(afterTurn.facingYaw, targetYaw)).toBeLessThan(0.05);

    // K-04 walks beyond 4.5 m -> operator steers back toward consoleYaw (0).
    for (let i = 0; i < 120; i++) {
      stepHubNpcs(sim, 12, 0, HUB_NPC_CONSTANTS.fixedStepS);
    }
    const afterReturn = getOperator(sim);
    expect(angleDelta(afterReturn.facingYaw, 0)).toBeLessThan(0.05);
  });

  it('transitions cleanly through Sutra states: idle_console -> notice_player -> greet_ready and tracks Kompute utility', () => {
    const sim = createHubNpcSim(17, {
      quartermaster: { x: 0, z: 0, consoleYaw: 0 },
      optics_tech: { x: 40, z: 40, consoleYaw: 0 },
      telemetry_archivist: { x: -40, z: -40, consoleYaw: 0 },
    });

    // Outside 4.5 m -> idle_console
    stepHubNpcs(sim, 0, 8, HUB_NPC_CONSTANTS.fixedStepS);
    const farOp = getOperator(sim);
    expect(farOp.state).toBe('idle_console');
    const farUtility = farOp.utilityScore;

    // Inside 4.5 m, outside 2.2 m -> notice_player
    stepHubNpcs(sim, 0, 3.4, HUB_NPC_CONSTANTS.fixedStepS);
    const noticeOp = getOperator(sim);
    expect(noticeOp.state).toBe('notice_player');
    expect(noticeOp.utilityScore).toBeGreaterThan(farUtility);

    // Inside 2.2 m -> greet_ready
    stepHubNpcs(sim, 0, 1.5, HUB_NPC_CONSTANTS.fixedStepS);
    const greetOp = getOperator(sim);
    expect(greetOp.state).toBe('greet_ready');
    expect(greetOp.utilityScore).toBeGreaterThan(noticeOp.utilityScore);

    // Departure back outside 4.5 m -> idle_console
    stepHubNpcs(sim, 0, 9, HUB_NPC_CONSTANTS.fixedStepS);
    const departedOp = getOperator(sim);
    expect(departedOp.state).toBe('idle_console');
  });

  it('emits gritty Outpost-04 Tracery barks on schedule and enforces cooldown against bark spam', () => {
    const yukaBefore = usageCount('yuka');
    const komputeBefore = usageCount('kompute');
    const sutraBefore = usageCount('@yantra-core/sutra');

    const sim = createHubNpcSim(23);

    let enteredBarking = false;
    let firstBarkTick = -1;
    let firstBarkText = '';

    // Advance up to 8 seconds (480 ticks) until quartermaster enters 'barking'.
    for (let i = 0; i < 480; i++) {
      stepHubNpcs(sim, 50, 50, HUB_NPC_CONSTANTS.fixedStepS);
      const qm = getOperator(sim);
      if (qm.state === 'barking' && !enteredBarking) {
        enteredBarking = true;
        firstBarkTick = qm.lastBarkTick;
        firstBarkText = qm.lastBark;
        expect(qm.barkCount).toBe(1);
        expect(qm.barkCooldown).toBeGreaterThan(0);
        expect(qm.lastBark.length).toBeGreaterThan(20);
        expect(qm.lastBark).not.toContain('#');
        expect(BANNED_FILM_TERMS.test(qm.lastBark)).toBe(false);
        break;
      }
    }

    expect(enteredBarking).toBe(true);
    expect(firstBarkTick).toBeGreaterThan(0);

    // Step through the bark duration (2.0 s) + part of cooldown (total 6.0 s = 360 ticks):
    // operator must return to idle_console and must NOT fire a second bark during cooldown.
    for (let i = 0; i < 360; i++) {
      stepHubNpcs(sim, 50, 50, HUB_NPC_CONSTANTS.fixedStepS);
    }
    const midCooldown = getOperator(sim);
    expect(midCooldown.state).toBe('idle_console');
    expect(midCooldown.barkCount).toBe(1);
    expect(midCooldown.lastBark).toBe(firstBarkText);
    expect(midCooldown.barkCooldown).toBeGreaterThan(0);

    // Step another 10 seconds (600 ticks): cooldown clears and a second bark fires.
    for (let i = 0; i < 600; i++) {
      stepHubNpcs(sim, 50, 50, HUB_NPC_CONSTANTS.fixedStepS);
    }
    const afterCooldown = getOperator(sim);
    expect(afterCooldown.barkCount).toBeGreaterThanOrEqual(2);
    expect(afterCooldown.lastBarkTick).toBeGreaterThan(firstBarkTick);

    expect(usageCount('yuka')).toBeGreaterThan(yukaBefore);
    expect(usageCount('kompute')).toBeGreaterThan(komputeBefore);
    expect(usageCount('@yantra-core/sutra')).toBeGreaterThan(sutraBefore);
  });

  it('produces pure hard sci-fi Tracery barks with zero banned film-set terms in output or module source', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) {
      for (const role of HUB_NPC_ROLES) {
        for (let idx = 0; idx < 3; idx++) {
          const line = generateHubNpcBark(seed, role, idx);
          expect(line.length).toBeGreaterThan(20);
          expect(line).not.toContain('#');
          expect(BANNED_FILM_TERMS.test(line)).toBe(false);
          seen.add(line);
        }
      }
    }
    expect(seen.size).toBeGreaterThan(15);

    const moduleSource = readFileSync(resolve(process.cwd(), 'src/sim/npc/hubNpcs.ts'), 'utf8');
    expect(BANNED_FILM_TERMS.test(moduleSource)).toBe(false);
  });
});
