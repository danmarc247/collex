/** What the Pale Sovereign leaves behind the first time a character defeats it. */
import { resolveAct5FinaleVictoryPayout } from '../enemies/act5CollapseRoster';
import { generateItem } from '../items';
import { capTierForLevel } from '../items/dynamicRarityScaling';
import { Clock } from '../traits';
import { isPostFinaleFreeroam } from './flowState';
import { inventory, must, run, type SimInternal } from './internal';
import { spawnDrops } from './loot';

/** Pays once per character, in the story or in free roam. Call it before the defeat is recorded. */
export function payFirstDefeat(sim: SimInternal, at: { readonly x: number; readonly z: number }): void {
  if (isPostFinaleFreeroam(sim)) return;
  const { level, friction } = run(sim.world);
  const payout = resolveAct5FinaleVictoryPayout(must(sim.world.get(Clock)).seed, friction);
  const inv = inventory(sim.world);
  inv.currencies.scrip += payout.scrip;
  inv.currencies.tape += payout.tape;
  inv.currencies.redactions += payout.redactions;
  const rolls = payout.items.map((reward) => {
    const item = generateItem(sim.rng.loot, inv, {
      tier: capTierForLevel(reward.tier, level),
      level,
      friction,
    });
    return { what: 'item' as const, amount: 1, tier: item.tier, item };
  });
  spawnDrops(sim, at.x, at.z, rolls);
}
