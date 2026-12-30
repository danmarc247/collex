/**
 * Spec signature-tradeoffs: no relic of the four is an upgrade for everybody. Each fights 60 s per seed
 * against the same item without the effect at calibration 5. The full tables are in the design of the change.
 */
import { expect, test } from 'vitest';
import { payAffixes } from '../../../src/sim/items';
import { SIGNATURE_RELICS } from '../../../src/sim/items/signatureRelics.data';
import type { EffectId } from '../../../src/sim/items/types';
import { compareWithPeer, type TrialWeapon } from '../fixtures/relicTrial';
import { must } from './helpers';

/** Two seeds: damage moves by a few percent between seeds, damage taken by about ten. */
const SEEDS = [1, 2];
const BUDGET = { dealt: [0.75, 1.12], taken: 0.7 } as const;

// Scenario: No universal upgrade
test.concurrent.each([
  ['dead_channel', 'rifle'],
  ['borrowed_skin', 'halberd'],
  ['negative_space', 'halberd'],
  ['fault_memory', 'rifle'],
] as const satisfies readonly (readonly [EffectId, TrialWeapon])[])(
  '%s with %s stays inside the damage envelope of its calibrated peer',
  (effect, weapon) => {
    const relic = must(SIGNATURE_RELICS.find((r) => r.effect === effect));
    const share = compareWithPeer(relic, weapon, SEEDS, (item) => payAffixes(item, relic));
    const [low, high] = BUDGET.dealt;
    expect(share.dealt).toBeGreaterThan(low);
    expect(share.dealt).toBeLessThan(high);
    expect(share.taken).toBeGreaterThan(BUDGET.taken);
    // Clearly better in one respect means paying in another.
    const better = [share.dealt > 1.05, share.taken < 0.9, share.energySpent < 0.9].filter(Boolean).length;
    expect(better).toBeLessThan(3);
    if (effect === 'negative_space') expect(share.energySpent).toBeGreaterThan(1.25);
  },
  60_000,
);
