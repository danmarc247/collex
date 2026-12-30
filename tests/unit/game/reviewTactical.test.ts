/** The review jumps of tactical-combat start the fight that their text describes. */
import { expect, test } from 'vitest';
import { type Review, reviews } from '../../../src/game/contracts/reviews';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import type { SimEvent } from '../../../src/shared/protocol';
import { destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import { Enemy, Health, Player } from '../../../src/sim/world/traits';

function open(id: Review['id'], body: (sim: Sim) => void): void {
  const review = reviews.find((r) => r.id === id);
  const opts = {
    review,
    settings: DEFAULT_SETTINGS,
    seed: 61,
    scene: 'stacks',
    testMode: false,
    useSaves: true,
  };
  const { sim } = createStartState(opts as unknown as GameOptions, prepareReview);
  try {
    body(sim);
  } finally {
    destroySim(sim);
  }
}

/** Plays `steps` steps and returns the events. `dodgeAt` presses the dodge in the step it returns true for. */
function play(sim: Sim, steps: number, dodgeAt?: (sim: Sim) => boolean): SimEvent[] {
  const log: SimEvent[] = [];
  for (let i = 0; i < steps; i++) {
    step(sim, { ...noActions(), dodge: dodgeAt?.(sim) ?? false });
    log.push(...sim.events);
  }
  return log;
}

test('elite-windup: two elites warn for at least 39 steps, and the hero survives', () => {
  open('elite-windup', (sim) => {
    expect(sim.world.query(Enemy).map((e) => e.get(Enemy)?.elite)).toEqual([true, true]);
    const marks = play(sim, 900).filter((ev) => ev.type === 'telegraph');
    expect(marks.length).toBeGreaterThan(3);
    for (const mark of marks) expect(mark.steps).toBeGreaterThanOrEqual(39);
    expect(sim.world.queryFirst(Player, Health)?.get(Health)?.hp).toBeGreaterThan(0);
  });
});

test('pack-flinch: ten lesser enemies that last', () => {
  open('pack-flinch', (sim) => {
    expect(sim.world.query(Enemy)).toHaveLength(10);
    play(sim, 60);
    expect(sim.world.query(Enemy)).toHaveLength(10);
  });
});

test('precise-dodge: a dodge just before the strike gives energy back', () => {
  open('precise-dodge', (sim) => {
    let lands = -1;
    let now = 0;
    const log = play(sim, 600, () => {
      now++;
      for (const ev of sim.events) if (ev.type === 'telegraph' && lands < now) lands = now + ev.steps;
      return lands - now === 3;
    });
    expect(log.some((ev) => ev.type === 'preciseDodge')).toBe(true);
  });
});
