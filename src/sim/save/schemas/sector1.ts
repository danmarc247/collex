import { z } from 'zod';
import { SectorProgressSchema, sectorProgressToSave } from '../../systems';
import {
  OUTPOST2_GATE_STATES,
  type Outpost2GateState,
  type SectorProgressSave,
} from '../../systems/saveBridges/types';

import { isSafeRecordKey } from '../records';

export const MAX_SECTOR1_KEY_LENGTH = 64;
export const MAX_SECTOR1_ENTRIES = 32;

const FloorCheckpointsSaveSchema = z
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
          .max(MAX_SECTOR1_KEY_LENGTH)
          .refine(isSafeRecordKey, { error: 'forbidden record key' }),
        z.number().int().min(0),
      )
      .refine((cp) => Object.keys(cp).length <= MAX_SECTOR1_ENTRIES, {
        error: `floorCheckpoints must have at most ${MAX_SECTOR1_ENTRIES} entries`,
      }),
  );

const CompactSectorProgressSaveSchema = z.object({
  clearedZones: z
    .array(z.string().min(1).max(MAX_SECTOR1_KEY_LENGTH))
    .max(MAX_SECTOR1_ENTRIES)
    .default(() => []),
  floorCheckpoints: FloorCheckpointsSaveSchema.default(() => ({})),
  outpost2GateState: z.enum(OUTPOST2_GATE_STATES).default('locked_zones'),
  krollTransitAuthorized: z.boolean().default(false),
  telemetrySealSigned: z.boolean().default(false),
});

/** Accepts the short form and the full state that early versions wrote; gives the short form. */
export const SectorProgressSaveSchema: z.ZodType<SectorProgressSave> = z.unknown().transform((v, ctx) => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    ctx.addIssue({ code: 'custom', message: 'Expected sectorProgress object' });
    return z.NEVER;
  }
  const obj = v as Record<string, unknown>;
  if ('zones' in obj && obj.zones !== undefined) {
    if (
      obj.outpost2GateState !== undefined &&
      !OUTPOST2_GATE_STATES.includes(obj.outpost2GateState as Outpost2GateState)
    ) {
      ctx.addIssue({ code: 'custom', message: 'Invalid outpost2GateState', path: ['outpost2GateState'] });
      return z.NEVER;
    }
    if (obj.floorCheckpoints !== undefined) {
      const cpCheck = FloorCheckpointsSaveSchema.safeParse(obj.floorCheckpoints);
      if (!cpCheck.success) {
        for (const issue of cpCheck.error.issues) {
          ctx.addIssue({ code: 'custom', message: issue.message, path: ['floorCheckpoints', ...issue.path] });
        }
        return z.NEVER;
      }
    }
    const parsedState = SectorProgressSchema.safeParse(obj);
    if (!parsedState.success) {
      for (const issue of parsedState.error.issues) {
        ctx.addIssue({ code: 'custom', message: issue.message, path: issue.path });
      }
      return z.NEVER;
    }
    return sectorProgressToSave(parsedState.data);
  }
  const parsedCompact = CompactSectorProgressSaveSchema.safeParse(obj);
  if (!parsedCompact.success) {
    for (const issue of parsedCompact.error.issues) {
      ctx.addIssue({ code: 'custom', message: issue.message, path: issue.path });
    }
    return z.NEVER;
  }
  return parsedCompact.data;
});
