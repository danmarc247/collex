/** Act II enemies: lookup by name and stats after level and affix scaling. */

import { resolveAct2Affix } from './affixes';
import { ACT2_ELITE_STAT_MULTIPLIERS, type Act2AffixDef } from './affixes.data';
import { ACT2_ENEMY_ALIASES, ACT2_ENEMY_ROSTER } from './enemies.data';
import type { Act2EnemyKind } from './ids';

/** Resolves an Act II enemy kind by id or alias case-insensitively. */
export function resolveAct2EnemyKind(key: string): Act2EnemyKind | undefined {
  return ACT2_ENEMY_ALIASES[key.trim().toLowerCase()];
}

export interface ComputedAct2EnemyStats {
  readonly hp: number;
  readonly shield: number;
  readonly damage: number;
  readonly armor: number;
  readonly ferroArmor: number;
  readonly speed: number;
  readonly radius: number;
  readonly elite: boolean;
  readonly affix: Act2AffixDef | null;
}

/** Computes effective Act II stats for an enemy archetype with optional elite/affix modifiers. */
export function computeAct2EnemyStats(
  kind: Act2EnemyKind,
  options: { elite?: boolean; affix?: string | null; level?: number } = {},
): ComputedAct2EnemyStats {
  const base = ACT2_ENEMY_ROSTER[kind];
  const level = Math.max(1, options.level ?? 1);
  const levelScale = 1 + 0.14 * (level - 1);
  const resolvedAffix = options.affix ? (resolveAct2Affix(options.affix) ?? null) : null;
  const elite = Boolean(options.elite || resolvedAffix !== null);

  const hpMult = resolvedAffix ? resolvedAffix.hpMult : elite ? ACT2_ELITE_STAT_MULTIPLIERS.hp : 1;
  const damageMult = resolvedAffix
    ? resolvedAffix.damageMult
    : elite
      ? ACT2_ELITE_STAT_MULTIPLIERS.damage
      : 1;
  const radiusMult = resolvedAffix
    ? resolvedAffix.radiusMult
    : elite
      ? ACT2_ELITE_STAT_MULTIPLIERS.radius
      : 1;
  const speedMult = resolvedAffix ? resolvedAffix.speedMult : 1;
  const armorBonus = resolvedAffix ? resolvedAffix.armorBonus : 0;

  const hp = Math.round(base.hp * levelScale * hpMult);
  const shield =
    resolvedAffix && resolvedAffix.shieldRatio > 0 ? Math.round(hp * resolvedAffix.shieldRatio) : 0;
  const baseFerroArmor = base.mechanic.kind === 'ferrofluid_lunge' ? base.mechanic.ferroArmorMax : 0;

  return {
    hp,
    shield,
    damage: Math.round(base.damage * levelScale * damageMult),
    armor: base.armor + armorBonus,
    ferroArmor: baseFerroArmor + (resolvedAffix ? resolvedAffix.ferroArmorBonus : 0),
    speed: Number((base.speed * speedMult).toFixed(3)),
    radius: Number((base.radius * radiusMult).toFixed(3)),
    elite,
    affix: resolvedAffix,
  };
}
