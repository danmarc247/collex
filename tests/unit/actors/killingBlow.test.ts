/** openspec: art-direction-overhaul, feedback-effects. What a hit starts, as actorSync.ts hears it. */
import { describe, expect, test } from 'vitest';
import { createActorSync } from '../../../src/game/view/actors/actorSync';

/** One enemy of the short skeleton, without reactions of its own: the kind that is squashed and leans. */
function struck(killed: boolean) {
  const actor = {
    type: 'enemy',
    flashT0: -1e9,
    flinchT0: -1e9,
    rig: { root: { userData: {} as Record<string, unknown>, rotation: { y: 0 } } },
  };
  const sync = createActorSync({
    ctx: { quality: { tier: 'mid' }, reducedMotion: false },
    actors: new Map([[1, actor]]),
    roster: {},
    lifecycle: {},
  } as unknown as Parameters<typeof createActorSync>[0]);
  const hit = { type: 'hit', target: 1, amount: 9, crit: false, dirX: 1, dirZ: 0, killed };
  sync.onEvents([hit] as never, { time: 5, tick: 300 } as never);
  return actor;
}

describe('Hit squash', () => {
  // Scenario: Killing blow. The squash and the lean of the flinch both run from `flinchT0`.
  test('a killing hit starts neither a squash nor a flinch', () => {
    const actor = struck(true);
    expect(actor.flinchT0).toBe(-1e9);
    expect(actor.rig.root.userData).toEqual({});
    // It still flashes: the hit itself was heard.
    expect(actor.flashT0).toBe(5);
  });

  test('a hit it survives starts both', () => {
    const actor = struck(false);
    expect(actor.flinchT0).toBe(5);
    expect(actor.rig.root.userData).toMatchObject({ flinchCrit: false, dirX: 1, dirZ: 0 });
  });
});
