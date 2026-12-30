import { expect, test } from 'vitest';
import {
  createOperatorPose,
  OPERATOR_MOTION,
  type OperatorPose,
  type OperatorTask,
  operatorPhase,
  operatorPose,
  workShare,
} from '../../../src/game/view/level/stations/operatorMotion';

const TASKS: readonly OperatorTask[] = ['check', 'patch', 'type', 'stamp'];
const FRAME = 1 / 60;
const values = (p: OperatorPose) => [
  p.bend,
  p.twist,
  p.nod,
  p.look,
  ...Object.values(p.left),
  ...Object.values(p.right),
];

test('Work and rest: every operator does both within a minute and changes softly', () => {
  for (const index of [0, 1, 2]) {
    const phase = operatorPhase(7, index);
    const shares = Array.from({ length: 3600 }, (_, i) => workShare(i * FRAME, phase));
    const working = shares.filter((s) => s === 1).length / shares.length;
    expect(working).toBeGreaterThan(0.5);
    expect(shares.filter((s) => s === 0).length / shares.length).toBeGreaterThan(0.1);
    for (let i = 1; i < shares.length; i++)
      expect(Math.abs((shares[i] ?? 0) - (shares[i - 1] ?? 0))).toBeLessThan(0.05);
  }
});

test('Different start: no two operators of an outpost begin a round within a second', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const at = [0, 1, 2].map((i) => operatorPhase(seed, i));
    for (const [i, a] of at.entries())
      for (const b of at.slice(i + 1)) expect(Math.abs(a - b)).toBeGreaterThan(1);
    expect(at).toEqual([0, 1, 2].map((i) => operatorPhase(seed, i)));
  }
});

test('Work fits the station: the four tasks move, stay small and never jump', () => {
  const seen = new Set<string>();
  for (const task of TASKS) {
    const pose = createOperatorPose();
    let before: number[] | null = null;
    const low = Array(10).fill(9);
    const high = Array(10).fill(-9);
    for (let i = 0; i < 1800; i++) {
      const now = values(operatorPose(task, i * FRAME, pose));
      now.forEach((v, k) => {
        low[k] = Math.min(low[k], v);
        high[k] = Math.max(high[k], v);
        if (before) expect(Math.abs(v - (before[k] ?? 0)), `${task} ${k} at ${i}`).toBeLessThan(0.03);
      });
      before = now;
    }
    const range = high.map((h, k) => h - low[k]);
    expect(Math.max(...range.slice(4))).toBeGreaterThan(0.04);
    expect(Math.max(...range.slice(4))).toBeLessThan(0.2);
    expect(Math.max(...range.slice(0, 4))).toBeLessThan(0.8);
    seen.add(range.map((r) => r.toFixed(2)).join());
  }
  expect(seen.size).toBe(4);
  expect(OPERATOR_MOTION.notice).toBeLessThan(OPERATOR_MOTION.forget);
});
