/** Which scenes have floor hazards, and the hazards of the running level. */
import type { World } from 'koota';
import { SECTOR_CATALOG } from '../../shared/sectorCatalog';
import { sectorTileset } from '../enemies';
import type { Level } from '../level';
import type { Sim } from '../world/sim';
import { buildWorldFloorHazardsState } from './floorHazardPlacement';
import { run } from './internal';
import type { TrapSimState } from './trapsAndDestructibles';

const SECTOR_1_HAZARD_EXCLUSIONS = new Set<string>(SECTOR_CATALOG[1].zoneTilesets);

const HUB_OR_NON_COMBAT_SCENES = new Set<string>([
  'hub',
  'reference',
  ...Object.values(SECTOR_CATALOG).map((s) => s.hubTileset),
]);

/**
 * Gates floor hazard traps & destructible hazards to Sector 2+ combat zones so hubs and Sector 1
 * (`corroded_noir`, `subdeck_media`, `cyanotype_vault`, `tenement`) stay crisp and readable.
 */
export function areFloorHazardsEnabledForScene(sceneId: string, tilesetId?: string | null): boolean {
  const normalizedScene = sceneId.trim().toLowerCase();
  const normalizedTileset = tilesetId ? tilesetId.trim().toLowerCase() : '';

  if (!normalizedScene) return false;
  if (HUB_OR_NON_COMBAT_SCENES.has(normalizedScene) || normalizedScene.startsWith('hub_')) {
    return false;
  }
  if (normalizedTileset) {
    if (HUB_OR_NON_COMBAT_SCENES.has(normalizedTileset) || normalizedTileset.startsWith('hub_')) {
      return false;
    }
    if (SECTOR_1_HAZARD_EXCLUSIONS.has(normalizedTileset)) {
      return false;
    }
  }
  if (SECTOR_1_HAZARD_EXCLUSIONS.has(normalizedScene)) {
    return false;
  }
  if (normalizedScene === 'tenement') {
    return normalizedTileset !== '' && !SECTOR_1_HAZARD_EXCLUSIONS.has(normalizedTileset);
  }
  return true;
}

/** The arena of the last fight: the Sovereign brings all its danger. Other floors may share its tileset. */
const FINAL_ARENA = SECTOR_CATALOG[5].finaleTileset;

export function levelHasFloorHazards(level: Level, sceneId: string, tilesetId: string | null): boolean {
  return level.zoneId !== FINAL_ARENA && areFloorHazardsEnabledForScene(sceneId, tilesetId);
}

interface WorldFloorHazardsEntry {
  levelRef: Level;
  sceneId: string;
  tilesetId: string;
  trapState: TrapSimState;
}

const worldFloorHazards = new WeakMap<World, WorldFloorHazardsEntry>();

export function resolveLevelTilesetId(sceneId: string, level: Level): string | null {
  if (level.tilesetId) return level.tilesetId;
  if (sceneId === 'tenement' || sceneId === 'foundry' || sceneId === 'stacks') {
    return sectorTileset(sceneId, level.seed, level.depth);
  }
  return null;
}

/**
 * Returns the live per-world floor hazards simulation state when active for the current Sector 2+
 * scene, or `null` when floor hazards are disabled (hubs, Sector 1 zones, the final arena, or uninitialized).
 */
export function getWorldFloorHazardsState(sim: Sim, tilesetIdOverride?: string | null): TrapSimState | null {
  const r = run(sim.world);
  const tilesetId = tilesetIdOverride ?? resolveLevelTilesetId(r.scene, sim.level);
  if (!levelHasFloorHazards(sim.level, r.scene, tilesetId)) return null;
  const entry = worldFloorHazards.get(sim.world);
  if (!entry || entry.levelRef !== sim.level || entry.sceneId !== r.scene) return null;
  return entry.trapState;
}

/** The hazards of the running level, built when it is new. */
export function ensureWorldFloorHazardsState(sim: Sim, sceneId: string, tilesetId: string): TrapSimState {
  let entry = worldFloorHazards.get(sim.world);
  if (!entry || entry.levelRef !== sim.level || entry.sceneId !== sceneId || entry.tilesetId !== tilesetId) {
    entry = {
      levelRef: sim.level,
      sceneId,
      tilesetId,
      trapState: buildWorldFloorHazardsState(sim.level, sceneId, tilesetId),
    };
    worldFloorHazards.set(sim.world, entry);
  }
  return entry.trapState;
}
