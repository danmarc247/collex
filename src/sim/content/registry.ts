import type { HubModule, SectorModule, ZoneModule } from './contracts';

const sectorsById = new Map<string, SectorModule>();
const hubsById = new Map<string, HubModule>();
const zonesById = new Map<string, ZoneModule>();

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
  const existingHub = hubsById.get(mod.hub.id);
  if (existingHub && existingHub.sectorId !== mod.id) {
    throw new Error(
      `Hub '${mod.hub.id}' is already registered to sector '${existingHub.sectorId}' and cannot be claimed by '${mod.id}'.`,
    );
  }
  for (const zone of mod.zones) {
    const existingZone = zonesById.get(zone.id);
    if (existingZone && existingZone.sectorId !== mod.id) {
      throw new Error(
        `Zone '${zone.id}' is already registered to sector '${existingZone.sectorId}' and cannot be claimed by '${mod.id}'.`,
      );
    }
  }

  unregisterSectorEntries(mod.id);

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
export function listSectorModules(): SectorModule[] {
  return [...sectorsById.values()].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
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
  return [...hubsById.values()].sort((a, b) => a.hubIndex - b.hubIndex || a.id.localeCompare(b.id));
}

/** Clears all registered sectors, hubs, and zones (intended for isolated tests). */
export function resetContentRegistry(): void {
  sectorsById.clear();
  hubsById.clear();
  zonesById.clear();
}
