import { ACT5_RELIC_CATALOG, resolveAct5FinaleVictoryPayout } from '../enemies/act5CollapseRoster';
import { addItem, generateItem } from '../items';
import { RECOVERY_CAPACITY } from '../items/types';
import { createRng, deriveSeed } from '../rng';
import { Clock } from '../traits';
import { FINALE_ARENA } from './finaleTuning';
import { inventory, must, run, type SimInternal } from './internal';
import { spawnDrops } from './loot';
import { makeSectorFiveRelic } from './sectorFiveRelics';

/** The first kill pays directly, before the closing conversation can replace the level. */
export function grantSovereignVictory(sim: SimInternal, pos: { x: number; z: number }): boolean {
  const inv = inventory(sim.world);
  if (inv.sovereignCatalysts) return false;
  const seed = must(sim.world.get(Clock)).seed;
  const payout = resolveAct5FinaleVictoryPayout(seed, run(sim.world).friction);
  const rng = createRng(deriveSeed(seed, 'sovereign_equipment'));
  for (const reward of payout.items) {
    const relic = ACT5_RELIC_CATALOG.find((entry) => entry.id === reward.relicId);
    const item = relic
      ? makeSectorFiveRelic(rng, inv, relic, FINALE_ARENA.zoneLevel)
      : generateItem(rng, inv, {
          tier: reward.tier,
          level: FINALE_ARENA.zoneLevel,
          friction: payout.friction,
        });
    if (addItem(inv, item)) continue;
    inv.recovery ??= [];
    const shelf = inv.recovery;
    if (shelf.length < RECOVERY_CAPACITY) shelf.push(item);
    else spawnDrops(sim, pos.x, pos.z, [{ what: 'item', item, amount: 1, tier: item.tier }]);
  }
  for (const key of ['scrip', 'tape', 'redactions'] as const) inv.currencies[key] += payout[key];
  inv.sovereignCatalysts = payout.tier6Unlocked ? 'friction' : 'standard';
  return true;
}
