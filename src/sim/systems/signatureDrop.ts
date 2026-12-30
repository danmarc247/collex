/** Adds the signature relic of a zone boss to what it drops. Spec: boss-signature-relics. */

import { createRng, deriveSeed } from '../core';
import {
  BASE_BY_ID,
  type DropRoll,
  generateItem,
  type ItemSlot,
  maxEligibleTierForLevel,
  payAffixes,
  recordSignatureKill,
  SIGNATURE_TIER,
} from '../items';
import { Clock } from '../world/traits';
import { inventory, must, run, type SimInternal } from './internal';
import { rarityPacingOf } from './rarityProgress';
import { hasContract } from './replayContracts/active';
import { CONTRACT_TUNING } from './replayContracts/tuning';
import { addSectorFiveRelics } from './sectorFiveRelics';

/** `zone`: the Zone whose boss died. Changes `rolls`. */
export function addSignatureRelic(
  sim: SimInternal,
  rolls: DropRoll[],
  zone: string,
  bossLevel: number,
): void {
  addSectorFiveRelics(sim, rolls, zone, bossLevel);
  const pacing = rarityPacingOf(sim);
  const { seed } = must(sim.world.get(Clock));
  const { level: characterLevel, friction } = run(sim.world);
  const canDrop = maxEligibleTierForLevel(characterLevel) >= SIGNATURE_TIER;
  const weight = hasContract(sim, 'recursion') ? CONTRACT_TUNING.targetWeight : 1;
  const { state, relic, byWeight } = recordSignatureKill(pacing.signatures, zone, seed, canDrop, weight);
  sim.rarityPacing = { ...pacing, signatures: state };
  if (!relic) return;
  const item = generateItem(
    createRng(deriveSeed(seed, `signature-item:${zone}:${state[zone]?.kills}`)),
    inventory(sim.world),
    {
      tier: SIGNATURE_TIER,
      level: bossLevel,
      friction,
      kind: must(BASE_BY_ID.get(relic.base)).kind as ItemSlot,
      relic,
    },
  );
  // A relic that only the contract brought takes the place of the plainest item, so none is added.
  const plain = byWeight
    ? rolls
        .filter((r) => r.item)
        .sort((a, b) => a.tier - b.tier || (a.item?.value ?? 0) - (b.item?.value ?? 0))[0]
    : undefined;
  if (plain) rolls.splice(rolls.indexOf(plain), 1);
  payAffixes(item, relic);
  rolls.push({ what: 'item', amount: 1, tier: item.tier, item });
}
