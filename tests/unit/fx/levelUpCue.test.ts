import { expect, test } from 'vitest';
import { DecalBatch } from '../../../src/game/view/fx/decals';
import { Trails } from '../../../src/game/view/fx/trails';

/** Half width of the only ring in the batch over its life. */
function sizes(still: boolean): number[] {
  const trails = new Trails();
  const batch = new DecalBatch(4, true, 'test');
  const seen: number[] = [];
  trails.shock('levelUp', 0, 0, 1, 0, still);
  const push = batch.push.bind(batch);
  batch.push = (spec) => {
    seen.push(spec.fill);
    push(spec);
  };
  for (const time of [0, 0.3, 0.6, 0.9]) trails.update(time, batch);
  batch.dispose();
  return seen;
}

test('the ring of a level-up runs outward, and only fades when motion is reduced', () => {
  const moving = sizes(false);
  expect(moving).toEqual([...moving].sort((a, b) => a - b));
  expect(moving.at(-1)).toBeGreaterThan(moving[0] ?? 0);
  expect(new Set(sizes(true)).size).toBe(1);
});
