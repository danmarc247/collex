import type { Sim } from '../world/sim';
import type { HubModule, SectorModule, ZoneModule } from './contracts';

type SectorStepHandler = (sim: Sim) => void;

const sectorsById = new Map<string, SectorModule>();
let orderedSectors: readonly SectorModule[] | undefined;
const hubsById = new Map<string, HubModule>();
const zonesById = new Map<string, ZoneModule>();
const sectorStepHandlers = new Map<string, SectorStepHandler>();
const sectorOpsById = new Map<string, unknown>();
let defaultSectorRegistrar: (() => void) | null = null;

/** Registers a lazy default hook that populates built-in sectors when the registry is empty. */
export function setDefaultSectorRegistrar(registrar: () => void): void {
  defaultSectorRegistrar = registrar;
}

/** Invokes the lazy default sector registrar if no sectors have been registered yet. */
export function ensureDefaultSectorsRegistered(): void {
  if (sectorsById.size === 0 && defaultSectorRegistrar) {
    defaultSectorRegistrar();
  }
}

/** Registers a live per-step handler for a sector id without introducing module cycles. */
export function registerSectorStepHandler(sectorId: string, handler: SectorStepHandler): void {
  sectorStepHandlers.set(sectorId, handler);
}

/** Looks up the registered per-step handler for a sector id. */
export function getSectorStepHandler(sectorId: string): SectorStepHandler | undefined {
  return sectorStepHandlers.get(sectorId);
}

/** Registers sector-specific progression ops in the content registry. */
export function registerSectorOps<TOps>(sectorId: string, ops: TOps): void {
  sectorOpsById.set(sectorId, ops);
}

/** Looks up sector-specific progression ops, lazily initializing built-in sectors if empty. */
export function getSectorOps<TOps>(sectorId: string): TOps | undefined {
  ensureDefaultSectorsRegistered();
  return sectorOpsById.get(sectorId) as TOps | undefined;
}

function unregisterSectorEntries(sectorId: string): void {
  const existing = sectorsById.get(sectorId);
  if (!existing) return;
  if (hubsById.get(existing.hub.id)?.sectorId === sectorId) {
    hubsById.delete(existing.hub.id);
  }
  for (const zone of existing.zones) {
    if (zonesById.get(zone.id)?.sectorId === sectorId) {
      zonesById.delete(zone.id);
    }
  }
  sectorsById.delete(sectorId);
}

/**
 * Registers a `SectorModule` along with its `hub` and `zones` in the content registry.
 * Re-registering the same `mod.id` cleanly replaces its previous entry.
 */
export function registerSectorModule<TProgress = unknown>(
  mod: SectorModule<TProgress>,
): SectorModule<TProgress> {
  if (!mod.id || !mod.hub.id || mod.hub.sectorId !== mod.id) {
    throw new Error(`Invalid owner for hub '${mod.hub.id}' in sector '${mod.id}'.`);
  }
  const existingHub = hubsById.get(mod.hub.id);
  if (existingHub && existingHub.sectorId !== mod.id) {
    throw new Error(
      `Hub '${mod.hub.id}' is already registered to sector '${existingHub.sectorId}' and cannot be claimed by '${mod.id}'.`,
    );
  }
  const uniqueZones = new Set<string>();
  for (const zone of mod.zones) {
    if (!zone.id || !zone.tilesetId || zone.sectorId !== mod.id) {
      throw new Error(`Invalid owner for zone '${zone.id}' in sector '${mod.id}'.`);
    }
    if (uniqueZones.has(zone.id)) throw new Error(`Duplicate zone '${zone.id}' in sector '${mod.id}'.`);
    uniqueZones.add(zone.id);
    const existingZone = zonesById.get(zone.id);
    if (existingZone && existingZone.sectorId !== mod.id) {
      throw new Error(
        `Zone '${zone.id}' is already registered to sector '${existingZone.sectorId}' and cannot be claimed by '${mod.id}'.`,
      );
    }
  }

  unregisterSectorEntries(mod.id);

  orderedSectors = undefined;
  sectorsById.set(mod.id, mod as SectorModule);
  hubsById.set(mod.hub.id, mod.hub);
  for (const zone of mod.zones) {
    zonesById.set(zone.id, zone);
  }

  return mod;
}

/** Looks up a registered `SectorModule` by its sector id. */
export function getSectorModule(id: string): SectorModule | undefined {
  return sectorsById.get(id);
}

/** Returns all registered `SectorModule` instances sorted by `order` ascending. */
export function listSectorModules(): readonly SectorModule[] {
  orderedSectors ??= Object.freeze(
    [...sectorsById.values()].sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
  );
  return orderedSectors;
}

/** Hub indices are one-based, while play and save data use zero-based depths. */
export function sectorAtDepth(depth: number): SectorModule | undefined {
  return listSectorModules().find((mod) => mod.hub.hubIndex === depth + 1);
}

export function activeSector(sim: Sim): SectorModule | undefined {
  return listSectorModules().find((mod) => mod.travel?.active(sim));
}

/** Looks up a registered `HubModule` by its hub id. */
export function getHubModule(hubId: string): HubModule | undefined {
  return hubsById.get(hubId);
}

/** Looks up a registered `ZoneModule` by its zone id. */
export function getZoneModule(zoneId: string): ZoneModule | undefined {
  return zonesById.get(zoneId);
}

/** Returns all registered `HubModule` instances sorted by `hubIndex` ascending. */
export function listHubModules(): HubModule[] {
  return [...hubsById.values()].sort(
    (a, b) => a.hubIndex - b.hubIndex || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

/** Clears all registered sectors, hubs, zones, and sector ops (intended for isolated tests). */
export function resetContentRegistry(): void {
  orderedSectors = undefined;
  sectorsById.clear();
  hubsById.clear();
  zonesById.clear();
  sectorOpsById.clear();
}
