import type { SceneId, SectorTheme } from '../../shared/worldVocab';

import { deriveSeed, hashString } from '../core';
import { generateSector, LevelGenError } from './generate';
import { buildHub } from './hub';
import { buildReference } from './reference';
import type { Level } from './schema';
import { Tile } from './schema';

import { MAX_ATTEMPTS } from './tuning';
import { validateLevel } from './validate';

export { LevelBuilder, rectCenter } from './builder';
export { calmOpening } from './calmOpening';
export { campaignPopulation } from './campaignDensity';
export { createFloorCells } from './floorCells';
export { createSimplexNoise2D, generateSector, LevelGenError } from './generate';
export { HUB_BLEACH, HUB_COLLAPSE, HUB_DEFS, HUB_FOUNDRY, HUB_GALLERY, hubDefForDepth } from './hubs';
export { OUTPOST_03_GALLERY_CAST, OUTPOST_03_STATION_STANDARD } from './hubs/hub_gallery';
export { operatorRoutes, type Point, type Route } from './hubs/npcRoutes';
export { PROJECTION_SANCTUARY } from './hubs/projection_sanctuary';
export { FINALE_PLACE, placeName } from './place';
export { routeRooms } from './placement';
export { denserPacks } from './placement/denserPacks';
export { placeSideRoom } from './placement/sideRoom';
export { clearOfWalls } from './playView';
export { isAmbush, openingHostiles, placePointOfInterest } from './pointsOfInterest';
export { POINT } from './pointsOfInterest.data';
export {
  buildPrologueCorridorLevel,
  createPrologueGuaranteedWhiteDrop,
  PROLOGUE_DEFAULT_SEED,
  PROLOGUE_ZONE_ID,
  prologueDropPoint,
  prologuePlaces,
  prologuePlacesReached,
  prologueRoute,
} from './prologueCorridor';
export { roomAt, roomInMetres } from './rooms';
export { generateRotCaveMask, hexFov } from './rotAdapter';
export { levelRoute } from './route';
export * from './schema';
export { lineOfSight, unsafeSpawn } from './spawnSafety';
export { nearTelemetryWall, TELEMETRY_WALL_SPOT } from './telemetryWall';
export { GALLERY_ZONE_NAMES, LABYRINTH, LATE_ZONE_NAMES, PLACE_NAMES } from './tuning';
export { matchesLevelSchema, validateLevel } from './validate';
export { buildWetRoomFinale, CHAMBER_RADIUS, FINALE_CHAIR, finaleOperativeStations } from './wetRoomFinale';

const MAX_PREGENERATED_LEVELS = 3;
const pregeneratedLevels = new Map<string, Level>();

export function levelCacheKey(scene: SceneId, seed: number, depth: number, ecologyId?: string): string {
  return `${scene}|${seed | 0}|${depth | 0}|${ecologyId ?? ''}`;
}

/** Stores a pregenerated level in the bounded LRU cache (max 3 entries). */
export function storePregeneratedLevel(
  scene: SceneId,
  seed: number,
  depth: number,
  level: Level,
  ecologyId?: string,
): void {
  const key = levelCacheKey(scene, seed, depth, ecologyId);
  if (pregeneratedLevels.has(key)) pregeneratedLevels.delete(key);
  pregeneratedLevels.set(key, level);
  while (pregeneratedLevels.size > MAX_PREGENERATED_LEVELS) {
    const oldest = pregeneratedLevels.keys().next().value;
    if (oldest === undefined) break;
    pregeneratedLevels.delete(oldest);
  }
}

/** Returns and removes a cached pregenerated level on exact key match. */
export function takePregeneratedLevel(
  scene: SceneId,
  seed: number,
  depth: number,
  ecologyId?: string,
): Level | undefined {
  const key = levelCacheKey(scene, seed, depth, ecologyId);
  const cached = pregeneratedLevels.get(key);
  if (cached !== undefined) pregeneratedLevels.delete(key);
  return cached;
}

/** Clears all cached pregenerated levels. */
export function clearPregeneratedLevels(): void {
  pregeneratedLevels.clear();
}

/** Always builds synchronously without consulting the pregeneration cache. */
export function buildLevelSync(scene: SceneId, seed: number, depth: number, ecologyId?: string): Level {
  if (scene === 'hub') return buildHub(seed, depth);
  if (scene === 'reference') return buildReference(seed);
  if (!ecologyId) return buildSector(scene, seed, depth);
  return buildSector(scene, seed, depth, (t, s, d) => generateSector(t, s, d, undefined, ecologyId));
}

/**
 * Builds the level of a scene. Hub and reference are hand-built (seed kept, layout fixed).
 * Sectors are generated; an attempt that fails validation is replaced by one with a derived
 * seed (stored in `level.seed`), and after 20 failed attempts this throws.
 */
export function buildLevel(scene: SceneId, seed: number, depth: number, ecologyId?: string): Level {
  const cached = takePregeneratedLevel(scene, seed, depth, ecologyId);
  if (cached) return cached;
  return buildLevelSync(scene, seed, depth, ecologyId);
}

/** Sector with retries; `attempt` is exposed for tests (a generator that always fails). */
export function buildSector(
  theme: SectorTheme,
  seed: number,
  depth: number,
  attempt: (theme: SectorTheme, seed: number, depth: number) => Level = generateSector,
): Level {
  const problems: string[] = [];
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const s = i === 0 ? seed | 0 : deriveSeed(seed, `retry:${i}`);
    try {
      const level = attempt(theme, s, depth);
      const v = validateLevel(level);
      if (v.ok) return level;
      problems.push(`#${i}: ${v.errors[0] ?? 'invalid'}`);
    } catch (e) {
      if (!(e instanceof LevelGenError)) throw e;
      problems.push(`#${i}: ${e.message}`);
    }
  }
  throw new Error(
    `level generation failed after ${MAX_ATTEMPTS} attempts (${theme}, seed ${seed}, depth ${depth}): ${problems.slice(-3).join('; ')}`,
  );
}

/** FNV-1a of the level JSON, 8 hex digits. */
export function hashLevel(level: Level): string {
  return hashString(JSON.stringify(level)).toString(16).padStart(8, '0');
}

export function isFloor(level: Level, cx: number, cy: number): boolean {
  if (cx < 0 || cy < 0 || cx >= level.w || cy >= level.h) return false;
  return level.tiles[cy * level.w + cx] === Tile.FLOOR;
}
