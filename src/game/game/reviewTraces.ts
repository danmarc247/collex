/** Review jumps for what a fight leaves on the floor: a crowd around the hero, and a weapon of each class. */
import { WEAPON_CLASSES } from '../../shared/worldVocab';
import { createRng } from '../../sim/core';
import { addItem, generateItem, type InventoryState } from '../../sim/items';
import type { Command } from '../../sim/world/actions';
import type { Review } from '../contracts/reviews';

const CROWD: readonly Command[] = [
  { type: 'clear_enemies' },
  { type: 'god_mode', on: true },
  { type: 'spawn_enemy', kind: 'standin', count: 30, radius: 3 },
];

/** Fills the bag and returns who the player meets. Does nothing for other reviews. */
export function prepareTraceReview(review: Review, inv: InventoryState | undefined): readonly Command[] {
  if (!review.id.startsWith('fight-traces')) return [];
  if (!inv) throw Error('Missing review inventory');
  const rng = createRng(review.seed);
  for (const weaponClass of WEAPON_CLASSES)
    addItem(
      inv,
      generateItem(rng, inv, {
        kind: 'weapon',
        weaponClass,
        tier: 2,
        level: review.level,
        allowExotic: true,
      }),
    );
  return CROWD;
}
