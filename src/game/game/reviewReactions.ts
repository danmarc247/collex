/** Review jump setup for enemy hit reactions, deaths, entrances and secondary motion. */
import { WEAPON_CLASSES } from '../../shared/worldVocab';
import { createRng } from '../../sim/core';
import { addItem, generateItem, type InventoryState } from '../../sim/items';
import { type Command, noActions } from '../../sim/world/actions';
import type { Sim } from '../../sim/world/sim';
import type { Review } from '../contracts/reviews';
import { localSession } from '../contracts/simTransport';

const ROLES = ['standin', 'runner', 'enforcer', 'heretic', 'drone'] as const;

/** Spawns one enemy of each role around the player and packs one weapon of each class. */
export function prepareReactionReview(sim: Sim, review: Review, inv: InventoryState | undefined): void {
  if (review.id !== 'enemy-reactions') return;
  if (inv) {
    const rng = createRng(review.seed);
    for (const weaponClass of WEAPON_CLASSES) {
      if (weaponClass === review.weapon) continue;
      addItem(
        inv,
        generateItem(rng, inv, {
          kind: 'weapon',
          weaponClass,
          tier: 2,
          level: review.level,
        }),
      );
    }
  }
  const crew = ROLES.map((kind): Command => ({ type: 'spawn_enemy', kind, count: 1, radius: 4.5 }));
  localSession(sim).stepFrame({
    ...noActions(),
    commands: [{ type: 'clear_enemies' }, { type: 'god_mode', on: true }, ...crew],
  });
}

/** The controls of the jump on the review bar, or null for every other start. */
export async function reactionControls(
  review: Review | null | undefined,
  on: { sim: Sim; command(c: Command): void },
) {
  if (review?.id === 'drop-room') return (await import('./dropRoom')).mountDropRoom(on.command);
  if (review?.id !== 'enemy-reactions') return null;
  return (await import('./reactionReview')).mountReactionReview(on);
}
