import type { Entity } from 'koota';
import { sectorTileset } from '../../enemies/tilesets';
import { Enemy } from '../../traits';
import {
  type ApplyEnemyAilmentResult,
  applyEnemyAilmentBuildup,
  areAilmentCombosUnlocked,
  type EnemyAilmentId,
} from '../ailmentCombos';
import type { CombatAilmentOpts } from '../ailmentOptions';
import { emit, run, type SimInternal } from '../internal';

export function resolveCombatTilesetId(sim: SimInternal, override?: string): string | undefined {
  if (override !== undefined) return override;
  const theme = sim.level.theme;
  if (theme === 'tenement' || theme === 'foundry' || theme === 'stacks') {
    return sectorTileset(theme, sim.level.seed, sim.level.depth);
  }
  return undefined;
}

/**
 * Applies elemental ailment buildup to a living hostile in live combat.
 * Cross-ailment combo detonations are gated to Sector 2+ (Unit Level >= 7 or Sector 2+ combat zones)
 * and guarded by `!opts?.secondary` so detonations never recurse infinitely.
 */
export function applyCombatAilmentToEnemy(
  sim: SimInternal,
  e: Entity,
  ailment: EnemyAilmentId,
  rawAmount: number,
  opts?: CombatAilmentOpts,
): ApplyEnemyAilmentResult {
  if (!sim.world.has(e) || !e.has(Enemy)) {
    return { applied: false, activated: false, buildup: 0, stacks: 0, combo: null };
  }
  const r = run(sim.world);
  const tilesetId = resolveCombatTilesetId(sim, opts?.tilesetId);
  const allowCombo = !opts?.secondary && areAilmentCombosUnlocked(r.level, r.scene, tilesetId);
  const result = applyEnemyAilmentBuildup(sim, e, ailment, rawAmount, opts?.source ?? 'combat_hit', {
    allowCombo,
    hitDamage: opts?.hitDamage,
  });
  if (result.combo) {
    emit(sim, {
      type: 'explosion',
      x: result.combo.x,
      z: result.combo.z,
      radius: result.combo.radius,
    });
  }
  return result;
}
