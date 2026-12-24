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

const CORE_SAVE_KEYS = new Set(['v', 'seed', 'inventory', 'run']);

/**
 * Fault-tolerant salvage used only when primary and rolling backup saves all fail strict `parseSave`.
 * Preserves the strictly validated core (`v`, `seed`, `inventory`, `run`) and every valid optional
 * extension field while dropping only damaged optional sub-fields instead of wiping the character.
 */
export function salvageSave(raw: unknown): ExtendedSaveData | null {
  const migrated = migrate(raw);
  const strict = SaveSchema.safeParse(migrated);
  if (strict.success) return strict.data;
  if (typeof migrated !== 'object' || migrated === null || Array.isArray(migrated)) return null;
  const obj = migrated as Record<string, unknown>;
  const salvaged: Record<string, unknown> = {
    v: obj.v,
    seed: obj.seed,
    inventory: obj.inventory,
    run: obj.run,
  };
  if (!SaveSchema.safeParse(salvaged).success) return null;
  for (const key of Object.keys(obj)) {
    if (CORE_SAVE_KEYS.has(key) || obj[key] === undefined) continue;
    const candidate = { ...salvaged, [key]: obj[key] };
    if (SaveSchema.safeParse(candidate).success) salvaged[key] = obj[key];
  }
  const final = SaveSchema.safeParse(salvaged);
  return final.success ? final.data : null;
}

/** Validates a save and hydrates all optional fields with backward-compatible defaults. */
export function parseSaveWithDefaults(raw: unknown): ResolvedSaveData | null {
  const parsed = parseSave(raw);
  return parsed ? resolveSaveDefaults(parsed) : null;
}
