/** What enemies carry and what lies on the floor, in an outpost: the bodies of the Zones bring weapons of their own. */
import { createRng } from '../../sim/core';
import { layDrops, layItems } from '../../sim/debugFloorItems';
import { generateItem, type InventoryState } from '../../sim/items';
import type { DebugCommand } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';

const CARRIERS = ['standin', 'runner', 'enforcer', 'heretic'] as const;
const LOOSE = ['scrip', 'stim', 'tape', 'redaction'] as const;

export const carriedReviewFight = (id: Review['id']): readonly DebugCommand[] =>
  id === 'arsenal-carried'
    ? CARRIERS.map((kind) => ({ type: 'spawn_enemy', kind, count: 1, radius: 3 }))
    : [];

/** Armour has no model of its own, so that every tier shows the case. */
export function layFloorReview(sim: Sim, inv: InventoryState | undefined, review: Review): void {
  if (review.id !== 'arsenal-floor') return;
  if (!inv) throw Error('Missing review inventory');
  const rng = createRng(review.seed);
  layItems(
    sim,
    ([1, 2, 3, 4, 5, 6] as const).map((tier) =>
      generateItem(rng, inv, { kind: 'head', tier, level: review.level }),
    ),
  );
  layDrops(
    sim,
    [...LOOSE, ...LOOSE].map((what) => ({ what, amount: 1, tier: 0, item: null })),
  );
}
