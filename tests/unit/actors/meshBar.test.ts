/** openspec: enemy-mesh-quality. Every model file against its class, its clips and its pace. */
import { spawnSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import type { NodeIO } from '@gltf-transform/core';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import {
  BUDGET,
  budgetFailures,
  lintModel,
  missingBones,
  modelReader,
} from '../../../scripts/asset-lint.mjs';
import { fileFacts } from '../../../src/game/view/actorReview/facts';
import { REVIEW_MODELS } from '../../../src/game/view/actorReview/registry';
import { failuresOf, paceFit } from '../../../src/game/view/actorReview/verdict';
import { type GaitTable, playGait } from '../../../src/game/view/actors/gait';
import { PLAYER_HEIGHT } from '../../../src/game/view/actors/tuning';
import { KIND_SIZE } from '../../../src/sim/enemies/speciesBody';

const SHARED = ['anim_medium', 'anim_hound'];
let io: NodeIO;
const clips = new Set<string>();
beforeAll(async () => {
  io = await modelReader();
  for (const file of SHARED) {
    const { json } = await io.readAsJSON(`public/assets/characters/${file}.glb`);
    for (const a of json.animations ?? []) clips.add(a.name ?? '');
  }
});

describe('Registry check', () => {
  test('names every enemy kit, boss and outpost file once', () => {
    const files = REVIEW_MODELS.map((m) => m.file);
    const onDisk = globSync('assets/{enemies,bosses}/**/*.glb', { cwd: 'public' });
    const people = globSync('assets/characters/{op,crew}_*.glb', { cwd: 'public' });
    expect(new Set(files).size).toBe(files.length);
    expect(files).toEqual(expect.arrayContaining([...onDisk, ...people]));
  });

  test.each(REVIEW_MODELS.map((m) => [m.id, m] as const))('%s passes its class', async (_, model) => {
    const path = `public/${model.file}`;
    const { doc, facts, fails } = await lintModel(io, path, model.cls);
    console.info(
      `| ${model.id} | ${model.cls} | ${facts.tris} | ${facts.joints} | ${fails.join('; ') || 'pass'} |`,
    );
    expect(fails).toEqual([]);
    // The debug view reads the same numbers without the asset tools.
    const { bones, ...seen } = await fileFacts(
      new Uint8Array(readFileSync(path)).buffer,
      async () => facts.maxTexture,
    );
    expect(facts).toMatchObject(seen);
    expect(missingBones(model.cls, bones)).toEqual([]);
    if (model.body.type !== 'boss') return;
    const own = doc.getRoot().listAnimations();
    expect(own.map((a) => a.getName())).toEqual(expect.arrayContaining([...model.clips]));
  });
});

test('Class mapping accepts the shipped skeleton as a grunt on the command line', () => {
  const result = spawnSync(
    process.execPath,
    ['scripts/asset-lint.mjs', 'public/assets/characters/rig_medium.glb', 'grunt'],
    { encoding: 'utf8' },
  );
  expect(result.status, result.stderr + result.stdout).toBe(0);
  expect(result.stdout).toContain('"joints":41');
});

test('Over budget and missing skeletons name the failed measurement', () => {
  const facts = { ...BUDGET.grunt, tris: 6400, joints: 0 };
  expect(budgetFailures('grunt', facts)).toEqual(['tris 6400 > 6000', 'joints 0 < 15']);
});

test('Boss budget is one number', () => {
  const limit = BUDGET.boss.tris;
  expect(budgetFailures('boss', BUDGET.boss)).toEqual([]);
  expect(budgetFailures('boss', { ...BUDGET.boss, tris: limit + 1 })).toEqual([
    `tris ${limit + 1} > ${limit}`,
  ]);
});

test.each(['grunt', 'heavy', 'npc', 'boss'] as const)('%s accepts 15 joints and no fewer', (kind) => {
  const budget = BUDGET[kind];
  expect(budgetFailures(kind, { ...budget, joints: 15 })).toEqual([]);
  expect(budgetFailures(kind, { ...budget, joints: 14 })).toEqual(['joints 14 < 15']);
  expect(budgetFailures(kind, { ...budget, joints: budget.joints + 1 })).toEqual([
    `joints ${budget.joints + 1} > ${budget.joints}`,
  ]);
});

test('A skeleton without a shin is named', () => {
  const names = ['Hips', 'Spine', 'Chest', 'Head'];
  for (const s of ['L', 'R']) names.push(`Arm_${s}`, `ForeArm_${s}`, `UpLeg_${s}`, `Leg_${s}`);
  expect(missingBones('boss', names)).toEqual([]);
  expect(
    missingBones(
      'boss',
      names.filter((n) => n !== 'Leg_L'),
    ),
  ).toEqual(['shin l']);
  expect(missingBones('parts', [])).toEqual([]);
});

describe('Required clips', () => {
  const lacking = (have: ReadonlySet<string>) =>
    REVIEW_MODELS.filter((m) => m.body.type !== 'boss').flatMap((m) =>
      m.clips.filter((c) => !have.has(c)).map((c) => `${m.id}: ${c}`),
    );
  test('every figure finds each of its clips', () => expect(lacking(clips)).toEqual([]));
  test('a missing clip names the figure and the clip', () => {
    const fewer = new Set(clips);
    fewer.delete('Running_A');
    expect(lacking(fewer)).toContain('noir_runner: Running_A');
  });
});

describe('Locomotion fit', () => {
  const walkers = REVIEW_MODELS.filter((m) => m.gait !== null);
  test.each(walkers.map((m) => [m.id, m] as const))('%s moves at a natural pace', (_, m) => {
    const fit = paceFit(m);
    console.info(
      `${m.id}: ${m.speed} m/s, ${m.height.toFixed(2)} m, ${fit?.clip} x ${fit?.scale.toFixed(2)}`,
    );
    expect(fit?.fails).toEqual([]);
  });

  test('the stand-in needs no jog clip', () => {
    const standin = walkers.find((m) => m.id === 'noir_standin');
    expect(standin?.height).toBeCloseTo(PLAYER_HEIGHT * KIND_SIZE.standin);
    const play = vi.fn();
    playGait({ play }, standin?.gait as GaitTable, standin?.speed ?? 0, standin?.height ?? 0);
    const [clip, , scale] = play.mock.lastCall ?? [];
    expect(clip).toBe('Running_A');
    expect(scale).toBeGreaterThan(0.9);
    expect(scale).toBeLessThan(1.1);
  });
});

test('Red row: a model without a skeleton gets the reason in words', () => {
  const boss = REVIEW_MODELS.find((m) => m.body.type === 'boss');
  if (!boss) throw new Error('no boss');
  const facts = { ...BUDGET.boss, joints: 0, bones: [] };
  expect(failuresOf(boss, facts, ['Walk'], 1)).toEqual([
    'joints 0 < 15',
    expect.stringContaining('missing bones: hips'),
    'missing clips: Walk',
    expect.stringMatching(/^slide 100\.0 cm > /),
  ]);
});
