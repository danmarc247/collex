/** Review jump `enemy-reactions`: spawns all five roles and packs all weapon classes. */
import { expect, test } from 'vitest';
import { reviews } from '../../../src/game/contracts/reviews';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { destroySim } from '../../../src/sim/create';
import { observeWorld } from '../../../src/sim/observations';

test('enemy-reactions spawns all five roles with god mode and packs all weapon classes', () => {
  const review = reviews.find((r) => r.id === 'enemy-reactions');
  expect(review).toBeDefined();
  const { sim } = createStartState(
    { review, settings: DEFAULT_SETTINGS } as unknown as GameOptions,
    prepareReview,
  );
  try {
    const obs = observeWorld(sim);
    const kinds = obs.enemies.map((e) => e.enemy.kind).sort();
    expect(kinds).toEqual(['drone', 'enforcer', 'heretic', 'runner', 'standin']);
    const classes = new Set([
      obs.inventory?.equipped.weapon?.weaponClass,
      ...(obs.inventory?.items.filter((i) => i.kind === 'weapon').map((i) => i.weaponClass) ?? []),
    ]);
    expect(classes.has('halberd')).toBe(true);
    expect(classes.has('shotgun')).toBe(true);
    expect(classes.has('baton')).toBe(true);
    expect(classes.has('rifle')).toBe(true);
  } finally {
    destroySim(sim);
  }
});
