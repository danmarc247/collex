/** Every jump of the replay board stands where its text says, without a step by the player. */
import { afterEach, expect, test } from 'vitest';
import { buildReplayBoard } from '../../../src/game/contracts/replayBoard';
import { reviews } from '../../../src/game/contracts/reviews';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { createStartState } from '../../../src/game/game/startState';
import type { GameOptions } from '../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../src/game/hud/state';
import { destroySim } from '../../../src/sim/create';
import { observeWorld } from '../../../src/sim/observations';
import { activeContract, readPowerCuts } from '../../../src/sim/systems';
import type { Sim } from '../../../src/sim/world/sim';
import { Enemy, Player, Position } from '../../../src/sim/world/traits';

let sim: Sim | undefined;
afterEach(() => {
  if (sim) destroySim(sim);
  sim = undefined;
});
function open(id: string): { sim: Sim; at: { x: number; z: number } } {
  const review = reviews.find((r) => r.id === id);
  if (!review) throw new Error(id);
  const opts = {
    review,
    settings: DEFAULT_SETTINGS,
    seed: 61,
    scene: 'stacks',
    testMode: false,
    useSaves: true,
  };
  ({ sim } = createStartState(opts as unknown as GameOptions, prepareReview));
  const at = sim.world.queryFirst(Player, Position)?.get(Position);
  if (!at) throw new Error('no hero');
  return { sim, at };
}
const nearest = (s: Sim, at: { x: number; z: number }) =>
  Math.min(
    ...s.world.query(Enemy, Position).map((e) => {
      const p = e.get(Position) ?? { x: 1e6, z: 1e6 };
      return Math.hypot(p.x - at.x, p.z - at.z);
    }),
  );

test('replay-board stands near the gate, with a pair among the offers', () => {
  const { sim: s, at } = open('replay-board');
  const board = buildReplayBoard(s);
  expect(board?.zones).toHaveLength(15);
  expect(board?.zones.every((z) => z.offers[2]?.contracts.length === 2)).toBe(true);
  const gate = s.level.stations.find((st) => st.kind === 'gate');
  expect(Math.hypot((gate?.x ?? 99) - at.x, (gate?.z ?? 99) - at.z)).toBeLessThan(14);
});

test.each(['overpopulation', 'blackout', 'hierarchy', 'recursion', 'corruption'])(
  'contract-%s runs under its contract, close to what it is about',
  (id) => {
    const { sim: s, at } = open(`contract-${id}`);
    expect(activeContract(s)?.contracts).toEqual([id]);
    if (id !== 'blackout') {
      expect(nearest(s, at)).toBeLessThan(14);
      return;
    }
    const cuts = readPowerCuts(s)?.hazards ?? [];
    expect(Math.min(...cuts.map((c) => Math.hypot(c.x - at.x, c.z - at.z)))).toBeLessThan(7);
  },
);

test('side-room stands before a defence on the last floor', () => {
  const { sim: s, at } = open('side-room');
  const point = observeWorld(s).point;
  expect(point?.kind).toBe('defence');
  expect(Math.hypot((point?.x ?? 99) - at.x, (point?.z ?? 99) - at.z)).toBeLessThan(14);
});
