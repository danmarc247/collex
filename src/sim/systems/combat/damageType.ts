import type { EnemyAilmentId } from '../../../shared/ailments';
import { ENEMY_AILMENT_IDS } from '../ailmentCombos/types';

/** The damage type a hit is heard as: its strongest ailment. Undefined: a plain physical hit. */
export function hitElement(
  buildup: Partial<Record<EnemyAilmentId, number>> | undefined,
): EnemyAilmentId | undefined {
  let best: EnemyAilmentId | undefined;
  let most = 0;
  if (buildup)
    for (const id of ENEMY_AILMENT_IDS) {
      const value = buildup[id] ?? 0;
      if (value > most) {
        most = value;
        best = id;
      }
    }
  return best;
}
