/** Sectors II and later and the services of Outpost II: checked by the Sector's own module. */
import { z } from 'zod';
import type {
  Outpost2HubStateContract,
  Sector2ProgressContract,
  Sector2ProgressionOps,
} from '../../content/contracts';
import { ensureDefaultSectorsRegistered, getSectorModule, getSectorOps } from '../../content/registry';
import type { Sector3ProgressContract } from '../../content/sector3Contracts';
import { isPlainRecord } from '../records';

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

export const SectorProgressByIdSchema = z.record(z.string().min(1), z.record(z.string(), z.unknown()));
export const SectorTransientStateByIdSchema = z.record(z.string().min(1), z.record(z.string(), z.unknown()));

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
