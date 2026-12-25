/** The numbers an enemy fights with: its kind's, or those of its foundry species. */
import { ACT2_ENEMY_ROSTER, type Act2EnemyKind } from '../enemies';
import type { EnemyKind } from '../level';
import { ENEMY, ENEMY_STATS, type EnemyStats } from '../tuning';
import { type EnemyLiveState, enemyDamage, levelMult } from './combat';
import type { EnemyExtra } from './internal';

export function isAct2EnemyKind(value: string | undefined): value is Act2EnemyKind {
  return (
    value === 'foundry_smelter' ||
    value === 'ferrofluid_hound' ||
    value === 'sodium_arc_drone' ||
    value === 'slag_brute'
  );
}

const act2StatsCache: Partial<Record<EnemyKind, Partial<Record<Act2EnemyKind, EnemyStats>>>> = {};

const PALE_SOVEREIGN_STATS: EnemyStats = {
  ...ENEMY_STATS.understudy,
  speed: 3.4,
};

export function resolveEffectiveEnemyStats(
  E: { kind: EnemyKind },
  live: EnemyLiveState | undefined,
  s2MetaArchetype?: string,
): EnemyStats {
  const arch = live?.archetypeId ?? s2MetaArchetype;
  if (arch === 'pale_sovereign') {
    return PALE_SOVEREIGN_STATS;
  }
  if (!isAct2EnemyKind(arch)) {
    return ENEMY_STATS[E.kind];
  }
  let byKind = act2StatsCache[E.kind];
  const cached = byKind?.[arch];
  if (cached) return cached;
  const base = ENEMY_STATS[E.kind];
  const def = ACT2_ENEMY_ROSTER[arch];
  let stats: EnemyStats;
  switch (arch) {
    case 'foundry_smelter':
      stats = {
        ...base,
        hp: def.hp,
        damage: def.damage,
        armor: def.armor,
        speed: def.speed,
        radius: def.radius,
        engage: def.attackRange,
        shape: 'canister',
        windup: def.telegraphSteps,
        active: 1,
        recover: 30,
        cooldown: def.attackCooldown,
        reach: def.attackRange,
        knockback: def.knockback,
        flying: def.flying,
        keepMin: def.keepMin,
        keepMax: def.keepMax,
      };
      break;
    case 'ferrofluid_hound':
      stats = {
        ...base,
        hp: def.hp,
        damage: def.damage,
        armor: def.armor,
        speed: def.speed,
        radius: def.radius,
        engage: def.attackRange,
        shape: 'lunge',
        windup: def.telegraphSteps,
        active: def.mechanic.kind === 'ferrofluid_lunge' ? def.mechanic.lungeSteps : base.active,
        recover: 24,
        cooldown: def.attackCooldown,
        reach: def.attackRange,
        knockback: def.knockback,
        flying: def.flying,
        keepMin: 0,
        keepMax: 0,
      };
      break;
    case 'sodium_arc_drone':
      stats = {
        ...base,
        hp: def.hp,
        damage: def.damage,
        armor: def.armor,
        speed: def.speed,
        radius: def.radius,
        engage: def.attackRange,
        shape: 'zap',
        windup: def.telegraphSteps,
        active: 1,
        recover: 20,
        cooldown: def.attackCooldown,
        reach: def.attackRange,
        knockback: def.knockback,
        flying: def.flying,
        keepMin: def.keepMin,
        keepMax: def.keepMax,
      };
      break;
    case 'slag_brute':
      stats = {
        ...base,
        hp: def.hp,
        damage: def.damage,
        armor: def.armor,
        speed: def.speed,
        radius: def.radius,
        engage: def.attackRange,
        shape: 'slam',
        windup: def.telegraphSteps,
        active: 3,
        recover: 30,
        cooldown: def.attackCooldown,
        reach: def.mechanic.kind === 'slag_slam' ? def.mechanic.slamRadius : base.reach,
        knockback: def.knockback,
        flying: def.flying,
        keepMin: 0,
        keepMax: 0,
      };
      break;
  }
  if (!byKind) {
    byKind = {};
    act2StatsCache[E.kind] = byKind;
  }
  byKind[arch] = stats;
  return stats;
}

/** Raw damage of one enemy attack before the player's defences. */
export function attackDamage(
  E: { kind: EnemyKind; level: number; elite: boolean },
  ex: EnemyExtra,
  live: EnemyLiveState | undefined,
  arch: string | undefined,
): number {
  const base = isAct2EnemyKind(arch)
    ? ACT2_ENEMY_ROSTER[arch].damage *
      levelMult(live?.spawnLevel ?? E.level) *
      (E.elite ? ENEMY.eliteDamage : 1)
    : enemyDamage(E.kind, E.level, E.elite);
  return base * (live?.affixDamageMult ?? 1) * ex.floorDamage;
}
