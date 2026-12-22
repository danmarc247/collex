/** What a build-up does to an enemy, in the words of the skill and character panels. */
import { ENEMY_AILMENT_DEFS, type EnemyAilmentId } from './ailmentCombos';
import { BOSS_AILMENT_LIMITS } from './bossAilmentLimits';
import type { AilmentBuildup } from './playerAilments';

const percent = (share: number) => `${Math.round(share * 100)} %`;

function effectText(id: EnemyAilmentId): string {
  const def = ENEMY_AILMENT_DEFS[id];
  switch (id) {
    case 'shock':
      return `up to ${percent(def.incomingDamageMultCap - 1)} more damage taken (bosses: up to ${percent(BOSS_AILMENT_LIMITS.damageBonus)})`;
    case 'cryo':
      return `${percent(1 - def.moveSpeedMult)} slower (bosses: up to ${percent(BOSS_AILMENT_LIMITS.slow)})`;
    default:
      return `damage over ${def.durationSteps / 60} s`;
  }
}

const NAMES: Readonly<Record<EnemyAilmentId, string>> = {
  burn: 'Burn',
  poison: 'Poison',
  shock: 'Shock',
  cryo: 'Cold',
};

/** For example "Builds up Shock: up to 60 % more damage taken (bosses: up to 15 %)." Empty without build-up. */
export function ailmentText(buildup: AilmentBuildup | undefined): string {
  if (!buildup) return '';
  return (Object.keys(buildup) as EnemyAilmentId[])
    .map((id) => `Builds up ${NAMES[id]}: ${effectText(id)}.`)
    .join(' ');
}
