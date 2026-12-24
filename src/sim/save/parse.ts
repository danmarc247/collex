/** Reads a character file: brings older versions up to date and checks every value. */

import type { ExtendedSaveData, ResolvedSaveData } from '../systems/saveBridges/types';
import { resolveSaveDefaults } from './defaults';
import { MAX_LEVEL, SAVE_VERSION, SaveSchema } from './schema';

/** Upgrades an older save to the current format and clamps legacy levels above MAX_LEVEL (30). */
function migrate(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw;
  const s = raw as { v?: unknown; run?: unknown };
  if (s.v === 1 && typeof s.run === 'object' && s.run !== null) {
    return { ...s, v: 2, run: { level: 1, xp: 0, ...s.run } };
  }
  if (s.v === SAVE_VERSION && typeof s.run === 'object' && s.run !== null) {
    const runObj = s.run as { level?: unknown; xp?: unknown };
    // Legacy saves allowed levels through 99. Higher values must trigger recovery.
    if (
      typeof runObj.level === 'number' &&
      Number.isInteger(runObj.level) &&
      runObj.level > MAX_LEVEL &&
      runObj.level <= 99
    ) {
      return {
        ...s,
        run: {
          ...runObj,
          level: MAX_LEVEL,
          xp: typeof runObj.xp === 'number' && Number.isInteger(runObj.xp) && runObj.xp >= 0 ? 0 : runObj.xp,
        },
      };
    }
  }
  return raw;
}

/** Validates a save. Null when invalid: the caller starts a fresh run. */
export function parseSave(raw: unknown): ExtendedSaveData | null {
  const r = SaveSchema.safeParse(migrate(raw));
  return r.success ? r.data : null;
}

/** Validates a save and hydrates all optional fields with backward-compatible defaults. */
export function parseSaveWithDefaults(raw: unknown): ResolvedSaveData | null {
  const parsed = parseSave(raw);
  return parsed ? resolveSaveDefaults(parsed) : null;
}
