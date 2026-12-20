import { describe, expect, test } from 'vitest';
import {
  computeEnemyHexCornerGlide,
  ENEMY_INERTIA_PROFILES,
  ENEMY_LOCOMOTION_ARCHETYPES,
  ENEMY_LOCOMOTION_STEP_S,
  ENEMY_LOCOMOTION_TUNING,
  type EnemyInertiaProfile,
  getEffectiveEnemyDecelRate,
  getEnemyInertiaProfile,
  projectEnemyTangentialSlide,
  resolveEnemySurfaceTraction,
  stepEnemyHexMove,
  stepEnemyVelocityRamp,
} from '../../../src/sim/ai/enemyLocomotion';
import { ENEMY_ROSTER } from '../../../src/sim/enemies/roster';
import { Paint } from '../../../src/sim/events';
import { HEX_APOTHEM, HEX_R, hexToWorld } from '../../../src/sim/hex';
import { type Level, Surface, Tile } from '../../../src/sim/level/schema';
import { buildNav } from '../../../src/sim/nav';
import { circleFree } from '../../../src/sim/systems/collide';
import { SURFACE_TRACTION } from '../../../src/sim/systems/heroLocomotion';

const DT = ENEMY_LOCOMOTION_STEP_S;

function buildTestNav(w: number, h: number, walls: [number, number][] = []) {
  const tiles = new Uint8Array(w * h).fill(Tile.FLOOR);
  for (const [c, r] of walls) {
    tiles[r * w + c] = Tile.WALL;
  }
  const level = { w, h, tiles, props: [] } as unknown as Level;
  return buildNav(level);
}

