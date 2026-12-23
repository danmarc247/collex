/** Adds the signature relic of a zone boss to what it drops. Spec: boss-signature-relics. */
import { type DropRoll, generateItem, type ItemSlot, maxEligibleTierForLevel } from '../items';
import { BASE_BY_ID } from '../items/bases';
import { recordSignatureKill, SIGNATURE_TIER } from '../items/signatureDrops';
import { createRng, deriveSeed } from '../rng';
import { Clock } from '../traits';
import { inventory, must, run, type SimInternal } from './internal';
import { rarityPacingOf } from './rarityProgress';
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
  const { state, relic } = recordSignatureKill(pacing.signatures, zone, seed, canDrop);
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
  rolls.push({ what: 'item', amount: 1, tier: item.tier, item });
}
