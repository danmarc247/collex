/** Reads a character file: brings older versions up to date and checks every value. */

import { xpForLevel } from '../systems';
import type { ExtendedSaveData, ResolvedSaveData } from '../systems/saveBridges/types';
import { resolveSaveDefaults } from './defaults';
import { isSafeRecordKey } from './records';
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
    // Legacy capped saves could carry leftover XP at MAX_LEVEL; normalize reasonable legacy values to 0.
    if (
      runObj.level === MAX_LEVEL &&
      typeof runObj.xp === 'number' &&
      Number.isFinite(runObj.xp) &&
      runObj.xp > 0 &&
      runObj.xp <= xpForLevel(MAX_LEVEL) * 2
    ) {
      return {
        ...s,
        run: {
          ...runObj,
          xp: 0,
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
  const salvaged: Record<string, unknown> = Object.create(null);
  salvaged.v = obj.v;
  salvaged.seed = obj.seed;
  salvaged.inventory = obj.inventory;
  salvaged.run = obj.run;
  if (!SaveSchema.safeParse(salvaged).success) return null;
  for (const key of Object.keys(obj)) {
    if (CORE_SAVE_KEYS.has(key) || !isSafeRecordKey(key) || obj[key] === undefined) continue;
    const candidate = Object.assign(Object.create(null), salvaged) as Record<string, unknown>;
    Object.defineProperty(candidate, key, {
      value: obj[key],
      enumerable: true,
      writable: true,
      configurable: true,
    });
    if (SaveSchema.safeParse(candidate).success) {
      Object.defineProperty(salvaged, key, {
        value: obj[key],
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
  }
  const final = SaveSchema.safeParse(salvaged);
  return final.success ? final.data : null;
}

/** Validates a save and hydrates all optional fields with backward-compatible defaults. */
export function parseSaveWithDefaults(raw: unknown): ResolvedSaveData | null {
  const parsed = parseSave(raw);
  return parsed ? resolveSaveDefaults(parsed) : null;
}