describe('enemyLocomotion', () => {
  test('exposes archetype inertia profiles synced with Sector 01 roster', () => {
    expect(ENEMY_LOCOMOTION_ARCHETYPES).toEqual(['standin', 'runner', 'enforcer', 'heretic', 'drone']);
    expect(ENEMY_LOCOMOTION_TUNING.stepS).toBeCloseTo(1 / 60, 8);

    for (const kind of ENEMY_LOCOMOTION_ARCHETYPES) {
      const profile = getEnemyInertiaProfile(kind);
      expect(profile).toEqual(ENEMY_INERTIA_PROFILES[kind]);
      expect(profile.maxSpeed).toBe(ENEMY_ROSTER[kind].speed);
      expect(profile.radius).toBe(ENEMY_ROSTER[kind].radius);
      expect(profile.flying).toBe(ENEMY_ROSTER[kind].flying);
      expect(profile.mass).toBeGreaterThan(0);
      expect(profile.friction).toBeGreaterThan(0);
      expect(profile.accelRate).toBeGreaterThan(0);
      expect(profile.decelRate).toBeGreaterThan(0);
      // Acceleration and effective deceleration are asymmetric across archetypes.
      expect(getEffectiveEnemyDecelRate(profile)).not.toBeCloseTo(profile.accelRate, 2);
    }

    // Flying drone ignores ground drag surfaces; grounded archetypes respect surface traction.
    expect(resolveEnemySurfaceTraction('drone', Surface.FLOODED, Paint.OCHRE, true)).toEqual(
      SURFACE_TRACTION.concrete,
    );
    expect(resolveEnemySurfaceTraction('standin', Surface.ASPHALT, Paint.NONE)).toEqual(
      SURFACE_TRACTION.wet_asphalt,
    );
    expect(resolveEnemySurfaceTraction('runner', Surface.CONCRETE, Paint.OCHRE)).toEqual(
      SURFACE_TRACTION.ferrofluid,
    );
  });

  test('enemy accelerates smoothly from standstill via concave logarithmic ramp without linear jumps', () => {
    for (const kind of ENEMY_LOCOMOTION_ARCHETYPES) {
      const profile = ENEMY_INERTIA_PROFILES[kind];
      let vx = 0;
      let vz = 0;
      const speeds: number[] = [];
      const deltas: number[] = [];
      let prevSpeed = 0;

      for (let i = 0; i < 40; i++) {
        ({ vx, vz } = stepEnemyVelocityRamp(vx, vz, 1, 0, profile, SURFACE_TRACTION.concrete, DT));
        const speed = Math.hypot(vx, vz);
        speeds.push(speed);
        deltas.push(speed - prevSpeed);
        prevSpeed = speed;
      }

      // Smooth start from rest: positive initial acceleration without jumping immediately near top speed.
      expect(speeds[0]).toBeGreaterThan(0);
      expect(speeds[0]).toBeLessThan(profile.maxSpeed * 0.35);

      // Strictly concave logarithmic approach: increments shrink monotonically as velocity builds.
      for (let i = 1; i < 12; i++) {
        expect(speeds[i]).toBeGreaterThan(speeds[i - 1] ?? 0);
        expect(deltas[i]).toBeLessThan(deltas[i - 1] ?? Number.POSITIVE_INFINITY);
      }

      // Approaches archetype maxSpeed smoothly without overshooting it.
      expect(speeds[39]).toBeGreaterThan(profile.maxSpeed * 0.94);
      expect(speeds[39]).toBeLessThanOrEqual(profile.maxSpeed);
      expect(vz).toBeCloseTo(0, 8);
    }
  });

  test('heavy enforcer exhibits extended logarithmic braking distance vs lightweight runner', () => {
    const measureBraking = (kind: 'enforcer' | 'runner', startSpeed: number) => {
      let vx = startSpeed;
      let vz = 0;
      let distance = 0;
      let steps = 0;
      const speeds: number[] = [];

      while (steps < 400) {
        ({ vx, vz } = stepEnemyVelocityRamp(vx, vz, 0, 0, kind, SURFACE_TRACTION.concrete, DT));
        const speed = Math.hypot(vx, vz);
        speeds.push(speed);
        distance += speed * DT;
        steps++;
        // Zero overshoot: velocity never reverses sign while braking.
        expect(vx).toBeGreaterThanOrEqual(0);
        expect(vz).toBe(0);
        if (speed === 0) break;
      }

      return { distance, steps, speeds };
    };

    // 1) Halting from each archetype's own top speed.
    const enforcerOwn = measureBraking('enforcer', ENEMY_INERTIA_PROFILES.enforcer.maxSpeed);
    const runnerOwn = measureBraking('runner', ENEMY_INERTIA_PROFILES.runner.maxSpeed);
    expect(enforcerOwn.speeds.at(-1)).toBe(0);
    expect(runnerOwn.speeds.at(-1)).toBe(0);
    expect(enforcerOwn.steps).toBeGreaterThan(runnerOwn.steps * 3);
    expect(enforcerOwn.distance).toBeGreaterThan(runnerOwn.distance * 2);

    // 2) Halting from identical initial velocity isolates mass/friction inertia.
    const enforcerSame = measureBraking('enforcer', 4.0);
    const runnerSame = measureBraking('runner', 4.0);
    expect(enforcerSame.distance).toBeGreaterThan(runnerSame.distance * 4);

    // Logarithmic decay shape: drop in step 1 is strictly larger than drop in later steps.
    const firstDrop = 4.0 - (enforcerSame.speeds[0] ?? 0);
    const midDrop = (enforcerSame.speeds[5] ?? 0) - (enforcerSame.speeds[6] ?? 0);
    expect(firstDrop).toBeGreaterThan(midDrop);

    // 3) Custom mass/friction modifications scale effective deceleration rate inversely/linearly.
    const heavyLowFriction: EnemyInertiaProfile = {
      ...ENEMY_INERTIA_PROFILES.standin,
      mass: 3.0,
      friction: 0.5,
    };
    expect(getEffectiveEnemyDecelRate(heavyLowFriction)).toBeLessThan(getEffectiveEnemyDecelRate('standin'));
  });

  test('smooth turn-arc steering traces curved arcs and applies pivot braking on > 90 deg reversals', () => {
    // 1) Micro-turn (20 deg) preserves speed with zero penalty.
    const angle20 = (20 * Math.PI) / 180;
    const microSpeed = ENEMY_INERTIA_PROFILES.runner.maxSpeed;
    let vx = microSpeed;
    let vz = 0;
    for (let i = 0; i < 4; i++) {
      ({ vx, vz } = stepEnemyVelocityRamp(
        vx,
        vz,
        Math.cos(angle20),
        Math.sin(angle20),
        'runner',
        SURFACE_TRACTION.concrete,
        DT,
      ));
    }
    expect(Math.hypot(vx, vz)).toBeCloseTo(microSpeed, 4);
    expect(Math.atan2(vz, vx)).toBeCloseTo(angle20, 3);

    // 2) 75-deg turn: runner rotates noticeably faster per step than heavy enforcer.
    const angle75 = (75 * Math.PI) / 180;
    const wish75X = Math.cos(angle75);
    const wish75Z = Math.sin(angle75);
    const runnerTurn = stepEnemyVelocityRamp(
      ENEMY_INERTIA_PROFILES.runner.maxSpeed,
      0,
      wish75X,
      wish75Z,
      'runner',
    );
    const enforcerTurn = stepEnemyVelocityRamp(
      ENEMY_INERTIA_PROFILES.enforcer.maxSpeed,
      0,
      wish75X,
      wish75Z,
      'enforcer',
    );
    const runnerHeading = Math.atan2(runnerTurn.vz, runnerTurn.vx);
    const enforcerHeading = Math.atan2(enforcerTurn.vz, enforcerTurn.vx);
    expect(runnerHeading).toBeGreaterThan(enforcerHeading);
    expect(enforcerHeading).toBeGreaterThan(0);
    expect(enforcerHeading).toBeLessThan(angle75);

    // 3) 180-deg sharp reversal brakes smoothly and arcs into the opposite direction without stalling.
    let revVx: number = ENEMY_INERTIA_PROFILES.standin.maxSpeed;
    let revVz = 0;
    for (let i = 0; i < 35; i++) {
      ({ vx: revVx, vz: revVz } = stepEnemyVelocityRamp(
        revVx,
        revVz,
        -1,
        0,
        'standin',
        SURFACE_TRACTION.concrete,
        DT,
      ));
    }
    expect(revVx).toBeLessThan(-ENEMY_INERTIA_PROFILES.standin.maxSpeed * 0.7);
    expect(Math.hypot(revVx, revVz)).toBeGreaterThan(0);
  });

  test('projectEnemyTangentialSlide and computeEnemyHexCornerGlide prevent wall snagging', () => {
    const speed = ENEMY_INERTIA_PROFILES.standin.maxSpeed;
    const graze30 = (30 * Math.PI) / 180;
    const vx = Math.cos(graze30) * speed;
    const vz = Math.sin(graze30) * speed;

    // Grazing a horizontal wall (normal -z) preserves 100% of tangential x-speed.
    const slid = projectEnemyTangentialSlide(vx, vz, 0, -1);
    expect(slid.vx).toBeCloseTo(vx, 6);
    expect(slid.vz).toBeCloseTo(0, 6);

    // Moving away from wall normal keeps velocity untouched.
    const away = projectEnemyTangentialSlide(vx, -vz, 0, -1);
    expect(away.vx).toBeCloseTo(vx, 6);
    expect(away.vz).toBeCloseTo(-vz, 6);

    // Corner-glide steers smoothly past a protruding vertex clip <= cornerGlideMaxOverlap.
    const radius = ENEMY_INERTIA_PROFILES.standin.radius; // 0.4
    const cornerX = 1.0;
    const cornerZ = 0.25; // clipDepth = 0.4 - 0.25 = 0.15 <= 0.24
    let px = 0.45;
    let pz = 0.0;
    let curVx = speed;
    let curVz = 0;
    let activeCount = 0;

    for (let step = 0; step < 30; step++) {
      const glide = computeEnemyHexCornerGlide(px, pz, curVx, curVz, cornerX, cornerZ, radius, 'standin');
      if (glide.active) {
        activeCount++;
        expect(glide.clipDepth).toBeGreaterThan(0);
        expect(glide.clipDepth).toBeLessThanOrEqual(ENEMY_INERTIA_PROFILES.standin.cornerGlideMaxOverlap);
      }
      curVx = glide.vx;
      curVz = glide.vz;
      px += curVx * DT + glide.nudgeX;
      pz += curVz * DT + glide.nudgeZ;

      const dx = px - cornerX;
      const dz = pz - cornerZ;
      const dist = Math.hypot(dx, dz);
      if (dist < radius && dist > 1e-6) {
        px = cornerX + (dx / dist) * radius;
        pz = cornerZ + (dz / dist) * radius;
      }
    }

    expect(activeCount).toBeGreaterThan(0);
    expect(px).toBeGreaterThan(cornerX + 0.5);
    expect(pz).toBeLessThan(cornerZ - radius);

    // Dead-center impact does not engage corner-glide.
    expect(
      computeEnemyHexCornerGlide(0.5, cornerZ, speed, 0, cornerX, cornerZ, radius, 'standin').active,
    ).toBe(false);
  });

  test('stepEnemyHexMove slides tangentially along hex wall edges with zero penetration or snagging', () => {
    // 11x11 grid with a wall hex at (5, 6) and open floor around it.
    const nav = buildTestNav(11, 11, [[5, 6]]);
    const wallCenter = hexToWorld(5, 6);
    const radius = ENEMY_INERTIA_PROFILES.runner.radius;

    // Place runner west of the wall hex and push diagonally NE into the west/NW hex wall faces.
    let x = wallCenter.x - HEX_APOTHEM - radius - 0.15;
    let z = wallCenter.z - HEX_R * 0.2;
    let vx = 0;
    let vz = 0;
    let collidedCount = 0;
    const startX = x;
    const startZ = z;

    for (let step = 0; step < 50; step++) {
      const res = stepEnemyHexMove(x, z, vx, vz, 0.7, -0.7, 'runner', nav, SURFACE_TRACTION.concrete, DT);
      x = res.x;
      z = res.z;
      vx = res.vx;
      vz = res.vz;
      if (res.collided) {
        collidedCount++;
      }
      expect(circleFree(nav, x, z, radius - 1e-4)).toBe(true);
    }

    // Should contact the hex wall, slide tangentially past it without velocity cancellation or snagging.
    expect(collidedCount).toBeGreaterThan(0);
    expect(Math.hypot(vx, vz)).toBeGreaterThan(ENEMY_INERTIA_PROFILES.runner.maxSpeed * 0.5);
    expect(Math.hypot(x - startX, z - startZ)).toBeGreaterThan(2.0);
  });

  test('is deterministic and resilient to invalid inputs across repeated runs', () => {
    const runTrace = () => {
      const nav = buildTestNav(7, 7, [[4, 3]]);
      const start = hexToWorld(2, 3);
      let x = start.x;
      let z = start.z;
      let vx = 0;
      let vz = 0;
      const out: string[] = [];

      for (let step = 0; step < 45; step++) {
        const wishX = step < 25 ? 1 : step < 35 ? 0 : -0.6;
        const wishZ = step >= 10 && step < 25 ? 0.5 : step >= 35 ? 0.8 : 0;
        const traction = step < 20 ? SURFACE_TRACTION.concrete : SURFACE_TRACTION.wet_asphalt;
        const res = stepEnemyHexMove(x, z, vx, vz, wishX, wishZ, 'enforcer', nav, traction, DT);
        x = res.x;
        z = res.z;
        vx = res.vx;
        vz = res.vz;
        out.push(`${step}:${x.toFixed(6)},${z.toFixed(6)}:${vx.toFixed(6)},${vz.toFixed(6)}`);
      }
      return out;
    };

    expect(runTrace()).toEqual(runTrace());

    // Invalid dtS and zero maxSpeedOverride behave safely without NaN.
    expect(stepEnemyVelocityRamp(2, 1, 1, 0, 'standin', SURFACE_TRACTION.concrete, 0)).toEqual({
      vx: 2,
      vz: 1,
    });
    expect(stepEnemyVelocityRamp(Number.NaN, 1, 1, 0, 'standin', SURFACE_TRACTION.concrete, -1)).toEqual({
      vx: 0,
      vz: 1,
    });
    expect(stepEnemyVelocityRamp(2, 1, 1, 0, 'standin', SURFACE_TRACTION.concrete, DT, 0)).toEqual({
      vx: 0,
      vz: 0,
    });
  });
});
