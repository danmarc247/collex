import { z } from 'zod';
import { SectorProgressSchema } from '../../systems/sectorProgress';
import { sectorProgressToSave } from '../sector1Progress';
import { OUTPOST2_GATE_STATES, type Outpost2GateState, type SectorProgressSave } from '../types';

const CompactSectorProgressSaveSchema = z.object({
  clearedZones: z.array(z.string().min(1)).default(() => []),
  floorCheckpoints: z.record(z.string().min(1), z.number().int().min(0)).default(() => ({})),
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
      const cpCheck = z.record(z.string().min(1), z.number().int().min(0)).safeParse(obj.floorCheckpoints);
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
