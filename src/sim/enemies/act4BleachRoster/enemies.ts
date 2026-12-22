/** Act IV enemies: lookup by name and stats after level and affix scaling. */

import { resolveAct4Affix } from './affixes';
import { ACT4_ELITE_STAT_MULTIPLIERS, type Act4AffixDef } from './affixes.data';
import { ACT4_ENEMY_ALIASES, ACT4_ENEMY_ROSTER } from './enemies.data';
import type { Act4EnemyKind } from './ids';

/** Resolves an Act IV enemy kind by id or alias case-insensitively. */
export function resolveAct4EnemyKind(key: string): Act4EnemyKind | undefined {
  return ACT4_ENEMY_ALIASES[key.trim().toLowerCase()];
}

export interface ComputedAct4EnemyStats {
  readonly hp: number;
  readonly shield: number;
  readonly damage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly elite: boolean;
  readonly affix: Act4AffixDef | null;
}

/** Computes effective Act IV stats for an enemy archetype with optional elite/affix modifiers. */
export function computeAct4EnemyStats(
  kind: Act4EnemyKind,
  options: { elite?: boolean; affix?: string | null; level?: number } = {},
): ComputedAct4EnemyStats {
  const base = ACT4_ENEMY_ROSTER[kind];
  const level = Math.max(1, options.level ?? 1);
  const levelScale = 1 + 0.18 * (level - 1);
  const resolvedAffix = options.affix ? (resolveAct4Affix(options.affix) ?? null) : null;
  const elite = Boolean(options.elite || resolvedAffix !== null);

  const hpMult = resolvedAffix ? resolvedAffix.hpMult : elite ? ACT4_ELITE_STAT_MULTIPLIERS.hp : 1;
  const damageMult = resolvedAffix
    ? resolvedAffix.damageMult
    : elite
      ? ACT4_ELITE_STAT_MULTIPLIERS.damage
      : 1;
  const radiusMult = resolvedAffix
    ? resolvedAffix.radiusMult
    : elite
      ? ACT4_ELITE_STAT_MULTIPLIERS.radius
      : 1;
  const speedMult = resolvedAffix ? resolvedAffix.speedMult : 1;
  const armorBonus = resolvedAffix ? resolvedAffix.armorBonus : 0;

  const hp = Math.round(base.hp * levelScale * hpMult);
  const shield =
    resolvedAffix && resolvedAffix.shieldRatio > 0 ? Math.round(hp * resolvedAffix.shieldRatio) : 0;

  return {
    hp,
    shield,
    damage: Math.round(base.damage * levelScale * damageMult),
    armor: base.armor + armorBonus,
    speed: Number((base.speed * speedMult).toFixed(3)),
    radius: Number((base.radius * radiusMult).toFixed(3)),
    elite,
    affix: resolvedAffix,
  };
}
