import { describe, expect, test } from 'vitest';
import { HEX_R, hexToWorld } from '../../../src/sim/core';
import { Surface } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { circleFree } from '../../../src/sim/systems/collide';
import {
  DODGE_BUFFER_STEPS,
  dodgeStepDistance,
  getSurfaceTraction,
  LOCOMOTION_STEP_S,
  LOCOMOTION_TUNING,
  projectTangentialSlide,
  resolveLocomotionSurface,
  SURFACE_TRACTION,
  stepDodgeBuffer,
  stepVelocityRamp,
} from '../../../src/sim/systems/heroLocomotion';
import { DODGE, PLAYER } from '../../../src/sim/tuning';
import { Paint } from '../../../src/sim/world/events';
import { Velocity } from '../../../src/sim/world/traits';
import {
  actions,
  equipWeapon,
  must,
  placePlayer,
  player,
  playerPos,
  playerRec,
  refSim,
  run,
} from './helpers';

const DT = LOCOMOTION_STEP_S;
const MAX_SPEED = LOCOMOTION_TUNING.baseSpeed;

describe('heroLocomotion', () => {
  test('exposes tuning constants and surface traction table', () => {
    expect(DODGE_BUFFER_STEPS).toBe(8);
    expect(LOCOMOTION_TUNING.dodgeBufferSteps).toBe(8);
    expect(Object.keys(LOCOMOTION_TUNING.surfaces).sort()).toEqual([
      'concrete',
      'cyan_paint',
      'ferrofluid',
      'wet_asphalt',
    ]);
    expect(SURFACE_TRACTION.wet_asphalt.decelMult).toBeCloseTo(0.78);
    expect(SURFACE_TRACTION.cyan_paint.speedMult).toBeCloseTo(1.25);
    expect(SURFACE_TRACTION.cyan_paint.accelMult).toBeCloseTo(1.2);
    expect(SURFACE_TRACTION.ferrofluid.speedMult).toBeLessThan(1);
    expect(SURFACE_TRACTION.ferrofluid.accelMult).toBeLessThan(1);

    expect(resolveLocomotionSurface(Surface.CONCRETE, Paint.NONE)).toBe('concrete');
    expect(resolveLocomotionSurface(Surface.ASPHALT, Paint.NONE)).toBe('wet_asphalt');
    expect(resolveLocomotionSurface(Surface.CONCRETE, Paint.CYAN)).toBe('cyan_paint');
    expect(resolveLocomotionSurface(Surface.FLOODED, Paint.NONE, true)).toBe('ferrofluid');
    expect(resolveLocomotionSurface(Surface.CONCRETE, Paint.OCHRE)).toBe('ferrofluid');
    expect(getSurfaceTraction(Surface.ASPHALT, Paint.NONE)).toEqual(SURFACE_TRACTION.wet_asphalt);
  });

  test('snappy start reaches >= 55% on step 1 and 100% within 3 steps, then dry-stops with zero overshoot', () => {
    let vx = 0;
    let vz = 0;
    const speeds: number[] = [];

    for (let i = 0; i < 3; i++) {
      ({ vx, vz } = stepVelocityRamp(vx, vz, 1, 0, MAX_SPEED, SURFACE_TRACTION.concrete, DT));
      speeds.push(Math.hypot(vx, vz));
    }

    expect(speeds[0]).toBeGreaterThanOrEqual(MAX_SPEED * 0.55);
    expect(speeds[2]).toBeCloseTo(MAX_SPEED, 5);
    expect(vz).toBe(0);

    for (let i = 0; i < 3; i++) {
      ({ vx, vz } = stepVelocityRamp(vx, vz, 0, 0, MAX_SPEED, SURFACE_TRACTION.concrete, DT));
      // Never reverses past zero (zero overshoot).
      expect(vx).toBeGreaterThanOrEqual(0);
    }

    expect(vx).toBe(0);
    expect(vz).toBe(0);

    // Sub-epsilon drift snaps straight to rest on dry floor.
    const snapped = stepVelocityRamp(0.04, -0.02, 0, 0, MAX_SPEED, SURFACE_TRACTION.concrete, DT);
    expect(snapped).toEqual({ vx: 0, vz: 0 });
  });

  test('30-degree micro-turn retains >= 90% speed while 180-degree reversal pivots faster than linear clamp', () => {
    const angle30 = (30 * Math.PI) / 180;
    const wishX = Math.cos(angle30);
    const wishZ = Math.sin(angle30);

    let microVx: number = MAX_SPEED;
    let microVz = 0;
    for (let i = 0; i < 2; i++) {
      ({ vx: microVx, vz: microVz } = stepVelocityRamp(
        microVx,
        microVz,
        wishX,
        wishZ,
        MAX_SPEED,
        SURFACE_TRACTION.concrete,
        DT,
      ));
    }
    const microSpeed = Math.hypot(microVx, microVz);
    expect(microSpeed).toBeGreaterThanOrEqual(MAX_SPEED * 0.9);
    expect(Math.atan2(microVz, microVx)).toBeCloseTo(angle30, 3);

    // Compare 180-degree reversal against a naive linear clamp of maxSpeed / accelSteps per step.
    let pivotVx: number = MAX_SPEED;
    let pivotVz = 0;
    let naiveVx: number = MAX_SPEED;
    const naiveDv = MAX_SPEED / LOCOMOTION_TUNING.accelSteps;

    for (let step = 1; step <= 4; step++) {
      ({ vx: pivotVx, vz: pivotVz } = stepVelocityRamp(
        pivotVx,
        pivotVz,
        -1,
        0,
        MAX_SPEED,
        SURFACE_TRACTION.concrete,
        DT,
      ));
      naiveVx = Math.max(-MAX_SPEED, naiveVx - naiveDv);
      // Pivot braking moves toward -MAX_SPEED strictly faster at every step.
      expect(pivotVx).toBeLessThan(naiveVx);
    }
    expect(pivotVx).toBeCloseTo(-MAX_SPEED, 5);
    expect(pivotVz).toBe(0);
  });

  test('surface traction differentiates wet_asphalt momentum, ferrofluid drag, and cyan_paint boost', () => {
    // 1) Wet asphalt decays slower than dry concrete while still settling cleanly to rest.
    let concVx: number = MAX_SPEED;
    let wetVx: number = MAX_SPEED;
    for (let i = 0; i < 2; i++) {
      concVx = stepVelocityRamp(concVx, 0, 0, 0, MAX_SPEED, SURFACE_TRACTION.concrete, DT).vx;
      wetVx = stepVelocityRamp(wetVx, 0, 0, 0, MAX_SPEED, SURFACE_TRACTION.wet_asphalt, DT).vx;
      expect(wetVx).toBeGreaterThan(concVx);
    }
    for (let i = 0; i < 8; i++) {
      wetVx = stepVelocityRamp(wetVx, 0, 0, 0, MAX_SPEED, SURFACE_TRACTION.wet_asphalt, DT).vx;
    }
    expect(wetVx).toBe(0);

    // 2) Ferrofluid applies both acceleration drag and lower peak speed.
    let ferroVx = 0;
    let dryVx = 0;
    const ferroSamples: number[] = [];
    for (let i = 0; i < 10; i++) {
      ferroVx = stepVelocityRamp(ferroVx, 0, 1, 0, MAX_SPEED, SURFACE_TRACTION.ferrofluid, DT).vx;
      dryVx = stepVelocityRamp(dryVx, 0, 1, 0, MAX_SPEED, SURFACE_TRACTION.concrete, DT).vx;
      ferroSamples.push(ferroVx);
      expect(ferroVx).toBeLessThan(dryVx);
    }
    expect(ferroSamples[9]).toBeCloseTo(MAX_SPEED * SURFACE_TRACTION.ferrofluid.speedMult, 5);

    // 3) Cyan paint boosts top speed to 1.25x base speed.
    let cyanVx = 0;
    for (let i = 0; i < 10; i++) {
      cyanVx = stepVelocityRamp(cyanVx, 0, 1, 0, MAX_SPEED, SURFACE_TRACTION.cyan_paint, DT).vx;
    }
    expect(cyanVx).toBeCloseTo(MAX_SPEED * 1.25, 5);
  });

  test('projectTangentialSlide preserves tangential speed on 30-deg grazing wall contact', () => {
    const grazeAngle = (30 * Math.PI) / 180;
    const vx = Math.cos(grazeAngle) * MAX_SPEED;
    const vz = Math.sin(grazeAngle) * MAX_SPEED;
    // Wall along +x with outward normal pointing -z.
    const slid = projectTangentialSlide(vx, vz, 0, -1);
    expect(slid.vx).toBeCloseTo(vx, 6);
    expect(slid.vz).toBeCloseTo(0, 6);

    // Velocity pointing away from wall (dot >= 0) is preserved verbatim.
    const away = projectTangentialSlide(vx, -vz, 0, -1);
    expect(away.vx).toBeCloseTo(vx, 6);
    expect(away.vz).toBeCloseTo(-vz, 6);

    // Zero normal returns velocity safely unchanged.
    expect(projectTangentialSlide(vx, vz, 0, 0)).toEqual({ vx, vz });
  });

  test('running along a wall and clipping a corner by up to 0.25 m carries K-04 past it', () => {
    for (const clip of [0.05, 0.15, 0.25]) {
      const sim = refSim(7);
      const wall = hexToWorld(12, 12);
      sim.nav.walk[12 * sim.nav.w + 12] = 0;
      placePlayer(sim, wall.x - 1.2, wall.z - (HEX_R + PLAYER.radius - clip));
      let last = playerPos(sim).x;
      for (let i = 0; i < 20; i++) {
        step(sim, actions({ moveX: 1 }));
        const { x, z } = playerPos(sim);
        expect(x, `clip ${clip}, step ${i}`).toBeGreaterThan(last);
        expect(circleFree(sim.nav, x, z, PLAYER.radius - 1e-3)).toBe(true);
        last = x;
      }
      expect(last).toBeGreaterThan(wall.x + 0.5);
    }
  });

  test('K-04 slides along a straight wall on every step of a 30-degree graze', () => {
    const sim = refSim(7);
    const row = 12;
    for (let q = 0; q < sim.nav.w; q++) sim.nav.walk[row * sim.nav.w + q] = 0;
    const wall = hexToWorld(8, row);
    placePlayer(sim, wall.x, wall.z - (HEX_R + PLAYER.radius + 0.3));
    let last = playerPos(sim).x;
    for (let i = 0; i < 30; i++) {
      step(sim, actions({ moveX: Math.cos(Math.PI / 6), moveZ: Math.sin(Math.PI / 6) }));
      const { x, z } = playerPos(sim);
      expect(x, `step ${i}`).toBeGreaterThan(last);
      expect(circleFree(sim.nav, x, z, PLAYER.radius - 1e-3)).toBe(true);
      last = x;
    }
    expect(last).toBeGreaterThan(wall.x + 2);
  });

  test('K-04 stops on wet asphalt in the same two steps as on dry concrete', () => {
    const slide = (surface: number) => {
      const sim = refSim(7);
      sim.level.surface.fill(surface);
      placePlayer(sim, 6, 12);
      run(sim, actions({ moveX: 1 }), 5);
      const speeds: number[] = [];
      for (let i = 0; i < 2; i++) {
        step(sim, actions());
        speeds.push(playerRec(sim).speed);
      }
      return speeds;
    };
    expect(slide(Surface.ASPHALT)).toEqual(slide(Surface.CONCRETE));
    expect(slide(Surface.ASPHALT)[1]).toBe(0);
  });

  test('stepDodgeBuffer buffers for 8 steps, cancels immediately into attack recovery, and expires cleanly', () => {
    // Immediate execution when already ready.
    const immediate = stepDodgeBuffer(0, true, true, false);
    expect(immediate).toEqual({ triggerDodge: true, cancelAttack: false, bufferSteps: 0 });

    // Buffered during attack active frames, then canceled on exact first step of recovery (3 steps later).
    let buf = 0;
    let res = stepDodgeBuffer(buf, true, false, false);
    expect(res).toEqual({ triggerDodge: false, cancelAttack: false, bufferSteps: 8 });
    buf = res.bufferSteps;

    for (let i = 0; i < 2; i++) {
      res = stepDodgeBuffer(buf, false, false, false);
      expect(res.triggerDodge).toBe(false);
      buf = res.bufferSteps;
    }
    expect(buf).toBe(6);

    const cancel = stepDodgeBuffer(buf, false, false, true);
    expect(cancel).toEqual({ triggerDodge: true, cancelAttack: true, bufferSteps: 0 });

    // Expiration after 8 blocked steps.
    let expireBuf = stepDodgeBuffer(0, true, false, false).bufferSteps;
    for (let i = 0; i < DODGE_BUFFER_STEPS; i++) {
      const stepRes = stepDodgeBuffer(expireBuf, false, false, false);
      expect(stepRes.triggerDodge).toBe(false);
      expireBuf = stepRes.bufferSteps;
    }
    expect(expireBuf).toBe(0);
    expect(stepDodgeBuffer(expireBuf, false, true, false)).toEqual({
      triggerDodge: false,
      cancelAttack: false,
      bufferSteps: 0,
    });
  });

  test('is bit-for-bit deterministic across repeated simulation runs', () => {
    const runSequence = () => {
      let vx = 0;
      let vz = 0;
      let px = 0.5;
      let pz = 0;
      let buffer = 0;
      const trace: string[] = [];

      for (let step = 0; step < 30; step++) {
        const wishX = step < 18 ? 1 : 0;
        const wishZ = step >= 6 && step < 12 ? 0.5 : 0;
        const traction = step < 15 ? SURFACE_TRACTION.concrete : SURFACE_TRACTION.wet_asphalt;
        ({ vx, vz } = stepVelocityRamp(vx, vz, wishX, wishZ, MAX_SPEED, traction, DT));
        const slid = projectTangentialSlide(vx, vz, 0, -1);
        px += slid.vx * DT;
        pz += slid.vz * DT;
        const dodge = stepDodgeBuffer(buffer, step === 4, false, step === 9);
        buffer = dodge.bufferSteps;
        trace.push(`${step}:${px.toFixed(6)},${pz.toFixed(6)}:${dodge.triggerDodge ? 'D' : buffer}`);
      }
      return trace;
    };

    expect(runSequence()).toEqual(runSequence());
  });

  test('live playerStep integrates snappy step-1 accel, zero-overshoot stop, and buffered dodge-cancel', () => {
    const sim = refSim(7);
    placePlayer(sim, 6, 12);

    // Step 1 acceleration reaches >= 55% of top speed immediately.
    step(sim, actions({ moveX: 1 }));
    expect(playerRec(sim).speed).toBeGreaterThanOrEqual(PLAYER.speed * 0.55);

    // Ramp to top speed, then release input: stops cleanly at 0 with zero overshoot.
    run(sim, actions({ moveX: 1 }), 4);
    expect(playerRec(sim).speed).toBeCloseTo(PLAYER.speed, 4);
    for (let i = 0; i < 3; i++) {
      step(sim, actions());
      const v = must(player(sim).get(Velocity));
      expect(v.x).toBeGreaterThanOrEqual(0);
    }
    expect(playerRec(sim).speed).toBe(0);
    expect(must(player(sim).get(Velocity))).toEqual({ x: 0, z: 0 });

    // Buffered dodge-cancel: equip halberd, start attack, and press dodge 3 steps before recovery.
    // Attack continues through active frames, then buffered dodge cancels immediately on recovery entry.
    equipWeapon(sim, 'halberd');
    step(sim, actions({ attack: true, aimX: 16, aimZ: 12 }));
    expect(playerRec(sim).state).toBe('attack');
    const recoveryStart = sim.p.windup + sim.p.active;
    run(sim, actions(), recoveryStart - 4);
    expect(playerRec(sim).state).toBe('attack');
    step(sim, actions({ dodge: true, moveX: 1 })); // 3 steps before recovery: buffered, still attacking
    expect(playerRec(sim).state).toBe('attack');
    run(sim, actions(), 2); // still in active frames
    expect(playerRec(sim).state).toBe('attack');
    step(sim, actions()); // enters recovery (stateSteps === recoveryStart): buffered dodge fires
    expect(playerRec(sim).state).toBe('dodge');
  });
});

test('each dodge travels the equipped distance with strictly decreasing steps', () => {
  for (const scale of [1, 1.25]) {
    let last = Infinity;
    let total = 0;
    for (let i = 0; i < DODGE.steps; i++) {
      const distance = dodgeStepDistance(i, scale);
      expect(distance).toBeGreaterThan(0);
      expect(distance).toBeLessThan(last);
      last = distance;
      total += distance;
    }
    expect(total).toBeCloseTo(DODGE.distance * scale, 10);
  }
});
