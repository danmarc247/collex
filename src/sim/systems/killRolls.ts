import type { Entity } from 'koota';
import type { DropRoll } from '../items';
import type { EnemyKind } from '../level';
import { Enemy } from '../world/traits';
import { ensureGrade, focusBossReward } from './bossItems';
import { campaignBossZone, campaignSector, isPaidEnemy, paysAsElite } from './campaignXp';
import { FINALE_ARENA } from './finaleTuning';
import { inventory, run, type SimInternal } from './internal';
import { inActivePrologue } from './prologueStep';
import { paceRarity } from './rarityProgress';
import { targetRewards } from './replayContracts/rewards';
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
    const bossZone =
      kind === 'understudy' && sim.level.zoneId === FINALE_ARENA.zoneId
        ? FINALE_ARENA.zoneId
        : campaignBossZone(sim, e, kind);
    const elite = paysAsElite(sim, e, e.get(Enemy)?.elite === true);
    targetRewards(sim, { entity: e, kind, level: enemyLevel, elite, zoneBoss: bossZone !== null }, rolls);
    paceRarity(sim, rolls, enemyLevel, bossZone);
    if (bossZone) {
      focusBossReward(inventory(sim.world), rolls, sim.level.seed, run(sim.world).friction);
    }
    if (bossZone || elite) {
      const sector = campaignSector(sim);
      const minimum = bossZone ? (sector === 1 ? 4 : 5) : sector === 1 ? 2 : sector === 2 ? 3 : undefined;
      if (minimum)
        ensureGrade(
          inventory(sim.world),
          rolls,
          sim.level.seed,
          run(sim.world).friction,
          enemyLevel,
          minimum,
        );
      if (bossZone) addSignatureRelic(sim, rolls, bossZone, enemyLevel);
    }
  }
}
