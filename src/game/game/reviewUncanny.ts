/** Puts certain weapons of the two highest tiers into the hand or on the floor. */
import { createRng } from '../../sim/core';
import { layItems } from '../../sim/debugFloorItems';
import {
  addItem,
  equip,
  generateItem,
  type InventoryState,
  type Item,
  type WeaponClass,
} from '../../sim/items';
import { observeWorld } from '../../sim/observations';
import type { Sim } from '../../sim/world/sim';
import { IMPOSSIBLE, impossibleOf, READY } from '../contracts/impossibleArsenal';
import type { Review } from '../contracts/reviews';

function itemLike(inv: InventoryState, model: string, review: Review): Item {
  const [weaponClass, tiers] = Object.entries(IMPOSSIBLE).find(([, t]) =>
    [...t[5], ...t[6]].includes(model),
  ) as [WeaponClass, (typeof IMPOSSIBLE)[WeaponClass]];
  const tier = tiers[5].includes(model) ? 5 : 6;
  const rng = createRng(review.seed);
  for (let n = 0; n < 8; n++) {
    const item = generateItem(rng, inv, { kind: 'weapon', weaponClass, tier, level: review.level });
    if (impossibleOf(item) === model) return item;
  }
  throw Error(`No item looks like ${model}`);
}

/** The weapon of the review goes into the hand, its armour onto the body. */
export function packUncanny(inv: InventoryState, review: Review): void {
  if ('wears' in review) {
    const rng = createRng(review.seed);
    for (const kind of ['head', 'chest', 'gloves', 'boots'] as const) {
      const piece = generateItem(rng, inv, { kind, tier: review.wears, level: review.level });
      addItem(inv, piece);
      equip(inv, piece.id);
    }
  }
  if (!('model' in review)) return;
  const item = itemLike(inv, review.model, review);
  addItem(inv, item);
  equip(inv, item.id);
}

/** A step from the start into the middle between the two rows of lamps, so that no lamp covers the weapon. */
export function spotForUncanny(sim: Sim, review: Review): { x: number; z: number } | undefined {
  // From there the gate would cover one of the weapons on the floor.
  if (!('model' in review || 'wears' in review) || review.id === 'arsenal-uncanny-floor') return;
  const at = observeWorld(sim).players[0]?.position;
  return at ? { x: at.x + 0.7, z: at.z - 1.4 } : undefined;
}

/** The other finished ones lie around the hero. */
export function layUncanny(sim: Sim, inv: InventoryState | undefined, review: Review): void {
  if (review.id !== 'arsenal-uncanny-floor') return;
  if (!inv) throw Error('Missing review inventory');
  const others = [...READY].filter((model) => model !== review.model).slice(0, 4);
  layItems(
    sim,
    others.map((model) => itemLike(inv, model, review)),
  );
}
