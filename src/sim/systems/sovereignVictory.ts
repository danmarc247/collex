import { createRng, deriveSeed } from '../core';
import { ACT5_RELIC_CATALOG, resolveAct5FinaleVictoryPayout } from '../enemies';
import { type DropRoll, generateItem } from '../items';
import { Clock } from '../world/traits';
import { FINALE_ARENA } from './finaleTuning';
import { inventory, must, run, type SimInternal } from './internal';
import { spawnDrops } from './loot';
import { makeSectorFiveRelic } from './sectorFiveRelics';

/** The same ground items drive labels, cues and the recovery shelf on exit or reload. */
export function grantSovereignVictory(
  sim: SimInternal,
  pos: { x: number; z: number },
  ordinary: DropRoll[],
  story: boolean,
): boolean {
  const inv = inventory(sim.world);
  if (inv.sovereignCatalysts) {
    spawnDrops(sim, pos.x, pos.z, ordinary);
    return false;
  }
  const seed = must(sim.world.get(Clock)).seed;
  const payout = resolveAct5FinaleVictoryPayout(seed, run(sim.world).friction);
  const rng = createRng(deriveSeed(seed, 'sovereign_equipment'));
  const bonus: DropRoll[] = [];
  for (const reward of story ? payout.items : []) {
    const relic = ACT5_RELIC_CATALOG.find((entry) => entry.id === reward.relicId);
    const item = relic
      ? makeSectorFiveRelic(rng, inv, relic, FINALE_ARENA.zoneLevel)
      : generateItem(rng, inv, {
          tier: reward.tier,
          level: FINALE_ARENA.zoneLevel,
          friction: payout.friction,
        });
    bonus.push({ what: 'item', item, amount: 1, tier: item.tier });
  }
  spawnDrops(sim, pos.x, pos.z, [...bonus, ...ordinary]);
  for (const key of ['scrip', 'tape', 'redactions'] as const) inv.currencies[key] += payout[key];
  inv.sovereignCatalysts = payout.friction > 0 ? 'friction' : 'standard';
  return true;
}
