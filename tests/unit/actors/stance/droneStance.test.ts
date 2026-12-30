/** openspec: art-direction-overhaul, minor-figure-look "Menacing stance". */
import { expect, test } from 'vitest';
import { casterStance, droneStance } from '../../../../src/game/view/actors/stance/droneStance';
import type { DroneTilt } from '../../../../src/game/view/actors/stance/droneTilt';
import { ENEMY_STATS } from '../../../../src/sim/tuning';

const at = (time: number, state = 'chase', steps = 0, calm = false, seed = 0.4): DroneTilt =>
  droneStance({ pitch: 0, roll: 0, lift: 0 }, time, seed, state, steps, calm);
const moves = (a: DroneTilt, b: DroneTilt) =>
  Math.abs(a.pitch - b.pitch) + Math.abs(a.roll - b.roll) + Math.abs(a.lift - b.lift);

// Scenario: The drone hangs and jerks
test('it holds dead still most of the time and corrects in one jerk', () => {
  let still = 0;
  let tilted = 0;
  const jerks: number[] = [];
  const steps = 60 * 40;
  for (let i = 1; i < steps; i++) {
    const by = moves(at(i / 60), at((i - 1) / 60));
    if (by < 1e-9) still++;
    else jerks.push(by);
    if (Math.abs(at(i / 60).roll) > 0.17) tilted++;
    expect(Math.abs(at(i / 60).lift)).toBeLessThanOrEqual(0.12);
    expect(Math.abs(at(i / 60).roll)).toBeLessThanOrEqual(0.5);
  }
  expect(still / steps).toBeGreaterThan(0.85);
  expect(tilted / steps).toBeGreaterThan(0.25);
  expect(Math.max(...jerks)).toBeGreaterThan(0.08);
});

test('it rears up in the wind-up, holds, and dives with the strike', () => {
  const { windup, active } = ENEMY_STATS.drone;
  const reared = at(3, 'windup', windup);
  expect(reared.pitch).toBeLessThan(-0.4);
  expect(moves(at(3, 'windup', windup * 0.6), reared)).toBeLessThan(0.01);
  expect(at(3, 'strike', active).pitch).toBeGreaterThan(0.35);
});

test('reduced motion: no twitch, the wind-up stays readable', () => {
  for (let i = 0; i < 600; i++) expect(at(i / 60, 'chase', 0, true)).toEqual({ pitch: 0, roll: 0, lift: 0 });
  expect(at(3, 'windup', ENEMY_STATS.drone.windup, true).pitch).toBeLessThan(-0.4);
});

test('frozen it is stuck in one tilt, and the same moment gives the same pose', () => {
  const stuck = at(7.2, 'frozen', 1);
  for (const [time, steps] of [
    [7.5, 20],
    [9.1, 60],
    [9.1, 0],
  ] as const)
    expect(at(time, 'frozen', steps)).toEqual(stuck);
  expect(at(11.3)).toEqual(at(11.3));
});

test('a caster that floats rears back for the cast, drops into it and is still otherwise', () => {
  const { windup, active } = ENEMY_STATS.heretic;
  const tilt = (state: string, steps: number) => casterStance({ pitch: 0, roll: 0, lift: 0 }, state, steps);
  expect(tilt('windup', windup).pitch).toBeLessThan(-0.25);
  expect(moves(tilt('windup', windup * 0.6), tilt('windup', windup))).toBeLessThan(0.01);
  expect(tilt('strike', active).pitch).toBeGreaterThan(0.2);
  for (const state of ['idle', 'chase', 'frozen', 'dead'])
    expect(tilt(state, 9)).toEqual({ pitch: 0, roll: 0, lift: 0 });
});
