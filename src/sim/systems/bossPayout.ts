/** What clearing the boss of a Zone pays: currency at once, one piece of gear on the floor. */
import type { Entity } from 'koota';
import { generateItem, type Tier } from '../items';
import { maxEligibleTierForLevel } from '../items/dynamicRarityScaling';
import { Position } from '../traits';
import { inventory, run, type SimInternal } from './internal';
import { spawnDrops } from './loot';
import type { BossLootPayout, WorldPoint } from './sectorClearance';

/** Tier of the guaranteed gear: never above what the character's level has unlocked. */
export function guaranteedGearTier(payout: BossLootPayout, characterLevel: number): Tier {
  return Math.min(payout.guaranteedGearTier, maxEligibleTierForLevel(characterLevel)) as Tier;
}

/** Pays the clearance. The gear lies where the boss fell, or at `fallback` when nothing is left of it. */
export function payBossClearance(
  sim: SimInternal,
  payout: BossLootPayout,
  boss: Entity | null,
  fallback: WorldPoint,
): void {
  const inv = inventory(sim.world);
  inv.currencies.scrip += payout.scrip;
  inv.currencies.tape += payout.tape;
  inv.currencies.redactions += payout.redactions;

  const { level, friction } = run(sim.world);
  const tier = guaranteedGearTier(payout, level);
  const item = generateItem(sim.rng.loot, inv, { tier, level, friction });
  const at = (boss && sim.world.has(boss) ? boss.get(Position) : undefined) ?? fallback;
  spawnDrops(sim, at.x, at.z, [{ what: 'item', amount: 1, tier: item.tier, item }]);
}
