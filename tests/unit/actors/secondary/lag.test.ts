// openspec: art-direction-overhaul, minor-figure-look "Hanging parts follow".
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { Lag } from '../../../../src/game/view/actors/secondary/lag';

const FLOATS = 32;
/** Runs a body along `path` (metres ahead and radians of turn at a time) and returns where a tip is behind it. */
function run(
  path: (t: number) => { z?: number; turn?: number },
  seconds: number,
  fps = 60,
  calm = false,
  dist2 = 0,
) {
  const at = new THREE.Matrix4();
  const lag = new Lag([at, at, null, null]);
  const behind: number[] = [];
  for (let i = 0; i <= Math.round(seconds * fps); i++) {
    const t = i / fps;
    const { z = 0, turn = 0 } = path(t);
    at.makeRotationY(turn).setPosition(3, 1.4, z);
    lag.follow(10 + t, dist2, calm);
    behind.push(shift(lag, 0, at, new THREE.Vector3(0, -0.5, 0)).z);
  }
  return { lag, at, behind };
}
/** What the shader does with a corner of full weight. */
function shift(lag: Lag, kind: number, at: THREE.Matrix4, local: THREE.Vector3) {
  const p = local.clone().applyMatrix4(at);
  const o = kind * 8;
  const turn = new THREE.Vector3().fromArray(lag.out, o + 4);
  return new THREE.Vector3().fromArray(lag.out, o).add(turn.cross(p));
}

describe('hanging parts', () => {
  // Scenario: A strip trails and swings through
  test('trail a body that runs, swing past it when it stops, then hang still', () => {
    const { behind } = run((t) => ({ z: Math.min(t, 1) * 4 }), 4);
    expect(behind[55]).toBeLessThan(-0.1);
    expect(Math.max(...behind.slice(60, 100))).toBeGreaterThan(0.05);
    expect(Math.abs(behind.at(-1) as number)).toBeLessThan(0.005);
  });

  test('a turn whips the tips around the body, against the turn', () => {
    const { lag, at } = run((t) => ({ turn: t * 5 }), 0.3);
    const right = new THREE.Vector3(0.4, 0, 0);
    const way = shift(lag, 1, at, right);
    // Turning to the left carries its left side to the back, so what sticks out there is still ahead.
    const moves = new THREE.Vector3(0, 1, 0).cross(
      right
        .clone()
        .applyMatrix4(at)
        .sub(new THREE.Vector3(3, 1.4, 0)),
    );
    expect(way.dot(moves)).toBeLessThan(-0.005);
  });

  test('look the same at 30, 60 and 144 frames a second', () => {
    const at = (fps: number) => run((t) => ({ z: Math.min(t, 0.5) * 4 }), 0.75, fps).behind.at(-1) as number;
    expect(at(30)).toBeCloseTo(at(60), 1);
    expect(at(144)).toBeCloseTo(at(60), 1);
  });

  test('stay within 30 cm however fast the body is thrown, and forget a jump', () => {
    const { behind } = run((t) => ({ z: t * 60 }), 0.5);
    for (const b of behind) expect(Math.abs(b)).toBeLessThanOrEqual(0.3001);
    const jump = run((t) => ({ z: t < 0.5 ? 0 : 8 }), 0.55);
    expect(jump.behind.at(-1)).toBeCloseTo(0, 6);
  });

  // Scenario: Calm strips
  test('do not move with reduced motion, nor far away', () => {
    for (const { lag } of [
      run((t) => ({ z: t * 4 }), 0.5, 60, true),
      run((t) => ({ z: t * 4 }), 0.5, 60, false, 900),
    ])
      expect([...lag.out].every((v) => v === 0)).toBe(true);
  });

  test('the table keeps its size', () => {
    expect(run(() => ({}), 0.1).lag.out).toHaveLength(FLOATS);
  });
});
