import { PROLOGUE_ZONE_ID } from '../level/prologueCorridor';
import { createFieldEncountersSim, type FieldEncountersSim } from './fieldEncounters';

/** Field encounters belong to the Sectors; the tutorial has none, so nothing draws the player off its way. */
export function fieldEncountersFor(
  scene: string,
  level: { readonly seed: number; readonly zoneId?: string | undefined },
): FieldEncountersSim | null {
  return scene === 'tenement' && level.zoneId !== PROLOGUE_ZONE_ID
    ? createFieldEncountersSim(level.seed)
    : null;
}
