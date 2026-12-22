/** Act III enemies: lookup by name and stats after level and affix scaling. */

import { resolveAct3Affix } from './affixes';
import { ACT3_ELITE_STAT_MULTIPLIERS, type Act3AffixDef } from './affixes.data';
import { ACT3_ENEMY_ALIASES, ACT3_ENEMY_ROSTER } from './enemies.data';
import type { Act3EnemyKind } from './ids';

/** Resolves an Act III enemy kind by id or alias case-insensitively. */
export function resolveAct3EnemyKind(key: string): Act3EnemyKind | undefined {
  return ACT3_ENEMY_ALIASES[key.trim().toLowerCase()];
}

export interface ComputedAct3EnemyStats {
  readonly hp: number;
  readonly shield: number;
  readonly damage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly elite: boolean;
  readonly affix: Act3AffixDef | null;
}

/** Computes effective Act III stats for an enemy archetype with optional elite/affix modifiers. */
export function computeAct3EnemyStats(
  kind: Act3EnemyKind,
  options: { elite?: boolean; affix?: string | null; level?: number } = {},
): ComputedAct3EnemyStats {
  const base = ACT3_ENEMY_ROSTER[kind];
  const level = Math.max(1, options.level ?? 1);
  const levelScale = 1 + 0.16 * (level - 1);
  const resolvedAffix = options.affix ? (resolveAct3Affix(options.affix) ?? null) : null;
  const elite = Boolean(options.elite || resolvedAffix !== null);

  const hpMult = resolvedAffix ? resolvedAffix.hpMult : elite ? ACT3_ELITE_STAT_MULTIPLIERS.hp : 1;
  const damageMult = resolvedAffix
    ? resolvedAffix.damageMult
    : elite
      ? ACT3_ELITE_STAT_MULTIPLIERS.damage
      : 1;
  const radiusMult = resolvedAffix
    ? resolvedAffix.radiusMult
    : elite
      ? ACT3_ELITE_STAT_MULTIPLIERS.radius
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
