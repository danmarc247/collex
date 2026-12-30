/** Processor time of the sound with and without effects (openspec/changes/dynamic-sound-effects). */
import { expect, test } from 'vitest';
import type { TierName } from '../../src/engine/quality';
import { createRig, listenerAt, mixOf } from './soundRig';

const SECONDS = 10;
const ROUNDS = 15;
/** Seconds between two steps of the game. Few stops, so that waiting for the page is not measured. */
const STEP = 0.25;
const TIERS = ['minimal', 'low', 'mid', 'high'] as const;

/** Seconds of processor time for one second of a busy fight in a place that uses every effect. */
async function cost(tier: TierName): Promise<number> {
  const rig = await createRig({ seconds: SECONDS, tier, place: 'synaptic_cortex', recorded: true });
  const state = { health: 0.2, friction: 1, combat: 1, bossDistance: 8 };
  rig.at(0, () => rig.engine.settle(listenerAt(0), mixOf(state)));
  const names = ['swing_halberd', 'hit', 'shot', 'step', 'death', 'explosion', 'telegraph', 'fault_sparks'];
  for (let i = 1; i < SECONDS / STEP; i++)
    rig.at(i * STEP, () => {
      const listener = listenerAt(i * 15, { blocked: () => i % 4 === 0 });
      for (let k = 0; k < 5; k++) {
        const n = i * 5 + k;
        rig.engine.play(names[n % names.length] as string, listener, (n % 9) - 4, (n % 5) - 2);
      }
      rig.engine.update(listener, mixOf({ ...state, openness: (i % 16) / 16 }), STEP);
    });
  // The stops for the game's steps cost the same with every tier.
  const from = performance.now();
  await rig.render();
  const took = (performance.now() - from) / 1000;
  rig.engine.dispose();
  return took / SECONDS;
}

// Scenario: Cost
test('the effects take at most 2 % of one core on low and 4 % on mid', async () => {
  const runs: Record<string, number[]> = {};
  // One throwaway round warms the code and the caches; then the tiers take turns, so load hits all alike.
  for (const tier of TIERS) await cost(tier);
  for (let round = 0; round < ROUNDS; round++)
    for (let i = 0; i < TIERS.length; i++) {
      const tier = TIERS[(i + round) % TIERS.length] as TierName;
      const took = await cost(tier);
      runs[tier] = [...(runs[tier] ?? []), took];
    }
  const percent = (tier: string) => (runs[tier] as number[]).map((v) => v * 100).sort((a, b) => a - b);
  const without = percent('minimal');
  const over: Record<string, number> = {};
  for (const tier of TIERS) {
    const all = percent(tier);
    // The fastest run is the one least disturbed by other work on the machine.
    over[tier] = (all[0] as number) - (without[0] as number);
    console.log(
      `${tier}: fastest ${all[0]?.toFixed(2)} %, median ${all[ROUNDS >> 1]?.toFixed(2)} %, slowest ${all.at(-1)?.toFixed(2)} % of a core; effects ${over[tier]?.toFixed(2)} %`,
    );
  }
  expect(over.low).toBeLessThanOrEqual(2);
  expect(over.mid).toBeLessThanOrEqual(4);
}, 600_000);
