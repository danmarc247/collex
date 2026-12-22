/** Act V enemies: lookup by name and stats after level and affix scaling. */

import { resolveAct5Affix } from './affixes';
import { ACT5_ELITE_STAT_MULTIPLIERS, type Act5AffixDef } from './affixes.data';
import { ACT5_ENEMY_ALIASES, ACT5_ENEMY_ROSTER } from './enemies.data';
import type { Act5EnemyKind } from './ids';

/** Resolves an Act V enemy kind by id or alias case-insensitively. */
export function resolveAct5EnemyKind(key: string): Act5EnemyKind | undefined {
  return ACT5_ENEMY_ALIASES[key.trim().toLowerCase()];
}

export interface ComputedAct5EnemyStats {
  readonly hp: number;
  readonly shield: number;
  readonly damage: number;
  readonly armor: number;
  readonly speed: number;
  readonly radius: number;
  readonly elite: boolean;
  readonly affix: Act5AffixDef | null;
}

/** Computes effective Act V stats for an enemy archetype with optional elite/affix modifiers. */
export function computeAct5EnemyStats(
  kind: Act5EnemyKind,
  options: { elite?: boolean; affix?: string | null; level?: number } = {},
): ComputedAct5EnemyStats {
  const base = ACT5_ENEMY_ROSTER[kind];
  const level = Math.max(1, options.level ?? 1);
  const levelScale = 1 + 0.18 * (level - 1);
  const resolvedAffix = options.affix ? (resolveAct5Affix(options.affix) ?? null) : null;
  const elite = Boolean(options.elite || resolvedAffix !== null);

  const hpMult = resolvedAffix ? resolvedAffix.hpMult : elite ? ACT5_ELITE_STAT_MULTIPLIERS.hp : 1;
  const damageMult = resolvedAffix
    ? resolvedAffix.damageMult
    : elite
      ? ACT5_ELITE_STAT_MULTIPLIERS.damage
      : 1;
  const radiusMult = resolvedAffix
    ? resolvedAffix.radiusMult
    : elite
      ? ACT5_ELITE_STAT_MULTIPLIERS.radius
      : 1;
  const speedMult = resolvedAffix ? resolvedAffix.speedMult : 1;
  const armorBonus = resolvedAffix ? resolvedAffix.armorBonus : 0;

  const hp = Math.round(base.hp * levelScale * hpMult);
  const baseMechanicShield =
    base.mechanic.kind === 'astrolabe_aegis'
      ? Math.round(base.mechanic.kineticShieldMax * levelScale * (elite ? 1.5 : 1))
      : 0;
  const affixShield =
    resolvedAffix && resolvedAffix.shieldRatio > 0 ? Math.round(hp * resolvedAffix.shieldRatio) : 0;

  return {
    hp,
    shield: baseMechanicShield + affixShield,
    damage: Math.round(base.damage * levelScale * damageMult),
    armor: base.armor + armorBonus,
    speed: Number((base.speed * speedMult).toFixed(3)),
    radius: Number((base.radius * radiusMult).toFixed(3)),
    elite,
    affix: resolvedAffix,
  };
}
