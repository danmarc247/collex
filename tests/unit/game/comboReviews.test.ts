/** Spec tactical-combat: the review jumps for the first combination and for the arc of a finisher. */
import { afterEach, expect, test } from 'vitest';
import { type Review, reviews } from '../../../src/game/contracts/reviews';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { createComboHintFeed } from '../../../src/game/hudSync/comboHint';
import { destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { getSkillLoadout } from '../../../src/sim/systems/skills';
import { type Actions, noActions } from '../../../src/sim/world/actions';
import type { SimEvent } from '../../../src/sim/world/events';
import { Enemy, Position } from '../../../src/sim/world/traits';

let sim: SimInternal | null = null;
afterEach(() => {
  if (sim) destroySim(sim);
  sim = null;
});

function jump(id: string): SimInternal {
  const review = reviews.find((r) => r.id === id) as Review;
  const opts = {
    review,
    settings: DEFAULT_SETTINGS,
    seed: 61,
    scene: 'stacks',
    testMode: false,
    useSaves: false,
  };
  sim = createStartState(opts as unknown as GameOptions, prepareReview).sim as SimInternal;
  return sim;
}

/** Plays `steps` steps towards the nearest enemy and returns what happened. */
function play(
  s: SimInternal,
  steps: number,
  act: (a: Actions, i: number, distance: number) => void,
): SimEvent[] {
  const log: SimEvent[] = [];
  for (let i = 0; i < steps; i++) {
    const p = s.player?.get(Position);
    if (!p) throw new Error('no hero');
    let distance = Number.POSITIVE_INFINITY;
    const a = noActions();
    for (const e of s.world.query(Enemy, Position)) {
      const q = e.get(Position);
      const d = q ? Math.hypot(q.x - p.x, q.z - p.z) : distance;
      if (!q || d >= distance) continue;
      distance = d;
      Object.assign(a, { aimX: q.x, aimZ: q.z, moveX: (q.x - p.x) / d, moveZ: (q.z - p.z) / d });
    }
    if (distance < 1.6) a.moveX = a.moveZ = 0;
    act(a, i, distance);
    step(s, a);
    log.push(...s.events);
  }
  return log;
}

test('the combination jump shows the prompt, has both skills on keys, and they set off Volatile Slag', () => {
  const s = jump('first-combo');
  const slots = getSkillLoadout(s).slots.map((slot) => slot.skillId);
  expect(slots).toEqual(expect.arrayContaining(['slurry_trench', 'blood_orbit']));
  step(s, noActions());
  const hint = createComboHintFeed().read(s);
  expect(hint).toEqual({
    poisonSlot: slots.indexOf('slurry_trench'),
    burnSlot: slots.indexOf('blood_orbit'),
  });
  const press = (a: Actions, slot: number) => Object.assign(a, { [`skill${slot + 1}`]: true });
  const log = play(s, 400, (a, i, distance) => {
    if (i < 60 || distance > 5) return;
    if (i % 100 < 5) press(a, slots.indexOf('slurry_trench'));
    if (i % 100 > 70) press(a, slots.indexOf('blood_orbit'));
  });
  expect(log.some((e) => e.type === 'ailmentCombo' && e.combo === 'volatile_slag')).toBe(true);
});

test('the arc jump makes the third strike jump to a neighbour, again and again', () => {
  const s = jump('shock-arc');
  const log = play(s, 300, (a) => {
    a.attack = true;
  });
  const arcs = log.filter((e) => e.type === 'heroEffect' && e.effect === 'arc');
  expect(arcs.length).toBeGreaterThanOrEqual(3);
});
