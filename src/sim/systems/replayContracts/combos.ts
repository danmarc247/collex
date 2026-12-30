/** Which contracts may run together, and which of these pairs a character has unlocked. */
import type { Sim } from '../../world/sim';
import { clearsOf } from './state';
import { CONTRACT_IDS, type ContractOffer, offerOf } from './types';

/** Both decide which modifiers an elite carries, so together one would hide the other. */
const APART = 'hierarchy+corruption';

/** Every compatible pair, in list order. */
export const CONTRACT_COMBOS: readonly ContractOffer[] = CONTRACT_IDS.flatMap((a, i) =>
  CONTRACT_IDS.slice(i + 1).map((b) => offerOf([a, b])),
).filter((offer) => offer.id !== APART);

/** Pairs whose two contracts were each cleared alone at least once. */
export function unlockedCombos(sim: Sim): ContractOffer[] {
  return CONTRACT_COMBOS.filter((combo) => combo.contracts.every((id) => clearsOf(sim, id) > 0));
}

/**
 * The collectible side: one stamp for every contract and pair cleared at least once. Nothing asks for it,
 * the way to the finale least of all.
 */
export function contractRecord(sim: Sim): { stamps: number; total: number; pairs: number } {
  const all = [...CONTRACT_IDS, ...CONTRACT_COMBOS.map((combo) => combo.id)];
  return {
    stamps: all.filter((id) => clearsOf(sim, id) > 0).length,
    total: all.length,
    pairs: unlockedCombos(sim).length,
  };
}
