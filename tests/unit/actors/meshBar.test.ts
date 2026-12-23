import { spawnSync } from 'node:child_process';
import { NodeIO } from '@gltf-transform/core';
import { expect, test } from 'vitest';
import { BUDGET, budgetFailures } from '../../../scripts/asset-lint.mjs';
import { ENEMY_ANIM, enemyClips, type SkinnedEnemy } from '../../../src/game/view/actors/anim-table';
import { locomotion } from '../../../src/game/view/actors/animate';
import { LOCO } from '../../../src/game/view/actors/tuning';

test('Class mapping accepts the shipped stand-in as a grunt', () => {
  const result = spawnSync(
    process.execPath,
    ['scripts/asset-lint.mjs', 'public/assets/characters/standin.glb', 'grunt'],
    { encoding: 'utf8' },
  );
  expect(result.status, result.stderr + result.stdout).toBe(0);
  expect(result.stdout).toContain('"joints":41');
});

test('Over budget and missing skeletons name the failed measurement', () => {
  const facts = { ...BUDGET.grunt, tris: 6400, joints: 0 };
  expect(budgetFailures('grunt', facts)).toEqual(['tris 6400 > 6000', 'joints 0 < 41']);
});

test('Boss budget is one number', () => {
  const limit = BUDGET.boss.tris;
  expect(budgetFailures('boss', BUDGET.boss)).toEqual([]);
  expect(budgetFailures('boss', { ...BUDGET.boss, tris: limit + 1 })).toEqual([
    `tris ${limit + 1} > ${limit}`,
  ]);
});

test.each(['grunt', 'heavy', 'npc', 'boss', 'drone', 'swarm'] as const)(
  '%s requires a skeleton within its class limits',
  (kind) => {
    const min = kind === 'drone' ? 3 : kind === 'swarm' ? 2 : 41;
    const budget = BUDGET[kind];
    expect(budgetFailures(kind, { ...budget, joints: min })).toEqual([]);
    expect(budgetFailures(kind, { ...budget, joints: min - 1 })).toContain(`joints ${min - 1} < ${min}`);
    expect(budgetFailures(kind, { ...budget, joints: budget.joints + 1 })).toContain(
      `joints ${budget.joints + 1} > ${budget.joints}`,
    );
  },
);

function missingClips(names: Set<string>) {
  return (Object.keys(ENEMY_ANIM) as SkinnedEnemy[]).flatMap((kind) =>
    [...enemyClips(kind)].filter((name) => !names.has(name)).map((name) => `${kind}: ${name}`),
  );
}

test('Stand-in and all shared-rig enemies resolve their full clip sets', async () => {
  const { json } = await new NodeIO().readAsJSON('public/assets/characters/anim_medium.glb');
  const names = new Set(json.animations?.map((a) => a.name ?? ''));
  expect(missingClips(names)).toEqual([]);
  names.delete('Walking_B');
  expect(missingClips(names)).toContain('standin: Walking_B');
});

function locomotionFit(kind: 'standin' | 'runner', speed: number, height: number, jogSpeed?: number) {
  const { walk, run } = ENEMY_ANIM[kind];
  const table =
    jogSpeed === undefined ? LOCO : { ...LOCO, clipSpeed: { ...LOCO.clipSpeed, [run]: jogSpeed } };
  let rate = Number.NaN;
  const rig = {
    play(clip: string, _blend: number, scale: number) {
      expect(clip).toBe(run);
      rate = scale;
    },
  };
  locomotion(rig as Parameters<typeof locomotion>[0], speed, height, 'forward', walk, run, table);
  return { scale: rate, problem: rate >= 0.6 && rate <= 1.5 ? null : `${kind}: ${run}` };
}

test('Runner passes the clip speed check', () => {
  const result = locomotionFit('runner', 5.4, 1.75);
  expect(result.scale).toBeCloseTo(1.05, 2);
  expect(result.problem).toBeNull();
});

test('Stand-in fails until a jog clip exists', () => {
  const current = locomotionFit('standin', 3.2, 1.8);
  expect(current.scale).toBeCloseTo(0.58, 2);
  expect(current.problem).toBe('standin: Running_A');
  const proposed = locomotionFit('standin', 3.2, 1.8, 3.2);
  expect(proposed.scale).toBeCloseTo(0.94, 2);
  expect(proposed.problem).toBeNull();
});

test('Worked example separates texture memory from the model count cap', () => {
  for (const [grunts, mb] of [
    [6, 35.7],
    [7, 41.3],
    [8, 46.9],
    [9, 52.5],
  ] as const) {
    const maps = [
      ...Array<number>(grunts).fill(BUDGET.grunt.maxTexture),
      BUDGET.drone.maxTexture,
      BUDGET.swarm.maxTexture,
      BUDGET.swarm.maxTexture,
    ];
    const total = maps.reduce((sum, size) => sum + 5.6 * (size / 1024) ** 2, 0);
    expect(total).toBeCloseTo(mb, 1);
    expect(total <= 48).toBe(grunts < 9);
    expect(maps.length <= 10).toBe(grunts <= 7);
  }
});
