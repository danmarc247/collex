/** Sectors II and later and the services of Outpost II: checked by the Sector's own module. */
import { z } from 'zod';
import type {
  Outpost2HubStateContract,
  Sector2ProgressContract,
  Sector2ProgressionOps,
} from '../../content/contracts';
import { ensureDefaultSectorsRegistered, getSectorModule, getSectorOps } from '../../content/registry';
import type { Sector3ProgressContract } from '../../content/sector3Contracts';
import { isPlainRecord, isSafeRecordKey } from '../records';

export function parseRegisteredSectorOrDefault<T>(sectorId: string, raw: unknown): T {
  ensureDefaultSectorsRegistered();
  const mod = getSectorModule(sectorId);
  if (!mod) {
    throw new Error(`Sector module '${sectorId}' is not registered.`);
  }
  return (raw !== undefined ? mod.parseProgress(raw) : mod.createInitialProgress()) as T;
}

// Wraps Sector 2 module strict validation so an omitted `sector2Progress` key stays absent while provided objects validate.
export const Sector2ProgressSaveSchema: z.ZodType<Sector2ProgressContract> = z
  .unknown()
  .transform((v, ctx) => {
    if (!isPlainRecord(v)) {
      ctx.addIssue({ code: 'custom', message: 'Expected sector2Progress object' });
      return z.NEVER;
    }
    ensureDefaultSectorsRegistered();
    const mod = getSectorModule('sector2');
    if (mod?.parseProgressStrict) {
      const parsed = mod.parseProgressStrict(v);
      if (!parsed.success) {
        for (const issue of parsed.issues) {
          ctx.addIssue({ code: 'custom', message: issue.message, path: [...issue.path] });
        }
        return z.NEVER;
      }
      return parsed.data as Sector2ProgressContract;
    }
    return parseRegisteredSectorOrDefault<Sector2ProgressContract>('sector2', v);
  });

// Wraps Sector 3 module strict validation so an omitted `sector3Progress` key stays absent while provided objects validate.
export const Sector3ProgressSaveSchema: z.ZodType<Sector3ProgressContract> = z
  .unknown()
  .transform((v, ctx) => {
    if (!isPlainRecord(v)) {
      ctx.addIssue({ code: 'custom', message: 'Expected sector3Progress object' });
      return z.NEVER;
    }
    ensureDefaultSectorsRegistered();
    const mod = getSectorModule('sector3');
    if (mod?.parseProgressStrict) {
      const parsed = mod.parseProgressStrict(v);
      if (!parsed.success) {
        for (const issue of parsed.issues) {
          ctx.addIssue({ code: 'custom', message: issue.message, path: [...issue.path] });
        }
        return z.NEVER;
      }
      return parsed.data as Sector3ProgressContract;
    }
    return parseRegisteredSectorOrDefault<Sector3ProgressContract>('sector3', v);
  });

export const MAX_SECTOR_RECORD_KEY_LENGTH = 64;
export const MAX_SECTOR_RECORD_SECTORS = 32;
export const MAX_SECTOR_RECORD_KEYS = 64;
export const MAX_SECTOR_RECORD_DEPTH = 8;
export const MAX_SECTOR_RECORD_JSON_LENGTH = 65_536;

function withinMaxDepth(value: unknown, maxDepth: number, depth = 0): boolean {
  if (value === null || typeof value !== 'object') return true;
  if (depth >= maxDepth) return false;
  if (Array.isArray(value)) {
    for (const item of value) {
      if (!withinMaxDepth(item, maxDepth, depth + 1)) return false;
    }
    return true;
  }
  for (const child of Object.values(value as Record<string, unknown>)) {
    if (!withinMaxDepth(child, maxDepth, depth + 1)) return false;
  }
  return true;
}

function withinSerializedLimit(entry: Record<string, unknown>, maxLength: number): boolean {
  try {
    const serialized = JSON.stringify(entry);
    return typeof serialized === 'string' && serialized.length <= maxLength;
  } catch {
    return false;
  }
}

function hasNoForbiddenKeys(value: unknown, depth = 0): boolean {
  if (value === null || typeof value !== 'object' || depth > MAX_SECTOR_RECORD_DEPTH) return true;
  if (Array.isArray(value)) {
    for (const item of value) {
      if (!hasNoForbiddenKeys(item, depth + 1)) return false;
    }
    return true;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (!isSafeRecordKey(key) || !hasNoForbiddenKeys(child, depth + 1)) return false;
  }
  return true;
}

const SectorRecordEntrySchema = z
  .unknown()
  .refine((v) => hasNoForbiddenKeys(v), {
    error: 'sector record contains forbidden key',
  })
  .pipe(
    z
      .record(
        z
          .string()
          .max(MAX_SECTOR_RECORD_KEY_LENGTH)
          .refine(isSafeRecordKey, { error: 'forbidden record key' }),
        z.unknown(),
      )
      .refine((entry) => Object.keys(entry).length <= MAX_SECTOR_RECORD_KEYS, {
        error: `sector record must have at most ${MAX_SECTOR_RECORD_KEYS} keys`,
      })
      .refine((entry) => withinMaxDepth(entry, MAX_SECTOR_RECORD_DEPTH), {
        error: `sector record nesting depth must be at most ${MAX_SECTOR_RECORD_DEPTH}`,
      })
      .refine((entry) => withinSerializedLimit(entry, MAX_SECTOR_RECORD_JSON_LENGTH), {
        error: `sector record serialized length must be at most ${MAX_SECTOR_RECORD_JSON_LENGTH}`,
      }),
  );

const SectorRecordsByIdSchema = z
  .unknown()
  .refine(
    (v) =>
      typeof v !== 'object' ||
      v === null ||
      Array.isArray(v) ||
      Object.keys(v as Record<string, unknown>).every(isSafeRecordKey),
    { error: 'forbidden record key' },
  )
  .pipe(
    z
      .record(
        z
          .string()
          .min(1)
          .max(MAX_SECTOR_RECORD_KEY_LENGTH)
          .refine(isSafeRecordKey, { error: 'forbidden record key' }),
        SectorRecordEntrySchema,
      )
      .refine((records) => Object.keys(records).length <= MAX_SECTOR_RECORD_SECTORS, {
        error: `sector map must have at most ${MAX_SECTOR_RECORD_SECTORS} sectors`,
      }),
  );

export const SectorProgressByIdSchema = SectorRecordsByIdSchema;
export const SectorTransientStateByIdSchema = SectorRecordsByIdSchema;

export const Outpost2HubSaveSchema: z.ZodType<Outpost2HubStateContract> = z.unknown().transform((v, ctx) => {
  if (!isPlainRecord(v)) {
    ctx.addIssue({ code: 'custom', message: 'Expected outpost2Hub object' });
    return z.NEVER;
  }
  ensureDefaultSectorsRegistered();
  const ops = getSectorOps<Sector2ProgressionOps>('sector2');
  if (ops) {
    const parsed = ops.parseOutpost2HubStateStrict(v);
    if (!parsed.success) {
      for (const issue of parsed.issues) {
        ctx.addIssue({ code: 'custom', message: issue.message, path: [...issue.path] });
      }
      return z.NEVER;
    }
    return parsed.data;
  }
  ctx.addIssue({ code: 'custom', message: 'Sector 2 ops are not registered' });
  return z.NEVER;
});
