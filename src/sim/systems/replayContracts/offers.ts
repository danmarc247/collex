/** The three contracts the gate offers for a Zone. Nothing is stored: seed and finished replays decide. */
import { createRng, deriveSeed } from '../../core';
import type { Sim } from '../../world/sim';
import { Clock } from '../../world/traits';
import { isReplayableZone } from '../campaignXp';
import { must } from '../internal';
import { unlockedCombos } from './combos';
import { finishedReplays } from './state';
import { CONTRACT_IDS, type ContractOffer, offerOf } from './types';

export const OFFER_COUNT = 3;

/**
 * Three distinct offers, the same however often the board is opened, until a replay is finished. Once a
 * pair is unlocked the last offer is one. Empty while the campaign is not cleared.
 */
export function offersFor(sim: Sim, zoneId: string): readonly ContractOffer[] {
  if (!isReplayableZone(sim, zoneId)) return [];
  const { seed } = must(sim.world.get(Clock));
  const rng = createRng(deriveSeed(seed, `replay-offers:${zoneId}:${finishedReplays(sim)}`));
  const offers = rng
    .shuffle([...CONTRACT_IDS])
    .slice(0, OFFER_COUNT)
    .map((id) => offerOf([id]));
  const combos = unlockedCombos(sim);
  if (combos.length > 0) offers[OFFER_COUNT - 1] = rng.pick(combos);
  return offers;
}
