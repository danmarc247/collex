import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { DODGE } from '../../../src/sim/tuning';
import { noActions } from '../../../src/sim/world/actions';
import { Enemy, Player } from '../../../src/sim/world/traits';

/** Longer than any swing. */
const LONG = 40;

let sim: SimInternal;
afterEach(() => destroySim(sim));

function setup(): void {
  sim = createSim({ seed: 7, scene: 'tenement', skipPrologue: true }) as SimInternal;
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
}
const player = () => {
  const P = sim.player?.get(Player);
  if (!P) throw new Error('no player');
  return P;
};
function run(over: { attack?: boolean; dodge?: boolean; moveX?: number } = {}): string[] {
  step(sim, { ...noActions(), aimX: 100, ...over });
  return sim.events.map((e) => e.type as string);
}
/** The phases of the running swing; gear and streak change them. */
const swing = () => ({ windup: sim.p.windup, active: sim.p.active, total: player().attackSteps });
/** Starts a halberd swing and stops at the given step of it. */
function swingTo(at: (s: ReturnType<typeof swing>) => number): void {
  setup();
  run({ attack: true });
  const stateSteps = at(swing());
  while (player().stateSteps < stateSteps) run();
  expect(player()).toMatchObject({ state: 'attack', stateSteps });
}
const drain = () => {
  const P = player();
  sim.player?.set(Player, { ...P, energy: 0 });
};

describe('A dodge during a swing is never lost', () => {
  test('Early press: the wind-up is cancelled and the swing never lands', () => {
    swingTo(() => 1);
    const seen = run({ dodge: true });
    expect(player().state).toBe('dodge');
    for (let i = 0; i < LONG; i++) seen.push(...run());
    expect(seen.filter((t) => t === 'dodge')).toHaveLength(1);
    expect(seen).not.toContain('swing');
  });

  test.each([0, 1, 2])(
    'Press during the active part (step %i): the dodge starts on the first recovery step',
    (i) => {
      swingTo((s) => s.windup + i - 1);
      const { active } = swing();
      expect(active).toBeGreaterThan(2);
      run({ dodge: true });
      expect(player().state).toBe('attack');
      for (let s = i + 1; s < active; s++) {
        run();
        expect(player().state).toBe('attack');
      }
      expect(run({ moveX: 0 })).toContain('dodge');
      expect(player().state).toBe('dodge');
    },
  );

  test('No energy: nothing is remembered and the swing continues', () => {
    swingTo(() => 3);
    drain();
    expect(run({ dodge: true })).not.toContain('dodge');
    expect(player().state).toBe('attack');
    sim.player?.set(Player, { ...player(), energy: DODGE.cost * 2 });
    const seen: string[] = [];
    for (let i = 0; i < LONG; i++) seen.push(...run());
    expect(seen).not.toContain('dodge');
  });
});

describe('Attack taps are remembered', () => {
  /** Steps after the tap until the next swing starts, or null. */
  function nextSwingAfterTap(beforeEnd: number): number | null {
    swingTo((s) => s.total - beforeEnd - 1);
    run({ attack: true });
    for (let i = 1; i <= LONG; i++) {
      run();
      if (player().state === 'attack' && player().stateSteps === 0) return i;
    }
    return null;
  }

  test.each([4, 6, 8])(
    'Tap %i steps before recovery ends starts the next swing on the first allowed step',
    (remaining) => {
      expect(nextSwingAfterTap(remaining)).toBe(remaining);
      expect(player().combo).toBe(1);
    },
  );

  test('Old tap: 12 steps still count, 13 do not', () => {
    expect(nextSwingAfterTap(12)).toBe(12);
    destroySim(sim);
    expect(nextSwingAfterTap(13)).toBeNull();
  });

  test('a tap during a roll swings when the roll ends', () => {
    setup();
    run({ dodge: true });
    while (player().stateSteps < DODGE.steps - 6) run();
    run({ attack: true });
    let started = false;
    for (let i = 0; i < 8; i++) {
      run();
      started ||= player().state === 'attack';
    }
    expect(started).toBe(true);
  });
});

test('a tap during a cancelled backswing waits for the original cadence and retains its aim', () => {
  swingTo((s) => s.total - 6);
  run({ moveX: 1 });
  expect(player().state).not.toBe('attack');
  step(sim, { ...noActions(), attack: true, aimX: -100, aimZ: 0 });
  for (let i = 0; i < 3; i++) {
    run();
    expect(player().state).not.toBe('attack');
  }
  run();
  expect(player()).toMatchObject({ state: 'attack', combo: 1, stateSteps: 0 });
  expect(sim.p.attackAngle).toBeLessThan(0);
});
