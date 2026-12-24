import { expect, test } from 'vitest';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import type { SceneId } from '../../../src/sim/world/actions';
import { actions, invulnerable, makeSim } from './helpers';

// The sim keeps scratch buffers and per-world caches at module level; neither may couple two worlds.
test('stepping two sims in turn gives the same result as stepping each alone', () => {
  const runs: [number, SceneId][] = [
    [11, 'tenement'],
    [23, 'foundry'],
  ];
  const input = (i: number) =>
    actions({ moveX: i % 40 < 20 ? 1 : -1, moveZ: 0.5, attack: i % 30 < 20, dodge: i % 50 === 0 });
  const make = ([seed, scene]: [number, SceneId]) => {
    const sim = makeSim({ seed, scene });
    invulnerable(sim);
    return sim;
  };
  const solo = runs.map((r) => {
    const sim = make(r);
    for (let i = 0; i < 60; i++) step(sim, input(i));
    return summarize(sim);
  });

  const pair = runs.map(make);
  for (let i = 0; i < 60; i++) for (const sim of pair) step(sim, input(i));

  expect(pair.map(summarize)).toEqual(solo);
});
