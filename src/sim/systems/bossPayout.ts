/** What clearing the boss of a Zone pays: currency at once, one piece of gear on the floor. */
import type { Entity } from 'koota';
import { generateItem, maxEligibleTierForLevel, type Tier } from '../items';
import { Position } from '../world/traits';
import { campaignFloorZone } from './campaignXp';
import { emit, inventory, run, type SimInternal } from './internal';
import { spawnDrops } from './loot';
import type { BossLootPayout, WorldPoint } from './sectorClearance';
import { takeZoneFinds } from './zoneRuns';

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
  const zone = campaignFloorZone(sim);
  const earlier = zone ? takeZoneFinds(sim, zone) : undefined;
  spawnDrops(sim, at.x, at.z, [{ what: 'item', amount: 1, tier: item.tier, item }]);
  if (zone)
    emit(sim, {
      type: 'zoneFinds',
      count: (earlier?.count ?? 0) + 1,
      best: earlier && earlier.best > item.tier ? earlier.best : item.tier,
    });
}
