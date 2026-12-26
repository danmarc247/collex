import type { Entity } from 'koota';
import type { DropRoll } from '../items';
import type { EnemyKind } from '../level';
import { focusBossReward } from './bossItems';
import { campaignBossZone, isPaidEnemy } from './campaignXp';
import { inventory, run, type SimInternal } from './internal';
import { inActivePrologue } from './prologueStep';
import { paceRarity } from './rarityProgress';
import { addSignatureRelic } from './signatureDrop';

/**
 * Settles what a killed enemy drops, before it is paid. An enemy that already paid in this run of the
 * Zone drops nothing and does not move the rarity counters either, or a reload could be farmed.
 */
export function settleKillRolls(
  sim: SimInternal,
  e: Entity,
  kind: EnemyKind,
  rolls: DropRoll[],
  enemyLevel: number,
): void {
  if (isPaidEnemy(sim, e)) rolls.length = 0;
  else if (!inActivePrologue(sim)) {
    const bossZone = campaignBossZone(sim, e, kind);
    paceRarity(sim, rolls, enemyLevel, bossZone);
    if (bossZone) {
      focusBossReward(inventory(sim.world), rolls, sim.level.seed, run(sim.world).friction);
      addSignatureRelic(sim, rolls, bossZone, enemyLevel);
    }
  }
}
