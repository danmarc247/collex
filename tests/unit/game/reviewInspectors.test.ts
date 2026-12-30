/** Each technique of the rogue inspectors has a jump that starts with the warning and leads into the fight. */
import { expect, test } from 'vitest';
import { reviews } from '../../../src/game/contracts/reviews';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import type { SimEvent } from '../../../src/shared/protocol';
import { destroySim } from '../../../src/sim/create';
import { observeWorld } from '../../../src/sim/observations';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { INSPECTOR_TECHNIQUES, readInspector } from '../../../src/sim/systems/rogueInspectors';
import { Health, Player } from '../../../src/sim/world/traits';
import { duel, run, wake } from '../sim/rogueInspectors/kit';

test.each(INSPECTOR_TECHNIQUES)('inspector-%s: first the warning, then the technique', (technique) => {
  const review = reviews.find((r) => r.id === `inspector-${technique}`);
  const opts = { review, settings: DEFAULT_SETTINGS, seed: 61, scene: 'stacks', useSaves: true };
  const sim = createStartState(opts as unknown as GameOptions, prepareReview).sim as SimInternal;
  try {
    const log: SimEvent[] = [];
    run(sim, 120, (events) => log.push(...events));
    // The card is up, and there is time to look round.
    expect(readInspector(sim)).toMatchObject({ technique, phase: 'near', missed: false });
    expect(observeWorld(sim).enemies.filter((e) => e.enemy.awake)).toHaveLength(0);

    expect(log.filter((ev) => ev.type === 'telegraph')).toHaveLength(0);

    wake(duel(sim, 5));
    run(sim, 900, (events) => log.push(...events));
    const marks = log.flatMap((ev) => (ev.type === 'telegraph' ? [ev.steps] : []));
    expect(marks.length + log.filter((ev) => ev.type === 'enemy_ability').length).toBeGreaterThan(0);
    for (const mark of marks) expect(mark).toBeGreaterThanOrEqual(39);
    expect(sim.world.queryFirst(Player, Health)?.get(Health)?.hp).toBeGreaterThan(0);
  } finally {
    destroySim(sim);
  }
});
