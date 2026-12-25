/** Compatibility boundary for named progress fields and per-sector save records. */
import type { Sector2ProgressionOps } from '../content/contracts';
import {
  ensureDefaultSectorsRegistered,
  getSectorModule,
  getSectorOps,
  listSectorModules,
} from '../content/registry';
import type { ExtendedSaveData } from '../systems/saveBridges/types';
import type { Sim } from '../world/sim';
import { cloneRecords, isPlainRecord, type SectorRecords } from './records';
import { SectorProgressSaveSchema } from './schemas/sector1';
import {
  Outpost2HubSaveSchema,
  Sector2ProgressSaveSchema,
  Sector3ProgressSaveSchema,
} from './schemas/sectors';

const unknownRecords = new WeakMap<Sim, { progress: SectorRecords; transient: SectorRecords }>();

/** Deduplicates persisted string ID lists while preserving first-seen order. */
export function dedupeSaveIds(ids: readonly string[] | null | undefined): string[] {
  return ids ? [...new Set(ids)] : [];
}

/**
 * Reconciles named legacy fields (`sectorProgress`, `sector1Progress`, `sector2Progress`,
 * `sector3Progress`, `outpost2Hub`) symmetrically with the generic per-sector maps
 * (`sectorProgressById`, `sectorTransientStateById`). Named fields win over stale map duplicates,
 * while map-only saves populate the named fields as well.
 */
export function canonicalSave(save: ExtendedSaveData): ExtendedSaveData {
  ensureDefaultSectorsRegistered();
  const byId = cloneRecords(save.sectorProgressById);

  const firstRaw =
    save.sectorProgress ?? save.sector1Progress ?? SectorProgressSaveSchema.safeParse(byId.sector1).data;
  const first = firstRaw ? structuredClone(firstRaw) : undefined;
  if (first) byId.sector1 = structuredClone(first) as unknown as Record<string, unknown>;

  const secondRaw =
    save.sector2Progress !== undefined
      ? save.sector2Progress
      : byId.sector2 !== undefined
        ? Sector2ProgressSaveSchema.safeParse(byId.sector2).data
        : undefined;
  const second = secondRaw ? structuredClone(secondRaw) : undefined;
  if (second) byId.sector2 = structuredClone(second) as unknown as Record<string, unknown>;

  const thirdRaw =
    save.sector3Progress !== undefined
      ? save.sector3Progress
      : byId.sector3 !== undefined
        ? Sector3ProgressSaveSchema.safeParse(byId.sector3).data
        : undefined;
  const third = thirdRaw ? structuredClone(thirdRaw) : undefined;
  if (third) byId.sector3 = structuredClone(third) as unknown as Record<string, unknown>;

  const transient = cloneRecords(save.sectorTransientStateById);
  const rawTransientHub = isPlainRecord(transient.sector2)
    ? 'outpost2Hub' in transient.sector2
      ? transient.sector2.outpost2Hub
      : transient.sector2
    : undefined;
  const parsedTransientHub =
    save.outpost2Hub === undefined && rawTransientHub !== undefined
      ? Outpost2HubSaveSchema.safeParse(rawTransientHub).data
      : undefined;
  const outpost2HubRaw = save.outpost2Hub ?? parsedTransientHub;
  const s2Ops = getSectorOps<Sector2ProgressionOps>('sector2');
  const outpost2Hub = outpost2HubRaw
    ? s2Ops
      ? s2Ops.parseOutpost2HubStateOrDefault(outpost2HubRaw)
      : structuredClone(outpost2HubRaw)
    : undefined;
  if (outpost2Hub) {
    transient.sector2 = {
      ...transient.sector2,
      outpost2Hub: structuredClone(outpost2Hub),
    };
  }

  return {
    ...save,
    ...(first ? { sectorProgress: first, sector1Progress: structuredClone(first) } : {}),
    ...(second ? { sector2Progress: second } : {}),
    ...(third ? { sector3Progress: third } : {}),
    ...(outpost2Hub ? { outpost2Hub } : {}),
    ...(save.seenBeatIds !== undefined ? { seenBeatIds: dedupeSaveIds(save.seenBeatIds) } : {}),
    ...(save.unlockedLoreIds !== undefined ? { unlockedLoreIds: dedupeSaveIds(save.unlockedLoreIds) } : {}),
    sectorProgressById: byId,
    sectorTransientStateById: transient,
  };
}

function unregistered(records?: SectorRecords): SectorRecords {
  return Object.fromEntries(
    Object.entries(records ?? {})
      .filter(([id]) => !getSectorModule(id))
      .map(([id, value]) => [id, structuredClone(value)]),
  );
}

/** Restore module state on both initial creation and reload. Unknown extensions remain opaque. */
export function restoreSectorRecords(
  sim: Sim,
  save?: ExtendedSaveData | null,
  live?: Record<string, unknown>,
): void {
  const stored = save?.sectorProgressById;
  unknownRecords.set(sim, {
    progress: unregistered(stored),
    transient: unregistered(save?.sectorTransientStateById),
  });
  const source = save as Record<string, unknown> | null | undefined;
  const progress: Record<string, unknown> = {};
  for (const mod of listSectorModules()) {
    const raw = stored?.[mod.id] ?? (mod.legacySaveKey ? source?.[mod.legacySaveKey] : undefined);
    const value =
      live?.[mod.id] ?? (raw === undefined ? mod.createInitialProgress() : mod.parseProgress(raw));
    progress[mod.id] = value;
    mod.writeToSim?.(sim, value);
  }
  sim.sectorProgressById = progress;
  for (const mod of listSectorModules()) {
    const raw = save?.sectorTransientStateById?.[mod.id];
    if (raw !== undefined) mod.restoreTransientState?.(sim, structuredClone(raw));
  }
}

/** Keep the compact legacy wire format for I–III. Emit all other installed modules by id. */
export function collectSectorRecords(
  sim: Sim,
  kind: 'progress' | 'transient',
  given?: SectorRecords,
): SectorRecords {
  const out = { ...cloneRecords(unknownRecords.get(sim)?.[kind]), ...cloneRecords(given) };
  for (const mod of listSectorModules()) {
    if (Object.hasOwn(out, mod.id)) continue;
    if (kind === 'progress' && ['sector1', 'sector2', 'sector3'].includes(mod.id)) continue;
    const value = kind === 'progress' ? mod.readFromSim?.(sim) : mod.serializeTransientState?.(sim);
    if (isPlainRecord(value)) out[mod.id] = structuredClone(value);
  }
  return out;
}
