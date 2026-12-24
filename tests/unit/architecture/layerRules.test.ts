/** Spec layer-boundaries: the shared layer rule and dependency-cruiser reject the same imports. */
import { createRequire } from 'node:module';
import { expect, test } from 'vitest';
import { layerViolation } from '../../../scripts/architecture-layers';

interface Side {
  path?: string;
  pathNot?: string;
}
const { forbidden } = createRequire(import.meta.url)('../../../.dependency-cruiser.cjs') as {
  forbidden: { name: string; from: Side; to: Side }[];
};

const LAYER_RULES = [
  'sim-no-engine-or-game',
  'engine-no-game',
  'engine-no-sim',
  'hud-no-story',
  'view-no-hud',
  'view-no-story',
  'story-no-projection',
  'hud-view-readers-only',
];

function cruised(from: string, to: string): string[] {
  const hit = (side: Side, path: string) =>
    new RegExp(side.path ?? '').test(path) && !(side.pathNot && new RegExp(side.pathNot).test(path));
  return forbidden
    .filter(
      (rule) => LAYER_RULES.includes(rule.name) && hit(rule.from, `src/${from}`) && hit(rule.to, `src/${to}`),
    )
    .map((rule) => rule.name);
}

test.each([
  ['sim/x.ts', 'engine/x.ts', 'sim-no-engine-or-game'],
  ['sim/x.ts', 'game/x.ts', 'sim-no-engine-or-game'],
  ['engine/x.ts', 'game/x.ts', 'engine-no-game'],
  ['engine/x.ts', 'sim/x.ts', 'engine-no-sim'],
  ['game/hud/x.ts', 'game/story/x.ts', 'hud-no-story'],
  ['game/view/x.ts', 'game/hud/x.ts', 'view-no-hud'],
  ['game/view/x.ts', 'game/story/x.ts', 'view-no-story'],
  ['game/story/x.ts', 'game/hud/x.ts', 'story-no-projection'],
  ['game/story/x.ts', 'game/view/x.ts', 'story-no-projection'],
  ['game/hud/hotbar.ts', 'game/view/x.ts', 'hud-view-readers-only'],
])('%s must not import %s', (from, to, rule) => {
  expect(layerViolation(from, to)).toBeTypeOf('string');
  expect(cruised(from, to)).toEqual([rule]);
});

test.each([
  ['game/hud/worldMap.ts', 'game/view/x.ts'],
  ['game/hud/bossName.ts', 'game/view/x.ts'],
  ['game/hud/debug/atlasTabs.ts', 'game/view/x.ts'],
  ['game/hud/character/rigViewport/model.ts', 'game/view/x.ts'],
  ['game/hud/hotbar.ts', 'game/contracts/index.ts'],
  ['game/view/x.ts', 'sim/level/schema.ts'],
])('%s may import %s', (from, to) => {
  expect(layerViolation(from, to)).toBeUndefined();
  expect(cruised(from, to)).toEqual([]);
});
