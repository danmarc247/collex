/** Compatibility boundary for named progress fields and per-sector save records. */
import { getSectorModule, listSectorModules } from '../content/registry';
import type { ExtendedSaveData } from '../systems/saveBridges/types';
import type { Sim } from '../world/sim';
import { cloneRecords, isPlainRecord, type SectorRecords } from './records';
import { SectorProgressSaveSchema } from './schemas/sector1';

const unknownRecords = new WeakMap<Sim, { progress: SectorRecords; transient: SectorRecords }>();

/** Fields written by legacy clients win over stale duplicates. A map-only save is valid too. */
export function canonicalSave(save: ExtendedSaveData): ExtendedSaveData {
  const byId = cloneRecords(save.sectorProgressById);
  const first =
    save.sectorProgress ?? save.sector1Progress ?? SectorProgressSaveSchema.safeParse(byId.sector1).data;
  const second = save.sector2Progress;
  const third = save.sector3Progress;
  if (first) byId.sector1 = { ...first };
  if (second) byId.sector2 = { ...second };
  if (third) byId.sector3 = { ...third };
  const transient = cloneRecords(save.sectorTransientStateById);
  if (save.outpost2Hub) transient.sector2 = { ...transient.sector2, outpost2Hub: save.outpost2Hub };
  return {
    ...save,
    sectorProgress: first,
    sector1Progress: first,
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
