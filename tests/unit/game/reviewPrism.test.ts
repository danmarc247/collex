import { expect, test } from 'vitest';
import { reviews } from '../../../src/game/contracts/reviews';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { destroySim } from '../../../src/sim/create';
import { pointToSegmentDistSq } from '../../../src/sim/math/segments';
import { observeWorld } from '../../../src/sim/observations';
import { step } from '../../../src/sim/step';
import { readGalleryRuntime } from '../../../src/sim/systems';
import { getAilmentState } from '../../../src/sim/systems/ailments';
import { noActions } from '../../../src/sim/world/actions';
import { walkable } from '../../../src/sim/world/nav';
import { Player, Position } from '../../../src/sim/world/traits';

test('the prism jump starts a few steps from a ruby beam, clear of enemies, and the beam burns', () => {
  const review = reviews.find((r) => r.id === 'prism-burn');
  const { sim } = createStartState(
    { review, settings: DEFAULT_SETTINGS } as unknown as GameOptions,
    prepareReview,
  );
  try {
    const hero = () => sim.world.queryFirst(Player, Position)?.get(Position) ?? { x: 0, z: 0 };
    const at = hero();
    const beams = readGalleryRuntime(sim)?.laserPrism?.beams ?? [];
    const far = (b: (typeof beams)[number]) =>
      Math.sqrt(pointToSegmentDistSq(at.x, at.z, b.start.x, b.start.z, b.end.x, b.end.z));
    const near = Math.min(...beams.map(far));
    expect(near).toBeGreaterThanOrEqual(3);
    expect(near).toBeLessThanOrEqual(7);
    for (const { position } of observeWorld(sim).enemies)
      expect(Math.hypot(position.x - at.x, position.z - at.z)).toBeGreaterThan(8);
    // The nearest place of a beam that can be stood on.
    const places = beams
      .flatMap(({ start, end }) =>
        Array.from({ length: 101 }, (_, i) => ({
          x: start.x + ((end.x - start.x) * i) / 100,
          z: start.z + ((end.z - start.z) * i) / 100,
        })),
      )
      .filter((p) => walkable(sim.nav, p.x, p.z));
    const from = (p: { x: number; z: number }) => Math.hypot(p.x - at.x, p.z - at.z);
    const goal = places.reduce((a, b) => (from(b) < from(a) ? b : a));
    expect(from(goal)).toBeLessThanOrEqual(7);
    let burning = false;
    for (let n = 0; n < 360 && !burning; n++) {
      step(sim, { ...noActions(), moveTo: goal });
      burning = getAilmentState(sim).burn.active;
    }
    expect(burning).toBe(true);
  } finally {
    destroySim(sim);
  }
});
